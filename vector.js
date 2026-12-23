/* Ekspor PDF vektor: meniru perintah canvas yang dipakai draw(), teks diubah jadi outline (tidak ada font yang bisa hilang). */
(function(){
const cache={};
async function loadFont(name,w){const k=name+w;if(!cache[k])cache[k]=fetch(FONT_FILES[name][w]).then(r=>{if(!r.ok)throw new Error('Font '+name+' gagal dimuat.');return r.arrayBuffer()}).then(b=>cache[k].font=opentype.parse(b));return cache[k]}
window.loadOutlineFonts=names=>Promise.all([...new Set([...names,'Poppins','Dancing Script'])].filter(n=>FONT_FILES[n]).flatMap(n=>Object.keys(FONT_FILES[n]).map(w=>loadFont(n,w))));
function pick(name,w){if(!FONT_FILES[name])name='Poppins';const ws=Object.keys(FONT_FILES[name]).map(Number).sort((a,b)=>Math.abs(a-w)-Math.abs(b-w));return cache[name+ws[0]].font}

const n2=v=>+v.toFixed(3);
function rgba(c){let h=c.slice(1);if(h.length<5)h=[...h].map(x=>x+x).join('');const p=i=>parseInt(h.substr(i,2),16)/255;return[p(0),p(2),p(4),h.length===8?p(6):1]}
function color([r,g,b],cmyk){if(!cmyk)return[r,g,b];const m=Math.max(r,g,b);return m?[(m-r)/m,(m-g)/m,(m-b)/m,1-m]:[0,0,0,1]}

class Ctx{
 constructor(cmyk,images){this.cmyk=cmyk;this.images=images;this.used=new Set();this.alphas=new Map();this.out=[];this.stack=[];this.path=[];this.cur=null;
  this.s={m:[1,0,0,1,0,0],fillStyle:'#000000',strokeStyle:'#000000',globalAlpha:1,lineWidth:1,lineCap:'butt',lineJoin:'miter',dash:[],font:'10px Poppins',textAlign:'left',textBaseline:'alphabetic'};
  for(const k of Object.keys(this.s))if(k!=='m'&&k!=='dash')Object.defineProperty(this,k,{get:()=>this.s[k],set:v=>{this.s[k]=v}})}
 save(){this.stack.push({...this.s,m:[...this.s.m]});this.out.push('q')}
 restore(){if(this.stack.length){this.s=this.stack.pop();this.out.push('Q')}}
 _mul(a,b,c,d,e,f){const[A,B,C,D,E,F]=this.s.m;this.s.m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F]}
 translate(x,y){this._mul(1,0,0,1,x,y)}
 rotate(t){this._mul(Math.cos(t),Math.sin(t),-Math.sin(t),Math.cos(t),0,0)}
 scale(x,y){this._mul(x,0,0,y,0,0)}
 get _k(){const m=this.s.m;return Math.hypot(m[0],m[1])}
 _p(x,y){const[a,b,c,d,e,f]=this.s.m;return n2(a*x+c*y+e)+' '+n2(b*x+d*y+f)}
 beginPath(){this.path=[];this.cur=null}
 moveTo(x,y){this.path.push(this._p(x,y)+' m');this.cur=[x,y];this.start=[x,y]}
 lineTo(x,y){if(!this.cur)return this.moveTo(x,y);this.path.push(this._p(x,y)+' l');this.cur=[x,y]}
 bezierCurveTo(a,b,c,d,x,y){if(!this.cur)this.moveTo(a,b);this.path.push(this._p(a,b)+' '+this._p(c,d)+' '+this._p(x,y)+' c');this.cur=[x,y]}
 quadraticCurveTo(a,b,x,y){if(!this.cur)this.moveTo(a,b);const[px,py]=this.cur;this.bezierCurveTo(px+2/3*(a-px),py+2/3*(b-py),x+2/3*(a-x),y+2/3*(b-y),x,y)}
 closePath(){if(this.cur){this.path.push('h');this.cur=this.start}}
 ellipse(x,y,rx,ry,rot,a0,a1,ccw){const T=2*Math.PI;let d=a1-a0;if(!ccw){if(d>=T)d=T;else d=((d%T)+T)%T}else{if(d<=-T)d=-T;else d=((d%T)-T)%T}
  const cs=Math.cos(rot),sn=Math.sin(rot),P=(u,v)=>[x+u*cs-v*sn,y+u*sn+v*cs],at=t=>P(rx*Math.cos(t),ry*Math.sin(t));
  const s=at(a0);this.cur?this.lineTo(...s):this.moveTo(...s);const n=Math.max(1,Math.ceil(Math.abs(d)/(Math.PI/2))),h=d/n,k=4/3*Math.tan(h/4);
  for(let i=0;i<n;i++){const t=a0+i*h,u=t+h;this.bezierCurveTo(...P(rx*(Math.cos(t)-k*Math.sin(t)),ry*(Math.sin(t)+k*Math.cos(t))),...P(rx*(Math.cos(u)+k*Math.sin(u)),ry*(Math.sin(u)-k*Math.cos(u))),...at(u))}}
 arc(x,y,r,a0,a1,ccw){this.ellipse(x,y,r,r,0,a0,a1,ccw)}
 rect(x,y,w,h){this.moveTo(x,y);this.lineTo(x+w,y);this.lineTo(x+w,y+h);this.lineTo(x,y+h);this.closePath()}
 roundRect(x,y,w,h,r){r=Math.max(0,Math.min(+r||0,w/2,h/2));const Q=Math.PI/2;this.moveTo(x+r,y);this.arc(x+w-r,y+r,r,-Q,0);this.arc(x+w-r,y+h-r,r,0,Q);this.arc(x+r,y+h-r,r,Q,2*Q);this.arc(x+r,y+r,r,2*Q,3*Q);this.closePath()}
 _alpha(a){const k='G'+Math.round(a*1000);this.alphas.set(k,n2(Math.max(0,Math.min(1,a))));this.out.push(`/${k} gs`)}
 _paint(style,stroke){const c=rgba(typeof style==='string'?style:'#000000');this._alpha(this.s.globalAlpha*c[3]);this.out.push(color(c,this.cmyk).map(n2).join(' ')+' '+(this.cmyk?(stroke?'K':'k'):(stroke?'RG':'rg')))}
 _pen(){const s=this.s;this.out.push(`${n2(s.lineWidth*this._k)} w ${{butt:0,round:1,square:2}[s.lineCap]} J ${{miter:0,round:1,bevel:2}[s.lineJoin]} j [${s.dash.map(n2).join(' ')}] 0 d`)}
 setLineDash(d){this.s.dash=d}
 fill(){if(!this.path.length)return;this._paint(this.s.fillStyle);this.out.push(this.path.join('\n'),'f')}
 stroke(){if(!this.path.length)return;this._paint(this.s.strokeStyle,true);this._pen();this.out.push(this.path.join('\n'),'S')}
 clip(){if(this.path.length)this.out.push(this.path.join('\n'),'W n')}
 _with(fn){const p=this.path,c=this.cur,st=this.start;this.beginPath();fn();this.path=p;this.cur=c;this.start=st}
 fillRect(x,y,w,h){const g=this.s.fillStyle;
  if(typeof g!=='string'){const N=40,dy=g.y1-g.y0||1;for(let i=0;i<N;i++){const yy=y+h*i/N,t=Math.max(0,Math.min(1,(yy+h/N/2-g.y0)/dy));let a=g.stops[0],b=g.stops[g.stops.length-1];const A=rgba(a[1]),B=rgba(b[1]),m=A.map((v,j)=>v+(B[j]-v)*t);
     this.s.fillStyle='#'+m.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');this._with(()=>{this.rect(x,yy,w,h/N);this.fill()})}this.s.fillStyle=g;return}
  this._with(()=>{this.rect(x,y,w,h);this.fill()})}
 strokeRect(x,y,w,h){this._with(()=>{this.rect(x,y,w,h);this.stroke()})}
 createLinearGradient(x0,y0,x1,y1){return{y0,y1,stops:[],addColorStop(o,c){this.stops.push([o,c])}}}
 _font(){const m=this.s.font.match(/^(\d+)?\s*([\d.]+)px\s*"?([^",]+)"?/);return{f:pick(m[3].trim(),+(m[1]||400)),size:+m[2]}}
 measureText(t){const{f,size}=this._font();return{width:f.getAdvanceWidth(String(t),size)}}
 _glyphs(t,x,y){const{f,size}=this._font(),w=f.getAdvanceWidth(t,size),a=this.s.textAlign;if(a==='center')x-=w/2;else if(a==='right')x-=w;
  if(this.s.textBaseline==='middle')y+=size*.35;
  this.beginPath();for(const c of f.getPath(t,x,y,size).commands){if(c.type==='M')this.moveTo(c.x,c.y);else if(c.type==='L')this.lineTo(c.x,c.y);else if(c.type==='C')this.bezierCurveTo(c.x1,c.y1,c.x2,c.y2,c.x,c.y);else if(c.type==='Q')this.quadraticCurveTo(c.x1,c.y1,c.x,c.y);else this.closePath()}}
 fillText(t,x,y){this._with(()=>{this._glyphs(String(t),x,y);this.fill()})}
 strokeText(t,x,y){this._with(()=>{this._glyphs(String(t),x,y);this.stroke()})}
 drawImage(img,...a){const W=img.naturalWidth||img.width,H=img.naturalHeight||img.height;
  let sx=0,sy=0,sw=W,sh=H,x,y,w,h;if(a.length===8)[sx,sy,sw,sh,x,y,w,h]=a;else[x,y,w=W,h=H]=a;
  let id=this.images.get(img);if(!id){id={name:'I'+this.images.size,img};this.images.set(img,id)}this.used.add(id);
  const kx=w/sw,ky=h/sh;this.save();this.beginPath();this.rect(x,y,w,h);this.clip();this._alpha(this.s.globalAlpha);
  const[A,B,C,D,E,F]=this.s.m,ix=x-sx*kx,iy=y-sy*ky,iw=W*kx,ih=H*ky;
  this.out.push([A*iw,B*iw,-C*ih,-D*ih,A*ix+C*(iy+ih)+E,B*ix+D*(iy+ih)+F].map(n2).join(' ')+' cm',`/${id.name} Do`);this.restore();this.beginPath()}
}

async function deflate(bytes){const cs=new CompressionStream('deflate'),w=cs.writable.getWriter();w.write(bytes);w.close();return new Uint8Array(await new Response(cs.readable).arrayBuffer())}
async function imageObject(img,cmyk){const W=img.naturalWidth||img.width,H=img.naturalHeight||img.height,k=Math.min(1,4000/Math.max(W,H)),c=document.createElement('canvas');c.width=Math.round(W*k);c.height=Math.round(H*k);
 const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#ffffff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
 let data,filter,space;
 if(cmyk){const d=g.getImageData(0,0,c.width,c.height).data,o=new Uint8Array(d.length);for(let i=0;i<d.length;i+=4){const m=Math.max(d[i],d[i+1],d[i+2]);if(m){o[i]=(m-d[i])*255/m+.5;o[i+1]=(m-d[i+1])*255/m+.5;o[i+2]=(m-d[i+2])*255/m+.5}o[i+3]=255-m}data=await deflate(o);filter='FlateDecode';space='DeviceCMYK'}
 else{data=new Uint8Array(await(await new Promise(r=>c.toBlob(r,'image/jpeg',.95))).arrayBuffer());filter='DCTDecode';space='DeviceRGB'}
 const dict=`/Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /BitsPerComponent 8 /ColorSpace /${space} /Filter /${filter}`;c.width=c.height=0;return{dict,data}}

/* opt: {list, W, H, bleed, marks, cmyk, draw(ctx,page,pxPerMm,bleed), progress(i)} */
window.vectorPDF=async function(opt){
 const{W,H,bleed:b,cmyk}=opt,S=72/25.4,mk=opt.marks?8:0,pt=v=>n2(v*S);
 const parts=[],off=[];let len=0,n=2;const enc=new TextEncoder();
 const put=x=>{if(typeof x==='string')x=enc.encode(x);parts.push(x);len+=x.length};
 const obj=(id,dict,stream)=>{off[id]=len;put(`${id} 0 obj\n`);if(stream){put(`<<${dict} /Length ${stream.length}>>\nstream\n`);put(stream);put('\nendstream\nendobj\n')}else put(dict+'\nendobj\n')};
 put('%PDF-1.5\n');const kids=[],images=new Map(),ids=new Map();
 for(let i=0;i<opt.list.length;i++){opt.progress?.(i);await new Promise(r=>setTimeout(r,20));
  const ctx=new Ctx(cmyk,images);opt.draw(ctx,opt.list[i],S,b);while(ctx.stack.length)ctx.restore();
  const MW=W+2*(b+mk),MH=H+2*(b+mk);
  /* isi digambar dengan sumbu y ke bawah, dibalik ke koordinat PDF */
  let c=`q 1 0 0 -1 ${pt(mk)} ${pt(mk+H+2*b)} cm\n0 0 ${pt(W+2*b)} ${pt(H+2*b)} re W n\n${ctx.out.join('\n')}\nQ\n`;
  if(mk){const t=mk+b,L=(x1,y1,x2,y2)=>c+=`${pt(x1)} ${pt(y1)} m ${pt(x2)} ${pt(y2)} l S\n`;c+=`${cmyk?'1 1 1 1 K':'0 0 0 RG'} 0.25 w\n`;
   for(const x of[t,t+W]){L(x,0,x,mk-1);L(x,MH-mk+1,x,MH)}for(const y of[t,t+H]){L(0,y,mk-1,y);L(MW-mk+1,y,MW,y)}}
  for(const im of ctx.used)if(!ids.has(im)){const o=await imageObject(im.img,cmyk),id=++n;obj(id,o.dict,o.data);ids.set(im,id)}
  const ct=++n,pg=++n;obj(ct,'/Filter /FlateDecode',await deflate(enc.encode(c)));
  const xo=[...ctx.used].map(im=>`/${im.name} ${ids.get(im)} 0 R`).join(' '),gs=[...ctx.alphas].map(([k,a])=>`/${k} <</ca ${a} /CA ${a}>>`).join(' ');
  obj(pg,`<</Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(MW)} ${pt(MH)}] /BleedBox [${pt(mk)} ${pt(mk)} ${pt(mk+W+2*b)} ${pt(mk+H+2*b)}] /TrimBox [${pt(mk+b)} ${pt(mk+b)} ${pt(mk+b+W)} ${pt(mk+b+H)}] /Resources <</XObject <<${xo}>> /ExtGState <<${gs}>>>> /Contents ${ct} 0 R>>`);
  kids.push(pg+' 0 R')}
 obj(1,'<</Type /Catalog /Pages 2 0 R>>');obj(2,`<</Type /Pages /Count ${kids.length} /Kids [${kids.join(' ')}]>>`);
 const xr=len;let x=`xref\n0 ${n+1}\n0000000000 65535 f \n`;for(let i=1;i<=n;i++)x+=String(off[i]).padStart(10,'0')+' 00000 n \n';
 put(x+`trailer\n<</Size ${n+1} /Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`);
 return new Blob(parts,{type:'application/pdf'})};
})();
