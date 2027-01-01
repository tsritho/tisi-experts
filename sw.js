// แอประบบผู้เชี่ยวชาญ ISO/IEC สมอ. · ไฟล์นี้ไม่มีข้อมูลหรือรหัสใด ๆ
const VER = '2570.01.01-13', SHELL = 'tisi-shell-' + VER;
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.indexOf('tisi-shell-') === 0 && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// หน้าเว็บ: ใช้ฉบับล่าสุดก่อน เมื่อไม่มีเครือข่ายจึงใช้ฉบับที่เก็บไว้ · ข้อมูลจาก Google ไม่ถูกเก็บ
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.href.indexOf(self.registration.scope) !== 0) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(SHELL).then(x => x.put(key, c))); } return r; }).catch(() => caches.match(key).then(r => r || Response.error())));
});

// สัญญาณ push ไม่มีข้อความ เครื่องเรียกข้อความจากระบบเองด้วยรหัสเครื่อง
self.addEventListener('push', e => e.waitUntil(notify()));
async function notify() {
  const show = (t, o) => self.registration.showNotification(t, Object.assign({ icon: 'icon-192.png', badge: 'badge.png', lang: 'th' }, o));
  let r = null;
  try {
    const c = await (await caches.open('tisi-cfg')).match('cfg'), cfg = c && await c.json();
    if (cfg) { const j = await (await fetch(cfg.url, { method: 'POST', credentials: 'omit', body: JSON.stringify({ fn: 'api_pushPeek', args: [{ id: cfg.id }] }) })).json(); r = j.r || null; }
  } catch (err) { /* แสดงข้อความทั่วไป */ }
  if (r && r.gone) {
    const s = await self.registration.pushManager.getSubscription(); if (s) await s.unsubscribe();
    return show('ปิดการแจ้งเตือนของเครื่องนี้แล้ว', { body: 'เข้าสู่ระบบแล้วเปิดใหม่ได้ในหน้าหลักหรือหน้างานผู้ดูแลระบบ', tag: 'gone' });
  }
  if (!r || !r.list.length) return show('ระบบผู้เชี่ยวชาญ ISO/IEC', { body: 'มีรายการที่ต้องตรวจสอบ โปรดเปิดแอป', tag: 'generic', data: { ref: 'todo' } });
  for (const n of r.list) await show(n.t, { body: n.b, tag: 'n-' + n.ref + '-' + n.t, renotify: true, data: { ref: n.ref || 'set' }, actions: /^[LD]\d/.test(n.ref) ? [{ action: 'open', title: 'เปิดรายการ' }, { action: 'done', title: /^L/.test(n.ref) ? 'ดำเนินการต่อ' : 'ดำเนินการแล้ว' }] : [] });
  if (self.navigator.setAppBadge) try { await self.navigator.setAppBadge(); } catch (err) { /* เครื่องไม่รองรับ */ }
}
// Ballot: เปิดขั้นตอนเสนอ ผอ.กป. ของเรื่องนั้น · คำขอ OSD: "ดำเนินการแล้ว" เปิดแบบบันทึกผลของรายการนั้น เพื่อระบุผลและแนบหลักฐานก่อนบันทึก
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const ref = ((e.notification.data || {}).ref || 'todo') + (e.action === 'done' ? '!' : '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    const c = l.filter(x => x.url.indexOf(self.registration.scope) === 0)[0];
    if (!c) return self.clients.openWindow('./#do=' + encodeURIComponent(ref));
    c.postMessage({ ref });
    return c.focus();
  }));
});
