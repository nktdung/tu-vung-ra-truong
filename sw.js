/* Cho trang mở được khi mất mạng: luôn lấy bản mới trước, không có mạng thì dùng bản đã lưu. */
const TEN='tvrt-v10';
const CO_BAN=['./','index.html','app.js','github.js','tai-khoan.js','firebase-config.js','firebase.js','bai.json','cau.json','hinh.json','mau.json','tap.json','words.json','manifest.webmanifest','icon-192.png'];
self.addEventListener('install',e=>{ self.skipWaiting(); e.waitUntil(caches.open(TEN).then(c=>c.addAll(CO_BAN))); });
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  // tên miền github.io dùng chung với các trang khác, nên chỉ xóa bộ nhớ đệm của trang này
  for(const k of await caches.keys()) if(k.startsWith('tvrt-')&&k!==TEN) await caches.delete(k);
  await self.clients.claim(); })()));
self.addEventListener('fetch',e=>{
  const r=e.request, u=new URL(r.url);
  if(r.method!=='GET') return;
  const font=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(u.origin!==location.origin&&!font) return;
  if(u.pathname.endsWith('.ics')) return;   // để điện thoại tự mở lịch
  e.respondWith((async()=>{
    const c=await caches.open(TEN), old=await c.match(r,{ignoreSearch:!font});
    if(font&&old) return old;
    const net=fetch(r).then(x=>{ if(x.ok||x.type==='opaque') e.waitUntil(c.put(r,x.clone()).catch(()=>{})); return x; });
    if(!old) return net;
    // mạng quá chậm thì sau 4 giây dùng bản đã lưu
    return Promise.race([net.catch(()=>old),new Promise(k=>setTimeout(()=>k(old),4000))]);
  })());
});
