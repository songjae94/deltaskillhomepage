// Print-only layout of the exact images verified by guest-workbook's signed read.
(() => {
  'use strict';
  const fail=()=>{throw Error('figure_layout_changed');};
  const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const keys=(o,allowed)=>Object.keys(o).every(k=>allowed.includes(k))&&allowed.every(k=>Object.hasOwn(o,k));
  const pct=value=>typeof value==='number'&&Number.isFinite(value)&&value>0&&value<=100&&Number(value.toFixed(8))===value;
  function validate(layout){
    if(!plain(layout)||!keys(layout,['version','images'])||layout.version!==1||!Array.isArray(layout.images)||!layout.images.length||layout.images.length>100)fail();
    const seen=new Set();
    for(const x of layout.images){
      if(!plain(x)||!keys(x,['section','imageIndex','imageSha256','screenWidthPct','printWidthMm','printReferenceColumnMm'])||!['question','solution'].includes(x.section)||!Number.isInteger(x.imageIndex)||x.imageIndex<0||x.imageIndex>=100||typeof x.imageSha256!=='string'||!/^[a-f0-9]{64}$/.test(x.imageSha256)||!pct(x.screenWidthPct))fail();
      if(![x.printWidthMm,x.printReferenceColumnMm].every(v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=500))fail();
      const ratio=100*x.printWidthMm/x.printReferenceColumnMm;
      if(ratio>100||x.screenWidthPct!==Math.round(ratio*1e8)/1e8)fail();
      const key=x.section+':'+x.imageIndex;if(seen.has(key))fail();seen.add(key);
    }
    for(const section of ['question','solution']){
      const indexes=layout.images.filter(x=>x.section===section).map(x=>x.imageIndex).sort((a,b)=>a-b);
      if(indexes.some((n,i)=>n!==i))fail();
    }
    return layout;
  }
  function applyPrint(body,row,section){
    const layout=row?.metadata?.figureLayout;
    if(layout===undefined)return body; // Existing non-figure-layout rows retain their current behavior.
    validate(layout);if(!['question','solution'].includes(section))fail();
    const entries=layout.images.filter(x=>x.section===section).sort((a,b)=>a.imageIndex-b.imageIndex);
    const images=Array.from(body.querySelectorAll('img'));
    if(images.length!==entries.length)fail();
    images.forEach((img,i)=>{
      const value=img.getAttribute('width'),entry=entries[i];
      if(typeof value!=='string'||!/^(?:0|[1-9]\d{0,2})(?:\.\d{1,8})?%$/.test(value)||Number(value.slice(0,-1))!==entry.screenWidthPct)fail();
      // Byte SHA is checked in Edge read, including the fresh printConfirm response.
      // Only this disposable print DOM gets physical units; source HTML remains intact.
      img.removeAttribute('width');img.style.width=entry.printWidthMm+'mm';
      img.style.maxWidth='none';img.style.maxHeight='none';img.style.height='auto';
      img.dataset.figurePrintMm=String(entry.printWidthMm);
    });
    return body;
  }
  window.DSFigureLayout=Object.freeze({validate,applyPrint});
})();
