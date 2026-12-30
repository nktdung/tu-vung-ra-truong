/* Nút tài khoản, hộp thoại đăng nhập, hồ sơ và bảng xếp hạng chung. Chạy sau github.js, trước app.js. */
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
const dong=()=>{ const {ngay,tong,chuoi}=hocDuoc(); return {ten:ten.slice(0,30)||'Chưa đặt tên',anh,ngay,tong,chuoi}; };

/* ---------- bảng xếp hạng chung: ai đăng nhập là có tên, trừ khi tự ẩn ---------- */
const BANG=window.TVRT_BANG||'CHAMNHAT';                       // mã của bảng trong Firestore: nhom/CHAMNHAT/nguoi/{uid}
let F=null, bang=null, an=false, ky='tuan', daGui='', biChan=false;
const boNho=(k,v)=>{ try{ if(v===undefined) return JSON.parse(sessionStorage.getItem(k)||'null'); v===null?sessionStorage.removeItem(k):sessionStorage.setItem(k,JSON.stringify(v)); }catch{ return null; } };
const quenBang=()=>{ bang=null; boNho('tvrt.bang',null); };
T.sanSang=async(f,u)=>{
  F=f; const doc=()=>{ matKhau=u.providerData.some(x=>x.providerId==='password'); anhGG=anhDung(u.providerData.find(x=>x.providerId==='google.com')?.photoURL); ten=u.displayName||''; anh=anhDung(u.photoURL); nho(); ve(); if(hop.open&&man==='tk'&&!ban) veHop(); };
  doc(); f.moiLai().then(doc,()=>{});
  try{ const s=await f.doc(uid,'nhom'), ds=s.exists()&&Array.isArray(s.data().ds)?s.data().ds:[]; an=ds.includes('AN'); if(!an&&!ds.includes(BANG)) await f.hien(BANG,uid,dong()); }catch(e){ biChan=e?.code==='permission-denied'; }
  veThe(); if(hop.open&&!ban&&['tk','hang'].includes(man)) mo_(man);
  gui(); guiBao(); setInterval(()=>{ if(!document.hidden) gui(); },60000);
};
async function gui(){ // đưa điểm của mình lên bảng, chỉ khi có thay đổi
  if(!F||an||biChan||T.dong||T.hetPhien) return; const d=dong(), k=JSON.stringify(d); if(k===daGui) return; daGui=k;
  await F.diem(BANG,uid,d).catch(e=>{ if(e?.code!=='not-found'&&e?.code!=='permission-denied') daGui=''; });
}
document.addEventListener('visibilitychange',()=>{ if(document.hidden) gui(); });
async function layBang(){
  if(an) return; const c=bang||boNho('tvrt.bang'); if(c&&c.uid===uid&&Date.now()-c.luc<120000){ bang=c; return; }
  if(!F) throw {code:'auth/network-request-failed'}; await gui();
  let ng; try{ ng=await F.bang(BANG); }catch(e){ if(e?.code!=='permission-denied') throw e; await F.hien(BANG,uid,dong()); ng=await F.bang(BANG); biChan=false; }   // dòng của mình bị mất thì thêm lại
  bang={uid,luc:Date.now(),ng:ng.map(x=>({uid:x.uid,ten:String(x.ten||'').slice(0,30),anh:anhDung(x.anh),ngay:x.ngay&&typeof x.ngay==='object'?x.ngay:{},tong:so(x.tong),chuoi:so(x.chuoi,5000)}))}; boNho('tvrt.bang',bang);
}
function xep(){
  const toi=dong(), tu=ky==='tuan'?dauTuan():lui(29);
  const l=(bang?.ng||[]).map(x=>{ const y=x.uid===uid?{...x,...toi}:x, ks=Object.keys(y.ngay).filter(k=>k>=tu&&k<=lui(-1)&&so(y.ngay[k],1e5)>0);
    return {...y,toi:x.uid===uid,diem:ky==='het'?y.tong:ks.reduce((n,k)=>n+so(y.ngay[k],1e5),0),buoi:ks.length}; }).sort((a,b)=>b.diem-a.diem||b.buoi-a.buoi||a.ten.localeCompare(b.ten,'vi'));
  l.forEach((x,i)=>x.hang=i&&x.diem===l[i-1].diem&&x.buoi===l[i-1].buoi?l[i-1].hang:i+1); return l;
}
T.roiHet=(f,u)=>f.boNguoi(BANG,u);

