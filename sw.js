// يحفظ الصفحة وخطوطها مسبقاً، ويحفظ كل صوت يُسمع (التلاوة والشرح) حتى يعمل التطبيق بلا إنترنت.
// غيّر VERSION بعد أي تحديث للصفحة حتى يأخذ الأهل النسخة الجديدة.
const VERSION = 'juz-202612110102';
const CORE = [
  "./",
  "manifest.json",
  "icon-192.png",
  "icon-512.png",
  "fonts/Amiri-400-arabic.woff2",
  "fonts/Amiri-400-latin.woff2",
  "fonts/Amiri-700-arabic.woff2",
  "fonts/Amiri-700-latin.woff2",
  "fonts/Hafs-400-arabic.woff2",
  "fonts/Tajawal-400-arabic.woff2",
  "fonts/Tajawal-400-latin.woff2",
  "fonts/Tajawal-500-arabic.woff2",
  "fonts/Tajawal-500-latin.woff2",
  "fonts/Tajawal-700-arabic.woff2",
  "fonts/Tajawal-700-latin.woff2",
  "fonts/Tajawal-800-arabic.woff2",
  "fonts/Tajawal-800-latin.woff2",
  "fonts/Tajawal-900-arabic.woff2",
  "fonts/Tajawal-900-latin.woff2"
];

// مشغّل الصوت يطلب أجزاء (Range)، فنقتطع الجزء من الملف المحفوظ
async function rangeOf(res, range) {
  if (!range || !res.ok) return res;
  const buf = await res.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  const size = buf.byteLength;
  let start = m && m[1] ? +m[1] : 0;
  let end = m && m[2] ? +m[2] : size - 1;
  if (m && !m[1] && m[2]) { start = size - +m[2]; end = size - 1; }
  end = Math.min(end, size - 1);
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes'
    }
  });
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'mulk-audio-2').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // الصوت: من الذاكرة أولاً، وإلا نجلب الملف كاملاً (بلا Range) ونحفظه، ثم نردّ بالجزء المطلوب
  if (url.pathname.endsWith('.mp3')) {
    e.respondWith(caches.open('mulk-audio-2').then(async c => {
      let res = await c.match(req.url, { ignoreSearch: true });
      if (!res) {
        try {
          res = await fetch(req.url, { mode: 'cors' });
          if (res.ok) await c.put(req.url, res.clone());
        } catch (err) {
          return fetch(req);
        }
      }
      return rangeOf(res, req.headers.get('range'));
    }));
    return;
  }

  // الصفحة وملفاتها: الشبكة أولاً (لأخذ التحديثات)، وعند الانقطاع من الذاكرة
  if (url.origin === location.origin) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) caches.open(VERSION).then(c => c.put(req, res.clone()));
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })));
  }
});
