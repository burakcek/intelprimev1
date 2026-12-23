import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, normalizeResult } from '../src/analyze.js';
import { createServer } from '../server.js';

const report = { name: 'Demo', summary: 'Public information only.', country: 'Unverified',
  category: 'Other', capabilities: [], limitations: [], sources: [] };
const gemini = (text, finishReason = 'STOP') => Response.json({
  candidates: [{ finishReason, content: { parts: [{ thought: true, text: 'ignore' }, { text }] } }]
});

test('Gemini sends a trimmed query and JSON schema with a server-only key', async () => {
  const result = await analyze(' Demo ', {
    provider: 'gemini', apiKey: 'mock-secret',
    fetchImpl: async (url, options) => {
      assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
      assert.equal(options.headers['x-goog-api-key'], 'mock-secret');
      assert.equal(options.redirect, 'error');
      assert.equal(options.method, 'POST');
      assert.ok(!options.body.includes('mock-secret'));
      const body = JSON.parse(options.body);
      assert.equal(body.contents[0].parts[0].text, 'Demo');
      assert.equal(body.generationConfig.responseMimeType, 'application/json');
      assert.ok(body.generationConfig.responseJsonSchema.required.includes('summary'));
      assert.equal(body.tools, undefined);
      return gemini(JSON.stringify(report));
    }
  });
  assert.equal(result.name, report.name);
  assert.equal(result.summary, report.summary);
  assert.match(result.confidence, /not independently verified/);
});

test('missing credentials or unsupported provider stop before a request', async () => {
  let calls = 0;
  for (const provider of ['gemini', 'unknown']) {
    await assert.rejects(analyze('Demo', { provider, apiKey: '', fetchImpl: () => calls++ }), { status: 503 });
  }
  assert.equal(calls, 0);
});

test('malformed fields fail and unusable HTTPS links are discarded', () => {
  for (const field of [{name: 4}, {summary: ' '}, {country: {}}, {category: []},
    {capabilities: [7]}, {limitations: 'text'}, {sources: [{url: false}]}]) {
    assert.throws(() => normalizeResult({ ...report, ...field }), { status: 502 });
  }
  const sources = ['https://', 'https://user:secret@example.org', 'https://example.org/source'].map(url => ({url}));
  assert.deepEqual(normalizeResult({...report, sources}).sources, [{title: '', url: 'https://example.org/source'}]);
});

test('HTTP API distinguishes user errors from failed or empty AI reports and never retries', async t => {
  let calls = 0;
  let respond;
  const server = createServer({ analyzer: query => analyze(query, {
    provider: 'gemini', apiKey: 'mock-secret',
    fetchImpl: async () => { calls++; return respond(); }
  }) });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const post = body => fetch('http://127.0.0.1:' + server.address().port + '/api/analyze',
    { method: 'POST', headers: {'Content-Type': 'application/json'}, body });
  assert.equal((await post('{')).status, 400);
  assert.equal(calls, 0);
  const cases = [
    [502, () => gemini('{}')],
    [502, () => gemini('{"name":"Demo","summary":"  "}')],
    [502, () => gemini('{"summary":"Public information."}')],
    [502, () => gemini('mock-secret invalid JSON')],
    [502, () => new Response('mock-secret invalid envelope')],
    [502, () => gemini(JSON.stringify(report), 'MAX_TOKENS')],
    [502, () => Response.json({promptFeedback: {blockReason: 'SAFETY'}})],
    [502, () => new Response('mock-secret', {status: 403})],
    [429, () => new Response('mock-secret', {status: 429})],
    [504, () => { throw new DOMException('mock-secret', 'TimeoutError'); }],
    [200, () => gemini(JSON.stringify(report))]
  ];
  for (const [expected, handler] of cases) {
    respond = handler;
    const before = calls;
    const response = await post(JSON.stringify({query: 'Demo'}));
    const data = await response.json();
    assert.equal(calls, before + 1);
    assert.equal(response.status, expected);
    assert.doesNotMatch(JSON.stringify(data), /mock-secret/);
    if (expected === 200) assert.equal(data.name, 'Demo');
    else assert.ok(data.error);
  }
});

test('invalid Anthropic output follows the same error contract', async () => {
  await assert.rejects(analyze('Demo', {
    provider: 'anthropic', apiKey: 'test',
    fetchImpl: async () => Response.json({content: [{type: 'text', text: 'invalid'}]})
  }), { status: 502 });
});
