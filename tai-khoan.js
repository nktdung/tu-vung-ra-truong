/* Nút tài khoản, hộp thoại đăng nhập, hồ sơ và bảng xếp hạng theo nhóm. Chạy sau github.js, trước app.js. */
(()=>{
const T=window.TVRT; if(!T) return;
const ai=T.ai, uid=T.uid;
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const so=(x,max=1e6)=>typeof x==='number'&&isFinite(x)?Math.max(0,Math.min(max,Math.round(x))):0;

/* ---------- hồ sơ: tên và hình ---------- */
const HINH=['🦊','🐼','🐯','🐸','🐰','🐧','🦉','🐨','🐙','🦁','🐳','🌻'];
const GG=/^https:\/\/lh3\.googleusercontent\.com\//;
const anhDung=a=>typeof a==='string'&&a.length<=400&&(GG.test(a)||/^e:.{1,16}$/u.test(a))?a:'';
let ten=ai?.ten||'', anh=anhDung(ai?.anh), anhGG='', matKhau=false;
const MAU=[['#ffd93b','#10241d'],['#ff9f88','#2c0c03'],['#9fe3c6','#072219'],['#a9d4ff','#0b2340'],['#e3c4ff','#2b1145'],['#ffc98a','#3a1d00']];
function hinh(a,t,lop=''){ // chữ cái nằm dưới, nên ảnh hỏng thì vẫn còn chữ
  a=anhDung(a); let h=0; for(const c of String(t)) h=(h*31+c.codePointAt(0))>>>0; const [n,c]=MAU[h%MAU.length];
  return `<span class="tkav ${lop}" style="background:${n};color:${c}" aria-hidden="true">${a.startsWith('e:')?`<i>${esc(a.slice(2))}</i>`:esc([...String(t).trim()][0]||'?')+(a?`<img src="${esc(a)}" alt="" referrerpolicy="no-referrer">`:'')}</span>`; }
document.addEventListener('error',e=>{ if(e.target.matches?.('.tkav img')) e.target.remove(); },true);
const tenHien=()=>ten||(ai?ai.email.split('@')[0]:'');
function nho(){ if(ai){ ai.ten=ten; ai.anh=anh; try{ localStorage.setItem('tvrt.ai',JSON.stringify(ai)); }catch{} } }

/* ---------- số liệu học, đọc từ bản lưu trên máy ---------- */
const khoaNgay=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const lui=n=>{ const d=new Date(); d.setDate(d.getDate()-n); return khoaNgay(d); };
const dauTuan=()=>lui((new Date().getDay()+6)%7);
function hocDuoc(){
  const p=T.doc(T.khoa)||{}, days=p.days||{}, ngay={}; let tong=0, chuoi=0;
  for(const d in days) tong+=so(days[d]?.[2],1e5);
  for(let i=0;i<31;i++){ const n=so(days[lui(i)]?.[2],1e5); if(n) ngay[lui(i)]=n; }
  for(let i=days[lui(0)]?.[1]>0?0:1;days[lui(i)]?.[1]>0&&i<5000;i++) chuoi++;
  return {ngay,tong:Math.min(tong,1e6),chuoi,thuoc:Object.values(p.w||{}).filter(r=>r?.[0]>=4).length,dang:Object.values(p.w||{}).filter(r=>r?.[0]>0&&r[0]<4).length};
}
const dong=()=>{ const {ngay,tong,chuoi}=hocDuoc(); return {ten:tenHien().slice(0,30)||'Bạn học',anh,ngay,tong,chuoi}; };

/* ---------- nhóm ---------- */
let F=null, ds=[], nhomTen={}, bang={}, dang='', ky='tuan', daGui='', chuaBat=false;   // chuaBat: quy tắc mới chưa được Publish
const boNho=(k,v)=>{ try{ if(v===undefined) return JSON.parse(sessionStorage.getItem(k)||'null'); v===null?sessionStorage.removeItem(k):sessionStorage.setItem(k,JSON.stringify(v)); }catch{ return null; } };
const maDung=m=>/^[A-Z0-9]{8}$/.test(m);
const linkMoi=m=>location.origin+location.pathname+'?nhom='+m;
{ const q=new URLSearchParams(location.search), m=(q.get('nhom')||'').toUpperCase(); if(q.has('nhom')){ if(maDung(m)) boNho('tvrt.moi',m); q.delete('nhom'); history.replaceState(null,'',location.pathname+(q.size?'?'+q:'')+location.hash); } }
T.sanSang=async(f,u)=>{
  F=f; const doc=()=>{ matKhau=u.providerData.some(x=>x.providerId==='password'); anhGG=anhDung(u.providerData.find(x=>x.providerId==='google.com')?.photoURL); ten=u.displayName||''; anh=anhDung(u.photoURL); nho(); ve(); if(hop.open&&man==='tk'&&!ban) veHop(); };
  doc(); f.moiLai().then(doc,()=>{});
  try{ const s=await f.doc(uid,'nhom'); ds=(s.exists()&&Array.isArray(s.data().ds)?s.data().ds:[]).filter(maDung); }catch{ return; }
  if(!ds.length) await f.xemNhom('AAAAAAAA').catch(e=>{ if(e?.code==='permission-denied') chuaBat=true; });   // hỏi thử xem quy tắc đã bật chưa
  dang=ds.includes(dang)?dang:ds[0]||''; veThe(); if(chuaBat) document.querySelector('#xep-hang')?.replaceChildren(); if(hop.open&&!ban&&['tk','hang'].includes(man)) mo_(man);
  gui(); setInterval(()=>{ if(!document.hidden) gui(); },60000);
};
async function gui(){ // đưa điểm của mình lên các nhóm, chỉ khi có thay đổi
  if(!F||!ds.length||T.dong||T.hetPhien) return; const d=dong(), k=JSON.stringify([d,ds]); if(k===daGui) return; daGui=k;
  await Promise.all(ds.map(m=>F.diem(m,uid,d).catch(e=>{ if(e?.code!=='not-found'&&e?.code!=='permission-denied') daGui=''; })));
}
document.addEventListener('visibilitychange',()=>{ if(document.hidden) gui(); });
async function layBang(m,moi){
  const c=bang[m]||boNho('tvrt.bang.'+m); if(c&&!moi&&Date.now()-c.luc<120000){ bang[m]=c; nhomTen[m]=c.nhom; return; }
  await gui();
  try{ const [n,ng]=await Promise.all([F.xemNhom(m),F.bang(m)]); if(!n) throw {code:'permission-denied'};
    bang[m]={luc:Date.now(),nhom:{ten:String(n.ten),chu:n.chu},ng:ng.map(x=>({uid:x.uid,ten:String(x.ten||'').slice(0,30),anh:anhDung(x.anh),ngay:x.ngay&&typeof x.ngay==='object'?x.ngay:{},tong:so(x.tong),chuoi:so(x.chuoi,5000)}))}; nhomTen[m]=bang[m].nhom; boNho('tvrt.bang.'+m,bang[m]);
  }catch(e){
    if(e?.code!=='permission-denied') throw e;
    let n; try{ n=await F.xemNhom(m); }catch(x){ if(x?.code==='permission-denied'){ chuaBat=true; } throw x; }
    ds=ds.filter(x=>x!==m); dang=ds[0]||''; boNho('tvrt.bang.'+m,null); F.quenNhom(m,uid).catch(()=>{}); veThe();   // nhóm đã xóa, hoặc mình không còn trong nhóm
    throw {code:n?'ngoai-nhom':'nhom-xoa'};
  }
}
function xep(m){
  const toi=dong(), tu=ky==='tuan'?dauTuan():lui(29);
  const l=(bang[m]?.ng||[]).map(x=>{ const y=x.uid===uid?{...x,...toi}:x, ks=Object.keys(y.ngay).filter(k=>k>=tu&&k<=lui(-1)&&so(y.ngay[k],1e5)>0);
    return {...y,toi:x.uid===uid,diem:ky==='het'?y.tong:ks.reduce((n,k)=>n+so(y.ngay[k],1e5),0),buoi:ks.length}; }).sort((a,b)=>b.diem-a.diem||b.buoi-a.buoi||a.ten.localeCompare(b.ten,'vi'));
  l.forEach((x,i)=>x.hang=i&&x.diem===l[i-1].diem&&x.buoi===l[i-1].buoi?l[i-1].hang:i+1); return l;
}
T.roiHet=async(f,u)=>{ for(const m of ds) await f.boNguoi(m,u); };

/* ---------- câu chữ báo lỗi ---------- */
const LOI={'auth/invalid-credential':'Email hoặc mật khẩu chưa đúng. Nếu chưa có tài khoản, bấm Tạo tài khoản.','auth/wrong-password':'Mật khẩu chưa đúng.','auth/user-not-found':'Email này chưa có tài khoản. Bấm Tạo tài khoản.',
  'auth/email-already-in-use':'Email này đã có tài khoản. Hãy đăng nhập, hoặc dùng nút Google nếu trước đó bạn vào bằng Google.','auth/weak-password':'Mật khẩu cần ít nhất 6 ký tự.','auth/invalid-email':'Email chưa đúng, bạn xem lại nhé.','auth/missing-password':'Bạn chưa nhập mật khẩu.',
  'auth/too-many-requests':'Bạn thử sai nhiều lần quá. Đợi ít phút rồi thử lại.','auth/network-request-failed':'Không có mạng. Kiểm tra kết nối rồi thử lại.','auth/user-disabled':'Tài khoản này đã bị khóa.',
  'auth/popup-blocked':'Trình duyệt chặn cửa sổ Google. Cho phép cửa sổ bật lên, hoặc đăng nhập bằng email và mật khẩu.','auth/popup-closed-by-user':'','auth/cancelled-popup-request':'',
  'auth/operation-not-supported-in-this-environment':'Trình duyệt này không mở được Google. Hãy dùng email và mật khẩu.','auth/unauthorized-domain':'Địa chỉ trang này chưa được cho phép trong Firebase.','auth/operation-not-allowed':'Cách đăng nhập này chưa được bật trong Firebase.',
  'auth/requires-recent-login':'Để an toàn, bạn đăng xuất, đăng nhập lại rồi xóa tài khoản ngay sau đó.','permission-denied':'Kho dữ liệu từ chối. Phần này chưa được bật đúng trong Firebase.',
  'nhom-xoa':'Nhóm này không còn nữa.','ngoai-nhom':'Bạn không còn trong nhóm này.','ma-sai':'Không có nhóm nào dùng mã này. Kiểm tra lại mã hoặc xin link mời mới.','thieu-ten':'Nhập tên bạn muốn hiện trong nhóm.','thieu-nhom':'Đặt tên cho nhóm trước đã.','nhieu-nhom':'Bạn đang ở 20 nhóm rồi. Rời bớt một nhóm trước.','ma-dang':'Mã nhóm gồm 8 chữ và số, ví dụ K7MA2P9X.'};
const loiGi=e=>e?.code in LOI?LOI[e.code]:'Chưa làm được. Kiểm tra mạng rồi thử lại.';

/* ---------- hình vẽ và kiểu dáng ---------- */
const G='<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.300 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.600z"/><path fill="#FBBC05" d="M10.500 28.600c-.5-1.500-.8-3-.8-4.600s.3-3.100.8-4.600l-8-6.200C.900 16.500 0 20.100 0 24s.9 7.500 2.600 10.800l7.900-6.200z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>';
const CUP='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 15v4M8 20h8"/></svg>';
const css=document.createElement('style'); css.textContent=`
#tai-khoan{gap:8px}.tknut,.tkcup{flex:none;min-height:36px;cursor:pointer;font:600 14px/1.3 var(--ui)}
.tknut{padding:4px 14px;border:1.5px solid var(--ink);border-radius:18px;background:none;color:var(--ink);white-space:nowrap}
.tknut.co,.tkcup{width:36px;height:36px;padding:0;border:0;border-radius:50%;background:none;position:relative}.tkcup{display:grid;place-items:center;color:var(--ink);background:var(--tint)}
.tknut.co::after,.tkcup::after{content:"";position:absolute;inset:-4px}.tknut.bao{outline:2px solid var(--red);outline-offset:2px}
.tkav{position:relative;display:inline-grid;place-items:center;flex:none;width:36px;height:36px;border-radius:50%;overflow:hidden;font:700 16px/1 var(--ui);text-transform:uppercase}.tkav img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.tkav i{font-style:normal;font-size:1.25em}
.tkav.to{width:72px;height:72px;font-size:30px}.tkav.vua{width:52px;height:52px;font-size:22px}
.tklink{border:0;background:none;padding:0;color:var(--blue);font:inherit;font-weight:600;text-decoration:underline;cursor:pointer}
.tkhop{width:min(460px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;border:1px solid var(--line);border-radius:22px;padding:24px;background:var(--sheet);color:var(--ink);font-family:var(--ui)}
.tkhop::backdrop{background:#0008}.tkhop h2{font-size:22px;line-height:1.3;margin:0 44px 8px 0}.tkhop h3{font-size:16px;line-height:1.4;margin:0}.tkhop p{margin:0 0 14px;line-height:1.5}.tkmo{color:var(--soft);font-size:14px}
.tkhop label.o{display:block;font-weight:600;font-size:14px;margin:0 0 12px}.tkhop input[type=text],.tkhop input[type=email],.tkhop input[type=password]{display:block;width:100%;min-height:48px;margin-top:4px;padding:8px 14px;border:1.5px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);font:400 16px var(--ui)}
.tkhop .btn{width:100%}.tkhang{display:grid;gap:10px}.tkdoi{display:grid;grid-template-columns:1fr 1fr;gap:10px}.tkdoi .btn{padding-inline:8px;font-size:15px}.tkhoac{display:flex;align-items:center;gap:12px;margin:16px 0;color:var(--soft);font-size:14px}.tkhoac::before,.tkhoac::after{content:"";flex:1;height:1px;background:var(--line)}
.tkchan{display:flex;justify-content:space-between;flex-wrap:wrap;gap:0 16px;margin-top:8px}.tkchan .tklink{min-height:44px;font-size:15px}.tkchan .xoa{color:var(--red)}
.tkdong,.tkve{position:absolute;top:14px;width:44px;height:44px;border:0;border-radius:50%;background:none;color:var(--ink);font-size:24px;line-height:1;cursor:pointer}.tkdong{right:14px}.tkve{left:12px}.tkve~h2{margin-left:40px}.tkdong:hover,.tkve:hover{background:var(--tint)}
.tkbao{padding:10px 12px;border-radius:12px;background:var(--redbg);font-size:15px}.tkbao.ok{background:var(--bluebg)}
.tkai{display:flex;align-items:center;gap:16px;margin:0 44px 18px 0}.tkai b{display:block;font-size:20px;line-height:1.3;overflow-wrap:anywhere}.tkai small{display:block;color:var(--soft);font-size:14px;overflow-wrap:anywhere}.tkai .tklink{min-height:32px;font-size:14px}
.tkso{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 18px}.tkso div{background:var(--tint);border-radius:14px;padding:12px 6px;text-align:center}.tkso b{display:block;font-size:24px;line-height:1.2;font-variant-numeric:tabular-nums}.tkso span{font-size:13px;color:var(--soft)}
.tkmuc{border-top:1px solid var(--line);padding:16px 0}.tkmuc>h3{margin-bottom:10px}
.tknhom{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:8px 14px;margin-bottom:8px;border:1.5px solid var(--line);border-radius:14px;background:none;color:var(--ink);font:600 15px/1.3 var(--ui);text-align:left;cursor:pointer}.tknhom:hover{background:var(--tint)}.tknhom span{flex:1;overflow-wrap:anywhere}
.tkky{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;margin:0 0 16px;border-radius:14px;background:var(--tint)}.tkky button{min-height:40px;border:0;border-radius:10px;background:none;color:var(--soft);font:600 14px var(--ui);cursor:pointer}.tkky [aria-pressed=true]{background:var(--sheet);color:var(--ink);box-shadow:0 1px 3px #0003}
.tkbuc{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;align-items:end;margin:0 0 14px;text-align:center}.tkbuc>div{display:grid;justify-items:center;gap:4px}.tkbuc b{font-size:14px;line-height:1.3;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tkbuc .bac{width:100%;border-radius:12px 12px 0 0;background:var(--tint);display:grid;align-content:center;font-weight:700;line-height:1.2}.tkbuc .bac small{font-weight:500;font-size:12px}.tkbuc .n1 .bac{height:92px;background:var(--hl);color:#10241d;font-size:24px}.tkbuc .n2 .bac{height:68px;font-size:20px}.tkbuc .n3 .bac{height:56px;font-size:18px}
.tkbang{list-style:none;margin:0 0 14px;padding:0}.tkbang li{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 10px;border-radius:14px}.tkbang li.toi{background:var(--bluebg)}.tkbang .h{width:24px;text-align:center;font-weight:700;font-variant-numeric:tabular-nums}.tkbang .t{flex:1}.tkbang .t b{display:block;font-size:15px;line-height:1.3;overflow-wrap:anywhere}.tkbang small{color:var(--soft);font-size:13px}.tkbang .d{font-weight:700;font-variant-numeric:tabular-nums;text-align:right}.tkbang .bo{border:0;background:none;color:var(--red);min-width:40px;min-height:40px;font:600 13px var(--ui);cursor:pointer}
.tkma{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;margin:0 0 10px;border:1.5px dashed var(--line);border-radius:14px;font-size:14px}.tkma b{font-size:18px;letter-spacing:.08em}
.tkhinh{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:8px;margin:6px 0 16px;padding:0;border:0}.tkhinh label{position:relative;display:grid;place-items:center;min-height:56px;border-radius:14px;cursor:pointer}.tkhinh input{position:absolute;opacity:0}.tkhinh label:has(:checked){background:var(--bluebg);outline:2px solid var(--blue)}.tkhinh label:has(:focus-visible){outline:3px solid var(--blue);outline-offset:2px}
.tkthe{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.tkthe h2{flex:1 1 200px;margin:0}.tkthe ol{flex:1 1 100%;margin-bottom:0}.tkthe p{flex:1 1 240px;margin:0}`;
document.head.append(css);

/* ---------- nút trên thanh đầu trang và thẻ ở tab Hôm nay ---------- */
const nut=document.createElement('button'), cup=document.createElement('button'), hop=document.createElement('dialog');
nut.type=cup.type='button'; nut.dataset.tk='mo'; cup.dataset.tk='cup'; cup.className='tkcup'; cup.innerHTML=CUP; cup.setAttribute('aria-label','Bảng xếp hạng'); cup.title='Bảng xếp hạng'; hop.className='tkhop';
function ve(){ nut.className='tknut'+(uid?' co':'')+(T.hetPhien?' bao':''); uid?nut.innerHTML=hinh(anh,tenHien()):nut.textContent='Đăng nhập'; nut.setAttribute('aria-label',uid?'Tài khoản '+tenHien()+(T.hetPhien?', cần đăng nhập lại':''):'Đăng nhập'); }
T.ve=ve;
const hangLi=(x,chu)=>`<li${x.toi?' class="toi"':''}><span class="h">${x.hang}</span>${hinh(x.anh,x.ten)}<span class="t"><b>${esc(x.ten)}${x.toi?' (bạn)':''}</b><small>${ky==='het'?(x.chuoi>1?`Học ${x.chuoi} ngày liền`:''):x.buoi?`Học ${x.buoi} ngày${x.chuoi>1?`, ${x.chuoi} ngày liền`:''}`:'Chưa học'}</small></span><span class="d">${x.diem}<small> câu</small></span>${chu&&!x.toi?`<button type="button" class="bo" data-tk="bo" data-u="${esc(x.uid)}" aria-label="Mời ${esc(x.ten)} ra khỏi nhóm">${hoi==='bo'+x.uid?'Chắc?':'Bỏ'}</button>`:''}</li>`;
let veThe_=0;
function veThe(){ // thẻ nhỏ ở tab Hôm nay; app.js vẽ lại trang thì điền lại
  const o=document.querySelector('#xep-hang'); if(!o||chuaBat) return; const m=dang; let h='';
  if(m&&bang[m]){ const k=ky; ky='tuan'; const l=xep(m), t=l.find(x=>x.toi), top=l.slice(0,3); if(t&&!top.includes(t)) top.push(t); h=`<section class="card tkthe"><h2>Ai chăm nhất tuần này</h2><button type="button" class="btn small" data-tk="cup">Xem cả nhóm</button><ol class="tkbang">${top.map(x=>hangLi(x)).join('')}</ol></section>`; ky=k; }
  else if(!m) h=`<section class="card tkthe"><h2>Thi đua cùng bạn bè</h2><p class="tkmo">Lập nhóm rồi gửi link mời, ai làm đúng nhiều câu nhất tuần sẽ đứng đầu bảng.</p><button type="button" class="btn small" data-tk="cup">Lập nhóm</button></section>`;
  else if(F&&Date.now()-veThe_>30000){ veThe_=Date.now(); layBang(m).then(veThe,()=>{}); }
  if(o.dataset.h!==h){ o.dataset.h=h; o.innerHTML=h; }
}

/* ---------- hộp thoại ---------- */
let man='tk', bao='', tot=false, ban=false, taoMoi=false, email='', hoi='', gopTin=null, moi=null, sau='';
const manVao=()=>`<h2>${taoMoi?'Tạo tài khoản':'Đăng nhập'}</h2><p class="tkmo">${boNho('tvrt.moi')?'Bạn được mời vào một nhóm học. Đăng nhập xong là vào nhóm.':sau==='hang'?'Đăng nhập để lập nhóm và xem bảng xếp hạng.':'Để tiến độ đi theo bạn trên mọi máy.'} Phần đã học trên máy này được giữ nguyên.</p>${BAO()}
  <button type="button" class="btn" data-tk="google"${D()}>${G} Tiếp tục với Google</button><div class="tkhoac">hoặc</div>
  <form data-f="vao"><label class="o">Email<input name="email" type="email" autocomplete="email" required value="${esc(email)}"></label>
  <label class="o">Mật khẩu${taoMoi?' (ít nhất 6 ký tự)':''}<input name="mk" type="password" minlength="6" autocomplete="${taoMoi?'new-password':'current-password'}" required></label>
  <button class="btn main"${D()}>${ban?'Đang vào…':taoMoi?'Tạo tài khoản':'Đăng nhập'}</button></form>
  <div class="tkchan"><button type="button" class="tklink" data-tk="kieu">${taoMoi?'Đã có tài khoản':'Tạo tài khoản'}</button>${taoMoi?'':'<button type="button" class="tklink" data-tk="quen">Quên mật khẩu?</button>'}</div>`;
const BAO=()=>bao?`<p class="tkbao${tot?' ok':''}" role="alert">${esc(bao)}</p>`:'', D=()=>ban?' disabled':'';
const VE='<button type="button" class="tkve" data-tk="ve" aria-label="Quay lại">‹</button>';
const oTen=()=>`<label class="o">Tên hiện trong nhóm<input name="ten" type="text" maxlength="30" autocomplete="nickname" required value="${esc(ten)}" placeholder="Ví dụ: Dung"></label>`;
const LO='<p class="tkmo">Người trong nhóm thấy tên, hình và số câu đúng mỗi ngày của bạn. Email không hiện ra.</p>';
const MAN={
  vao:manVao,
  tk:()=>{ const h=hocDuoc(); return `<div class="tkai">${hinh(anh,tenHien(),'to')}<div><b>${esc(tenHien())}</b><small>${esc(ai.email)}</small><button type="button" class="tklink" data-tk="sua">Đổi tên và hình</button></div></div>${BAO()}
    <div class="tkso"><div><b>${h.chuoi}</b><span>ngày liền</span></div><div><b>${h.thuoc}</b><span>từ đã thuộc</span></div><div><b>${h.tong}</b><span>câu đúng</span></div></div>
    <div class="tkmuc"><h3>Nhóm học</h3>${ds.map(m=>`<button type="button" class="tknhom" data-tk="xem" data-m="${m}">${CUP}<span>${esc(nhomTen[m]?.ten||'Nhóm '+m)}</span>›</button>`).join('')}<div class="tkdoi"><button type="button" class="btn" data-tk="lap">Lập nhóm</button><button type="button" class="btn" data-tk="nhap">Nhập mã mời</button></div></div>
    <div class="tkmuc" style="padding-bottom:0"><p class="tkmo">Tiến độ tự đồng bộ với tài khoản này. Đăng nhập ở máy khác là học tiếp được.</p><button type="button" class="btn" data-tk="ra"${D()}>${ban?'Đang lưu…':'Đăng xuất'}</button>
    <div class="tkchan">${hoi==='xoa'?`<p class="tkmo" style="margin:8px 0 0">Xóa hẳn tài khoản và toàn bộ tiến độ học? Không lấy lại được.</p><button type="button" class="tklink xoa" data-tk="xoathat"${D()}>Xóa hẳn</button><button type="button" class="tklink" data-tk="thoi">Giữ lại</button>`:`${matKhau?'<button type="button" class="tklink" data-tk="doimk">Đổi mật khẩu</button>':''}<button type="button" class="tklink xoa" data-tk="xoa">Xóa tài khoản</button>`}</div></div>`; },
  sua:()=>`${VE}<h2>Tên và hình</h2>${BAO()}<form data-f="sua">${oTen().replace('Tên hiện trong nhóm','Tên của bạn')}<fieldset class="tkhinh"><legend class="tkmo" style="padding:0;margin-bottom:6px">Hình đại diện</legend>${[...(anhGG?[anhGG]:[]),'',...HINH.map(x=>'e:'+x)].map(a=>`<label>${hinh(a,tenHien(),'vua')}<input type="radio" name="anh" value="${esc(a)}"${a===anh?' checked':''} aria-label="${a===anhGG&&a?'Ảnh Google':a?'Hình '+a.slice(2):'Chữ cái đầu tên'}"></label>`).join('')}</fieldset><button class="btn main"${D()}>${ban?'Đang lưu…':'Lưu'}</button></form>`,
  lap:()=>`${VE}<h2>Lập nhóm học</h2>${BAO()}<form data-f="lap"><label class="o">Tên nhóm<input name="nhom" type="text" maxlength="40" required placeholder="Ví dụ: Lab ôn thi"></label>${oTen()}${LO}<button class="btn main"${D()}>${ban?'Đang lập…':'Lập nhóm'}</button></form>`,
  nhap:()=>`${VE}<h2>Nhập mã mời</h2>${BAO()}<form data-f="nhap"><label class="o">Mã nhóm hoặc link mời<input name="ma" type="text" autocomplete="off" autocapitalize="characters" required placeholder="Ví dụ: K7MA2P9X"></label><button class="btn main"${D()}>${ban?'Đang tìm…':'Tiếp'}</button></form>`,
  thamgia:()=>`<h2>Vào nhóm ${esc(moi.ten)}?</h2>${BAO()}<form data-f="thamgia">${oTen()}${LO}<div class="tkhang"><button class="btn main"${D()}>${ban?'Đang vào…':'Vào nhóm'}</button><button type="button" class="btn" data-tk="khongvao">Để sau</button></div></form>`,
  hang:()=>{
    if(!ds.length) return `<h2>Bảng xếp hạng</h2>${BAO()}<p>Lập nhóm rồi gửi link mời cho bạn bè. Ai làm đúng nhiều câu nhất tuần sẽ đứng đầu bảng, sang thứ Hai tính lại từ đầu.</p><div class="tkhang"><button type="button" class="btn main" data-tk="lap">Lập nhóm</button><button type="button" class="btn" data-tk="nhap">Nhập mã mời</button></div>`;
    const m=dang, b=bang[m], l=b?xep(m):[], chu=b?.nhom.chu===uid, co=l.some(x=>x.diem), ba=co&&l.length>=3?[l[1],l[0],l[2]]:[];
    return `<h2>${esc(b?.nhom.ten||'Bảng xếp hạng')}</h2>${BAO()}${ds.length>1?`<label class="o"><span class="sr">Chọn nhóm</span><select data-chon style="width:100%;min-height:44px">${ds.map(x=>`<option value="${x}"${x===m?' selected':''}>${esc(nhomTen[x]?.ten||x)}</option>`).join('')}</select></label>`:''}
    <div class="tkky">${[['tuan','Tuần này'],['thang','30 ngày'],['het','Tất cả']].map(([k,t])=>`<button type="button" data-tk="ky" data-k="${k}" aria-pressed="${k===ky}">${t}</button>`).join('')}</div>
    ${!b?`<p class="tkmo">${ban?'Đang tải bảng xếp hạng…':''}</p>`:`${ba.length?`<div class="tkbuc" aria-hidden="true">${ba.map((x,i)=>`<div class="n${[2,1,3][i]}">${hinh(x.anh,x.ten,'vua')}<b>${esc(x.ten)}</b><div class="bac">${x.diem}<small>hạng ${x.hang}</small></div></div>`).join('')}</div>`:''}
    ${co?'':`<p>${ky==='tuan'?'Tuần này chưa ai học. Bạn mở hàng đi.':'Chưa có câu nào được tính.'}</p>`}<ol class="tkbang">${l.map(x=>hangLi(x,chu)).join('')}</ol>
    ${l.length<2?'<p>Nhóm mới có mình bạn. Gửi link dưới đây để mời thêm người.</p>':''}
    <div class="tkma"><span>Mã nhóm</span><b>${m}</b></div><button type="button" class="btn main" data-tk="moi">Gửi link mời</button>
    <p class="tkmo" style="margin:12px 0 0">Điểm là số câu làm đúng. Bảng cập nhật vài phút một lần.</p>
    <div class="tkchan">${hoi==='roi'?`<p class="tkmo" style="margin:8px 0 0">${chu?'Xóa nhóm này với tất cả mọi người? Tiến độ học không bị ảnh hưởng.':'Rời nhóm này? Tên bạn sẽ biến khỏi bảng.'}</p><button type="button" class="tklink xoa" data-tk="roithat"${D()}>${chu?'Xóa nhóm':'Rời nhóm'}</button><button type="button" class="tklink" data-tk="thoi">Ở lại</button>`:`<button type="button" class="tklink" data-tk="tk">Nhóm khác</button><button type="button" class="tklink xoa" data-tk="roi">${chu?'Xóa nhóm':'Rời nhóm'}</button>`}</div>`}`; },
  gop:()=>`<h2>Gộp tiến độ trên máy này?</h2><p>Máy này có ${gopTin.x.may} từ đã học khi chưa đăng nhập, còn tài khoản ${esc(gopTin.x.email)} đã có ${gopTin.x.tk} từ.</p>
    <p class="tkmo">Gộp lại thì từ nào học sau cùng sẽ được giữ. Nếu phần trên máy này là của người khác thì đừng gộp.</p>
    <div class="tkhang"><button type="button" class="btn main" data-tk="gop">Gộp vào tài khoản</button><button type="button" class="btn" data-tk="khonggop">Không gộp</button></div>`};
T.hoiGop=(x,co,khong)=>{ gopTin={x,co,khong}; man='gop'; veHop(); };
function veHop(){ const cuon=hop.scrollTop; hop.setAttribute('aria-label',man==='hang'?'Bảng xếp hạng':man==='vao'?'Đăng nhập':'Tài khoản'); hop.innerHTML=(man==='gop'?'':'<button type="button" class="tkdong" data-tk="dong" aria-label="Đóng">×</button>')+MAN[man](); hop.scrollTop=cuon; }
function mo_(m){ // mở một màn; cần tài khoản mà chưa đăng nhập thì sang màn đăng nhập
  bao=''; tot=false; hoi=''; if((!uid||T.hetPhien)&&m!=='vao'){ sau=m; m='vao'; } man=m; veHop(); if(!hop.open) hop.showModal(); hop.scrollTop=0;
  if(m==='vao') T.mo().then(f=>f0=f,()=>{}); else if(m==='hang'&&dang) xemBang();
  else if(m==='tk') Promise.all(ds.filter(x=>!nhomTen[x]).map(async x=>{ const n=F&&await F.xemNhom(x).catch(()=>null); if(n){ nhomTen[x]={ten:String(n.ten),chu:n.chu}; if(man==='tk'&&hop.open&&!ban) veHop(); } }));
}
function xemBang(moi_){ return chay(async()=>{ await layBang(dang,moi_); veThe(); }); }
async function chay(viec){ if(ban) return; const o={}; hop.querySelectorAll('input[type=text],input[type=email]').forEach(i=>o[i.name]=i.value); const rad=hop.querySelector('input[type=radio]:checked')?.value; email=o.email?.trim()??email; bao=''; tot=false; ban=true; const p=viec(), m0=man; veHop(); giu();
  try{ await p; }catch(e){ bao=chuaBat&&e?.code==='permission-denied'&&['hang','lap','nhap','thamgia'].includes(man)?'Bảng xếp hạng chưa được bật. Bạn cứ học bình thường, điểm vẫn được tính.':loiGi(e); } ban=false; if(!T.dong){ veHop(); if(man===m0) giu(); }
  function giu(){ for(const k in o){ const i=hop.querySelector(`input[name="${k}"]`); if(i) i.value=o[k]; } if(rad!==undefined) hop.querySelectorAll('input[type=radio]').forEach(i=>i.checked=i.value===rad); } }
let f0=null; // tải sẵn khi mở hộp thoại, để bấm Google là cửa sổ bật lên ngay, không bị chặn
async function doiTen(t){ t=t.trim().slice(0,30); if(!t) throw {code:'thieu-ten'}; if(t!==ten){ await F.hoSo(t,anh); ten=t; nho(); ve(); } }
const maMoi=()=>{ const c='ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r=crypto.getRandomValues(new Uint8Array(8)); return [...r].map(x=>c[x%32]).join(''); };
const vaoRoi=m=>{ if(!ds.includes(m)) ds.push(m); dang=m; ky='tuan'; delete bang[m]; boNho('tvrt.bang.'+m,null); boNho('tvrt.moi',null); daGui=''; man='hang'; };
const canF=async()=>{ if(!F) throw {code:'auth/network-request-failed'}; if(ds.length>=20) throw {code:'nhieu-nhom'}; };
const quyen=e=>{ if(e?.code==='permission-denied') chuaBat=true; throw e; };
async function timNhom(m){ await canF(); if(ds.includes(m)){ vaoRoi(m); await layBang(m); return; } const n=await F.xemNhom(m).catch(quyen); if(!n) throw {code:'ma-sai'}; moi={ma:m,ten:String(n.ten)}; man='thamgia'; }
const FORM={
  vao:d=>chay(async()=>{ const f=await T.mo(), e=d.get('email').trim(), k=d.get('mk'), r=await (taoMoi?f.tao(e,k):f.vao(e,k)); if(sau) boNho('tvrt.sau',sau); await T.vaoXong(f,r.user); }),
  sua:d=>chay(async()=>{ const t=d.get('ten').trim().slice(0,30), a=anhDung(d.get('anh')); if(!t) throw {code:'thieu-ten'}; if(!F) throw {code:'auth/network-request-failed'}; await F.hoSo(t,a); ten=t; anh=a; nho(); ve(); bang={}; ds.forEach(m=>boNho('tvrt.bang.'+m,null)); await gui(); man='tk'; }),
  lap:d=>chay(async()=>{ const n=d.get('nhom').trim(); if(!n) throw {code:'thieu-nhom'}; await canF(); await doiTen(d.get('ten')); const m=maMoi(); await F.taoNhom(m,n,uid,dong()).catch(quyen); vaoRoi(m); await layBang(m); veThe(); }),
  nhap:d=>chay(async()=>{ const v=d.get('ma').trim(), m=(v.match(/[?&]nhom=([A-Za-z0-9]{8})\b/)?.[1]||v).toUpperCase(); if(!maDung(m)) throw {code:'ma-dang'}; await timNhom(m); }),
  thamgia:d=>chay(async()=>{ await canF(); await doiTen(d.get('ten')); await F.vaoNhom(moi.ma,uid,dong()).catch(quyen); vaoRoi(moi.ma); await layBang(moi.ma); veThe(); })};
const LAM={
  mo:()=>mo_(uid&&!T.hetPhien?'tk':'vao'), cup:()=>mo_('hang'), tk:()=>mo_('tk'), dong:()=>hop.close(), ve:()=>mo_(man==='sua'||ds.length?'tk':'hang'),
  sua:()=>mo_('sua'), lap:()=>mo_('lap'), nhap:()=>mo_('nhap'), xem:b=>{ dang=b.dataset.m; mo_('hang'); }, ky:b=>{ ky=b.dataset.k; veHop(); hop.querySelector('.tkky [aria-pressed=true]').focus(); },
  kieu:()=>{ email=hop.querySelector('[name=email]').value; taoMoi=!taoMoi; bao=''; veHop(); hop.querySelector('[name=email]').focus(); },
  google:()=>chay(()=>{ if(sau) boNho('tvrt.sau',sau); return (f0?f0.google():T.mo().then(f=>f.google())).then(async r=>T.vaoXong(f0||await T.mo(),r.user)); }),
  quen:()=>{ const e=hop.querySelector('[name=email]'); if(!e.value.trim()||!e.checkValidity()){ bao='Nhập email vào ô bên dưới trước, rồi bấm Quên mật khẩu.'; tot=false; email=e.value; veHop(); hop.querySelector('[name=email]').focus(); return; }
    chay(async()=>{ await (await T.mo()).quen(e.value.trim()); tot=true; bao='Nếu email này có tài khoản, thư đặt lại mật khẩu đã được gửi. Không thấy thì xem mục Thư rác.'; }); },
  doimk:()=>chay(async()=>{ await (await T.mo()).quen(ai.email); tot=true; bao='Đã gửi thư đổi mật khẩu tới '+ai.email+'. Không thấy thì xem mục Thư rác.'; }),
  ra:()=>chay(async()=>{ await gui(); await T.dangXuat(); }), xoa:()=>{ hoi='xoa'; veHop(); }, roi:()=>{ hoi='roi'; veHop(); }, thoi:()=>{ hoi=''; veHop(); }, xoathat:()=>chay(T.xoaTk),
  roithat:()=>chay(async()=>{ const m=dang; await (bang[m]?.nhom.chu===uid?F.xoaNhom(m,uid):F.roiNhom(m,uid)); ds=ds.filter(x=>x!==m); dang=ds[0]||''; hoi=''; delete bang[m]; boNho('tvrt.bang.'+m,null); man='tk'; veThe(); }),
  bo:b=>{ const u=b.dataset.u; if(hoi!=='bo'+u){ hoi='bo'+u; return veHop(); } chay(async()=>{ await F.boNguoi(dang,u); hoi=''; await layBang(dang,true); veThe(); }); },
  moi:async()=>{ const m=dang, l=linkMoi(m), t='Vào nhóm "'+(bang[m]?.nhom.ten||'')+'" ôn tiếng Anh cùng mình nhé.'; if(navigator.share&&matchMedia('(pointer:coarse)').matches){ try{ await navigator.share({text:t,url:l}); return; }catch(e){ if(e?.name==='AbortError') return; } }
    try{ await navigator.clipboard.writeText(l); tot=true; bao='Đã chép link mời. Dán vào nhóm chat là mọi người vào được.'; }catch{ tot=true; bao='Link mời: '+l; } veHop(); hop.scrollTop=0; },
  khongvao:()=>{ boNho('tvrt.moi',null); hop.close(); },
  gop:()=>gopTin.co(), khonggop:()=>gopTin.khong()};
document.addEventListener('click',e=>{ const b=e.target.closest('[data-tk]'); if(b&&!b.disabled) LAM[b.dataset.tk]?.(b); else if(e.target===hop&&man!=='gop'&&!ban) hop.close(); });
hop.addEventListener('cancel',e=>{ if(man==='gop') e.preventDefault(); });
hop.addEventListener('close',()=>{ sau=''; });
hop.addEventListener('submit',e=>{ e.preventDefault(); e.stopPropagation(); FORM[e.target.dataset.f]?.(new FormData(e.target)); });
hop.addEventListener('change',e=>{ if(e.target.matches('[data-chon]')){ dang=e.target.value; mo_('hang'); } });
for(const t of ['keydown','input','change','toggle']) hop.addEventListener(t,e=>e.stopPropagation());
ve(); (document.querySelector('#tai-khoan')||document.querySelector('claude-header')).append(cup,nut); document.body.append(hop);
new MutationObserver(()=>{ const o=document.querySelector('#xep-hang'); if(o&&!o.dataset.h) veThe(); }).observe(document.querySelector('main'),{childList:true,subtree:true});
/* sau khi trang mở: vào nhóm theo link mời, hoặc trở lại chỗ đang dở trước khi đăng nhập */
addEventListener('load',()=>setTimeout(async()=>{ const m=boNho('tvrt.moi'), s=boNho('tvrt.sau'); if(uid&&!T.hetPhien) boNho('tvrt.sau',null);
  if(!uid){ if(m) mo_('thamgia'); return; } if(!m&&s!=='hang') return;
  for(let i=0;i<40&&!F&&!T.hetPhien;i++) await new Promise(k=>setTimeout(k,250)); if(!F||hop.open) return;
  await new Promise(k=>setTimeout(k,600)); if(!m) return mo_('hang'); man='nhap'; if(!hop.open){ veHop(); hop.showModal(); } await chay(()=>timNhom(m)); if(bao) boNho('tvrt.moi',null); },300));
})();
