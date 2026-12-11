"""SQLite ledger: bets (falsifiable predictions), reviews, and per-model calibration (Brier)."""
import sqlite3, time

class Ledger:
    def __init__(self, path="data/ledger.db"):
        import os; os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.executescript("""
        CREATE TABLE IF NOT EXISTS bets(id INTEGER PRIMARY KEY, ts REAL, domain TEXT, title TEXT, claim TEXT,
          prediction TEXT, indicator TEXT, due_days INTEGER, prob REAL, alpha REAL, status TEXT DEFAULT 'open', outcome INTEGER);
        CREATE TABLE IF NOT EXISTS reviews(bet_id INTEGER, model TEXT, score REAL);
        CREATE TABLE IF NOT EXISTS calib(model TEXT PRIMARY KEY, n INTEGER, sum_brier REAL);""")

    def add_bet(self, domain, c, bet):
        cur = self.db.execute("INSERT INTO bets(ts,domain,title,claim,prediction,indicator,due_days,prob,alpha) VALUES(?,?,?,?,?,?,?,?,?)",
            (time.time(), domain, c["title"], c["claim"], bet.get("prediction", ""), bet.get("indicator", ""),
             int(bet.get("days", 180)), float(bet.get("probability", 0.5)), c["alpha"]))
        bid = cur.lastrowid
        for e in c["exams"]:
            self.db.execute("INSERT INTO reviews VALUES(?,?,?)", (bid, e["model"], e["score"]))
        self.db.commit(); return bid

    def bets(self):
        cols = ["id", "ts", "domain", "title", "claim", "prediction", "indicator", "due_days", "prob", "alpha", "status", "outcome"]
        return [dict(zip(cols, r)) for r in self.db.execute("SELECT * FROM bets ORDER BY id DESC LIMIT 100")]

    def resolve(self, bet_id, hit):
        out = 1 if hit else 0
        if self.db.execute("SELECT status FROM bets WHERE id=?", (bet_id,)).fetchone() in (None, ("resolved",)):
            return False
        for model, score in self.db.execute("SELECT model, score FROM reviews WHERE bet_id=?", (bet_id,)).fetchall():
            b = (score / 5.0 - out) ** 2
            self.db.execute("INSERT INTO calib VALUES(?,1,?) ON CONFLICT(model) DO UPDATE SET n=n+1, sum_brier=sum_brier+?", (model, b, b))
        self.db.execute("UPDATE bets SET status='resolved', outcome=? WHERE id=?", (out, bet_id))
        self.db.commit(); return True

    def weights(self):
        """Weight = 1/(0.1+mean Brier), normalised to mean 1. Unscored models stay at 1.0."""
        rows = {m: s / n for m, n, s in self.db.execute("SELECT model,n,sum_brier FROM calib")}
        if not rows: return {}
        raw = {m: 1 / (0.1 + b) for m, b in rows.items()}
        mean = sum(raw.values()) / len(raw)
        return {m: round(v / mean, 3) for m, v in raw.items()}
