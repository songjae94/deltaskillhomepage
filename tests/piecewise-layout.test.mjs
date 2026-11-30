import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const require=createRequire(import.meta.url),katex=require('../app/assets/vendor/katex-0.18.4/katex.min.js');
const ctx={katex};vm.runInNewContext(await readFile(new URL('../app/piecewise-layout.js',import.meta.url),'utf8'),ctx);
vm.runInNewContext(await readFile(new URL('../app/math-typeset-v66.js',import.meta.url),'utf8'),ctx);
const renderer=await readFile(new URL('../app/math-render-v23.js',import.meta.url),'utf8');
vm.runInNewContext(renderer.replace('const api={expectedVersion,','const api={_canonicalHTML:canonicalHTML,expectedVersion,'),ctx);
const source=String.raw`f(x)=\begin{cases}\dfrac{1}{x+1}&x<0\\\sqrt{x^2+1}&0\le x<1\\2^{\frac12}&x\ge1\end{cases}`;
const prepare=(tex,options={displayMode:true})=>ctx.DSPiecewiseLayoutV1.prepareDisplayTeX(tex,options);
const node=(localName,...parts)=>({localName,children:parts.filter(p=>typeof p==='object'),textContent:parts.map(p=>typeof p==='object'?p.textContent:p).join(''),getAttribute:()=>null});
const table=()=>node('mtable',node('mtr',node('mtd',node('mi','x')),node('mtd',node('mi','x'),node('mo','<'),node('mn','0'))),node('mtr',node('mtd',node('msqrt',node('mi','x'))),node('mtd',node('mi','x'),node('mo','≥'),node('mn','0'))));
test('three mixed fraction/radical/exponent rows receive spacing with exact source tokens preserved',()=>{
 const shown=prepare(source);assert.notEqual(shown,source);assert.equal((shown.match(/\[\.56em\]/g)||[]).length,2);
 assert.equal(shown.replaceAll('[.56em]',''),source);assert.equal(prepare(shown),shown);assert.doesNotThrow(()=>katex.renderToString(shown,{throwOnError:true,displayMode:true}));
 for(const command of [String.raw`\sqrt[3]{x}`,String.raw`\frac{x+1}{x-1}`,String.raw`\dfrac{1}{2}`,String.raw`\log x`]){const tex=String.raw`f(x)=\begin{cases}x&x<0\\`+command+String.raw`&x\ge0\end{cases}`;assert.equal((prepare(tex).match(/\[\.56em\]/g)||[]).length,1);assert.equal(prepare(tex).replaceAll('[.56em]',''),tex);}
});
test('inline, script cases, matrix, explicit row gaps, starred breaks and source macros stay unchanged',()=>{
 assert.equal(prepare(source,{displayMode:false}),source);
 for(const tex of [String.raw`2^{\begin{cases}x&x<0\\x^2&x\ge0\end{cases}}`,String.raw`\begin{matrix}x&1\\2&3\end{matrix}`,String.raw`\begin{cases}x&x<0\\[1em]\sqrt{x}&x\ge0\end{cases}`,String.raw`\begin{cases}x&x<0\\*x^2&x\ge0\end{cases}`,String.raw`\def\f{x}\begin{cases}\f&x<0\\\f&x\ge0\end{cases}`])assert.equal(prepare(tex),tex);
});
test('exact direct MathML opening brace/table matches wrapped cases and preserves original trees',()=>{
 const direct=node('math',node('mo','{'),table()),wrapped=node('math',node('mrow',node('mo','{'),table())),before=JSON.stringify(direct);
 const shown=ctx.WebMathRendererV23.toTeX(direct);assert.equal(shown,ctx.WebMathRendererV23.toTeX(wrapped));assert(shown.startsWith(String.raw`\begin{cases}`));assert(shown.includes(String.raw`\sqrt{x}`));assert.equal(JSON.stringify(direct),before);assert.doesNotThrow(()=>katex.renderToString(shown,{throwOnError:true,strict:'error',displayMode:true}));
 assert(ctx.WebMathRendererV23.toTeX(node('math',table())).startsWith(String.raw`\begin{array}`));
 assert(!ctx.WebMathRendererV23.toTeX(node('math',node('mo','['),table())).includes(String.raw`\begin{cases}`));
});
test('canonical presentation retains original TeX annotation after spacing repair',()=>{
 const html=ctx.WebMathRendererV23._canonicalHTML(source,true);
 const annotation=html.match(/<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>/)[1].replaceAll('&amp;','&').replaceAll('&lt;','<').replaceAll('&gt;','>');
 assert.equal(annotation,source);assert(!annotation.includes('[.56em]'));assert(html.includes('mfrac'));assert(html.includes('sqrt'));
});
