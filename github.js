/* Phần riêng của bản GitHub Pages: mở khi mất mạng, đăng nhập và đồng bộ tiến độ qua Firebase.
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
  if(!u||u.uid!==T.uid){ hetPhien=true; ve(); throw {code:'het'}; }  // phiên hết hạn: app.js chuyển sang lưu trên máy, chờ đăng nhập lại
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
  const nguoi={uid:u.uid,email:u.email||''};
  if(T.uid===u.uid) return doi(nguoi);
  await new Promise(k=>setTimeout(k,500));       // chờ app.js ghi nốt câu vừa trả lời
  const khach=T.uid?null:doc('tvrt.v1'), khoa='tvrt.v1.'+u.uid;
  if(!coHoc(khach)&&!(khach?.set?.ts)) return doi(nguoi);
  const cu=gop(await tai(f,u.uid),doc(khoa));
  const nhan=()=>{ T.dong=true; localStorage.setItem(khoa,JSON.stringify(gop(cu,khach))); localStorage.removeItem('tvrt.v1');
    const e=localStorage.getItem('tvrt.exam'); if(e){ localStorage.setItem('tvrt.exam.'+u.uid,e); localStorage.removeItem('tvrt.exam'); } doi(nguoi); };
  if(!coHoc(khach)||!coHoc(cu)) return nhan();
  const n=Object.keys(khach.w||{}).length;
  man=`<h2>Gộp tiến độ trên máy này?</h2><p>Máy này có ${n} từ đã học khi chưa đăng nhập, còn tài khoản ${esc(nguoi.email)} đã có ${Object.keys(cu.w||{}).length} từ.</p>
    <p class="tkmo">Gộp lại thì từ nào học sau cùng sẽ được giữ. Nếu phần trên máy này là của người khác thì đừng gộp.</p>
    <div class="tkhang"><button type="button" class="btn main" data-tk="gop">Gộp vào tài khoản</button><button type="button" class="btn" data-tk="khonggop">Không gộp</button></div>`;
  chon={gop:nhan,khonggop:()=>doi(nguoi)}; veHop();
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
  T.dong=true; try{ await Promise.all(TEN.map(t=>f.xoa(u.uid,t))); await f.xoaTk(); }catch(e){ T.dong=false; throw e; }
  localStorage.removeItem('tvrt.v1'+duoi); localStorage.removeItem('tvrt.exam'+duoi); doi(null);
}

/* ---------- giao diện: nút trên thanh đầu trang và hộp thoại ---------- */
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const LOI={'auth/invalid-credential':'Email hoặc mật khẩu chưa đúng. Nếu chưa có tài khoản, bấm Tạo tài khoản.','auth/wrong-password':'Mật khẩu chưa đúng.','auth/user-not-found':'Email này chưa có tài khoản. Bấm Tạo tài khoản.',
  'auth/email-already-in-use':'Email này đã có tài khoản. Hãy đăng nhập, hoặc dùng nút Google nếu trước đó bạn vào bằng Google.','auth/weak-password':'Mật khẩu cần ít nhất 6 ký tự.','auth/invalid-email':'Email chưa đúng, bạn xem lại nhé.','auth/missing-password':'Bạn chưa nhập mật khẩu.',
  'auth/too-many-requests':'Bạn thử sai nhiều lần quá. Đợi ít phút rồi thử lại.','auth/network-request-failed':'Không có mạng. Kiểm tra kết nối rồi thử lại.','auth/user-disabled':'Tài khoản này đã bị khóa.',
  'auth/popup-blocked':'Trình duyệt chặn cửa sổ Google. Cho phép cửa sổ bật lên, hoặc đăng nhập bằng email và mật khẩu.','auth/popup-closed-by-user':'','auth/cancelled-popup-request':'',
  'auth/operation-not-supported-in-this-environment':'Trình duyệt này không mở được Google. Hãy dùng email và mật khẩu.','auth/unauthorized-domain':'Địa chỉ trang này chưa được cho phép trong Firebase.','auth/operation-not-allowed':'Cách đăng nhập này chưa được bật trong Firebase.',
  'auth/requires-recent-login':'Để an toàn, bạn đăng xuất, đăng nhập lại rồi xóa tài khoản ngay sau đó.','permission-denied':'Kho tiến độ từ chối truy cập. Quy tắc Firestore chưa được cài đúng.'};
