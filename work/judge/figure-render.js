/* Canonical MathML and exact embedded image preservation for administrator previews. */
(() => {
'use strict';
function cleanFigureBody(html,method){
 const template=document.createElement('template');template.innerHTML=html;
 const annotations=[...template.content.querySelectorAll('annotation')].map(n=>n.textContent);
 for(const node of template.content.querySelectorAll('*')){if(['script','style','iframe','object','embed','foreignObject'].includes(node.localName)||[...node.attributes].some(a=>/^on/i.test(a.name)||/^(?:src|href|xlink:href)$/i.test(a.name)&&!(node.localName==='img'&&a.name==='src'&&/^data:image\/(?:png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/]+=*$/i.test(a.value))||a.name==='style'&&/url\s*\(|expression\s*\(/i.test(a.value)))throw Error('unsafe_figure');if(node.localName==='svg'&&(!node.closest('.katex-html')||[...node.querySelectorAll('*')].some(n=>n.localName!=='path')))throw Error('unsafe_svg');}
 // Keep the canonical MathML; the supplied KaTeX visual duplicate is not source mathematics.
 for(const node of [...template.content.querySelectorAll('.katex')]){const maths=node.querySelectorAll('.katex-mathml math');if(maths.length!==1)throw Error('math_source');node.replaceWith(maths[0].cloneNode(true));}
 if(JSON.stringify(annotations)!==JSON.stringify([...template.content.querySelectorAll('annotation')].map(n=>n.textContent)))throw Error('math_changed');
 const imageSources=[...template.content.querySelectorAll('img')].map(n=>n.getAttribute('src'));
 const percentages=[];const widths=[];for(const img of template.content.querySelectorAll('img')){const width=img.getAttribute('width');let pct=null;if(width!==null&&/^\d+\.\d+%$/.test(width)){const n=Number(width.slice(0,-1));if(!Number.isFinite(n)||n<=0||n>100||width.split('.')[1].length>9)throw Error('figure_percentage');pct=width;img.removeAttribute('width');}percentages.push(pct);const style=img.getAttribute('style');let mm=null;if(style!==null){const match=style.match(/^width:([0-9]+(?:\.[0-9]+)?)mm;max-width:100%;height:auto;?$/);if(!match||Number(match[1])<=0||Number(match[1])>200)throw Error('figure_width');mm=Number(match[1]);img.removeAttribute('style');}widths.push(mm);}
 const clean=window.DSJudgeRender[method](template.innerHTML);const images=clean.querySelectorAll('img');if(images.length!==widths.length||[...images].some((img,i)=>img.getAttribute('src')!==imageSources[i]))throw Error('figure_count');images.forEach((img,i)=>{if(percentages[i]!==null)img.setAttribute('width',percentages[i]);if(widths[i]!==null){img.style.width=widths[i]+'mm';img.style.maxWidth='100%';img.style.height='auto';}});return clean;
}
window.DSFigureBodyV1=Object.freeze({clean:cleanFigureBody});
})();
