import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';

precacheAndRoute(self.__WB_MANIFEST || []);
cleanupOutdatedCaches();

importScripts('https://www.gstatic.com/firebasejs/12.9.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/12.9.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyD4z9lc0igmGliK4qhwT7p5VcPp5ZHG0VM',
  authDomain: 'creativebridge-88c8a.firebaseapp.com',
  projectId: 'creativebridge-88c8a',
  storageBucket: 'creativebridge-88c8a.firebasestorage.app',
  messagingSenderId: '576097901738',
  appId: '1:576097901738:web:5cd79c3d32d65bac2c04d3',
  databaseURL: 'https://creativebridge-88c8a-default-rtdb.asia-southeast1.firebasedatabase.app/',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const notification = payload.notification || {};
  const title = notification.title || 'Creative Bridge';
  const options = {
    body: notification.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: payload.data?.tag || 'creative-bridge',
    data: {
      url: payload.data?.url || '/',
    },
  };
  self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    }),
  );
});