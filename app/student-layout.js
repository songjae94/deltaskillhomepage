// Screen equation layout after typesetting. Callers own fonts, observers and events.
(() => {
  'use strict';
  const mounted=new WeakMap(),pending=new WeakSet(),sheets=new WeakMap();
  const styles=`
    [data-ds-student-layout] table {max-width:100%;break-inside:auto}
    [data-ds-student-layout] tr {break-inside:avoid}
    [data-ds-student-layout] table.sol-fit-table {width:100%!important;table-layout:fixed}
    [data-ds-student-layout] .sol-fit-table :is(td,th) {width:auto!important;min-width:0;white-space:normal;overflow-wrap:anywhere}
    [data-ds-student-layout] .sol-fit-table col {width:auto!important}
    [data-ds-student-layout] .sol-wrap-parent {display:block;box-sizing:border-box;white-space:normal!important;max-width:100%}
    [data-ds-student-layout] .sol-reflow-line {padding-left:0!important;text-indent:0!important}
    [data-ds-student-layout] .katex.sol-own-line {display:block!important;max-width:100%;text-align:left!important}
    [data-ds-student-layout] .katex.sol-wrap-math {display:block!important;white-space:normal!important;text-align:left!important;max-width:100%}
    [data-ds-student-layout] .sol-wrap-math>.katex-html {display:block;white-space:normal;text-align:left}
    [data-ds-student-layout] .sol-math-line {display:block;white-space:nowrap;line-height:1.65;break-inside:avoid;text-align:left}
    [data-ds-student-layout] .sol-math-line + .sol-math-line {margin-top:.22em}
    [data-ds-student-layout] .sol-math-line>.sol-math-phrase {display:inline-block;white-space:nowrap}
    [data-ds-student-layout] .sol-aligned-line {text-align:left!important}
    [data-ds-student-layout] .sol-aligned-line.katex-display {padding-inline-start:0!important}
    [data-ds-student-layout] .sol-aligned-line>.katex {text-align:left!important}
  `;
  function sheet(doc){
    let state=sheets.get(doc);
    if(!state){const node=doc.createElement('style');node.textContent=styles;(doc.head||doc.documentElement).append(node);state={node,count:0};sheets.set(doc,state);}
    state.count++;
    return ()=>{if(--state.count===0){state.node.remove();sheets.delete(doc);}};
  }
  function prepare(flow,undo){
    const doc=flow.ownerDocument,win=doc.defaultView;
    function addClass(el,name){if(!el.classList.contains(name)){const had=el.hasAttribute('class');el.classList.add(name);undo.push(()=>{el.classList.remove(name);if(!had&&!el.getAttribute('class'))el.removeAttribute('class');});}}
    const layout=win.getComputedStyle(flow),gap=parseFloat(layout.columnGap)||0;
    const count=parseInt(layout.columnCount,10)||1;
    const inner=flow.clientWidth-(parseFloat(layout.paddingLeft)||0)-(parseFloat(layout.paddingRight)||0);
    const width=(inner-gap*(count-1))/count,pitch=width+gap;
    if(width<1)return;
    const columnX=el=>{const x=el.getBoundingClientRect().left-flow.getBoundingClientRect().left;return x-Math.floor((x+1)/pitch)*pitch;};
    for(const table of flow.querySelectorAll('table')){
      if(table.getBoundingClientRect().width>width+1)addClass(table,'sol-fit-table');
    }
    const blockFor=math=>math.closest('td,th,p,li,.katex-display,div,article')||flow;
    function available(math) {
      const block=blockFor(math),style=win.getComputedStyle(block);
      return Math.min(block.clientWidth||width,width)-(parseFloat(style.paddingLeft)||0)-(parseFloat(style.paddingRight)||0);
    }
    const formulas=[...flow.querySelectorAll('.katex')].filter(math=>!math.parentElement.closest('.katex'));
    function atoms(math) {
      return [...math.querySelectorAll(':scope > .katex-html > :is(.base,.katex-base)')].flatMap(base=>[...base.children].filter(node=>!node.matches('.strut,.katex-strut')));
    }
    function equation(math){
      const nodes=atoms(math);
      const index=nodes.findIndex(n=>n.classList.contains('mrel')&&n.textContent.trim()==='=');
      if(index<0)return null;
      const isLeading=nodes.slice(0,index).every(n=>!n.textContent.trim());
      return {math,sign:nodes[index],leading:isLeading};
    }
    // A continuation must be the next line, with no intervening prose or other formula.
    function follows(first,next){
      if(first.math.closest('article')!==next.math.closest('article'))return false;
      const range=doc.createRange();range.setStartAfter(first.math);range.setEndBefore(next.math);
      const contents=range.cloneContents();
      if(contents.textContent.trim()||contents.querySelector('math,.katex,img,svg,table'))return false;
      return blockFor(first.math)!==blockFor(next.math)||Boolean(contents.querySelector('br'));
    }
    const continuations=new Map();let previous=null,anchor=null;
    for(const math of formulas){
      const row=equation(math);
      if(row?.leading&&previous&&anchor&&follows(previous,row)){
        for(const el of [anchor.math.closest('.katex-display'),row.math.closest('.katex-display')])el&&addClass(el,'sol-aligned-line');
        continuations.set(math,anchor);
      }else anchor=row&&!row.leading?row:null;
      previous=row;
    }
    // Preserve each top-level KaTeX atom (fractions, radicals, scripts, matrices and limits
    // stay internally intact). A relation or binary operator starts the next phrase.
    function wrap(math,room,offset) {
      const html=math.querySelector(':scope > .katex-html'),nodes=atoms(math);
      if(!html||!nodes.length||math.classList.contains('sol-wrap-math'))return;
      const bases=html.querySelectorAll(':scope > :is(.base,.katex-base)');
      // Preserve explicit line breaks, tags and other KaTeX top-level structures.
      if([...html.children].some(child=>!child.matches('.base,.katex-base')))return;
      const natural=[...bases].reduce((sum,b)=>sum+b.getBoundingClientRect().width,0);
      if(natural+offset<=room+0.5)return;
      const original=[...html.childNodes],baseChildren=[...bases].map(base=>[base,[...base.childNodes]]);
      undo.push(()=>{for(const [base,children] of baseChildren)base.replaceChildren(...children);html.replaceChildren(...original);});
      const groups=[];let group;
      for(const node of nodes){
        if(!group||node.matches('.mrel,.mbin')||(group.lastElementChild?.classList.contains('mpunct'))){
          group=doc.createElement('span');group.className='sol-math-phrase';groups.push(group);
        }
        group.append(node);
      }
      addClass(math,'sol-wrap-math');
      for(let p=math.parentElement;p&&p!==blockFor(math);p=p.parentElement)addClass(p,'sol-wrap-parent');
      const word=math.closest('.어절');if(word)addClass(word,'sol-wrap-parent');
      html.replaceChildren();
      let line;
      function start(pad){
        line=doc.createElement('span');line.className='sol-math-line';line.style.paddingInlineStart=pad+'px';html.append(line);
      }
      start(offset);
      let indent=offset;
      for(const phrase of groups){
        const node=phrase.firstElementChild;
        line.append(phrase);
        if(line.children.length>1 && phrase.getBoundingClientRect().right>line.getBoundingClientRect().right+0.5){
          const pad=phrase.getBoundingClientRect().width+indent<=room?indent:0;
          start(pad);line.append(phrase);
        }
        if(node?.classList.contains('mrel')&&node.textContent.trim()==='='&&!indent){
          indent=Math.max(0,node.getBoundingClientRect().left-line.getBoundingClientRect().left);
        }
      }
    }
    for(const math of formulas){
      // An intact formula may fit the column but overflow because preceding
      // inline content consumes its starting space. Move only that formula's
      // own ancestry to a line before considering any atom-level wrapping.
      const block=blockFor(math),css=win.getComputedStyle(block),rect=math.getBoundingClientRect();
      const edge=Math.min(block.getBoundingClientRect().right-(parseFloat(css.paddingRight)||0)-(parseFloat(css.borderRightWidth)||0),flow.getBoundingClientRect().right-(parseFloat(layout.paddingRight)||0)-(parseFloat(layout.borderRightWidth)||0));
      if(rect.right>edge+0.5){
        for(let p=math.parentElement;p&&p!==block;p=p.parentElement){
          const parentCss=win.getComputedStyle(p);
          // The source continuation uses hanging padding plus a negative first-line
          // indent. Once broken into blocks, that padding consumes real math room.
          if((parseFloat(parentCss.textIndent)||0)<0&&(parseFloat(parentCss.paddingLeft)||0)>0)addClass(p,'sol-reflow-line');
          addClass(p,'sol-wrap-parent');
        }
        addClass(math,'sol-own-line');
      }
      const anchor=continuations.get(math);
      const sign=anchor&&equation(math)?.sign;
      const offset=sign?Math.max(0,columnX(anchor.sign)-columnX(sign)):0;
      wrap(math,available(math),offset);
      if(offset&&!math.classList.contains('sol-wrap-math')){
        const first=math.querySelector(':scope > .katex-html > :is(.base,.katex-base)');
        if(first){const hadStyle=first.hasAttribute('style'),value=first.style.getPropertyValue('margin-inline-start'),priority=first.style.getPropertyPriority('margin-inline-start');undo.push(()=>{if(value)first.style.setProperty('margin-inline-start',value,priority);else first.style.removeProperty('margin-inline-start');if(!hadStyle&&!first.getAttribute('style'))first.removeAttribute('style');});first.style.marginInlineStart=offset+'px';}
      }
    }
    // A formula can fit the column while its attached Korean ending does not.
    // Allow one break before that ending, leaving the math and shorter words untouched.
    for(const word of flow.querySelectorAll('.어절')){
      if(word.getBoundingClientRect().width<=available(word)+1)continue;
      const math=word.querySelector('.katex');
      if(!math || word.querySelectorAll('.katex').length!==1)continue;
      let tail=math;
      while(tail.parentElement!==word && !tail.nextSibling)tail=tail.parentElement;
      const suffix=tail.nextSibling;
      if(!suffix || !/^[가-힣]/u.test(suffix.textContent.trimStart()))continue;
      addClass(word,'sol-wrap-parent');
      const br=doc.createElement('wbr');tail.after(br);undo.push(()=>br.remove());
    }
  }
  // body: a sanitized content Element, or a Document whose body is that content.
  // column: complete content column (never an individual choice); defaults to body.
  // update({print:true}) restores original equation visuals and uses exact print mm.
  async function mount(body,{row,section,column=body}={}){
    body=body.nodeType===9?body.body:body;column=column.nodeType===9?column.body:column;
    if(!body||!column||!(column===body||column.contains(body))||!['question','solution'].includes(section))throw Error('student_layout_invalid');
    if(mounted.has(body)||pending.has(body))throw Error('student_layout_already_mounted');
    if(row?.metadata?.figureLayout!==undefined&&!window.DSFigureLayout?.mount)throw Error('figure_layout_unavailable');
    pending.add(body);
    let figure;try{figure=window.DSFigureLayout?.mount?await window.DSFigureLayout.mount(body,{row,section,column}):null;}finally{pending.delete(body);}
    // Async verification may finish after another caller mounted the same root.
    if(mounted.has(body)){figure?.disconnect();throw Error('student_layout_already_mounted');}
    const release=sheet(body.ownerDocument),marker=body.getAttribute('data-ds-student-layout');
    body.setAttribute('data-ds-student-layout','');
    let active=true,undo=[];
    function reset(){for(let i=undo.length-1;i>=0;i--)undo[i]();undo=[];}
    function update({print=false}={}){
      if(!active)return;
      reset();
      try{figure?.update({print});if(!print&&section==='solution')prepare(body,undo);}catch(error){reset();throw error;}
    }
    function disconnect(){
      if(!active)return;active=false;reset();figure?.disconnect();release();
      if(marker===null)body.removeAttribute('data-ds-student-layout');else body.setAttribute('data-ds-student-layout',marker);
      mounted.delete(body);
    }
    const handle={update,disconnect};mounted.set(body,handle);
    try{update();}catch(error){disconnect();throw error;}
    return handle;
  }
  window.DSStudentLayout=Object.freeze({mount});
})();
