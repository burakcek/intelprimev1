# IntelProbe 2.0

Public-source research prototype. This branch keeps the original demo alongside a Node.js app. The browser posts a system name to the server. The server sends it to one configured AI provider and validates the returned report.

## Run with Gemini

1. Use Node.js 20 or newer. No package installation is needed.
2. In [Google AI Studio](https://aistudio.google.com/apikey), choose a **Free Tier project without billing** and create a key. Check the [current pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite) and your project quota first. The app cannot detect your billing tier. A paid project may incur charges.
3. Set GEMINI_API_KEY in the server environment and run `npm start`. Alternatively, on Node 20.6 or later, copy `.env.example` to `.env`, fill in the key locally and run `node --env-file=.env server.js`. The npm start command does not load .env automatically. Keep keys out of the browser, Git and logs.
4. Open http://localhost:3000. The UI and /health work without a key. Analysis requires a key.

Gemini 3.5 Flash-Lite is the default. Each valid request makes at most one provider call, with a 25-second timeout and no search tools, retries or provider fallback. A quota error stops the request. To use the previous Anthropic integration, explicitly set AI_PROVIDER=anthropic and ANTHROPIC_API_KEY. ANTHROPIC_MODEL is optional. Existing Anthropic installations must now select the provider explicitly.

## Report handling

POST /api/analyze accepts JSON such as `{"query":"Example system"}`. A successful report requires a nonblank name and summary. Optional lists, when present, must be arrays of the expected types. Only HTTPS source links without embedded credentials are displayed. The client receives a verification warning and generation timestamp.

| HTTP status | Meaning |
| --- | --- |
| 400 | Malformed client JSON or query outside 2–120 trimmed characters |
| 413 | Request over 8192 bytes |
| 429 | Local request limit or upstream quota reached |
| 502 | Provider error, blocked, incomplete or malformed report |
| 503 | Missing key or unknown provider |
| 504 | Provider timed out |

## Tests

Run `npm test` and `npm run check`. Tests use local HTTP and mocked provider responses. They require no credentials and do not test account access, live model availability or factual accuracy.

## Privacy and limitations

Use only public information. Free Tier submissions and responses may be used by Google to improve products. See the [Gemini terms](https://ai.google.dev/gemini-api/terms). The model does not browse or independently verify claims or links. Check sources before publication.

The server uses a static file allowlist, restrictive CSP and a basic in-memory per-IP rate limit. Before public deployment, add authentication, shared quotas, trusted proxy handling, monitoring and independent source retrieval.
