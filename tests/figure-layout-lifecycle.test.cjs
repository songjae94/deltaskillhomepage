const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{webcrypto,createHash}=require('node:crypto');
const source=fs.readFileSync(require('node:path').join(__dirname,'../app/figure-layout.js'),'utf8');
function setup(){
 const context={window:{},crypto:webcrypto,atob};vm.runInNewContext(source,context);return context.window.DSFigureLayout;
}
const bytes=Buffer.from('verified image fixture'),src='data:image/png;base64,'+bytes.toString('base64');
function image(){
 const attrs=new Map([['width','40%'],['src',src]]),props=new Map(),priority=new Map();
 return {attrs,props,style:{getPropertyValue:p=>props.get(p)||'',getPropertyPriority:p=>priority.get(p)||'',setProperty(p,v,q){props.set(p,v);priority.set(p,q||'');attrs.set('style','owned')},removeProperty(p){props.delete(p);priority.delete(p);if(!props.size)attrs.set('style','')}},getAttribute:k=>attrs.get(k)??null,hasAttribute:k=>attrs.has(k),removeAttribute:k=>attrs.delete(k),decode:async()=>{}};
}
function fixture(){
 const img=image(),images=[img],body={clientWidth:320,querySelectorAll:()=>images,contains:x=>x===body,ownerDocument:{defaultView:{getComputedStyle:()=>({paddingLeft:'10px',paddingRight:'10px'})}}};
 const entry={section:'question',imageIndex:0,imageSha256:createHash('sha256').update(bytes).digest('hex'),screenWidthPct:40,printWidthMm:32.4,printReferenceColumnMm:81};
 return {body,img,images,row:{metadata:{figureLayout:{version:1,images:[entry]}}}};
}
test('async mount same DOM screen resize / print / disconnect preserves source and original owned style',async()=>{
 const f=fixture();f.img.style.setProperty('width','17px','important');f.img.style.setProperty('color','black');const before=f.img.getAttribute('src');
 const h=await setup().mount(f.body,{row:f.row,section:'question'});assert.equal(f.img.props.get('width'),'120px');
 for(const width of [1200,390,320,1200]){f.body.clientWidth=width;h.update();assert.equal(f.img.props.get('width'),(width-20)*.4+'px');}
 h.update({print:true});assert.equal(f.img.props.get('width'),'32.4mm');h.update();assert.equal(f.img.props.get('width'),'472px');
 h.disconnect();h.disconnect();assert.equal(f.img.props.get('width'),'17px');assert.equal(f.img.props.get('color'),'black');assert.equal(f.img.getAttribute('src'),before);assert.equal(f.img.getAttribute('width'),'40%');
});
test('rejected digest does not mutate any figure',async()=>{
 const f=fixture();f.row.metadata.figureLayout.images[0].imageSha256='a'.repeat(64);await assert.rejects(setup().mount(f.body,{row:f.row,section:'question'}));assert.equal(f.img.props.size,0);
});
test('pending decode source swap rejects with no mutation',async()=>{
 const f=fixture();f.img.decode=async()=>{f.img.attrs.set('src','data:image/png;base64,QQ==')};await assert.rejects(setup().mount(f.body,{row:f.row,section:'question'}));assert.equal(f.img.props.size,0);
});
test('failed later image never partially styles earlier image',async()=>{
 const f=fixture(),second=image();f.images.push(second);const entry={...f.row.metadata.figureLayout.images[0],imageIndex:1,imageSha256:'a'.repeat(64)};f.row.metadata.figureLayout.images.push(entry);await assert.rejects(setup().mount(f.body,{row:f.row,section:'question'}));assert.equal(f.img.props.size,0);assert.equal(second.props.size,0);
});
test('later width and index substitution fail closed and remove owned styles',async()=>{
 for(const kind of ['width','index']){const f=fixture(),h=await setup().mount(f.body,{row:f.row,section:'question'});if(kind==='width')f.img.attrs.set('width','39%');else f.images[0]=image();assert.throws(()=>h.update());assert.equal(f.img.props.size,0);h.disconnect();}
});
test('invalid section and unknown metadata reject before any mutation',async()=>{
 for(const kind of ['section','extra']){const f=fixture();if(kind==='extra')f.row.metadata.figureLayout.images[0].foo=true;await assert.rejects(setup().mount(f.body,{row:f.row,section:kind==='section'?'answer':'question'}));assert.equal(f.img.props.size,0);}
});
test('missing metadata is optional and never verifies or mutates images',async()=>{const f=fixture();const h=await setup().mount(f.body,{row:{},section:'question'});h.update({print:true});h.disconnect();assert.equal(f.img.props.size,0)});
