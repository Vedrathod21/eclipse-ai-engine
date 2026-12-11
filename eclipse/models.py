"""Model adapters. stdlib only. Providers: anthropic, openai (any OpenAI-compatible: OpenAI, Ollama, OpenRouter, Groq...), gemini, mock."""
import json, os, re, hashlib, urllib.request

def _h(s): return int(hashlib.md5(s.encode()).hexdigest(), 16)

def _post(url, headers, body, timeout=120):
    req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json", **headers})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())

def extract_json(text):
    m = re.search(r"[\[{]", text or "")
    if not m: raise ValueError("no JSON in reply")
    dec = json.JSONDecoder()
    obj, _ = dec.raw_decode(text[m.start():])
    return obj

POOL = ["Energy-aware compute budgets for agents", "Agent identity and audit trail layer",
        "Cross-platform agent interoperability switchboard", "Supply-chain early warning for small firms",
        "Local climate adaptation briefs", "Provenance layer for machine-made claims",
        "Vertical agent kits for small business", "Skills pathway navigator for young people"]
LONE = ["Reputation market for model disagreement", "Open prediction ledger for AI-made ideas",
        "Water-stress aware compute scheduling", "Insurance pricing from agent reliability scores"]

class Model:
    def __init__(self, name, family, kind="mock", model="", key_env="", base_url=""):
        self.name, self.family, self.kind, self.model = name, family, kind, model
        self.key_env, self.base_url = key_env, base_url

    def ask(self, task, prompt, system="Reply with valid JSON only. No prose, no markdown fences."):
        if self.kind == "mock":
            return self._mock(task, prompt)
        return extract_json(self._raw(prompt, system))

    def _raw(self, prompt, system):
        key = os.environ.get(self.key_env, "")
        if self.kind == "anthropic":
            r = _post("https://api.anthropic.com/v1/messages",
                      {"x-api-key": key, "anthropic-version": "2023-06-01"},
                      {"model": self.model, "max_tokens": 1500, "system": system,
                       "messages": [{"role": "user", "content": prompt}]})
            return r["content"][0]["text"]
        if self.kind == "openai":
            base = (self.base_url or "https://api.openai.com/v1").rstrip("/")
            r = _post(base + "/chat/completions", {"Authorization": "Bearer " + key},
                      {"model": self.model, "messages": [{"role": "system", "content": system},
                                                         {"role": "user", "content": prompt}]})
            return r["choices"][0]["message"]["content"]
        if self.kind == "gemini":
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent?key={key}"
            r = _post(url, {}, {"contents": [{"parts": [{"text": system + "\n\n" + prompt}]}]})
            return r["candidates"][0]["content"]["parts"][0]["text"]
        raise ValueError("unknown kind " + self.kind)

    # deterministic fake model so the whole loop is testable offline
    def _mock(self, task, prompt):
        n = self.name
        if task == "cast":
            ranked = sorted(POOL[1:], key=lambda t: _h(n + t))[:3]
            ideas = [POOL[0]] + ranked + [LONE[_h(n) % len(LONE)]]
            return [{"title": t, "claim": f"{t} solves a real unmet need.", "why_now": "Fresh signals point to it."} for t in ideas]
        if task == "invert":
            t = re.search(r"CONSENSUS: (.*)", prompt).group(1).strip()
            return [{"title": f"Inverse of: {t}", "claim": "Value hides where everyone is not looking.",
                     "why_now": "Crowded consensus leaves the adjacent gap open."}]
        if task == "exam":
            t = re.search(r"IDEA: (.*)", prompt).group(1)
            return {"score": 2 + _h(n + t) % 4, "kill_risk": 1 + _h(t + n) % 4,
                    "objection": f"{n}: strongest objection is distribution and proof of demand."}
        if task == "bet":
            return {"prediction": "A pilot with 5 real users reports measurable benefit.",
                    "indicator": "hours saved or cost avoided per user", "days": 120, "probability": 0.35}
        raise ValueError(task)

def load_models(path="config.json", mock=False):
    if mock or not os.path.exists(path):
        return [Model(f"mock-{c}", f"fam-{c}") for c in "ABCD"]
    cfg = json.load(open(path))
    return [Model(**m) for m in cfg["models"]]
