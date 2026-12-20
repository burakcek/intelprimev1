# IntelProbe 2.0
Public-source technical research prototype. This branch preserves the original IntelProbe demo and adds a working frontend/backend foundation.

## Run
Install Node.js 20+; run `npm start` and open http://localhost:3000. Set `ANTHROPIC_API_KEY` as a server environment variable to enable AI analysis. No key is needed for `npm test`.

## Tests
`npm test` and `npm run check`.

## Security
Same-origin API, input length validation, simple in-memory IP rate limiting, timeout, no API keys in the browser, safe DOM rendering, and restrictive CSP. Production deployment should add trusted proxy handling, persistent distributed rate limits, observability, authentication/quotas, response schema validation, and a vetted source retrieval pipeline.

## Limitations
The AI model does not browse or independently verify sources. Source links supplied by AI are unverified and must be checked. Do not treat scores, claims, or generated text as authoritative. The original demo files remain untouched. The default Anthropic model may need updating based on account availability.
