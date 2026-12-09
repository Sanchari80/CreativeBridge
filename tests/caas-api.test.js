import test from 'node:test';
import assert from 'node:assert/strict';
import caas from '../api/caas.js';

const invoke = async (body, ip = '192.0.2.1') => {
  const response = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
  };
  await caas({
    method: 'POST',
    body,
    headers: { 'x-forwarded-for': ip },
    socket: { remoteAddress: ip },
  }, response);
  return response;
};

test('initiate uses AppLink credentials server-side and only allowed BDT plans', async () => {
  const previous = {
    id: process.env.APPLINK_APP_ID,
    password: process.env.APPLINK_PASSWORD,
    fetch: globalThis.fetch,
  };
  process.env.APPLINK_APP_ID = 'APP_TEST';
  process.env.APPLINK_PASSWORD = 'test-secret-only';
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, body: JSON.parse(options.body) });
    return { json: async () => ({ statusCode: 'P1003', requestCorrelator: '12345678901234567890' }) };
  };

  try {
    for (const [tokens, expectedAmount, ip] of [[5, '5.00', '192.0.2.11'], [2, '2.00', '192.0.2.12']]) {
      const response = await invoke({
        action: 'initiate',
        phone: '01912345678',
        tokens,
        category: 'writer',
        workId: 'test-work',
      }, ip);
      assert.equal(response.statusCode, 200);
      assert.equal(response.body.requestCorrelator, '12345678901234567890');
      assert.equal(requests.at(-1).body.amount, expectedAmount);
      assert.equal(requests.at(-1).body.password, 'test-secret-only');
      assert.equal(requests.at(-1).body.subscriberId, 'tel:8801912345678');
    }

    const invalid = await invoke({
      action: 'initiate',
      phone: '01712345678',
      tokens: 50,
      category: 'writer',
      workId: 'test-work',
    }, '192.0.2.13');
    assert.equal(invalid.statusCode, 400);
    assert.equal(requests.length, 2);
  } finally {
    globalThis.fetch = previous.fetch;
    if (previous.id === undefined) delete process.env.APPLINK_APP_ID;
    else process.env.APPLINK_APP_ID = previous.id;
    if (previous.password === undefined) delete process.env.APPLINK_PASSWORD;
    else process.env.APPLINK_PASSWORD = previous.password;
  }
});

test('verify uses the correlator and only returns success for AppLink success status', async () => {
  const previous = {
    id: process.env.APPLINK_APP_ID,
    password: process.env.APPLINK_PASSWORD,
    fetch: globalThis.fetch,
  };
  process.env.APPLINK_APP_ID = 'APP_TEST';
  process.env.APPLINK_PASSWORD = 'test-secret-only';
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, body: JSON.parse(options.body) });
    return { json: async () => ({ statusCode: 'S1000', statusDetail: 'Verified' }) };
  };

  try {
    const response = await invoke({
      action: 'verify',
      externalTrxId: '123456789012',
      requestCorrelator: '12345678901234567890',
      phone: '01912345678',
      otp: '123456',
    }, '192.0.2.21');
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.ok, true);
    assert.equal(requests[0].body.referenceNo, '12345678901234567890');
    assert.equal(requests[0].body.sourceAddress, 'tel:8801912345678');

    globalThis.fetch = async () => ({ json: async () => ({ statusCode: 'P1003', statusDetail: 'Still pending' }) });
    const partial = await invoke({
      action: 'verify',
      externalTrxId: '123456789013',
      requestCorrelator: '12345678901234567891',
      phone: '01912345678',
      otp: '654321',
    }, '192.0.2.22');
    assert.equal(partial.statusCode, 400);
  } finally {
    globalThis.fetch = previous.fetch;
    if (previous.id === undefined) delete process.env.APPLINK_APP_ID;
    else process.env.APPLINK_APP_ID = previous.id;
    if (previous.password === undefined) delete process.env.APPLINK_PASSWORD;
    else process.env.APPLINK_PASSWORD = previous.password;
  }
});