const loiGi=e=>e?.code in LOI?LOI[e.code]:'Chưa làm được. Kiểm tra mạng rồi thử lại.';
const G='<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.300 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.600z"/><path fill="#FBBC05" d="M10.500 28.600c-.5-1.500-.8-3-.8-4.600s.3-3.100.8-4.600l-8-6.200C.900 16.500 0 20.100 0 24s.9 7.500 2.600 10.800l7.900-6.200z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>';
const css=document.createElement('style'); css.textContent=`
.tknut{margin-inline-start:auto;flex:none;min-height:36px;padding:4px 14px;border:1.5px solid var(--ink);border-radius:18px;background:none;color:var(--ink);font:600 14px/1.3 var(--ui);cursor:pointer;white-space:nowrap}
.tknut.co{width:36px;padding:0;border:0;background:var(--ink);color:var(--bg);text-transform:uppercase}.tknut.bao{outline:2px solid var(--red);outline-offset:2px}
.tklink{border:0;background:none;padding:0;color:var(--blue);font:inherit;font-weight:600;text-decoration:underline;cursor:pointer}
.tkhop{width:min(420px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;border:1px solid var(--line);border-radius:14px;padding:24px;background:var(--sheet);color:var(--ink);font-family:var(--ui)}
.tkhop::backdrop{background:#0008}.tkhop h2{font-size:22px;line-height:1.3;margin:0 40px 8px 0}.tkhop p{margin:0 0 14px;line-height:1.5}.tkmo{color:var(--soft);font-size:14px}
.tkhop label{display:block;font-weight:600;font-size:14px;margin:0 0 12px}.tkhop input{display:block;width:100%;min-height:46px;margin-top:4px;padding:8px 12px;border:1.5px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font:400 16px var(--ui)}
.tkhop .btn{width:100%}.tkhang{display:grid;gap:10px}.tkhoac{display:flex;align-items:center;gap:12px;margin:16px 0;color:var(--soft);font-size:14px}.tkhoac::before,.tkhoac::after{content:"";flex:1;height:1px;background:var(--line)}
.tkchan{display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px 16px;margin-top:6px}.tkchan .tklink{min-height:44px;font-size:15px}.tkdong{position:absolute;top:12px;right:12px;width:44px;height:44px;border:0;background:none;color:var(--ink);font-size:24px;cursor:pointer}
.tkbao{padding:10px 12px;border-radius:8px;background:var(--redbg,#ffe9e6);font-size:15px}.tkbao.ok{background:var(--bluebg,#e8ecff)}`;
document.head.append(css);
const nut=document.createElement('button'), hop=document.createElement('dialog'); nut.type='button'; nut.dataset.tk='mo'; hop.className='tkhop'; hop.setAttribute('aria-label','Tài khoản');
let taoMoi=false, bao='', tot=false, ban=false, man='', chon={}, email='', hoiXoa=false;
function ve(){ const co=T.uid; nut.className='tknut'+(co?' co':'')+(hetPhien?' bao':''); nut.textContent=co?(ai.email[0]||'?'):'Đăng nhập'; nut.setAttribute('aria-label',co?'Tài khoản '+ai.email+(hetPhien?', cần đăng nhập lại':''):'Đăng nhập'); }
function veHop(){
  const b=bao?`<p class="tkbao${tot?' ok':''}" role="alert">${esc(bao)}</p>`:'', d=ban?' disabled':'';
  const noi=man||(T.uid&&!hetPhien?`<h2>Tài khoản</h2><p>Đang đăng nhập bằng <b>${esc(ai.email)}</b>. Tiến độ tự đồng bộ, bạn đăng nhập ở máy khác là học tiếp được.</p>${b}
    <div class="tkhang"><button type="button" class="btn main" data-tk="ra"${d}>${ban?'Đang lưu…':'Đăng xuất'}</button></div>
    <div class="tkchan">${hoiXoa?`<p class="tkmo">Xóa hẳn tài khoản và toàn bộ tiến độ học? Không lấy lại được.</p><button type="button" class="tklink" data-tk="xoathat"${d}>Xóa hẳn</button><button type="button" class="tklink" data-tk="thoixoa">Giữ lại</button>`:'<button type="button" class="tklink" data-tk="xoa">Xóa tài khoản</button>'}</div>`
  :`<h2>${taoMoi?'Tạo tài khoản':'Đăng nhập'}</h2><p class="tkmo">Để tiến độ đi theo bạn trên mọi máy. Phần đã học trên máy này được giữ nguyên.</p>${b}
    <button type="button" class="btn" data-tk="google"${d}>${G} Tiếp tục với Google</button><div class="tkhoac">hoặc</div>
    <form data-tkform><label>Email<input name="email" type="email" autocomplete="email" required value="${esc(email)}"></label>
    <label>Mật khẩu${taoMoi?' (ít nhất 6 ký tự)':''}<input name="mk" type="password" minlength="6" autocomplete="${taoMoi?'new-password':'current-password'}" required></label>
    <button class="btn main"${d}>${ban?'Đang vào…':taoMoi?'Tạo tài khoản':'Đăng nhập'}</button></form>
    <div class="tkchan"><button type="button" class="tklink" data-tk="kieu">${taoMoi?'Đã có tài khoản':'Tạo tài khoản'}</button>${taoMoi?'':'<button type="button" class="tklink" data-tk="quen">Quên mật khẩu?</button>'}</div>`);
  hop.innerHTML=(man?'':'<button type="button" class="tkdong" data-tk="dong" aria-label="Đóng">×</button>')+noi;
}
async function chay(viec){ if(ban) return; email=hop.querySelector('[name=email]')?.value.trim()??email; bao=''; tot=false; ban=true; const p=viec(); veHop(); try{ await p; }catch(e){ bao=loiGi(e); } ban=false; if(!T.dong) veHop(); }
let f0=null; // tải sẵn khi mở hộp thoại, để bấm Google là cửa sổ bật lên ngay, không bị chặn
const LAM={
  mo:()=>{ man=''; bao=''; hoiXoa=false; veHop(); if(!hop.open) hop.showModal(); mo().then(f=>f0=f,()=>{}); }, dong:()=>hop.close(),
  kieu:()=>{ email=hop.querySelector('[name=email]').value; taoMoi=!taoMoi; bao=''; veHop(); hop.querySelector('[name=email]').focus(); },
  google:()=>chay(()=>(f0?f0.google():mo().then(f=>f.google())).then(async r=>vaoXong(f0||await mo(),r.user))),
  quen:()=>{ const e=hop.querySelector('[name=email]'); if(!e.value.trim()||!e.checkValidity()){ bao='Nhập email vào ô bên dưới trước, rồi bấm Quên mật khẩu.'; tot=false; email=e.value; veHop(); hop.querySelector('[name=email]').focus(); return; }
    chay(async()=>{ await (await mo()).quen(e.value.trim()); tot=true; bao='Nếu email này có tài khoản, thư đặt lại mật khẩu đã được gửi. Không thấy thì xem mục Thư rác.'; }); },
  ra:()=>chay(dangXuat), xoa:()=>{ hoiXoa=true; veHop(); }, thoixoa:()=>{ hoiXoa=false; veHop(); }, xoathat:()=>chay(xoaTk),
  gop:()=>chon.gop(), khonggop:()=>chon.khonggop()};
document.addEventListener('click',e=>{ const b=e.target.closest('[data-tk]'); if(b&&!b.disabled) LAM[b.dataset.tk]?.(); else if(e.target===hop&&!man) hop.close(); });
hop.addEventListener('cancel',e=>{ if(man) e.preventDefault(); });
hop.addEventListener('submit',e=>{ e.preventDefault(); e.stopPropagation(); const d=new FormData(e.target), m=String(d.get('email')).trim(), k=String(d.get('mk')), moi=taoMoi;
  chay(async()=>{ const f=await mo(), r=await (moi?f.tao(m,k):f.vao(m,k)); await vaoXong(f,r.user); }); });
hop.addEventListener('keydown',e=>e.stopPropagation());
ve(); (document.querySelector('#tai-khoan')||document.querySelector('claude-header')).append(nut); document.body.append(hop);
})();
