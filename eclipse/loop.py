"""ECLIPSE LOOP: Dissent-to-Opportunity. Six stages, real thread-parallel model calls."""
import re
from concurrent.futures import ThreadPoolExecutor

STOP = set("the for and with agents agent that from this into".split())
def toks(s): return {w for w in re.findall(r"[a-z0-9]+", s.lower()) if len(w) > 3 and w not in STOP}
def jac(a, b): return len(a & b) / len(a | b) if (a | b) else 0.0

def par(fn, items):
    with ThreadPoolExecutor(max_workers=max(1, len(items))) as ex:
        return list(ex.map(fn, items))

def safe(m, task, prompt):
    try: return m, m.ask(task, prompt), None
    except Exception as e: return m, None, f"{m.name}: {type(e).__name__}: {e}"

CAST = ("Domain: {d}\nPropose 5 opportunities worth building at global scale, grounded in current evidence. "
        "You cannot see other models' answers. Be specific, not generic.\n"
        'Return JSON list of {{"title","claim","why_now"}}.')
INVERT = ("Many independent models agree on this.\nCONSENSUS: {t}\nAssume the crowd is right about the problem but wrong about where the value is. "
          "Propose 2 neglected adjacent or opposite opportunities.\n"
          'Return JSON list of {{"title","claim","why_now"}}.')
EXAM = ("You are a hostile but fair reviewer from a different model family than the author.\nIDEA: {t}\nCLAIM: {c}\n"
        "Write the pre-mortem: why does it fail? Return JSON "
        '{{"score": 1-5 survival after your best attack, "kill_risk": 1-5 chance of fatal flaw, "objection": "one sentence"}}.')
BET = ("IDEA: {t}\nCLAIM: {c}\nWrite one falsifiable bet.\n"
       'Return JSON {{"prediction","indicator","days": int,"probability": 0-1}}.')

def clamp(x, lo, hi): return max(lo, min(hi, float(x)))

def run_loop(domain, models, ledger, top_k=5):
    N, errors = len(models), []
    W = ledger.weights()
    def ev(type_, **kw): return {"type": type_, **kw}

    # 1 BLIND CAST: every model proposes without seeing the others (parallel)
    yield ev("stage", n=1, name="Blind cast", note=f"{N} models propose independently")
    raw = []
    for m, out, err in par(lambda m: safe(m, "cast", CAST.format(d=domain)), models):
        if err: errors.append(err); yield ev("log", msg="failed: " + err); continue
        for it in out: raw.append({**it, "model": m.name})
        yield ev("log", msg=f"{m.name} proposed {len(out)} ideas")
    if not raw:
        yield ev("result", candidates=[], weights=W, errors=errors); return

    # 2 DISSENT MAP: cluster ideas; support share = how crowded; rarity = how alone
    yield ev("stage", n=2, name="Dissent map", note="Who agrees, who stands alone")
    clusters = []
    for it in raw:
        t = toks(it["title"])
        for c in clusters:
            if jac(t, c["t"]) >= 0.5: c["items"].append(it); c["t"] |= t; break
        else: clusters.append({"t": t, "items": [it]})
    cands = []
    for c in clusters:
        props = sorted({i["model"] for i in c["items"]}); first = c["items"][0]
        support = len(props) / N
        cands.append({"title": first["title"], "claim": first["claim"], "why_now": first.get("why_now", ""),
                      "proposers": props, "support": round(support, 2),
                      "rarity": round(1 - (len(props) - 1) / (N - 1), 2) if N > 1 else 1.0, "origin": "cast"})
    crowded = [c for c in cands if c["support"] >= 0.7]
    yield ev("log", msg=f"{len(cands)} distinct ideas, {len(crowded)} crowded consensus, "
                        f"{sum(1 for c in cands if c['rarity'] == 1.0)} lone voices")

    # 3 INVERSION: attack the consensus; the crowd's blind spot is the candidate
    yield ev("stage", n=3, name="Inversion", note="Mine the gap next to the consensus")
    jobs = [(models[i % N], c) for i, c in enumerate(crowded[:2])]
    for (m, c), (_, out, err) in zip(jobs, par(lambda j: safe(j[0], "invert", INVERT.format(t=j[1]["title"])), jobs)):
        if err: errors.append(err); yield ev("log", msg="failed: " + err); continue
        for it in out:
            cands.append({"title": it["title"], "claim": it["claim"], "why_now": it.get("why_now", ""),
                          "proposers": [m.name], "support": 0.0, "rarity": 0.85, "origin": "inversion"})
        yield ev("log", msg=f"{m.name} inverted '{c['title'][:40]}'")
    if not crowded: yield ev("log", msg="no consensus found, nothing to invert")

    # 4 CROSS-EXAMINATION: only non-authors examine; weighted by calibration history
    yield ev("stage", n=4, name="Cross-examination", note="Reviewers who did not write it attack it")
    pairs = []
    for c in cands:
        ex = [m for m in models if m.name not in c["proposers"]] or models
        pairs += [(c, m) for m in ex]
    for (c, m), (_, out, err) in zip(pairs, par(lambda p: safe(p[1], "exam", EXAM.format(t=p[0]["title"], c=p[0]["claim"])), pairs)):
        c.setdefault("exams", [])
        if err: errors.append(err); continue
        c["exams"].append({"model": m.name, "score": clamp(out["score"], 1, 5),
                           "kill": clamp(out["kill_risk"], 1, 5), "objection": str(out["objection"])[:240]})
    scored = []
    for c in cands:
        e = c.get("exams", [])
        if not e: continue
        w = [W.get(x["model"], 1.0) for x in e]; sw = sum(w)
        surv = sum(wi * x["score"] for wi, x in zip(w, e)) / sw / 5
        kill = sum(wi * x["kill"] for wi, x in zip(w, e)) / sw
        c["survival"], c["kill"] = round(surv, 3), round(kill, 2)
        c["alpha"] = round(surv * (0.35 + 0.65 * c["rarity"]) * (1 - 0.5 * (kill - 1) / 4), 3)
        scored.append(c)
    scored.sort(key=lambda c: -c["alpha"])
    yield ev("log", msg=f"{len(scored)} ideas survived to scoring; alpha = survival x rarity x (1 - kill risk)")

    # 5 BET: top ideas become falsifiable, dated predictions in the ledger
    yield ev("stage", n=5, name="Falsifiable bet", note="Every winner gets a dated prediction")
    top = scored[:top_k]
    for c in top:
        m = next((x for x in models if x.name == c["proposers"][0]), models[0])
        _, bet, err = safe(m, "bet", BET.format(t=c["title"], c=c["claim"]))
        if err: errors.append(err); bet = {"prediction": "(bet generation failed)", "indicator": "", "days": 180, "probability": 0.5}
        c["bet"] = bet; c["bet_id"] = ledger.add_bet(domain, c, bet)
        yield ev("log", msg=f"bet #{c['bet_id']} filed: {c['title'][:50]}")

    # 6 CALIBRATE: outcomes (human-reported) re-weight each model by Brier score
    yield ev("stage", n=6, name="Calibrate", note="Resolve bets to re-weight the models")
    yield ev("result", candidates=top, weights=ledger.weights(), errors=errors,
             note="Calibration needs resolved bets. Until then all models weigh 1.0.")
