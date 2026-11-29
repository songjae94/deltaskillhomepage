/* View-only KaTeX0.18.4 geometry rebuilding for known body/display lim.
   Caller keeps original source + original MathML/annotation and uses only the
   returned TeX as its temporary visual render input. Unknown contexts stay as-is. */
((global)=>{'use strict';if(global.DSLimLayoutV1)return;
 const literal=/\\lim(?![A-Za-z])/g;
 function prepareLim(source,{displayMode=false}={}){
  source=String(source);const tokens=Array.from(source.matchAll(literal));if(!tokens.length||global.katex?.version!=='0.18.4'||typeof global.katex.__parse!=='function')return source;
  let tree;try{tree=global.katex.__parse(source,{displayMode,strict:false,trust:false});}catch{return source;}
  const all=[],safe=new Set();
  function collect(node){if(!node||typeof node!=='object')return;if(Array.isArray(node)){node.forEach(collect);return;}if(node.type==='op'&&node.name==='\\lim')all.push(node);for(const[k,v]of Object.entries(node))if(k!=='loc'&&typeof v==='object')collect(v);}
  collect(tree);
  function walk(node,c){if(!node||typeof node!=='object')return;if(Array.isArray(node)){node.forEach(x=>walk(x,c));return;}
   if(node.type==='op'&&node.name==='\\lim'){if(!c.script&&!c.fraction&&(c.display||node.alwaysHandleSupSub&&node.limits)&&node.limits!==false)safe.add(node);return;}
   if(node.type==='supsub'){walk(node.base,c);walk(node.sup,{...c,script:true});walk(node.sub,{...c,script:true});return;}
   if(node.type==='styling'){walk(node.body,{...c,display:node.style==='display'?true:node.style==='text'?false:c.display,script:c.script||['script','scriptscript'].includes(node.style)});return;}
   if(node.type==='genfrac'){walk(node.numer,{...c,fraction:true});walk(node.denom,{...c,fraction:true});return;}
   if(node.type==='sqrt'){walk(node.body,c);walk(node.index,{...c,script:true});return;}
   if(node.type==='sizing'){if(node.size===6)walk(node.body,c);return;}
   if(['ordgroup','font','leftright','mclass','op','accent','accentUnder','horizBrace','smash','phantom','hphantom','vphantom','lap','color'].includes(node.type)){walk(node.body,c);return;}
   // Unknown AST structures are not promoted: their lim nodes remain outside safe.
  }
  walk(tree,{display:displayMode,script:false,fraction:false});
  if(all.length!==tokens.length||all.length===0||all.some(x=>!safe.has(x)))return source;
  return source.replace(literal,'\\mathop{\\large\\mathrm{lim}}\\limits');
 }
 global.DSLimLayoutV1=Object.freeze({prepareLim,prepareDisplayTeX:prepareLim,version:'lim-display-layout-v1',katexVersion:'0.18.4'});
})(typeof window!=='undefined'?window:globalThis);
