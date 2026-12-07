// DevTrack Firebase Cloud Messaging & Local Notification Service Worker

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = {
      notification: {
        title: 'DevTrack Workspace Alert',
        body: event.data.text(),
      },
    };
  }

  const notif = payload.notification || {};
  const data = payload.data || {};
  const title = notif.title || data.title || 'D Hub Reminder';
  const body =
    notif.body ||
    data.body ||
    'Check your upcoming deadlines and daily project activity.';

  const options = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/favicon-32x32.png',
    tag: data.tag || 'dhub-fcm-alert',
    renotify: false,
    data,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.focus();
            client.postMessage({
              type: 'DEVTRACK_NOTIFICATION_CLICK',
              data,
            });
            return;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow('/');
        }
        return undefined;
      })
  );
});
