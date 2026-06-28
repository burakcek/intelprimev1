// server.js
const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch'); // Node 18+ has global fetch, but for safety

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());            // Allow requests from your frontend
app.use(express.json());

// Your Anthropic API key – stored ONLY here, never sent to frontend
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
if (!ANTHROPIC_API_KEY) {
    console.error('Missing ANTHROPIC_API_KEY environment variable');
    process.exit(1);
}

// The same prompt structure you used (keep it identical)
function buildPrompt(query) {
    return `You are a military and technical intelligence analyst. Analyze: "${query}"

Return ONLY valid JSON (no markdown, no text outside):
{
  "name": "Full official name of the system",
  "category": "Fighter Jet / Missile System / Drone / Tank / Rifle / Naval Vessel / Radar / etc",
  "country": "Country of origin",
  "year_introduced": "Year first introduced/deployed",
  "overall_score": 8.5,
  "score_rationale": "One sentence on why this score",
  "value_usd": "Estimated unit cost in USD (e.g. $82.5M per unit)",
  "value_note": "Brief context on pricing / procurement",
  "stats": [
    {"label": "Max Speed", "value": "Mach 1.6"},
    {"label": "Range", "value": "2,200 km"},
    {"label": "Service", "value": "Since 2006"},
    {"label": "Units Built", "value": "~900+"}
  ],
  "combat_capabilities": {
    "headline": "Primary combat role in one sentence",
    "points": [...],
    "ratings": [...]
  },
  ... (rest exactly as in your original prompt)
}`;
}

app.post('/api/analyze', async (req, res) => {
    const { query } = req.body;
    if (!query) {
        return res.status(400).json({ error: 'Missing query' });
    }

    try {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': ANTHROPIC_API_KEY,
                'anthropic-version': '2023-06-01'
            },
            body: JSON.stringify({
                model: 'claude-sonnet-4-6',  // or claude-3-5-sonnet-20241022
                max_tokens: 2048,
                messages: [{ role: 'user', content: buildPrompt(query) }]
            })
        });

        const data = await response.json();
        const raw = data.content?.map(c => c.text || '').join('');
        const clean = raw.replace(/```json|```/g, '').trim();
        const result = JSON.parse(clean);

        res.json(result);
    } catch (err) {
        console.error('Backend error:', err);
        res.status(500).json({ error: 'Analysis failed' });
    }
});

app.listen(PORT, () => {
    console.log(`IntelProbe backend running on port ${PORT}`);
});