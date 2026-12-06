/* Presentation only for the pinned KaTeX0.18.4 negated-equals overlay.
   Never edit TeX, MathML, answers, DTO/source bytes, or immutable artifacts. */
((global)=>{'use strict';if(global.DSNeqPresentationV1)return;
 const css='.katex .ds-neq-slash-v1{display:inline-block;transform:scaleY(.68);transform-origin:50% 50%}';
 const mark=root=>{let count=0;for(const glyph of root.querySelectorAll('.katex-html .rlap > .katex-inner > .mord > .mrel')){
  if(glyph.textContent!=='\uE020'||glyph.childElementCount)continue;
  let relation=glyph.parentElement;while(relation&&!relation.classList.contains('katex-html')){
   if(relation.classList.contains('mrel')&&Array.from(relation.children).some(x=>x.classList.contains('mrel')&&x.childElementCount===0&&x.textContent==='=')&&Array.from(relation.children).some(x=>x.classList.contains('nobreak'))){if(!glyph.classList.contains('ds-neq-slash-v1')){glyph.classList.add('ds-neq-slash-v1');count++;}break;}
   relation=relation.parentElement;
  }
 }return count;};
 const html=value=>{const t=document.createElement('template');t.innerHTML=String(value);mark(t.content);return t.innerHTML;};
 global.DSNeqPresentationV1=Object.freeze({mark,html,css,version:'neq-slash-v1',katexVersion:'0.18.4'});
})(typeof window!=='undefined'?window:globalThis);
