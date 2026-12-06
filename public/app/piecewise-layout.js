/* Candidate presentation only; source MathML/annotation are restored by the shared renderer. */
((g)=>{'use strict';if(g.DSPiecewiseLayoutV1)return;
 const CLASS='ds-piecewise-line-v1';
 function casesArrays(source){
  if(!g.katex?.__parse||!String(source).includes('\\begin{cases}'))return[];
  const result=[];try{const ast=g.katex.__parse(source,{throwOnError:true,trust:false,strict:false});
   function visit(nodes){for(const n of nodes||[]){if(n.type==='leftright'&&n.left==='\\{'&&n.right==='.'&&n.body?.length===1&&n.body[0].type==='array'){const a=n.body[0];if(a.body?.length>=2&&a.body.length<=5&&a.body.every(r=>r.length===2))result.push(a);}
    else if(['styling','ordgroup','font'].includes(n.type)&&Array.isArray(n.body)&&!(n.type==='styling'&&['script','scriptscript'].includes(n.style)))visit(n.body);}}
   visit(ast);return result;
  }catch{return[];}
 }
 function bounds(node){const p=[];function walk(n){if(Array.isArray(n)){n.forEach(walk);return;}if(!n||typeof n!=='object')return;if(n.loc&&Number.isInteger(n.loc.start)&&Number.isInteger(n.loc.end))p.push([n.loc.start,n.loc.end]);for(const[k,v]of Object.entries(n))if(k!=='loc'&&k!=='lexer'&&v&&typeof v==='object')walk(v);}walk(node);return p.length?[Math.min(...p.map(x=>x[0])),Math.max(...p.map(x=>x[1]))]:null;}
 function prepareDisplayTeX(source,{standalone=false,displayMode=false}={}){source=String(source);if(!standalone&&!displayMode)return source;
  // Macro bodies can be referenced repeatedly through the same source loc.
  // Unsupported definition/assignment expansion remains entirely unchanged.
  if(/\\(?:newcommand|renewcommand|providecommand|def|gdef|edef|xdef|let|futurelet|global|long|outer|csname|endcsname|expandafter|catcode)(?![A-Za-z@])/.test(source)||/\\\\\*/.test(source))return source;const arrays=casesArrays(source),edits=[];if(!arrays.length)return source;
  for(const a of arrays){if(a.rowGaps?.some(Boolean))return source;for(let i=0;i<a.body.length-1;i++){const left=bounds(a.body[i]),right=bounds(a.body[i+1]);if(!left||!right)return source;const gap=source.slice(left[1],right[0]);
    // Command nodes such as sqrt/genfrac omit their command-prefix loc. The
    // next row's first located child can therefore begin inside its argument.
    // Pin the sole row break after the completed previous row, rather than
    // requiring the entire gap to be whitespace plus the break.
    const breaks=[...gap.matchAll(/\\\\/g)];if(breaks.length!==1||!/^\s*$/.test(gap.slice(0,breaks[0].index)))return source;
    const at=left[1]+breaks[0].index+2;edits.push([at,at,'[.56em]']);}}
  edits.sort((a,b)=>b[0]-a[0]);for(let i=1;i<edits.length;i++)if(edits[i][1]>edits[i-1][0])return source;for(const[a,b,v]of edits)source=source.slice(0,a)+v+source.slice(b);return source;
 }
 function mark(root){const lines=[];if(root?.matches?.('.cond-line.수식줄'))lines.push(root);lines.push(...root?.querySelectorAll?.('.cond-line.수식줄')||[]);for(const line of lines){const math=line.querySelectorAll('.katex');const source=math.length===1?math[0].querySelector('annotation[encoding="application/x-tex"]')?.textContent:'';const valid=!!source&&casesArrays(source).length===1;line.classList.toggle(CLASS,valid);}return root;}
 function html(html){if(!g.document)return html;const t=g.document.createElement('template');t.innerHTML=String(html);mark(t.content);return t.innerHTML;}
 const css='.ds-piecewise-line-v1{display:inline-block;box-sizing:border-box;max-width:100%;padding-inline-start:2em;margin-block:.65em;vertical-align:middle;text-indent:0;break-inside:avoid}.ds-piecewise-line-v1>.katex-display{margin:0;padding:0;text-align:left}.ds-piecewise-line-v1 .katex-display>.katex{text-align:left;padding-left:0}@media print{.ds-piecewise-line-v1{overflow:visible}}';
 g.DSPiecewiseLayoutV1=Object.freeze({prepareDisplayTeX,mark,html,css});
})(typeof window!=='undefined'?window:globalThis);
