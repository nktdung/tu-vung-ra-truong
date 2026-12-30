/* Phần riêng của bản GitHub Pages: mở khi mất mạng, đăng nhập và đồng bộ tiến độ qua Firebase.
   Hộp thoại tài khoản và bảng xếp hạng nằm ở tai-khoan.js.
   Chạy trước app.js. app.js luôn lưu trong trình duyệt trước; ở đây chỉ cho nó một kho để đồng bộ. */
(()=>{
if('serviceWorker' in navigator&&!window.claude) addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
navigator.storage?.persist?.().catch(()=>{});
const CFG=window.TVRT_FB; if(!CFG||window.claude) return;

const doc=(k)=>{ try{ return JSON.parse(localStorage.getItem(k)||'null'); }catch{ return null; } };
const ai=doc('tvrt.ai');                         // {uid,email} của người đang đăng nhập trên máy này
const duoi=ai?'.'+ai.uid:'';                     // mỗi tài khoản một khóa riêng trong trình duyệt
const T=window.TVRT={uid:ai?.uid||null,duoi,dong:false,cham:6000};
const TEN=['words','paras','state'];
let fb=null; const mo=()=>fb??=import('./firebase.js').then(m=>m.mo(CFG)).catch(e=>{ fb=null; throw e; });
const nghi=ms=>new Promise(k=>{ const t=setTimeout(x,ms); function x(){ clearTimeout(t); removeEventListener('online',x); k(); } addEventListener('online',x); });

/* ---------- đổi dạng dữ liệu: mỗi mục là một chuỗi để Firestore khỏi lập chỉ mục từng con số ---------- */
const goi=d=>d.items?{...d,items:Object.fromEntries(Object.entries(d.items).map(([i,a])=>[i,a.join(',')]))}:d;
const moRa=d=>d&&d.items?{...d,items:Object.fromEntries(Object.entries(d.items).filter(x=>typeof x[1]==='string').map(([i,s])=>[i,s.split(',').map(Number)]).filter(x=>x[1].length>=7&&x[1].every(isFinite)))}:d;

/* ---------- kho cho app.js: doc(...).onSnapshot / set / update ---------- */
let hetPhien=false;
T.db=async()=>{
  let f; for(;;){ try{ f=await mo(); break; }catch{ await nghi(20000); } }
  const u=await f.san();
  if(!u||u.uid!==T.uid){ T.hetPhien=hetPhien=true; T.ve?.(); throw {code:'het'}; }  // phiên hết hạn: app.js chuyển sang lưu trên máy, chờ đăng nhập lại
  T.sanSang?.(f,u);
  const ben=async viec=>{ for(;;){ try{ return await viec(); }catch(e){ if(e&&(e.code==='permission-denied'||e.code==='invalid-argument')) throw e; await nghi(20000); } } };
  return {doc:duong=>{ const ten=duong.split('/').pop(), ghi=d=>ben(()=>f.ghi(T.uid,ten,goi(d)));
    return {set:ghi,update:ghi,onSnapshot(co,loi){
      let luc=0, ban=false;
      const lay=async()=>{ if(ban||T.dong) return; ban=true; try{ const s=await ben(()=>f.doc(T.uid,ten)); luc=Date.now(); co({exists:s.exists(),data:()=>moRa(s.data()),metadata:{}}); }catch(e){ loi?.(e); } ban=false; };
      lay(); document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&Date.now()-luc>30000) lay(); });
    }}; }};
};
T.note=s=>!T.uid?'Tiến độ đang lưu trên máy này. <button type="button" class="tklink" data-tk="mo">Đăng nhập</button> để học tiếp được trên máy khác.'
  :hetPhien?'Phiên đăng nhập đã hết. Kết quả vẫn giữ trên máy này. <button type="button" class="tklink" data-tk="mo">Đăng nhập lại</button> để đồng bộ tiếp.'
  :s==='on'?'Tiến độ được đồng bộ với tài khoản của bạn. Đăng nhập trên máy khác là học tiếp được.'
  :s==='off'?'Chưa đồng bộ được. Kết quả đang giữ trên máy này; tải lại trang để thử lại.'
  :s==='wait'?'Đang tải tiến độ từ tài khoản của bạn.':'Đang mất kết nối. Bạn cứ học, kết quả giữ trên máy này và tự gửi lên khi có mạng.';

