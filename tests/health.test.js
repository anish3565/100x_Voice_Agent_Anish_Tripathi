const test = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/health.js');

function call(method = 'GET') {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
  };
  handler({ method }, res);
  return res;
}

function withEnv(vars, fn) {
  const saved = {};
  for (const k of ['PROFILE_TEXT', 'GROQ_API_KEY', 'GEMINI_API_KEY']) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
  Object.assign(process.env, vars);
  handler._reset();
  try { fn(); } finally {
    for (const k of Object.keys(saved)) {
      if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
    }
    handler._reset();
  }
}

test('ok when profile and a model key are set', () => {
  withEnv({ PROFILE_TEXT: 'x', GROQ_API_KEY: 'k' }, () => {
    const r = call();
    assert.equal(r.statusCode, 200);
    assert.deepEqual(r.body, { status: 'ok' });
  });
});

test('down with no text leaked when the profile is missing', () => {
  withEnv({ GROQ_API_KEY: 'secret-key-value' }, () => {
    const r = call();
    assert.equal(r.statusCode, 503);
    assert.deepEqual(r.body, { status: 'down' });
    assert.ok(!JSON.stringify(r.body).includes('secret'));
  });
});

test('down when no model key is set', () => {
  withEnv({ PROFILE_TEXT: 'x' }, () => {
    assert.equal(call().statusCode, 503);
  });
});

test('answer is cached for a few seconds', () => {
  withEnv({ PROFILE_TEXT: 'x', GROQ_API_KEY: 'k' }, () => {
    assert.equal(call().statusCode, 200);
    delete process.env.PROFILE_TEXT;
    assert.equal(call().statusCode, 200);
  });
});

test('POST is refused', () => {
  withEnv({ PROFILE_TEXT: 'x', GROQ_API_KEY: 'k' }, () => {
    assert.equal(call('POST').statusCode, 405);
  });
});

test('reply is never cached by browsers or CDNs', () => {
  withEnv({ PROFILE_TEXT: 'x', GROQ_API_KEY: 'k' }, () => {
    assert.equal(call().headers['cache-control'], 'no-store');
  });
});
