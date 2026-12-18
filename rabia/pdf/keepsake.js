/* Rabia'nın notlarını ve anılarını (fotoğraflarıyla) tek bir A4 PDF'e dizer.
   Kullanım: const blob = await makeKeepsake(feed, (yapılan, toplam) => {...}) */
(function(){
const BASE='/rabia/pdf/';
const C={coral:[255,93,115],plum:[43,22,48],sun:[255,210,63],soft:[109,85,112],line:[241,217,221],
  pink:[255,194,204],sunNote:[255,226,122],mint:[185,240,214],sky:[191,224,255],white:[255,255,255]};
const NOTE={pink:C.pink,sun:C.sunNote,mint:C.mint,sky:C.sky};
const W=210,H=297,M=18,CW=W-2*M;

function loadScript(src){return new Promise((res,rej)=>{if(window.jspdf)return res();const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('kütüphane'));document.head.appendChild(s)})}
async function b64(url){const r=await fetch(url);if(!r.ok)throw new Error('yazı tipi');const u=new Uint8Array(await r.arrayBuffer());let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)}
// Yazı tiplerinde olmayan karakterleri (emoji vb.) çıkar
const clean=t=>String(t??'').replace(/\r/g,'').replace(/[^\u0020-\u007E\u00A0-\u017F\u0218-\u021B\u2010-\u203A\u20AC\u2122\u2665\u2764\n]/g,'').replace(/[ \t]{2,}/g,' ').replace(/[ \t]+\n/g,'\n').trim();
const fmt=(s,o={day:'numeric',month:'long',year:'numeric'})=>{if(!s)return'';const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('tr-TR',o)};

async function loadImage(url){
  const r=await fetch(url);if(!r.ok)throw new Error('foto');
  const blob=await r.blob();
  const data=await new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=rej;f.readAsDataURL(blob)});
  const dim=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res({w:i.naturalWidth,h:i.naturalHeight});i.onerror=rej;i.src=data});
  return{data,...dim};
}

