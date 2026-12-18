// Result card / link preview canvas, PNG download, Web Share with fallbacks.
import { t, icon, notify, appAddress, canonical } from './ui.js';
import { track } from './analytics.js';

// All dimensions are output pixels. Only the illustration and short public copy are variable.
const family = '"Segoe UI","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
const ink = '#172341';
const colors = {
  gold:['#fff0c6','#f5d079','#814500'],
  mint:['#d9f8ed','#96e0c8','#00664e'],
  sky:['#e5ebff','#b2bff2','#3547cc']
};
const images = new Map();
const kit = name => new URL(name, import.meta.url).href;
async function image(src) {
  if (!images.has(src)) {
    const img = new Image();
    img.src = src;
    images.set(src,img.decode().then(()=>img));
  }
  try { return await images.get(src); }
  catch (error) { images.delete(src); throw error; } // allow a retry after a network failure
}
function box(ctx,x,y,w,h,r,color) {
  ctx.fillStyle=color;
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
}
function place(ctx,img,x,y,w,h){
  const k = Math.min(w/img.naturalWidth,h/img.naturalHeight);
  const width=img.naturalWidth*k, height=img.naturalHeight*k;
  ctx.drawImage(img,x+(w-width)/2,y+(h-height)/2,width,height);
}
function text(ctx,value,x,y,size,weight=700,color=ink,align='left') {
  ctx.textAlign=align;
  ctx.textBaseline='middle';
  ctx.fillStyle=color;
  ctx.font=weight+' '+size+'px '+family;
  ctx.fillText(value,x,y);
}
// Fit into a fixed box, preferring spaces, then graphemes. Never silently crop a result.
function fit(ctx,copy,{x,y,w,h,start,min,lines,weight=800,color=ink,center=false}) {
  const value=copy.trim().replace(/\s+/g,' ');
  if(!value || value.length>300) throw RangeError('copy');
  const split=s=>typeof Intl.Segmenter==='function'
    ? Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(s),p=>p.segment)
    : Array.from(s);
  for(let size=start;size>=min;size-=2){
    const leading=size*1.23;
    ctx.font=weight+' '+size+'px '+family;
    const wide=s=>ctx.measureText(s).width>w-6;
    const rows=[];
    let row='';
    for (const token of value.split(' ')){
      const test=row ? row+' '+token : token;
      if(!wide(test)){row=test;continue;}
      if(row) rows.push(row);
      row='';
      if(wide(token)){
        for(const g of split(token)){
          if(wide(row+g)){rows.push(row);row='';}
          row+=g;
        }
      }else row=token;
    }
    rows.push(row);
    if(rows.length>lines || rows.length*leading>h || rows.some(wide)) continue;
    rows.forEach((s,i)=>text(ctx,s,center?x+w/2:x,y+h/2+(i-(rows.length-1)/2)*leading,
      size,weight,color,center?'center':'left'));
    return;
  }
  throw RangeError('copy');
}
function sign(ctx,logo,x,y) {
  place(ctx,logo,x,y-36,72,72);
  text(ctx,'by',x+94,y,28,400,'#343942');
  ctx.letterSpacing='3px';
  text(ctx,'NANGMAN',x+136,y,28,700,'#111');
  ctx.letterSpacing='0px';
}
function dots(ctx,w,h,color){
  ctx.save();ctx.fillStyle=color;ctx.globalAlpha=.55;
  for(let y=12;y<h;y+=30) for(let x=12;x<w;x+=30){
    ctx.beginPath();ctx.arc(x,y,2.8,0,2*Math.PI);ctx.fill();
  }
  ctx.restore();
}
// kind: 'result' 1080x1350 or 'og' 1200x630. theme: gold | mint | sky.
// art: image address relative to the page (same origin, square or landscape SVG/PNG).
// Throws RangeError when copy is empty or too long to fit.
export async function renderCard({kind='result',app,title,body,theme,art,address=appAddress}) {
  if(!['og','result'].includes(kind)) throw Error('kind');
  const isOg=kind==='og';
  const [panel,pattern,accent]=colors[theme];
  const [mark,logo,picture]=await Promise.all([kit('mark.svg'),kit('nangman_logo_bk_2.png'),new URL(art,document.baseURI).href].map(image));
  await document.fonts.ready;
  const c=document.createElement('canvas');
  c.width=isOg?1200:1080;c.height=isOg?630:1350;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#fffdf8';ctx.fillRect(0,0,c.width,c.height);
  if(isOg){
    ctx.save();
    ctx.beginPath();ctx.arc(1060,310,460,0,2*Math.PI);ctx.clip();
    ctx.fillStyle=panel;ctx.fillRect(0,0,1200,630);dots(ctx,1200,630,pattern);
    ctx.restore();
    place(ctx,mark,68,62,54,54);
    fit(ctx,app,{x:138,y:42,w:447,h:94,start:38,min:24,lines:2});
    fit(ctx,title,{x:68,y:154,w:510,h:206,start:82,min:48,lines:2});
    fit(ctx,body,{x:70,y:373,w:494,h:118,start:34,min:24,weight:500,lines:3,color:'#414e64'});
    place(ctx,picture,608,85,552,460);
    sign(ctx,logo,70,551);
  } else {
    place(ctx,mark,68,58,62,62);
    text(ctx,'Mini Apps',150,89,43,800);
    fit(ctx,app,{x:534,y:43,w:470,h:92,start:36,min:24,lines:2,center:true,color:accent});
    box(ctx,48,168,984,1008,68,panel);
    ctx.save();
    ctx.beginPath();ctx.roundRect(48,168,984,1008,68);ctx.clip();
    dots(ctx,c.width,675,pattern);ctx.restore();
    place(ctx,picture,150,205,780,478);
    fit(ctx,title,{x:100,y:701,w:880,h:240,start:152,min:60,lines:2,center:true});
    fit(ctx,body,{x:120,y:953,w:840,h:158,start:48,min:34,lines:3,weight:500,center:true,color:accent});
    sign(ctx,logo,70,1254);
    const line=address.replace(/^https?:\/\//,'');
    let size=30;
    do ctx.font='600 '+size+'px '+family; while(ctx.measureText(line).width>590 && --size>18);
    text(ctx,line,1008,1254,size,600,ink,'right');
  }
  return c;
}
function png(canvas){
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG')),'image/png'));
}

export async function cardFile(data,name) {
  return new File([await png(await renderCard(data))],name,{type:'image/png'});
}
export function saveCard(file){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(file);link.download=file.name;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  track('card_save');
}
// Opens the device share sheet. Resolves 'shared', 'cancelled' or 'unsupported'.
async function sheet(payload) {
  if(!navigator.share || (payload.files && !navigator.canShare?.(payload))) return 'unsupported';
  try { await navigator.share(payload); return 'shared'; }
  catch(error) { return error.name==='AbortError' ? 'cancelled' : 'unsupported'; }
}
// Image plus app address. Returns the same three results so the page can show a hint.
export async function shareCard(file, message=document.title) {
  let result=await sheet({files:[file],text:message+' '+canonical});
  if(result==='unsupported') result=await sheet({files:[file]});
  if(result==='shared') track('card_share');
  return result;
}
// Address only. Falls back to a copy dialog.
export async function shareLink(heading=t('share')) {
  const result=await sheet({title:document.title,url:canonical});
  if(result==='shared') track('link_share');
  if(result!=='unsupported') return;
  const dialog=document.createElement('dialog');
  dialog.setAttribute('aria-labelledby','share-title');
  dialog.innerHTML='<div class="row"><h2 id="share-title"></h2><button class="close">'+icon('close')+'</button></div>'+
    '<input aria-label="URL" readonly><button class="btn"></button>';
  const [close,copy]=dialog.querySelectorAll('button');
  const field=dialog.querySelector('input');
  dialog.querySelector('h2').textContent=heading;
  close.setAttribute('aria-label',t('close'));
  copy.textContent=t('copy_link');
  field.value=canonical;
  close.onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  copy.onclick=async()=>{
    try {
      await navigator.clipboard.writeText(canonical);
      track('link_copy');
      dialog.close();
      notify(t('link_copied'));
    } catch { field.select(); copy.textContent=t('copy_selected'); }
  };
  document.body.append(dialog);
  dialog.showModal();
  field.select();
}
