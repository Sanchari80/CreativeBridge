// Creative Bridge — Banglalink AppLink CaaS backend (no Firebase needed)
// Holds the AppLink credentials, so the browser never sees them.
//
//   POST /caas/initiate            → asks AppLink to send an OTP (charges nothing yet)
//   POST /caas/verify              → confirms the OTP (this is what actually charges)
//   GET  /caas/status/:trxId       → the browser polls this
//   POST /<CALLBACK_PREFIX>/caas/notify  → AppLink's chargingNotification (the real "paid" signal)
//
// Rules taken from the AppLink docs:
//  • AppLink answers HTTP 200 even for failures → always judge by body.statusCode
//  • /caas/direct/debit returning P1003 = "OTP sent", NOT "paid"
//  • otp/verify needs referenceNo = requestCorrelator (not externalTrxId)
//  • never re-run direct/debit to retry a wrong OTP → re-ask the OTP on the same correlator

import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import { randomInt } from 'node:crypto';

const {
  PORT = 4000,
  APPLINK_APP_ID,
  APPLINK_PASSWORD,
  APPLINK_CAAS_DEBIT_URL = 'https://api.applink.com.bd/caas/direct/debit',
  APPLINK_CAAS_OTP_VERIFY_URL = 'https://api.applink.com.bd/caas/otp/verify',
  CALLBACK_PREFIX,                 // long random string → part of the notify URL
  CALLBACK_IPS = '',               // optional: comma-separated AppLink callback source IPs
  CORS_ORIGIN = 'https://creative-bridge.vercel.app',
  PAYMENTS_FILE,
} = process.env;

for (const [k, v] of Object.entries({ APPLINK_APP_ID, APPLINK_PASSWORD, CALLBACK_PREFIX })) {
  if (!v) { console.error(`Missing env var: ${k}`); process.exit(1); }
}

// File-backed transaction state; use a persistent disk on hosts with ephemeral filesystems.
const STORE = PAYMENTS_FILE || new URL('./payments.json', import.meta.url);
let data = {};
try {
  data = JSON.parse(fs.readFileSync(STORE, 'utf8'));
} catch (e) {
  if (e.code !== 'ENOENT') {
    console.error('Could not read payment store:', e.message);
    process.exit(1);
  }
}
const getP = (id) => data[id] || null;
const putP = (id, patch) => {
  data[id] = { ...(data[id] || {}), ...patch, updatedAt: Date.now() };
  try {
    fs.writeFileSync(STORE, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error('Payment store write failed:', e.message);
    throw e;
  }
  return data[id];
};

// Amounts are BDT and must match the plans shown in CommonDashboard.jsx.
const PLANS = {
  5: { amount: '5.00', days: 30 },
  2: { amount: '2.00', days: 7 },
};
const CATEGORIES = ['writer', 'singer', 'painter', 'actor', 'dancer'];
const MAX_OTP_TRIES = 5;
const isTrxId = (s) => /^\d{10,20}$/.test(String(s || ''));
const normalizePhone = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  const phone = digits.startsWith('880') ? digits : digits.startsWith('0') ? `88${digits}` : digits;
  return /^8801[94]\d{8}$/.test(phone) ? phone : null;
};

// AppLink returns 200 for errors, so we never look at the HTTP status.
const applink = async (url, body) => {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json;charset=utf-8' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  try { return await r.json(); } catch { return {}; }
};

// tiny in-memory rate limiter (per IP, separate counter for each route)
const limit = (max, windowMs) => {
  const hits = new Map();
  return (req, res, next) => {
    const ip = req.ip, now = Date.now();
    const arr = (hits.get(ip) || []).filter((t) => now - t < windowMs);
    if (arr.length >= max) return res.status(429).json({ error: 'Too many attempts. Please wait a minute.' });
    arr.push(now); hits.set(ip, arr); next();
  };
};

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '20kb' }));
app.use(cors({ origin: CORS_ORIGIN.split(',').map((s) => s.trim()) }));

app.get('/healthz', (_req, res) => res.json({ ok: true }));

// ── 1. initiate: AppLink texts an OTP to the subscriber ─────────────────────
app.post('/caas/initiate', limit(6, 60_000), async (req, res) => {
  const { phone, tokens, category, workId, workTitle, email } = req.body || {};
  const plan = PLANS[tokens];
  if (!plan) return res.status(400).json({ error: 'Invalid plan.' });
  const msisdn = normalizePhone(phone);
  if (!msisdn) return res.status(400).json({ error: 'Enter a valid Banglalink number.' });
  if (!CATEGORIES.includes(category) || !workId || String(workId).length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) {
    return res.status(400).json({ error: 'Missing or invalid work details.' });
  }

  // 12-digit numeric id (AppLink's own examples use short numeric ids); unique within our store
  let externalTrxId;
  do { externalTrxId = String(randomInt(100000000000, 1000000000000)); } while (getP(externalTrxId));

  // persist BEFORE calling AppLink — externalTrxId is our idempotency key
  putP(externalTrxId, {
    externalTrxId, status: 'initiated', amount: plan.amount, tokens: Number(tokens), days: plan.days,
    category, workId: String(workId), workTitle: String(workTitle || '').slice(0, 200),
    email: String(email).trim().toLowerCase(), msisdn, otpAttempts: 0, createdAt: Date.now(),
  });

  try {
    const r = await applink(APPLINK_CAAS_DEBIT_URL, {
      applicationId: APPLINK_APP_ID, password: APPLINK_PASSWORD, externalTrxId,
      amount: plan.amount, paymentInstrumentName: 'Mobile Account',
      subscriberId: `tel:${msisdn}`, Currency: 'BDT',
    });
    if (r.statusCode !== 'P1003' || !r.requestCorrelator) { // P1003 = OTP sent
      putP(externalTrxId, { status: 'failed', statusCode: r.statusCode || null, statusDetail: r.statusDetail || '' });
      return res.status(502).json({ error: r.statusDetail || 'Could not start the payment.', final: true });
    }
    putP(externalTrxId, { status: 'otp_sent', requestCorrelator: r.requestCorrelator, internalTrxId: r.internalTrxId || null });
    res.json({ externalTrxId });
  } catch (e) {
    console.error('AppLink debit request failed:', e.message);
    putP(externalTrxId, { status: 'failed', statusDetail: 'AppLink did not respond' });
    res.status(504).json({ error: 'Banglalink did not respond. Please try again.' });
  }
});

