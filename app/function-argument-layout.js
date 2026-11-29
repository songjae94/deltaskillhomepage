/* Pinned KaTeX0.18.4 view-only profile for h(±sqrt(N)/D), after bodyFrac.
   Persisted TeX, answers and original MathML/annotation remain caller-owned.
   No generic source replacement: AST sibling identity plus original source
   locations must prove the exact fraction interval. Unknowns stay unchanged. */
((global)=>{'use strict';if(global.DSFunctionArgumentLayoutV1)return;
 function prepareDisplayTeX(source,{displayMode=false}={}){
  source=String(source);if(!source.includes('h')||!source.includes('\\left')||!source.includes('\\dfrac'))return source;const K=global.katex;if(K?.version!=='0.18.4'||typeof K.__parse!=='function')return source;
  let tree;try{tree=K.__parse(source,{displayMode,strict:false,trust:false});}catch{return source;}
  const edits=[];
  const loc=node=>{const l=node?.loc;return l&&Number.isSafeInteger(l.start)&&Number.isSafeInteger(l.end)&&l.start>=0&&l.end>l.start&&l.end<=source.length&&l.lexer?.input===source?l:null;};
  const digits=node=>{const parts=node?.type==='ordgroup'?node.body:[node];if(!Array.isArray(parts)||parts.length<1||parts.length>3||parts.some(x=>x?.type!=='textord'||x.mode!=='math'||!/^\d$/.test(x.text)))return null;const value=parts.map(x=>x.text).join('');return /^(?:0|[1-9][0-9]{0,2})$/.test(value)?value:null;};
  function pair(fn,arg){
   const f=loc(fn),lr=arg?.type==='supsub'?arg.base:arg;
   if(fn?.type!=='mathord'||fn.mode!=='math'||fn.text!=='h'||!f||source.slice(f.start,f.end)!=='h'||lr?.type!=='leftright'||lr.left!=='('||lr.right!==')')return;
   let body=lr.body;if(!Array.isArray(body))return;
   if(body.length===2&&body[0]?.type==='atom'&&body[0].family==='bin'&&body[0].text==='-')body=body.slice(1);
   if(body.length!==1||body[0]?.type!=='styling'||body[0].style!=='display'||body[0].body?.length!==1)return;
   const frac=body[0].body[0];if(frac?.type!=='genfrac'||frac.hasBarLine!==true||frac.continued||frac.leftDelim||frac.rightDelim||frac.barSize)return;
   const nloc=loc(frac.numer),dloc=loc(frac.denom);if(!nloc||!dloc||nloc.end>dloc.start)return;
   const nbody=frac.numer.type==='ordgroup'?frac.numer.body:[frac.numer];if(nbody?.length!==1||nbody[0].type!=='sqrt'||nbody[0].index)return;
   const N=digits(nbody[0].body),D=digits(frac.denom);if(N===null||D===null||Number(D)===0)return;
   const prefix=source.slice(f.end,nloc.start),match=/^\s*\\left\s*\(\s*(-?)\s*\\dfrac\s*$/.exec(prefix);if(!match)return;
   const minus=lr.body.length===2;if(Boolean(match[1])!==minus)return;
   if(!/^\s*$/.test(source.slice(nloc.end,dloc.start)))return;
   // leftright has no own loc in this pinned engine. Its verified denominator
   // endpoint and exact right delimiter prove the closing boundary instead.
   const right=/^\s*\\right\s*\)/.exec(source.slice(dloc.end));if(!right)return;
   const start=f.end+prefix.lastIndexOf('\\dfrac'),end=dloc.end;
   const view='\\tfrac{\\textstyle\\sqrt{'+N+'}\\rule[-.25em]{0pt}{.25em}}{\\textstyle'+D+'\\vphantom{A}}';
   edits.push({start,end,view});
  }
  function walk(node,script=false){if(script||!node||typeof node!=='object')return;
   if(Array.isArray(node)){for(let i=0;i<node.length-1;i++)pair(node[i],node[i+1]);for(const x of node)walk(x,false);return;}
   if(node.type==='ordgroup')walk(node.body,false);
   else if(node.type==='styling'&&!['script','scriptscript'].includes(node.style))walk(node.body,false);
   else if(node.type==='sizing'&&node.size===6)walk(node.body,false);
   // No traversal into text/verb/font, fraction, scripts, limit conditions,
   // arbitrary parentheses or unknown AST structures.
  }
  walk(tree,false);if(!edits.length)return source;
  edits.sort((a,b)=>a.start-b.start);if(edits.some((e,i)=>i&&edits[i-1].end>e.start))return source;
  let out=source;for(let i=edits.length-1;i>=0;i--){const e=edits[i];out=out.slice(0,e.start)+e.view+out.slice(e.end);}
  return out;
 }
 global.DSFunctionArgumentLayoutV1=Object.freeze({prepareDisplayTeX,version:'function-argument-simple-root-v1',katexVersion:'0.18.4',functions:Object.freeze(['h'])});
})(typeof window!=='undefined'?window:globalThis);
