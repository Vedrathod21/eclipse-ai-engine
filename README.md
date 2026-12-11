# Eclipse Engine (Cloud Dynasty)

Multi-model loop that turns *disagreement* into ranked, testable opportunities.

## Run (no installs, Python 3.9+)
    python3 tests/test_loop.py     # offline self-test with mock models
    python3 run.py                 # open http://127.0.0.1:8765

## Use real models
1. `cp config.example.json config.json`
2. Put real model names (from each provider's docs) and set env keys: ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY.
3. Untick "Use mock models" in the UI.

## Honest status
- Executed: mock-mode loop, ledger, calibration, test. Server/UI written, not browser-tested here.
- NOT tested: live provider adapters (no network in build environment).
- Novelty is a hypothesis: the parts (ensembles, debate, red-teaming, Brier calibration) exist; the specific combination is unverified. Do a prior-art search before claiming it.
- Alpha scores are model opinion. Only resolved real-world bets calibrate anything.


## Universal advanced workflow (v2)
See `UNIVERSAL_ADVANCED_MASTER_PROMPT.md`. It expands the original Eclipse prompt with:
- evidence grades and source provenance;
- prior-art / competitor research;
- anti-herding and model-family diversity;
- separate opportunity score and ECLIPSE dissent alpha;
- falsifiable customer experiments and buildability gate;
- safety, privacy, governance, and explicit execution-status rules;
- UI requirements for evidence, models, risks, bets, and audit history.

The app's mock mode is for testing the workflow only. It does not perform live market research or validate real opportunities.
