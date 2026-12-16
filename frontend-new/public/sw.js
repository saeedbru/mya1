self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    return;
  }

  const { title, body, url, icon } = payload;
  const notificationOptions = {
    body: body || '',
    icon: icon || '/logo.svg',
    badge: '/favicon.ico',
    data: { url: url || '/' },
    requireInteraction: true,
  };

  event.waitUntil(self.registration.showNotification(title || 'A1 Platform', notificationOptions));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const url = event.notification.data?.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (new URL(client.url).pathname === url && 'focus' in client) {
          return client.focus();
        }
      }
      return clients.openWindow(url);
    })
  );
});