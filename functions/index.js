const { initializeApp } = require('firebase-admin/app');
const { getDatabase } = require('firebase-admin/database');
const { getMessaging } = require('firebase-admin/messaging');
const { onValueCreated, onValueUpdated } = require('firebase-functions/v2/database');

initializeApp();

const db = getDatabase();
const messaging = getMessaging();

async function getTokens(emailKey) {
  const snapshot = await db.ref(`notificationTokens/${emailKey}`).get();
  if (!snapshot.exists()) return [];
  return Object.values(snapshot.val())
    .map(item => item.token)
    .filter(Boolean);
}

async function getAllTokens() {
  const snapshot = await db.ref('notificationTokens').get();
  if (!snapshot.exists()) return [];
  const tokens = [];
  Object.values(snapshot.val()).forEach(deviceMap => {
    Object.values(deviceMap || {}).forEach(item => {
      if (item?.token) tokens.push(item.token);
    });
  });
  return [...new Set(tokens)];
}

async function sendToTokens(tokens, title, body, url = '/') {
  if (!tokens.length) return;
  await messaging.sendEachForMulticast({
    tokens,
    notification: { title, body },
    webpush: {
      fcmOptions: { link: url },
      notification: {
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        requireInteraction: false,
      },
    },
    data: {
      url,
      tag: 'creative-bridge',
    },
  });
}

exports.onTalentRequest = onValueCreated(
  { ref: '/talentRequests/{talentKey}/{requestId}', instance: 'creativebridge-88c8a-default-rtdb', region: 'asia-southeast1' },
  async event => {
    const request = event.data.val();
    if (!request || request.status !== 'pending') return;
    const tokens = await getTokens(event.params.talentKey);
    await sendToTokens(
      tokens,
      'New contact request',
      `${request.fromName || 'Someone'} wants to contact you`,
      '/',
    );
  },
);

exports.onStoryRequest = onValueCreated(
  { ref: '/requests/{ownerKey}/{requestId}', instance: 'creativebridge-88c8a-default-rtdb', region: 'asia-southeast1' },
  async event => {
    const request = event.data.val();
    if (!request || request.status !== 'pending') return;
    const tokens = await getTokens(event.params.ownerKey);
    await sendToTokens(
      tokens,
      'New story request',
      `${request.fromName || 'Someone'} requested ${request.requestType || 'your work'}`,
      '/',
    );
  },
);

exports.onFollow = onValueCreated(
  { ref: '/followNotifications/{ownerKey}/{notificationId}', instance: 'creativebridge-88c8a-default-rtdb', region: 'asia-southeast1' },
  async event => {
    const notification = event.data.val();
    if (!notification) return;
    const tokens = await getTokens(event.params.ownerKey);
    await sendToTokens(
      tokens,
      'New follower',
      `${notification.followerName || 'Someone'} started following you`,
      '/?profile=' + encodeURIComponent(notification.followerEmail || ''),
    );
  },
);

exports.onBidNotification = onValueCreated(
  { ref: '/bidNotifications/{ownerKey}/{notificationId}', instance: 'creativebridge-88c8a-default-rtdb', region: 'asia-southeast1' },
  async event => {
    const notification = event.data.val();
    if (!notification) return;
    const tokens = await getTokens(event.params.ownerKey);
    await sendToTokens(
      tokens,
      notification.type === 'bid_approved' ? 'Promotion approved' : 'Promotion update',
      notification.message || `Update for ${notification.workTitle || 'your work'}`,
      '/',
    );
  },
);

exports.onAdminNotification = onValueCreated(
  { ref: '/adminNotifications/{notificationId}', instance: 'creativebridge-88c8a-default-rtdb', region: 'asia-southeast1' },
  async event => {
    const notification = event.data.val();
    if (!notification) return;
    const tokens = await getAllTokens();
    await sendToTokens(
      tokens,
      'Creative Bridge admin',
      notification.message || 'A new item needs your review',
      '/',
    );
  },
);

exports.onReleaseApproved = onValueUpdated(
  { ref: '/releases/{releaseId}', instance: 'creativebridge-88c8a-default-rtdb', region: 'asia-southeast1' },
  async event => {
    const before = event.data.before.val();
    const after = event.data.after.val();
    if (!after || before?.status === after.status || after.status !== 'approved') return;
    const tokens = await getAllTokens();
    await sendToTokens(
      tokens,
      'New Creative Bridge release',
      after.title || 'A new release is live',
      '/',
    );
  },
);
