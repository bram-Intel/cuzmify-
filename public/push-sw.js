/* public/push-sw.js - Cuzmify Browser Web Push Service Worker */

self.addEventListener('push', (event) => {
  if (!event.data) {
    event.waitUntil(
      self.registration.showNotification('Cuzmify Studio', {
        body: 'You have a new update in your workspace.',
        icon: '/cuzmify-meta-icon-1024.png',
        badge: '/cuzmify-meta-icon-1024.png',
      })
    );
    return;
  }

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    try {
      payload = JSON.parse(event.data.text());
    } catch {
      payload = {
        title: 'Cuzmify Studio',
        message: event.data.text(),
      };
    }
  }

  const data = payload.data || payload;
  const title = data.title || payload.title || 'Cuzmify Studio';
  const body =
    data.message ||
    data.body ||
    payload.message ||
    payload.body ||
    'You have a new notification.';

  const image =
    data.image ||
    data.imageUrl ||
    payload.image ||
    payload.imageUrl ||
    undefined;

  const url =
    data.actionUrl ||
    data.url ||
    payload.actionUrl ||
    payload.url ||
    '/dashboard';

  const options = {
    body,
    icon: '/cuzmify-meta-icon-1024.png',
    badge: '/cuzmify-meta-icon-1024.png',
    tag: data.tag || payload.tag || 'cuzmify-notification',
    requireInteraction: Boolean(data.requireInteraction),
    renotify: Boolean(data.renotify),
    data: { url },
  };

  if (image) {
    options.image = image;
  }

  event.waitUntil(
    self.registration.showNotification(title, options).catch((err) => {
      console.error('[Cuzmify SW] showNotification failed:', err);
      return self.registration.showNotification('Cuzmify Studio', {
        body: 'New update available',
        icon: '/cuzmify-meta-icon-1024.png',
      });
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/dashboard';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          if (targetUrl && 'navigate' in client) {
            client.navigate(targetUrl).catch(() => {});
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