window.makeKeepsake=async function(feed,photoUrl,onProgress){
  await loadScript(BASE+'jspdf.umd.min.js');
  const{jsPDF}=window.jspdf;
  const doc=new jsPDF({unit:'mm',format:'a4',compress:true});
  const[n4,n7,b8]=await Promise.all([b64(BASE+'nunito-400.ttf'),b64(BASE+'nunito-700.ttf'),b64(BASE+'baloo-800.ttf')]);
  doc.addFileToVFS('n4.ttf',n4);doc.addFont('n4.ttf','Nunito','normal');
  doc.addFileToVFS('n7.ttf',n7);doc.addFont('n7.ttf','Nunito','bold');
  doc.addFileToVFS('b8.ttf',b8);doc.addFont('b8.ttf','Baloo','bold');
  const font=(f,st,size,col)=>{doc.setFont(f,st);doc.setFontSize(size);doc.setTextColor(...col)};
  const fill=c=>doc.setFillColor(...c);

  const p=feed.party||{},name=clean(p.name)||'Rabia',w=feed.wishes||[],m=feed.memories||[];

  /* Kapak */
  fill(C.coral);doc.rect(0,0,W,H,'F');
  // mumlar
  const k=Math.max(3,Math.min(w.length,12)),span=Math.min(150,k*13);
  for(let i=0;i<k;i++){
    const x=W/2-span/2+(k===1?span/2:i*span/(k-1));
    fill([[255,210,63],[191,224,255],[185,240,214],[255,194,204]][i%4]);doc.roundedRect(x-1.6,78,3.2,16,1,1,'F');
    fill(C.sun);doc.ellipse(x,73.5,2.4,4,'F');fill([255,246,196]);doc.ellipse(x,74.6,1.1,2,'F');
  }
  font('Nunito','bold',16,C.white);doc.text('İyi ki doğdun,',W/2,118,{align:'center'});
  font('Baloo','bold',64,C.white);doc.text(name,W/2,145,{align:'center'});
  if(p.bday){font('Nunito','bold',15,C.white);doc.text(fmt(p.bday),W/2,162,{align:'center'})}
  fill(C.plum);doc.roundedRect(W/2-62,178,124,18,9,9,'F');
  font('Nunito','bold',13,C.sun);
  doc.text(`Arkadaşların sana ${w.length} not${m.length?' ve '+m.length+' anı':''} bıraktı.`,W/2,189,{align:'center'});
  font('Nunito','normal',10,C.white);doc.text('Bu defter sadece senin için hazırlandı.',W/2,H-20,{align:'center'});

  let y=M;
  const newPage=()=>{doc.addPage();y=M};
  const ensure=h=>{if(y+h>H-M-8)newPage()};
  const heading=t=>{font('Baloo','bold',30,C.plum);doc.text(t,M,y+10);y+=20};

  /* Notlar */
  if(w.length){
    newPage();heading('Sana yazılanlar');
    for(const x of w){
      font('Nunito','normal',12.5,C.plum);
      const lines=doc.splitTextToSize(clean(x.text)||' ',CW-16),lh=5.9;
      const h=10+lines.length*lh+12;
      if(h>H-2*M-8){ // çok uzun not: sayfalara böl
        let rest=lines;
        while(rest.length){const fit=Math.max(1,Math.floor((H-M-8-y-22)/lh));const part=rest.slice(0,fit);rest=rest.slice(fit);
          const hh=10+part.length*lh+(rest.length?6:12);ensure(hh);fill(NOTE[x.color]||C.pink);doc.roundedRect(M,y,CW,hh,4,4,'F');
          font('Nunito','normal',12.5,C.plum);doc.text(part,M+8,y+10,{lineHeightFactor:1.33});
          if(!rest.length){font('Nunito','bold',13,C.plum);doc.text('— '+(clean(x.from_name)||'Bir arkadaşın'),M+CW-8,y+hh-5,{align:'right'})}
          y+=hh+6;if(rest.length)newPage()}
        continue;
      }
      ensure(h);fill(NOTE[x.color]||C.pink);doc.roundedRect(M,y,CW,h,4,4,'F');
      font('Nunito','normal',12.5,C.plum);doc.text(lines,M+8,y+10,{lineHeightFactor:1.33});
      font('Nunito','bold',13,C.plum);doc.text('— '+(clean(x.from_name)||'Bir arkadaşın'),M+CW-8,y+h-5,{align:'right'});
      y+=h+6;
    }
  }

  /* Anılar ve fotoğraflar */
  if(m.length){
    newPage();heading('Seninle anılarımız');
    const total=m.filter(x=>x.photo_path).length;let done=0;onProgress&&onProgress(0,total);
    for(const x of m){
      const title=clean(x.title)||'Anı',meta=[fmt(x.mem_date),clean(x.from_name)].filter(Boolean).join(' · '),txt=clean(x.text);
      let img=null;
      if(x.photo_path){try{img=await loadImage(photoUrl(x.photo_path))}catch(e){}done++;onProgress&&onProgress(done,total)}
      font('Nunito','normal',11.5,C.plum);
      const tl=txt?doc.splitTextToSize(txt,CW-(img?0:16)):[];
      let iw=0,ih=0;
      if(img){const maxW=CW-10,maxH=118;const r=Math.min(maxW/img.w,maxH/img.h);iw=img.w*r;ih=img.h*r}
      const head=15,body=img?ih+14:(tl.length?10+tl.length*5.4+6:0),tail=img&&tl.length?4+tl.length*5.4:0;
      ensure(head+body+tail+8);
      font('Baloo','bold',17,C.plum);doc.text(title,M,y+7);
      font('Nunito','normal',10,C.soft);doc.text(meta,M,y+12.5);y+=head;
      if(img){
        // polaroid çerçeve
        const fx=M+(CW-iw)/2-5;fill([235,226,232]);doc.roundedRect(fx+1,y+1,iw+10,ih+12,1.5,1.5,'F');
        fill(C.white);doc.setDrawColor(...C.line);doc.roundedRect(fx,y,iw+10,ih+12,1.5,1.5,'FD');
        try{doc.addImage(img.data,'JPEG',fx+5,y+5,iw,ih,undefined,'FAST')}catch(e){}
        y+=ih+16;
        if(tl.length){font('Nunito','normal',11.5,C.plum);doc.text(tl,M,y+3,{lineHeightFactor:1.33});y+=tl.length*5.4+2}
      }else if(tl.length){
        fill(C.sunNote);const bh=10+tl.length*5.4;doc.roundedRect(M,y,CW,bh,3,3,'F');
        font('Nunito','bold',12,C.plum);doc.text(tl,M+8,y+8,{lineHeightFactor:1.33});y+=bh+4;
      }
      y+=8;
    }
  }

  /* Sayfa numaraları (kapak hariç) */
  const pages=doc.getNumberOfPages();
  for(let i=2;i<=pages;i++){doc.setPage(i);font('Nunito','normal',9,C.soft);doc.text(`${name} · ${i-1} / ${pages-1}`,W/2,H-9,{align:'center'})}
  return doc.output('blob');
};
})();
