import test from 'node:test';
import assert from 'node:assert/strict';
import chargingNotification from '../api/caas/chargingNotification.js';

const invoke = async (method, body) => {
  const response = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
  };
  chargingNotification({ method, body }, response);
  return response;
};

test('accepts a documented AppLink charging notification', async () => {
  const response = await invoke('POST', {
    timeStamp: '15-Nov-2023 11:55',
    TotalAmount: '5.00',
    externalTrxId: '256091234',
    balanceDue: '0',
    statusDetail: 'Request was Successfully processed, Due amount fully paid.',
    currency: 'BDT',
    version: '1.0',
    internalTrxId: '9111511550014764',
    paidAmount: '5.00',
    referenceId: '8801422222550170004932307900016',
    statusCode: 'S1000',
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, { received: true });
});

test('rejects invalid notifications and non-POST requests', async () => {
  const invalid = await invoke('POST', { externalTrxId: '256091234', statusCode: 'S1000' });
  assert.equal(invalid.statusCode, 400);

  const methodNotAllowed = await invoke('GET');
  assert.equal(methodNotAllowed.statusCode, 405);
  assert.equal(methodNotAllowed.headers.Allow, 'POST');
});