// ── 2. verify: the OTP call that actually moves the money ───────────────────
app.post('/caas/verify', limit(12, 60_000), async (req, res) => {
  const { externalTrxId, otp } = req.body || {};
  if (!isTrxId(externalTrxId) || !/^\d{4,8}$/.test(String(otp || ''))) return res.status(400).json({ error: 'Invalid request.' });

  const p = getP(externalTrxId);
  if (!p) return res.status(404).json({ error: 'Transaction not found.', final: true });
  if (p.status === 'paid') return res.json({ ok: true });
  if (p.status === 'failed') return res.status(409).json({ error: p.statusDetail || 'Payment failed.', final: true });
  if (!p.requestCorrelator) return res.status(409).json({ error: 'OTP was not sent for this transaction.', final: true });
  if ((p.otpAttempts || 0) >= MAX_OTP_TRIES) {
    putP(externalTrxId, { status: 'failed', statusDetail: 'Too many wrong OTP attempts' });
    return res.status(429).json({ error: 'Too many wrong OTP attempts. Please start again.', final: true });
  }
  putP(externalTrxId, { otpAttempts: (p.otpAttempts || 0) + 1 });

  try {
    const r = await applink(APPLINK_CAAS_OTP_VERIFY_URL, {
      applicationId: APPLINK_APP_ID, password: APPLINK_PASSWORD,
      referenceNo: p.requestCorrelator, otp: String(otp), sourceAddress: `tel:${p.msisdn}`,
    });
    const code = String(r.statusCode || '');
    if (!code.startsWith('S')) {
      // wrong / expired OTP etc. → same correlator, user may retype. Do NOT call direct/debit again.
      return res.status(400).json({ error: r.statusDetail || 'OTP could not be verified. Check the code and try again.' });
    }
    putP(externalTrxId, { status: 'verifying' });
    res.json({ ok: true });   // "paid" is only set by the charging notification below
  } catch (e) {
    console.error('AppLink OTP verification failed:', e.message);
    res.status(504).json({ error: 'Banglalink did not respond. Please try again.' });
  }
});

// ── 3. status: polled by the modal ──────────────────────────────────────────
app.get('/caas/status/:id', limit(60, 60_000), (req, res) => {
  if (!isTrxId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const p = getP(req.params.id);
  if (!p) return res.status(404).json({ error: 'Not found.' });
  res.json({ status: p.status, statusDetail: p.statusDetail || '' });
});

// ── 4. AppLink → us: charging notification (authoritative result) ───────────
app.post(`/${CALLBACK_PREFIX}/caas/notify`, (req, res) => {
  try {
    if (CALLBACK_IPS) {
      const allowedIps = CALLBACK_IPS.split(',').map((s) => s.trim());
      if (!allowedIps.includes(req.ip)) return res.status(403).json({ statusCode: 'E1000', statusDetail: 'Forbidden' });
    }
    const n = req.body || {};
    if (!isTrxId(n.externalTrxId)) return res.status(400).json({ statusCode: 'E1000', statusDetail: 'Invalid transaction' });

    const p = getP(n.externalTrxId);
    if (!p) return res.status(404).json({ statusCode: 'E1000', statusDetail: 'Transaction not found' });
    if (p.status === 'paid' || p.status === 'failed') {
      return res.json({ statusCode: 'S1000', statusDetail: 'Success' });
    }

    const ok = n.statusCode === 'S1000'
      && Number(n.paidAmount) >= Number(p.amount)
      && Number(n.balanceDue || 0) === 0;

    if (!ok) {
      putP(n.externalTrxId, { status: 'failed', statusCode: n.statusCode || null, statusDetail: n.statusDetail || 'Payment failed' });
      return res.json({ statusCode: 'S1000', statusDetail: 'Success' });
    }
    putP(n.externalTrxId, {
      status: 'paid', paidAmount: n.paidAmount, paidAt: Date.now(),
      internalTrxId: n.internalTrxId || p.internalTrxId || null,
      statusCode: n.statusCode, statusDetail: n.statusDetail || '',
    });
    res.json({ statusCode: 'S1000', statusDetail: 'Success' });
  } catch (e) {
    console.error('notify handler error:', e.message);   // never log the request body
    res.status(500).json({ statusCode: 'E1000', statusDetail: 'Could not process notification' });
  }
});

app.listen(PORT, () => console.log(`CaaS server on :${PORT}`));