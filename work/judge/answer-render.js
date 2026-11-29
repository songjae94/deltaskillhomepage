/* Display only: exact answer DTOs and their bindings are never changed. */
(() => {
 'use strict';
 const ns='http://www.w3.org/1998/Math/MathML';
 const unsafe=/\\(?:href|url|includegraphics|htmlClass|htmlId|htmlStyle|htmlData|def|gdef|newcommand|renewcommand|let|input|include|write|csname)\b/;
 const markup=/<\s*\/?\s*(?:script|img|svg|iframe|style|a|div|span|p|b|strong|math|object|embed|input)\b[^>]*>/i;
 const escaped=(s,i)=>{let n=0;while(i>0&&s[--i]==='\\')n++;return n%2===1;};
 function pieces(value){
  if(typeof value!=='string'||!value.trim()||value.length>16000)throw Error('answer_format');
  const parts=[];let text=0,i=0;
  while(i<value.length){
   let open='',close='',display=false;
   if(!escaped(value,i)){
    if(value.startsWith('\\(',i)){open='\\(';close='\\)';}
    else if(value.startsWith('\\[',i)){open='\\[';close='\\]';display=true;}
    else if(value[i]==='$'){open=value[i+1]==='$'?'$$':'$';close=open;display=open==='$$';}
    else if(value.startsWith('\\)',i)||value.startsWith('\\]',i))throw Error('answer_delimiter');
   }
   if(!open){i++;continue;}
   if(i>text)parts.push({text:value.slice(text,i)});
   let end=i+open.length;
   while(end<value.length&&(!value.startsWith(close,end)||escaped(value,end)))end++;
   if(end===value.length)throw Error('answer_delimiter');
   const tex=value.slice(i+open.length,end);
   if(!tex.trim()||unsafe.test(tex))throw Error('answer_math');
   parts.push({tex,display});i=end+close.length;text=i;
   if(parts.length>64)throw Error('answer_size');
  }
  if(text<value.length)parts.push({text:value.slice(text)});
  if(parts.some(part=>part.text!==undefined&&markup.test(part.text)))throw Error('answer_format');
  return parts;
 }
 function render(container,value){
  try{
   const parts=pieces(value),maths=[];
   for(const part of parts)if(part.tex!==undefined){
    if(window.katex?.version!=='0.18.4'||typeof window.WebMathRendererV23?.typeset!=='function')throw Error('answer_engine');
    // Apply the shared typesetting rules before the canonical annotation path.
    if(typeof window.DSMathTypeset?.prepare!=='function')throw Error('answer_rules');
    part.tex=window.DSMathTypeset.prepare(part.tex);
    // Preflight rejects malformed TeX; no returned HTML is inserted here.
    window.katex.renderToString(part.tex,{displayMode:part.display,throwOnError:true,trust:false,strict:false,maxExpand:1000,maxSize:25});
   }
   const fragment=document.createDocumentFragment();
   for(const part of parts){
    if(part.text!==undefined){fragment.append(document.createTextNode(part.text));continue;}
    const math=document.createElementNS(ns,'math'),semantics=document.createElementNS(ns,'semantics');
    const row=document.createElementNS(ns,'mrow'),annotation=document.createElementNS(ns,'annotation');
    math.setAttribute('display',part.display?'block':'inline');annotation.setAttribute('encoding','application/x-tex');annotation.textContent=part.tex;
    semantics.append(row,annotation);math.append(semantics);fragment.append(math);maths.push(math);
   }
   container.replaceChildren(fragment);
   if(maths.length){window.WebMathRendererV23.typeset(container);if(maths.some(math=>math.parentNode))throw Error('answer_render');}
   container.dataset.answerState='ready';return {ok:true};
  }catch{
   // Keep the original DTO unchanged; never expose broken formula commands in the UI.
   container.replaceChildren();
   const warning=document.createElement('span');warning.className='rp-missing jb-missing';warning.textContent=' · 정답 표시 형식 확인 필요';container.append(warning);
   container.dataset.answerState='invalid';return {ok:false};
  }
 }
 window.DSJudgeAnswer=Object.freeze({render});
})();
