/* Notificaciones de Carga (se carga dentro del service worker).
   Si la app está a la vista no se enseña: ya suena el pitido del descanso. */
self.addEventListener('push', (evento) => {
  let datos = {};
  try { datos = evento.data ? evento.data.json() : {}; } catch (e) { datos = {}; }
  evento.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (ventanas.some((v) => v.visibilityState === 'visible')) return;
    // Que no se acumulen: el aviso nuevo sustituye a los anteriores
    (await self.registration.getNotifications()).forEach((n) => n.close());
    await self.registration.showNotification(datos.titulo || 'Carga', {
      body: datos.texto || '',
      tag: datos.etiqueta || 'carga',
      renotify: true,
      icon: 'icono-192.png',
      badge: 'icono-192.png',
      data: { url: './#/entreno' },
    });
  })());
});

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  evento.waitUntil((async () => {
    // Al tocar una se quitan todas las de Carga
    (await self.registration.getNotifications()).forEach((n) => n.close());
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const v of ventanas) { if ('focus' in v) { await v.focus(); return; } }
    await self.clients.openWindow((evento.notification.data && evento.notification.data.url) || './');
  })());
});