/* ---------- gộp hai bản tiến độ: mục nào học sau thì giữ ---------- */
const coHoc=p=>!!p&&(Object.keys(p.w||{}).length>0||Object.keys(p.c||{}).length>0);
function gop(a,b){
  const r={...a}; if(!b) return r;
  for(const k of ['w','c']){ r[k]={...a?.[k]}; for(const [i,x] of Object.entries(b[k]||{})) if(!r[k][i]||x[6]>r[k][i][6]) r[k][i]=x; }
  r.set=(b.set?.ts||0)>(a?.set?.ts||0)?b.set:a?.set||b.set||{};
  r.days={...a?.days}; for(const [i,x] of Object.entries(b.days||{})) r.days[i]=x.map((n,j)=>Math.max(n,r.days[i]?.[j]||0));
  r.exams={...a?.exams}; for(const [i,x] of Object.entries(b.exams||{})) if(!r.exams[i]||x.ts>r.exams[i].ts) r.exams[i]=x;
  return r;
}
async function tai(f,uid){ const [w,c,s]=await Promise.all(TEN.map(t=>f.doc(uid,t).then(x=>moRa(x.data())||{}))); return {w:w.items||{},c:c.items||{},set:s.set||{},days:s.days||{},exams:s.exams||{}}; }
async function day(f,uid,p){ // chỉ gửi phần đã có, không ghi đè cài đặt bằng bản chưa chỉnh
  const viec=[]; if(Object.keys(p.w||{}).length) viec.push(f.ghi(uid,'words',goi({items:p.w}))); if(Object.keys(p.c||{}).length) viec.push(f.ghi(uid,'paras',goi({items:p.c})));
  const s={}; if(p.set?.ts) s.set=p.set; if(Object.keys(p.days||{}).length) s.days=p.days; if(Object.keys(p.exams||{}).length) s.exams=p.exams; if(Object.keys(s).length) viec.push(f.ghi(uid,'state',s));
  await Promise.all(viec);
}
/* đổi người dùng thì mở lại trang; khóa việc ghi để trang cũ không ghi nhầm sang khóa của người khác */
function doi(nguoi){ T.dong=true; nguoi?localStorage.setItem('tvrt.ai',JSON.stringify(nguoi)):localStorage.removeItem('tvrt.ai'); location.reload(); }
addEventListener('storage',e=>{ if(e.key==='tvrt.ai'&&e.newValue!==e.oldValue){ T.dong=true; location.reload(); } });

async function vaoXong(f,u){
  const nguoi={uid:u.uid,email:u.email||'',ten:u.displayName||'',anh:u.photoURL||''};
  if(T.uid===u.uid) return doi(nguoi);
  await new Promise(k=>setTimeout(k,500));       // chờ app.js ghi nốt câu vừa trả lời
  const khach=T.uid?null:doc('tvrt.v1'), khoa='tvrt.v1.'+u.uid;
  if(!coHoc(khach)&&!(khach?.set?.ts)) return doi(nguoi);
  const cu=gop(await tai(f,u.uid),doc(khoa));
  const nhan=()=>{ T.dong=true; localStorage.setItem(khoa,JSON.stringify(gop(cu,khach))); localStorage.removeItem('tvrt.v1');
    const e=localStorage.getItem('tvrt.exam'); if(e){ localStorage.setItem('tvrt.exam.'+u.uid,e); localStorage.removeItem('tvrt.exam'); } doi(nguoi); };
  if(!coHoc(khach)||!coHoc(cu)) return nhan();
  T.hoiGop({may:Object.keys(khach.w||{}).length,tk:Object.keys(cu.w||{}).length,email:nguoi.email},nhan,()=>doi(nguoi));
}
async function dangXuat(){
  const f=await mo(), k='tvrt.v1'+duoi; await new Promise(r=>setTimeout(r,500));
  let gui=false; const u=await f.san();
  if(u&&u.uid===T.uid) try{ await Promise.race([(async()=>{ const p=doc(k); if(p) await day(f,T.uid,gop(await tai(f,T.uid),p)); })(),new Promise((_,x)=>setTimeout(x,8000))]); gui=true; }catch{}
  T.dong=true; if(gui){ localStorage.removeItem(k); localStorage.removeItem('tvrt.exam'+duoi); }  // chưa gửi được thì vẫn giữ bản trên máy
  await f.ra().catch(()=>{}); doi(null);
}
async function xoaTk(){
  const f=await mo(), u=await f.san(); if(!u) throw {code:'het'};
  if(Date.now()-Date.parse(u.metadata.lastSignInTime)>240000) throw {code:'auth/requires-recent-login'};
  T.dong=true; try{ await T.roiHet?.(f,u.uid); await Promise.all([...TEN,'nhom'].map(t=>f.xoa(u.uid,t))); await f.xoaTk(); }catch(e){ T.dong=false; throw e; }
  localStorage.removeItem('tvrt.v1'+duoi); localStorage.removeItem('tvrt.exam'+duoi); doi(null);
}
Object.assign(T,{ai,mo,doc,khoa:'tvrt.v1'+duoi,vaoXong,dangXuat,xoaTk});
})();