/* ---------- báo sai: app.js gọi T.baoSai({k,id,l,cau,dapAn,chon}) ---------- */
const LY=[['dapan','Đáp án sai'],['nhieu','Có hơn một đáp án đúng'],['nghia','Nghĩa hoặc giải thích chưa đúng'],['chu','Câu bị lỗi chữ'],['khac','Lỗi khác']];
const cat=x=>[...String(Array.isArray(x)?x.join(' / '):x??'')].slice(0,240).join('');
const cho=v=>{ try{ if(v) localStorage.setItem('tvrt.bao',JSON.stringify(v.slice(-100))); else return JSON.parse(localStorage.getItem('tvrt.bao')||'[]'); }catch{ return []; } };
let bc=null, dsBao=null;   // bc: báo cáo đang viết; dsBao: danh sách, chỉ tài khoản chủ web đọc được
T.baoSai=x=>new Promise(xong=>{ const ma=String(x.k||'x').replace(/[^a-z]/g,'').slice(0,3)+'_'+String(x.id).replace(/[^A-Za-z0-9_.:-]/g,'-').slice(0,80);
  bc={d:{ma,cau:cat(x.cau),dapan:cat(x.dapAn),chon:cat(x.chon)},xong,gui:0}; mo_('bao'); });
let dangGui=false;
async function guiBao(){ // gửi các báo cáo còn giữ trên máy; gửi được cái nào thì bỏ cái đó
  if(!F||!uid||T.hetPhien||dangGui) return; dangGui=true;
  try{ for(const d of cho()){ try{ await F.bao(uid,d); }catch(e){ if(e?.code!=='invalid-argument') break; } cho(cho().filter(x=>x.ma!==d.ma||x.noi!==d.noi||x.ly!==d.ly)); } }finally{ dangGui=false; } }
async function xemBao(){ if(!F||boNho('tvrt.kochu')===uid) return; try{ dsBao=(await F.dsBao()).sort((a,b)=>b.luc-a.luc); }catch(e){ if(e?.code==='permission-denied') boNho('tvrt.kochu',uid); } }
const chuBao=x=>`[${x.ma}] ${LY.find(y=>y[0]===x.ly)?.[1]||x.ly}${x.noi?': '+x.noi:''}\n  Câu: ${x.cau}\n  Đáp án đang ghi: ${x.dapan}${x.chon?'\n  Người học chọn: '+x.chon:''}`;

/* ---------- nhắc học mỗi ngày qua lịch điện thoại ---------- */
const GIO=[...Array(37)].map((_,i)=>String(5+(i>>1)).padStart(2,'0')+':'+(i%2?'30':'00'));   // 05:00 tới 23:00, khớp các file nhac/*.ics
const IOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1), ADR=/Android/.test(navigator.userAgent);
let nhac=(()=>{ const g=(()=>{ try{ return localStorage.getItem('tvrt.nhac'); }catch{} })(); return GIO.includes(g)?g:'20:00'; })();
function linkGoogle(){
  const p=n=>String(n).padStart(2,'0'), f=d=>d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'T'+p(d.getHours())+p(d.getMinutes())+'00', a=new Date(), [h,m]=nhac.split(':').map(Number); a.setHours(h,m,0,0); if(a<=Date.now()) a.setDate(a.getDate()+1);
  const s=T.doc(T.khoa)?.set, thi=/^\d{4}-\d\d-\d\d$/.test(s?.exam||'')?new Date(s.exam+'T23:59:59'):new Date('2027-06-30T23:59:59'), het=thi>a?thi.toISOString().replace(/[-:]|\.\d+/g,''):'';
  return 'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:'Học tiếng Anh ra trường',details:'Mở trang học: '+location.origin+location.pathname,dates:f(a)+'/'+f(new Date(+a+12e5)),ctz:Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Ho_Chi_Minh',recur:'RRULE:FREQ=DAILY'+(het?';UNTIL='+het:'')}); }
function veNhac(){
  const o=document.querySelector('#nhac-hoc'); if(!o) return; const ics='nhac/'+nhac.replace(':','')+'.ics', g=linkGoogle(), moi=navigator.standalone?' target="_blank" rel="noopener"':'';
  const h=`<h3>Nhắc học mỗi ngày</h3><div class="tknhac"><label><span class="sr">Giờ nhắc</span><select data-nhac aria-label="Giờ nhắc học">${GIO.map(x=>`<option${x===nhac?' selected':''}>${x}</option>`).join('')}</select></label>${IOS?`<a class="btn small" href="${ics}"${moi}>Thêm vào Lịch</a>`:`<a class="btn small" href="${esc(g)}" target="_blank" rel="noopener">Thêm vào Google Lịch</a>`}</div>
    <p class="tkmo">${IOS?'Bấm rồi chọn thêm sự kiện vào Lịch. iPhone sẽ báo đúng giờ này mỗi ngày tới hết 30/6/2027.':'Trong Google Lịch, xem mục lặp lại đã là hằng ngày chưa rồi bấm Lưu. Điện thoại dùng cùng tài khoản Google sẽ báo theo lịch này.'} Muốn đổi giờ thì xóa lịch cũ rồi thêm lại.${ADR?'':IOS?` <a class="link" href="${esc(g)}" target="_blank" rel="noopener">Dùng Google Lịch</a>`:` <a class="link" href="${ics}" download="nhac-hoc.ics">Tải file lịch cho iPhone, Outlook</a>`}</p>`;
  if(o.dataset.h!==h){ o.dataset.h=h; o.innerHTML=h; } }
