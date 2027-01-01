/* Donasi seikhlasnya. Data diisi di config.js:
   rekening:{bank:'',nomor:'',nama:''}, donatur:['Nama', {nama:'Nama',pesan:'...'}], donasiUrl:'' (opsional),
   donaturUrl:'' (opsional: URL Google Apps Script, daftar dicek tiap 20 detik) */
(()=>{
const C=window.CONFIG||{},R=C.rekening||{},url=/^https:\/\//i.test(String(C.donasiUrl||'').trim())?C.donasiUrl.trim():'';
const nomor=String(R.nomor||'').trim(),wa=String(C.waNumber||'').replace(/\D/g,'').replace(/^0/,'62');
const bersih=a=>(Array.isArray(a)?a:[]).map(d=>typeof d==='string'?{nama:d}:d).filter(d=>d&&d.nama);
const tetap=bersih(C.donatur),live=/^https:\/\//i.test(String(C.donaturUrl||'').trim())?C.donaturUrl.trim():'';
let list=[...tetap],jauh=null;
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
document.head.append(el('style',{textContent:`
#donDlg{width:min(360px,94vw);max-height:88vh;overflow:auto;border:1px solid #8884;border-radius:14px;padding:16px;background:var(--panel,#fff);color:var(--ink,#1c2330);font:15px/1.45 system-ui,sans-serif}
#donDlg::backdrop{background:#0007}
#donDlg button,#donDlg a{display:block;width:100%;box-sizing:border-box;margin-top:8px;padding:11px;border:1px solid #8886;border-radius:8px;background:none;color:inherit;font:inherit;font-weight:600;text-align:center;text-decoration:none;cursor:pointer}
#donDlg .utama{background:#e8a33d;border-color:#e8a33d;color:#222}
#donDlg .no{font-size:24px;font-weight:700;letter-spacing:1px;margin:2px 0;user-select:all}
#donDlg ul{list-style:none;padding:0;margin:6px 0 0;max-height:180px;overflow:auto}
#donDlg li{padding:6px 0;border-top:1px solid #8883}
#donToast{position:fixed;left:50%;transform:translateX(-50%);top:calc(64px + env(safe-area-inset-top));z-index:50;width:max-content;max-width:92vw;background:#1c2330;color:#fff;border:0;border-radius:99px;padding:10px 18px;font:600 14px/1.35 system-ui,sans-serif;box-shadow:0 6px 20px #0005;cursor:pointer}`}));

/* ucapan terima kasih: antrean satu per satu */
const antre=[];let box=null;
function tampil(){if(box||!antre.length)return;if(document.querySelector('dialog[open]')){setTimeout(tampil,3000);return}
 const d=antre.shift();box=el('button',{id:'donToast',type:'button',textContent:`💛 Terima kasih, ${d.nama}, sudah berdonasi!`});box.setAttribute('aria-live','polite');
 const tutupToast=()=>{if(!box)return;box.remove();box=null;setTimeout(tampil,600)},t=setTimeout(tutupToast,4500);box.onclick=()=>{clearTimeout(t);antre.length=0;tutupToast()};document.body.append(box)}
const umumkan=a=>{antre.push(...a);tampil()};
let gambarDaftar=()=>{};
let pertama=true;
function salam(){if(!pertama)return;pertama=false;umumkan([...list].reverse().slice(0,5))}
async function cek(){if(document.hidden)return;try{const r=await fetch(live,{cache:'no-store'}),data=bersih(await r.json());
  const baruMasuk=jauh===null?[]:data.slice(jauh.length);jauh=data;list=[...tetap,...data];gambarDaftar();
  if(pertama)salam();else umumkan(baruMasuk.slice(-10))}catch(e){salam()}}
if(live){setTimeout(cek,1500);setInterval(cek,20000);document.addEventListener('visibilitychange',cek)}else setTimeout(salam,2500);

if(!nomor&&!url)return;
const dlg=el('dialog',{id:'donDlg'});document.body.append(dlg);
dlg.append(el('b',{textContent:'☕ Donasi seikhlasnya'}),el('p',{textContent:'Kalender ini gratis. Kalau terbantu, dukunganmu berarti sekali. 🙏'}));
if(nomor){
 const salin=el('button',{type:'button',textContent:'📋 Salin nomor rekening'});
 salin.onclick=async()=>{try{await navigator.clipboard.writeText(nomor.replace(/\s/g,''));salin.textContent='✓ Tersalin'}catch(e){salin.textContent='Tekan lama nomornya untuk menyalin'}};
 dlg.append(el('div',{textContent:String(R.bank||'')}),el('div',{className:'no',textContent:nomor}),el('div',{textContent:R.nama?'a.n. '+R.nama:''}),salin);
 const makasih=el('p',{hidden:true,textContent:'💛 Terima kasih banyak! Semoga rezekimu dilancarkan. Namamu akan muncul setelah transfernya dicek.'});makasih.setAttribute('role','status');
 if(wa.length>=9){const sudah=el('a',{className:'utama',target:'_blank',rel:'noopener',textContent:'✅ Sudah transfer, konfirmasi via WhatsApp',href:`https://wa.me/${wa}?text=${encodeURIComponent('Halo, saya sudah donasi untuk Kalender 2027.\nNama yang boleh ditampilkan di web (atau Hamba Allah): \nPesan (opsional): ')}`});
  sudah.onclick=()=>{makasih.hidden=false};dlg.append(sudah,makasih)}}
if(url)dlg.append(el('a',{href:url,target:'_blank',rel:'noopener',textContent:'Donasi lewat halaman dukungan ↗'}));
const kotak=el('div');dlg.append(kotak);
gambarDaftar=()=>{kotak.replaceChildren();if(!list.length)return;kotak.append(el('p',{textContent:`💛 Terima kasih kepada ${list.length} donatur:`}),el('ul',{},...[...list].reverse().map(d=>el('li',{},el('b',{textContent:d.nama}),d.pesan?` — ${d.pesan}`:''))))};
gambarDaftar();
const tutup=el('button',{type:'button',textContent:'Tutup'});tutup.onclick=()=>dlg.close();dlg.append(tutup);
document.querySelectorAll('.donasi').forEach(a=>{a.hidden=false;a.href='#';a.removeAttribute('target');a.closest('.donasiBox')?.removeAttribute('hidden');a.onclick=e=>{e.preventDefault();dlg.showModal()}});
})();
