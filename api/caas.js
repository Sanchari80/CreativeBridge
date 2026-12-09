import { randomInt } from 'node:crypto';

const DEBIT_URL = 'https://api.applink.com.bd/caas/direct/debit';
const OTP_VERIFY_URL = 'https://api.applink.com.bd/caas/otp/verify';
const APPLINK_APP_ID = process.env.APPLINK_APP_ID || 'APP_019167';
const PLANS = {
  5: '5.00',
  2: '2.00',
};
const CATEGORIES = new Set(['writer', 'singer', 'painter', 'actor', 'dancer']);
const rateLimits = new Map();

const normalizePhone = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  const phone = digits.startsWith('880') ? digits : digits.startsWith('0') ? `88${digits}` : digits;
  return /^8801[94]\d{8}$/.test(phone) ? phone : null;
};

const isLimited = (key, max, windowMs) => {
  const now = Date.now();
  const attempts = (rateLimits.get(key) || []).filter((time) => now - time < windowMs);
  if (attempts.length >= max) return true;
  attempts.push(now);
  rateLimits.set(key, attempts);
  return false;
};

const callAppLink = async (url, body) => {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json;charset=utf-8' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  try {
    return await response.json();
  } catch {
    throw new Error('AppLink returned an invalid response.');
  }
};

export default async function caas(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const { APPLINK_PASSWORD } = process.env;
  if (!APPLINK_PASSWORD) {
    return res.status(503).json({ error: 'AppLink payment service is not configured.' });
  }

  const request = req.body || {};
  const action = request.action;
  const forwardedIp = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwardedIp || req.socket?.remoteAddress || 'unknown';
  const limit = action === 'initiate' ? [6, 60_000] : [12, 60_000];
  if (!['initiate', 'verify'].includes(action)) {
    return res.status(400).json({ error: 'Invalid payment action.' });
  }
  if (isLimited(`${ip}:${action}`, limit[0], limit[1])) {
    return res.status(429).json({ error: 'Too many attempts. Please wait a minute.' });
  }

  if (action === 'initiate') {
    const plan = PLANS[request.tokens];
    const phone = normalizePhone(request.phone);
    if (!plan) return res.status(400).json({ error: 'Invalid promotion plan.' });
    if (!phone) return res.status(400).json({ error: 'Enter a valid Banglalink number.' });
    if (!CATEGORIES.has(request.category) || !request.workId || String(request.workId).length > 200) {
      return res.status(400).json({ error: 'Missing or invalid work details.' });
    }

    const externalTrxId = String(randomInt(100000000000, 1000000000000));
    try {
      const result = await callAppLink(DEBIT_URL, {
        applicationId: APPLINK_APP_ID,
        password: APPLINK_PASSWORD,
        externalTrxId,
        amount: plan,
        paymentInstrumentName: 'Mobile Account',
        subscriberId: `tel:${phone}`,
        Currency: 'BDT',
      });
      if (result.statusCode !== 'P1003' || !result.requestCorrelator) {
        return res.status(502).json({ error: result.statusDetail || 'Could not start the payment.' });
      }
      return res.json({ externalTrxId, requestCorrelator: result.requestCorrelator });
    } catch (error) {
      console.error('AppLink debit request failed:', error.message);
      return res.status(502).json({ error: 'Banglalink did not respond. Please try again.' });
    }
  }

  const phone = normalizePhone(request.phone);
  if (
    !phone
    || !/^\d{10,20}$/.test(String(request.externalTrxId || ''))
    || !/^\d{10,64}$/.test(String(request.requestCorrelator || ''))
    || !/^\d{4,8}$/.test(String(request.otp || ''))
  ) {
    return res.status(400).json({ error: 'Invalid OTP payment request.' });
  }

  try {
    const result = await callAppLink(OTP_VERIFY_URL, {
      applicationId: APPLINK_APP_ID,
      password: APPLINK_PASSWORD,
      referenceNo: String(request.requestCorrelator),
      otp: String(request.otp),
      sourceAddress: `tel:${phone}`,
    });
    if (!String(result.statusCode || '').startsWith('S')) {
      return res.status(400).json({ error: result.statusDetail || 'OTP could not be verified. Check the code and try again.' });
    }
    return res.json({
      ok: true,
      externalTrxId: String(request.externalTrxId),
      statusCode: result.statusCode,
      statusDetail: result.statusDetail || '',
    });
  } catch (error) {
    console.error('AppLink OTP verification failed:', error.message);
    return res.status(502).json({ error: 'Banglalink did not respond. Please try again.' });
  }
}
