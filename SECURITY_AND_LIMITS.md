# Security and limits

1. Keep `config.json` and API keys private. Use environment variables; never commit secrets.
2. The included server binds to 127.0.0.1 by default. Do not expose it publicly without authentication, TLS, CSRF protections, request limits, and a security review.
3. The UI's live mode makes paid provider calls. Confirm model IDs, pricing, quotas, and provider terms before use.
4. The included loop is not a web research engine. Evidence grades, prior-art search, customer interviews, and market validation require separate research work.
5. Mock mode returns deterministic synthetic ideas. They are not real opportunities or sourced market signals.
6. Scores are heuristics. Human review and real-world experiments remain necessary.
