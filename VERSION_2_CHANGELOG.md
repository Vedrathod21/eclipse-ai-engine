# Version 2.0 package notes

- Preserves the supplied Eclipse six-stage loop, model adapters, SQLite ledger, and browser UI.
- Adds a more rigorous universal master prompt with evidence grading, prior-art checks, anti-herding safeguards, global opportunity gates, buildability tests, safety, and UI requirements.
- The existing UI already streams the six stages and supports mock/live provider configuration.
- The existing code supports Anthropic, Gemini, OpenAI-compatible endpoints, and deterministic mock models.
- Existing offline test passed in this environment: `python tests/test_loop.py`.
- Live provider calls, browser behavior, external evidence retrieval, and real market validation have NOT been tested here.
- The mock opportunity names and scores are demonstration data, not current researched opportunities.