document.addEventListener('change',e=>{ if(e.target.matches?.('[data-nhac]')&&GIO.includes(e.target.value)){ e.stopPropagation(); nhac=e.target.value; try{ localStorage.setItem('tvrt.nhac',nhac); }catch{} veNhac(); document.querySelector('[data-nhac]')?.focus(); } },true);

/* ---------- câu chữ báo lỗi ---------- */
const LOI={'auth/invalid-credential':'Email hoặc mật khẩu chưa đúng. Nếu chưa có tài khoản, bấm Tạo tài khoản.','auth/wrong-password':'Mật khẩu chưa đúng.','auth/user-not-found':'Email này chưa có tài khoản. Bấm Tạo tài khoản.',
  'auth/email-already-in-use':'Email này đã có tài khoản. Hãy đăng nhập, hoặc dùng nút Google nếu trước đó bạn vào bằng Google.','auth/weak-password':'Mật khẩu cần ít nhất 6 ký tự.','auth/invalid-email':'Email chưa đúng, bạn xem lại nhé.','auth/missing-password':'Bạn chưa nhập mật khẩu.',
  'auth/too-many-requests':'Bạn thử sai nhiều lần quá. Đợi ít phút rồi thử lại.','auth/network-request-failed':'Không có mạng. Kiểm tra kết nối rồi thử lại.','auth/user-disabled':'Tài khoản này đã bị khóa.',
  'auth/popup-blocked':'Trình duyệt chặn cửa sổ Google. Cho phép cửa sổ bật lên, hoặc đăng nhập bằng email và mật khẩu.','auth/popup-closed-by-user':'','auth/cancelled-popup-request':'',
  'auth/operation-not-supported-in-this-environment':'Trình duyệt này không mở được Google. Hãy dùng email và mật khẩu.','auth/unauthorized-domain':'Địa chỉ trang này chưa được cho phép trong Firebase.','auth/operation-not-allowed':'Cách đăng nhập này chưa được bật trong Firebase.',
  'auth/requires-recent-login':'Để an toàn, bạn đăng xuất, đăng nhập lại rồi xóa tài khoản ngay sau đó.','thieu-ly':'Chọn một lý do trước đã.','thieu-noi':'Viết vài chữ để mình biết sai chỗ nào.','permission-denied':'Kho dữ liệu từ chối. Phần này chưa được bật đúng trong Firebase.',
  'thieu-ten':'Nhập tên của bạn trước đã.'};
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
.tkhop .btn{width:100%}.tkhang{display:grid;gap:10px}.tkhoac{display:flex;align-items:center;gap:12px;margin:16px 0;color:var(--soft);font-size:14px}.tkhoac::before,.tkhoac::after{content:"";flex:1;height:1px;background:var(--line)}
.tkchan{display:flex;justify-content:space-between;flex-wrap:wrap;gap:0 16px;margin-top:8px}.tkchan .tklink{min-height:44px;font-size:15px}.tkchan .xoa{color:var(--red)}
.tkdong,.tkve{position:absolute;top:14px;width:44px;height:44px;border:0;border-radius:50%;background:none;color:var(--ink);font-size:24px;line-height:1;cursor:pointer}.tkdong{right:14px}.tkve{left:12px}.tkve~h2{margin-left:40px}.tkdong:hover,.tkve:hover{background:var(--tint)}
.tkbao{padding:10px 12px;border-radius:12px;background:var(--redbg);font-size:15px}.tkbao.ok{background:var(--bluebg)}
.tkai{display:flex;align-items:center;gap:16px;margin:0 44px 18px 0}.tkai b{display:block;font-size:20px;line-height:1.3;overflow-wrap:anywhere}.tkai small{display:block;color:var(--soft);font-size:14px;overflow-wrap:anywhere}.tkai .tklink{min-height:32px;font-size:14px}
.tkso{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 18px}.tkso div{background:var(--tint);border-radius:14px;padding:12px 6px;text-align:center}.tkso b{display:block;font-size:24px;line-height:1.2;font-variant-numeric:tabular-nums}.tkso span{font-size:13px;color:var(--soft)}
.tkmuc{border-top:1px solid var(--line);padding:16px 0}.tkmuc>h3{margin-bottom:10px}
.tktat{display:flex;align-items:center;gap:12px;min-height:48px;margin-bottom:12px;font-size:15px;font-weight:600;cursor:pointer}.tktat input{width:22px;height:22px;flex:none;accent-color:var(--blue)}.tktat small{display:block;font-weight:400;color:var(--soft);font-size:13px;line-height:1.4}
.tkky{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;margin:0 0 16px;border-radius:14px;background:var(--tint)}.tkky button{min-height:40px;border:0;border-radius:10px;background:none;color:var(--soft);font:600 14px var(--ui);cursor:pointer}.tkky [aria-pressed=true]{background:var(--sheet);color:var(--ink);box-shadow:0 1px 3px #0003}
.tkbuc{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;align-items:end;margin:0 0 14px;text-align:center}.tkbuc>div{display:grid;justify-items:center;gap:4px}.tkbuc b{font-size:14px;line-height:1.3;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tkbuc .bac{width:100%;border-radius:12px 12px 0 0;background:var(--tint);display:grid;align-content:center;font-weight:700;line-height:1.2}.tkbuc .bac small{font-weight:500;font-size:12px}.tkbuc .n1 .bac{height:92px;background:var(--hl);color:#10241d;font-size:24px}.tkbuc .n2 .bac{height:68px;font-size:20px}.tkbuc .n3 .bac{height:56px;font-size:18px}
.tkbang{list-style:none;margin:0 0 14px;padding:0}.tkbang li{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 10px;border-radius:14px}.tkbang li.toi{background:var(--bluebg)}.tkbang .h{width:24px;text-align:center;font-weight:700;font-variant-numeric:tabular-nums}.tkbang .t{flex:1}.tkbang .t b{display:block;font-size:15px;line-height:1.3;overflow-wrap:anywhere}.tkbang small{color:var(--soft);font-size:13px}.tkbang .d{font-weight:700;font-variant-numeric:tabular-nums;text-align:right}
.tkhinh{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:8px;margin:6px 0 16px;padding:0;border:0}.tkhinh label{position:relative;display:grid;place-items:center;min-height:56px;border-radius:14px;cursor:pointer}.tkhinh input{position:absolute;opacity:0}.tkhinh label:has(:checked){background:var(--bluebg);outline:2px solid var(--blue)}.tkhinh label:has(:focus-visible){outline:3px solid var(--blue);outline-offset:2px}
.tkcau{padding:12px 14px;border-radius:14px;background:var(--tint);font-size:15px;line-height:1.5;overflow-wrap:anywhere}.tkcau small{display:block;color:var(--soft);font-size:13px}
.tkly{border:0;margin:0 0 12px;padding:0}.tkly label{display:flex;align-items:center;gap:12px;min-height:44px;font-size:15px;cursor:pointer}.tkly input{width:20px;height:20px;flex:none;accent-color:var(--blue)}.tkhop textarea{display:block;width:100%;margin-top:4px;padding:10px 14px;border:1.5px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);font:400 16px/1.4 var(--ui);resize:vertical}
.tkbc{border-top:1px solid var(--line);padding:14px 0}.tkbc p{margin:0 0 6px;font-size:15px;overflow-wrap:anywhere}
#nhac-hoc:not(:empty){margin-top:18px;padding-top:16px;border-top:1px solid var(--line)}#nhac-hoc h3{font-size:16px;margin:0 0 10px}.tknhac{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px}.tknhac select{min-height:44px}#nhac-hoc p{margin:0}
.tkthe{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.tkthe h2{flex:1 1 200px;margin:0}.tkthe ol{flex:1 1 100%;margin-bottom:0}.tkthe p{flex:1 1 240px;margin:0}`;
document.head.append(css);

/* ---------- nút trên thanh đầu trang và thẻ ở tab Hôm nay ---------- */
const nut=document.createElement('button'), cup=document.createElement('button'), hop=document.createElement('dialog');
nut.type=cup.type='button'; nut.dataset.tk='mo'; cup.dataset.tk='cup'; cup.className='tkcup'; cup.innerHTML=CUP; cup.setAttribute('aria-label','Bảng xếp hạng'); cup.title='Bảng xếp hạng'; hop.className='tkhop';
function ve(){ nut.className='tknut'+(uid?' co':'')+(T.hetPhien?' bao':''); uid?nut.innerHTML=hinh(anh,tenHien()):nut.textContent='Đăng nhập'; nut.setAttribute('aria-label',uid?'Tài khoản '+tenHien()+(T.hetPhien?', cần đăng nhập lại':''):'Đăng nhập'); }
T.ve=ve;
const hangLi=x=>`<li${x.toi?' class="toi"':''}><span class="h">${x.hang}</span>${hinh(x.anh,x.ten)}<span class="t"><b>${esc(x.ten)}${x.toi?' (bạn)':''}</b><small>${ky==='het'?(x.chuoi>1?`Học ${x.chuoi} ngày liền`:''):x.buoi?`Học ${x.buoi} ngày${x.chuoi>1?`, ${x.chuoi} ngày liền`:''}`:'Chưa học'}</small></span><span class="d">${x.diem}<small> câu</small></span></li>`;
let veThe_=0;
function veThe(){ // thẻ nhỏ ở tab Hôm nay; app.js vẽ lại trang thì điền lại
  const o=document.querySelector('#xep-hang'); if(!o) return; let h='';
  if(!uid||T.hetPhien) h=`<section class="card tkthe"><h2>Ai chăm nhất tuần này?</h2><p class="tkmo">Đăng nhập để có tên trên bảng xếp hạng và thi đua với mọi người.</p><button type="button" class="btn small" data-tk="cup">Xem bảng xếp hạng</button></section>`;
  else if(bang&&!an){ const k=ky; ky='tuan'; const l=xep(), t=l.find(x=>x.toi), top=l.slice(0,3); if(t&&!top.includes(t)) top.push(t); h=`<section class="card tkthe"><h2>Ai chăm nhất tuần này</h2><button type="button" class="btn small" data-tk="cup">Xem cả bảng</button><ol class="tkbang">${top.map(hangLi).join('')}</ol></section>`; ky=k; }
  else if(F&&!an&&Date.now()-veThe_>30000){ veThe_=Date.now(); layBang().then(veThe,()=>{}); }
  if(o.dataset.h!==h){ o.dataset.h=h; o.innerHTML=h; }
}

/* ---------- hộp thoại ---------- */
let man='tk', bao='', tot=false, ban=false, taoMoi=false, email='', hoi='', gopTin=null, sau='';
const manVao=()=>`<h2>${taoMoi?'Tạo tài khoản':'Đăng nhập'}</h2><p class="tkmo">${sau==='hang'?'Đăng nhập để xem và có tên trên bảng xếp hạng.':'Để tiến độ đi theo bạn trên mọi máy.'} Phần đã học trên máy này được giữ nguyên.</p>${BAO()}
  <button type="button" class="btn" data-tk="google"${D()}>${G} Tiếp tục với Google</button><div class="tkhoac">hoặc</div>
  <form data-f="vao">${taoMoi?oTen():''}<label class="o">Email<input name="email" type="email" autocomplete="email" required value="${esc(email)}"></label>
  <label class="o">Mật khẩu${taoMoi?' (ít nhất 6 ký tự)':''}<input name="mk" type="password" minlength="6" autocomplete="${taoMoi?'new-password':'current-password'}" required></label>
  <button class="btn main"${D()}>${ban?'Đang vào…':taoMoi?'Tạo tài khoản':'Đăng nhập'}</button></form>
  <div class="tkchan"><button type="button" class="tklink" data-tk="kieu">${taoMoi?'Đã có tài khoản':'Tạo tài khoản'}</button>${taoMoi?'':'<button type="button" class="tklink" data-tk="quen">Quên mật khẩu?</button>'}</div><p class="tkmo" style="margin:10px 0 0">Người đã đăng nhập thấy tên, hình và số câu đúng của nhau trên bảng xếp hạng, không thấy email. Bạn ẩn mình được trong phần tài khoản.</p>`;
const BAO=()=>bao?`<p class="tkbao${tot?' ok':''}" role="alert">${esc(bao)}</p>`:'', D=()=>ban?' disabled':'';
const VE='<button type="button" class="tkve" data-tk="ve" aria-label="Quay lại">‹</button>';
const oTen=()=>`<label class="o">Tên của bạn<input name="ten" type="text" maxlength="30" autocomplete="nickname" required value="${esc(ten)}" placeholder="Ví dụ: Dung"></label>`;
const MAN={
  vao:manVao,
  tk:()=>{ const h=hocDuoc(); return `<div class="tkai">${hinh(anh,tenHien(),'to')}<div><b>${esc(tenHien())}</b><small>${esc(ai.email)}</small><button type="button" class="tklink" data-tk="sua">Đổi tên và hình</button></div></div>${BAO()}
    <div class="tkso"><div><b>${h.chuoi}</b><span>ngày liền</span></div><div><b>${h.thuoc}</b><span>từ đã thuộc</span></div><div><b>${h.tong}</b><span>câu đúng</span></div></div>
    <div class="tkmuc"><label class="tktat"><input type="checkbox" data-hien${an?'':' checked'}${D()}><span>Hiện tôi trên bảng xếp hạng<small>Mọi người thấy tên, hình và số câu đúng, không thấy email.</small></span></label><button type="button" class="btn" data-tk="cup">Xem bảng xếp hạng</button></div>
    ${dsBao?`<div class="tkmuc"><button type="button" class="btn" data-tk="dsbao">Báo sai từ người học (${dsBao.length})</button></div>`:''}
    <div class="tkmuc" style="padding-bottom:0"><p class="tkmo">Tiến độ tự đồng bộ với tài khoản này. Đăng nhập ở máy khác là học tiếp được.</p><button type="button" class="btn" data-tk="ra"${D()}>${ban?'Đang lưu…':'Đăng xuất'}</button>
    <div class="tkchan">${hoi==='xoa'?`<p class="tkmo" style="margin:8px 0 0">Xóa hẳn tài khoản và toàn bộ tiến độ học? Không lấy lại được.</p><button type="button" class="tklink xoa" data-tk="xoathat"${D()}>Xóa hẳn</button><button type="button" class="tklink" data-tk="thoi">Giữ lại</button>`:`${matKhau?'<button type="button" class="tklink" data-tk="doimk">Đổi mật khẩu</button>':''}<button type="button" class="tklink xoa" data-tk="xoa">Xóa tài khoản</button>`}</div></div>`; },
  sua:()=>`${VE}<h2>Tên và hình</h2>${BAO()}<form data-f="sua">${oTen()}<fieldset class="tkhinh"><legend class="tkmo" style="padding:0;margin-bottom:6px">Hình đại diện</legend>${[...(anhGG?[anhGG]:[]),'',...HINH.map(x=>'e:'+x)].map(a=>`<label>${hinh(a,tenHien(),'vua')}<input type="radio" name="anh" value="${esc(a)}"${a===anh?' checked':''} aria-label="${a===anhGG&&a?'Ảnh Google':a?'Hình '+a.slice(2):'Chữ cái đầu tên'}"></label>`).join('')}</fieldset><button class="btn main"${D()}>${ban?'Đang lưu…':'Lưu'}</button></form>`,
  hang:()=>{
    if(an) return `<h2>Bảng xếp hạng</h2>${BAO()}<p>Bạn đang ẩn mình, nên không xem được bảng. Hiện mình lại thì tên, hình và số câu đúng của bạn có trên bảng, email không hiện ra.</p><button type="button" class="btn main" data-tk="hienlai"${D()}>Hiện tôi trên bảng</button>`;
    const l=bang?xep():[], co=l.some(x=>x.diem), ba=co&&l.length>=3?[l[1],l[0],l[2]]:[];
    return `<h2>Ai chăm nhất</h2>${BAO()}
    <div class="tkky">${[['tuan','Tuần này'],['thang','30 ngày'],['het','Tất cả']].map(([k,t])=>`<button type="button" data-tk="ky" data-k="${k}" aria-pressed="${k===ky}">${t}</button>`).join('')}</div>
    ${!bang?(ban?'<p class="tkmo">Đang tải bảng xếp hạng…</p>':'<button type="button" class="btn" data-tk="cup">Tải lại</button>'):`${ba.length?`<div class="tkbuc" aria-hidden="true">${ba.map((x,i)=>`<div class="n${[2,1,3][i]}">${hinh(x.anh,x.ten,'vua')}<b>${esc(x.ten)}</b><div class="bac">${x.diem}<small>hạng ${x.hang}</small></div></div>`).join('')}</div>`:''}
    ${co?'':`<p>${ky==='tuan'?'Tuần này chưa ai học. Bạn mở hàng đi.':'Chưa có câu nào được tính.'}</p>`}<ol class="tkbang">${l.map(hangLi).join('')}</ol>
    ${ten?'':'<p>Bạn chưa đặt tên nên mọi người chưa biết là ai. <button type="button" class="tklink" data-tk="sua">Đặt tên và hình</button></p>'}
    <p class="tkmo" style="margin:0">Điểm là số câu làm đúng, tuần mới tính lại từ thứ Hai. Bảng cập nhật vài phút một lần.</p>`}`; },
  bao:()=>bc.gui?`<h2>${bc.gui===1?'Đã gửi, cảm ơn bạn':'Đã ghi lại, cảm ơn bạn'}</h2><p>${bc.gui===1?'Câu này sẽ được xem lại và sửa nếu sai.':uid?'Chưa gửi được lúc này. Báo cáo đang giữ trên máy và tự gửi lại sau.':'Báo cáo đang giữ trên máy này. Bạn đăng nhập thì nó được gửi đi.'}</p><div class="tkhang"><button type="button" class="btn main" data-tk="dong">Học tiếp</button>${uid?'':'<button type="button" class="btn" data-tk="mo">Đăng nhập</button>'}</div>`
    :`<h2>Báo câu này sai</h2>${BAO()}<p class="tkcau">${esc(bc.d.cau)}${bc.d.dapan?`<small>Đáp án đang ghi: ${esc(bc.d.dapan)}</small>`:''}</p><form data-f="bao"><fieldset class="tkly"><legend class="sr">Sai chỗ nào</legend>${LY.map(([k,t])=>`<label><input type="radio" name="ly" value="${k}">${t}</label>`).join('')}</fieldset>
    <label class="o">Ghi thêm (không bắt buộc)<textarea name="noi" rows="3" maxlength="240" placeholder="Ví dụ: đáp án B mới đúng, vì…"></textarea></label><button class="btn main"${D()}>${ban?'Đang gửi…':'Gửi báo cáo'}</button></form>`,
  dsbao:()=>`${VE}<h2>Báo sai từ người học</h2>${BAO()}${dsBao?.length?`<p class="tkmo">Bấm chép rồi dán vào chat với Claude để sửa. Sửa xong thì bấm Xong ở từng câu.</p><button type="button" class="btn main" data-tk="chepbao">Chép tất cả ${dsBao.length} báo cáo</button><div style="margin-top:16px">${dsBao.map(x=>`<div class="tkbc"><p><b>${esc(LY.find(y=>y[0]===x.ly)?.[1]||'')}</b>${x.noi?': '+esc(x.noi):''}</p><p>${esc(x.cau)}</p><p class="tkmo">Đáp án đang ghi: ${esc(x.dapan)}${x.chon?`<br>Người học chọn: ${esc(x.chon)}`:''}</p><p class="tkmo">${esc(x.ma)}, ${new Date(x.luc).toLocaleDateString('vi-VN')} <button type="button" class="tklink" data-tk="xongbao" data-id="${esc(x.id)}" style="min-height:40px"${D()}>Xong</button></p></div>`).join('')}</div>`:'<p>Chưa có báo cáo nào.</p>'}`,
  gop:()=>`<h2>Gộp tiến độ trên máy này?</h2><p>Máy này có ${gopTin.x.may} từ đã học khi chưa đăng nhập, còn tài khoản ${esc(gopTin.x.email)} đã có ${gopTin.x.tk} từ.</p>
    <p class="tkmo">Gộp lại thì từ nào học sau cùng sẽ được giữ. Nếu phần trên máy này là của người khác thì đừng gộp.</p>
    <div class="tkhang"><button type="button" class="btn main" data-tk="gop">Gộp vào tài khoản</button><button type="button" class="btn" data-tk="khonggop">Không gộp</button></div>`};
T.hoiGop=(x,co,khong)=>{ gopTin={x,co,khong}; man='gop'; veHop(); };
function veHop(){ const cuon=hop.scrollTop; hop.setAttribute('aria-label',man==='hang'?'Bảng xếp hạng':man==='vao'?'Đăng nhập':'Tài khoản'); hop.innerHTML=(man==='gop'?'':'<button type="button" class="tkdong" data-tk="dong" aria-label="Đóng">×</button>')+MAN[man](); hop.scrollTop=cuon; }
function mo_(m){ // mở một màn; cần tài khoản mà chưa đăng nhập thì sang màn đăng nhập
  bao=''; tot=false; hoi=''; if((!uid||T.hetPhien)&&!['vao','bao'].includes(m)){ sau=m; m='vao'; } man=m; veHop(); if(!hop.open) hop.showModal(); hop.scrollTop=0;
  if(m==='vao') T.mo().then(f=>f0=f,()=>{}); else if(m==='tk') xemBao().then(()=>{ if(dsBao&&man==='tk'&&hop.open&&!ban) veHop(); }); else if(m==='hang') chay(async()=>{ await layBang(); veThe(); });
}
async function chay(viec){ if(ban) return; const o={}; hop.querySelectorAll('input[type=text],input[type=email],textarea').forEach(i=>o[i.name]=i.value); const rad=hop.querySelector('input[type=radio]:checked')?.value; email=o.email?.trim()??email; bao=''; tot=false; ban=true; const p=viec(), m0=man; veHop(); giu();
  try{ await p; }catch(e){ bao=e?.code==='permission-denied'&&man==='hang'?'Bảng xếp hạng chưa được bật. Bạn cứ học bình thường, điểm vẫn được tính.':loiGi(e); } ban=false; if(!T.dong){ veHop(); if(man===m0) giu(); }
  function giu(){ for(const k in o){ const i=hop.querySelector(`input[name="${k}"],textarea[name="${k}"]`); if(i) i.value=o[k]; } if(rad!==undefined) hop.querySelectorAll('input[type=radio]').forEach(i=>i.checked=i.value===rad); } }
let f0=null; // tải sẵn khi mở hộp thoại, để bấm Google là cửa sổ bật lên ngay, không bị chặn
const FORM={
  bao:d=>chay(async()=>{ const ly=d.get('ly'), noi=cat(d.get('noi')).trim(); if(!ly) throw {code:'thieu-ly'}; if(ly==='khac'&&!noi) throw {code:'thieu-noi'};
    const x={...bc.d,ly,noi}; cho([...cho().filter(y=>y.ma!==x.ma),x]); await Promise.race([guiBao(),new Promise(k=>setTimeout(k,6000))]); bc.gui=cho().some(y=>y.ma===x.ma)?2:1; bc.xong(true); }),
  vao:d=>chay(async()=>{ const f=await T.mo(), e=d.get('email').trim(), k=d.get('mk'), t=(d.get('ten')||'').trim().slice(0,30); if(taoMoi&&!t) throw {code:'thieu-ten'}; const r=await (taoMoi?f.tao(e,k):f.vao(e,k)); if(taoMoi) await f.hoSo(t,'').catch(()=>{}); if(sau) boNho('tvrt.sau',sau); await T.vaoXong(f,r.user); }),
  sua:d=>chay(async()=>{ const t=d.get('ten').trim().slice(0,30), a=anhDung(d.get('anh')); if(!t) throw {code:'thieu-ten'}; if(!F) throw {code:'auth/network-request-failed'}; await F.hoSo(t,a); ten=t; anh=a; nho(); ve(); quenBang(); await gui(); man='tk'; })};
async function doiHien(co){ if(!F) throw {code:'auth/network-request-failed'}; if(co) await F.hien(BANG,uid,dong()); else await F.an(BANG,uid); an=!co; biChan=false; daGui=''; quenBang(); veThe_=0; if(co&&man==='hang') await layBang(); veThe(); }
const LAM={
  dsbao:()=>mo_('dsbao'), xongbao:b=>chay(async()=>{ await F.xoaBao(b.dataset.id); dsBao=dsBao.filter(x=>x.id!==b.dataset.id); }),
  chepbao:async()=>{ const t=dsBao.map(chuBao).join('\n\n'); tot=true; try{ await navigator.clipboard.writeText(t); bao='Đã chép. Dán vào chat với Claude.'; }catch{ bao=t; } veHop(); hop.scrollTop=0; },
  mo:()=>mo_(uid&&!T.hetPhien?'tk':'vao'), cup:()=>mo_('hang'), dong:()=>hop.close(), ve:()=>mo_('tk'),
  sua:()=>mo_('sua'), hienlai:()=>chay(()=>doiHien(true)), ky:b=>{ ky=b.dataset.k; veHop(); hop.querySelector('.tkky [aria-pressed=true]').focus(); },
  kieu:()=>{ email=hop.querySelector('[name=email]').value; taoMoi=!taoMoi; bao=''; veHop(); hop.querySelector('[name=email]').focus(); },
  google:()=>chay(()=>{ if(sau) boNho('tvrt.sau',sau); return (f0?f0.google():T.mo().then(f=>f.google())).then(async r=>T.vaoXong(f0||await T.mo(),r.user)); }),
  quen:()=>{ const e=hop.querySelector('[name=email]'); if(!e.value.trim()||!e.checkValidity()){ bao='Nhập email vào ô bên dưới trước, rồi bấm Quên mật khẩu.'; tot=false; email=e.value; veHop(); hop.querySelector('[name=email]').focus(); return; }
    chay(async()=>{ await (await T.mo()).quen(e.value.trim()); tot=true; bao='Nếu email này có tài khoản, thư đặt lại mật khẩu đã được gửi. Không thấy thì xem mục Thư rác.'; }); },
  doimk:()=>chay(async()=>{ await (await T.mo()).quen(ai.email); tot=true; bao='Đã gửi thư đổi mật khẩu tới '+ai.email+'. Không thấy thì xem mục Thư rác.'; }),
  ra:()=>chay(async()=>{ await gui(); await T.dangXuat(); }), xoa:()=>{ hoi='xoa'; veHop(); }, thoi:()=>{ hoi=''; veHop(); }, xoathat:()=>chay(T.xoaTk),
  gop:()=>gopTin.co(), khonggop:()=>gopTin.khong()};
document.addEventListener('click',e=>{ const b=e.target.closest('[data-tk]'); if(b&&!b.disabled) LAM[b.dataset.tk]?.(b); else if(e.target===hop&&man!=='gop'&&!ban) hop.close(); });
hop.addEventListener('cancel',e=>{ if(man==='gop') e.preventDefault(); });
hop.addEventListener('close',()=>{ sau=''; if(bc&&!bc.gui) bc.xong(false); bc=null; if(man==='bao') man='tk'; });
hop.addEventListener('submit',e=>{ e.preventDefault(); e.stopPropagation(); FORM[e.target.dataset.f]?.(new FormData(e.target)); });
hop.addEventListener('change',e=>{ if(e.target.matches('[data-hien]')){ const co=e.target.checked; chay(()=>doiHien(co)); } });
for(const t of ['keydown','input','change','toggle']) hop.addEventListener(t,e=>e.stopPropagation());
ve(); (document.querySelector('#tai-khoan')||document.querySelector('claude-header')).append(cup,nut); document.body.append(hop);
new MutationObserver(()=>{ const o=document.querySelector('#xep-hang'); if(o&&!o.dataset.h) veThe(); const n=document.querySelector('#nhac-hoc'); if(n&&!n.dataset.h) veNhac(); }).observe(document.querySelector('main'),{childList:true,subtree:true});
/* đăng nhập từ nút xếp hạng thì mở lại bảng sau khi vào */
addEventListener('load',()=>setTimeout(async()=>{ const s=boNho('tvrt.sau'); if(!uid||T.hetPhien) return; boNho('tvrt.sau',null); if(s!=='hang') return;
  for(let i=0;i<40&&!F&&!T.hetPhien;i++) await new Promise(k=>setTimeout(k,250)); await new Promise(k=>setTimeout(k,600)); if(F&&!hop.open) mo_('hang'); },300));
})();
