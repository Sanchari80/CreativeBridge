const isAmount = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0;
};

const isText = (value, maxLength = 200) =>
  typeof value === 'string' && value.length > 0 && value.length <= maxLength;

export default function chargingNotification(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const notification = req.body || {};
  const valid = isText(notification.externalTrxId, 64)
    && /^[SEP]\d{1,10}$/.test(String(notification.statusCode || ''))
    && isText(notification.timeStamp)
    && isText(notification.version, 20)
    && isText(notification.internalTrxId, 64)
    && isText(notification.referenceId, 64)
    && notification.currency === 'BDT'
    && isAmount(notification.TotalAmount)
    && isAmount(notification.paidAmount)
    && isAmount(notification.balanceDue);

  if (!valid) {
    return res.status(400).json({ error: 'Invalid AppLink charging notification.' });
  }

  console.info('AppLink charging notification received', {
    externalTrxIdSuffix: notification.externalTrxId.slice(-4),
    statusCode: notification.statusCode,
    paidAmount: String(notification.paidAmount),
    currency: notification.currency,
  });

  return res.status(200).json({ received: true });
}
