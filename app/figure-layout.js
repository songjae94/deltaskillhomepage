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
  function verify(body,row,section,{checkSource=true}={}){
    body=body.nodeType===9?body.body:body;
    const layout=row?.metadata?.figureLayout;
    if(layout===undefined)return null;
    validate(layout);if(!['question','solution'].includes(section))fail();
    const entries=layout.images.filter(x=>x.section===section).map(x=>({...x})).sort((a,b)=>a.imageIndex-b.imageIndex);
    const images=Array.from(body.querySelectorAll('img'));
    if(images.length!==entries.length)fail();
    const sources=images.map((img,i)=>{
      const value=img.getAttribute('width'),source=img.getAttribute('src');
      if(typeof value!=='string'||!/^(?:0|[1-9]\d{0,2})(?:\.\d{1,8})?%$/.test(value)||Number(value.slice(0,-1))!==entries[i].screenWidthPct)fail();
      if(checkSource&&(typeof source!=='string'||!/^data:image\/(?:png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(source)))fail();
      return {source,value};
    });
    const unchanged=()=>{
      const current=body.querySelectorAll('img');
      if(current.length!==images.length||images.some((img,i)=>current[i]!==img||img.getAttribute('src')!==sources[i].source||img.getAttribute('width')!==sources[i].value))fail();
    };
    return {entries,images,sources,unchanged};
  }
  function paint(checked,width,print){
    checked.images.forEach((img,i)=>{
      img.style.setProperty('width',print?checked.entries[i].printWidthMm+'mm':width*checked.entries[i].screenWidthPct/100+'px','important');
      img.style.setProperty('max-width','none','important');img.style.setProperty('max-height','none','important');img.style.setProperty('height','auto','important');
    });
  }
  async function mount(body,{row,section,column=body}={}){
    body=body.nodeType===9?body.body:body;column=column.nodeType===9?column.body:column;
    const checked=verify(body,row,section);
    if(!checked)return {applied:false,update(){},disconnect(){}};
    if(!column||!(column===body||column.contains(body)))fail();
    await Promise.all(checked.images.map(async(img,i)=>{
      const source=checked.sources[i].source;
      let bytes;try{bytes=Uint8Array.from(atob(source.slice(source.indexOf(',')+1)),c=>c.charCodeAt(0));}catch{fail();}
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
      if(digest!==checked.entries[i].imageSha256)fail();
      await img.decode();
    }));checked.unchanged();
    const props=['width','max-width','max-height','height'];
    const styles=checked.images.map(img=>({had:img.hasAttribute('style'),props:props.map(p=>[p,img.style.getPropertyValue(p),img.style.getPropertyPriority(p)])}));
    let active=true;
    function restore(){checked.images.forEach((img,i)=>{for(const [p,v,priority] of styles[i].props){if(v)img.style.setProperty(p,v,priority);else img.style.removeProperty(p);}if(!styles[i].had&&!img.getAttribute('style'))img.removeAttribute('style');});}
    function update({print=false}={}){
      if(!active)return;
      try{checked.unchanged();}catch(error){restore();throw error;}
      const css=column.ownerDocument.defaultView.getComputedStyle(column);
      const width=column.clientWidth-(parseFloat(css.paddingLeft)||0)-(parseFloat(css.paddingRight)||0);
      if(print||width>0)paint(checked,width,print);else restore();
    }
    function disconnect(){if(!active)return;active=false;restore();}
    try{update();}catch(error){disconnect();throw error;}
    return {applied:true,update,disconnect};
  }
  function applyPrint(body,row,section){
    const checked=verify(body,row,section,{checkSource:false});if(!checked)return body;
    // Legacy synchronous print path: SHA is verified by the Edge signed read.
    // Validate the complete local set before the first mutation.
    checked.images.forEach((img,i)=>{
      img.removeAttribute('width');img.style.width=checked.entries[i].printWidthMm+'mm';
      img.style.maxWidth='none';img.style.maxHeight='none';img.style.height='auto';
      img.dataset.figurePrintMm=String(checked.entries[i].printWidthMm);
    });
    return body;
  }
  window.DSFigureLayout=Object.freeze({validate,verify,mount,applyPrint});
})();
