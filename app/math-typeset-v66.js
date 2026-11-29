/* 지침 확인: 렌더규격-0903@r1.11 · 수식조판-원칙-1005@r0.3 (스킬: 렌더전수조사)
   One TeX preprocessor for every place on the site that sets TeX itself (front cards, study text items,
   timed sheets, draw samples). It is a line-by-line port of ops scripts/수식조판/수식교정.py
   (fix_tex · bracket_strut · script_frac) plus R4 「본문 분수는 \dfrac」. Same answers as the Python
   self-test (run scripts/tests/math-typeset.cjs). Mathematical content is never changed — only the
   TeX style commands and spacing the printed exam uses. Twice-applied gives the same result. */
((global) => {
  'use strict';
  if (global.DSMathTypeset) return;

  // ---- fix_tex (R1 큰 연산자 · R2 프라임 · R3 \,dx) ----
  const BIG = /(?<!\\displaystyle)(?<!\\displaystyle )\\(int|lim|sum)(?![a-zA-Z])/g;
  const PRIME = /(?<![\^{])\\prime(?![a-zA-Z])/g;
  const DIFF = /(?<=[)\]}|0-9a-zA-Z])\s*d([xtsuy])(?![a-zA-Z_^{(])/g;
  function fixTeX(s) {
    s = s.replace(PRIME, "'");
    s = s.replace(BIG, (m, op) => '\\displaystyle\\' + op);
    if (s.includes('\\int')) s = s.replace(DIFF, (m, v) => '\\,d' + v);
    return s;
  }

  function groupEnd(s, i) {
    if (i >= s.length) return s.length;
    if (s[i] === '{') {
      let depth = 0;
      for (let j = i; j < s.length; j++) {
        if (s[j] === '{') depth++;
        else if (s[j] === '}') { depth--; if (depth === 0) return j + 1; }
      }
      return s.length;
    }
    if (s[i] === '\\') { const m = /^\\[a-zA-Z]+|^\\./.exec(s.slice(i)); return i + (m ? m[0].length : 1); }
    return i + 1;
  }
  function wrapFracs(s) {
    let out = '', i = 0;
    while (i < s.length) {
      const m = /^\\(?:d|t)?frac(?![a-zA-Z])/.exec(s.slice(i));
      if (m) {
        let k = i + m[0].length;
        while (k < s.length && s[k] === ' ') k++;
        const a = groupEnd(s, k), b = groupEnd(s, a);
        out += '{\\tfrac' + s.slice(k, b) + '}';
        i = b; continue;
      }
      out += s[i]; i++;
    }
    return out;
  }
  const INT_LIMIT = /(?:\\(?:int|sum|lim)(?:\\limits)?|\\right[\]).|])\s*(?:_(?:\{(?:[^{}]|\{[^{}]*\})*\}|\\?\w))?\s*$/;
  const DELIM = /\\(?:left|right)\s*(\\\{|\\\}|\\langle|\\rangle|\\lvert|\\rvert|\\vert|\\\||[()\[\]|.])/g;
  const plainDelims = s => s.replace(DELIM, (m, d) => d === '.' ? '' : d);
  const TALL = /\\(?:[dc]?frac|i?int|oint|sum|prod|begin|d?binom|vphantom|lim|over(?:set|brace)|under(?:set|brace)|stackrel|[bB]igg?|left|displaystyle|substack|matrix)(?![a-zA-Z])/;
  const INNER = /\\left\s*(\(|\[|\\\{)((?:(?!\\left|\\right)[\s\S])*?)\\right\s*(\)|\]|\\\})/g;
  const PAIR = { '(': ')', '[': ']', '\\{': '\\}' };
  function baseDelims(tex) {
    if (!tex.includes('\\tfrac') || !tex.includes('\\left')) return tex;
    const keep = [];
    const one = (whole, o, body, c) => {
      const tall = PAIR[o] !== c || body.includes('\x00') || TALL.test(body.split('\\tfrac').join(''));
      if (!tall && body.includes('\\tfrac')) return o + body + c;
      keep.push(whole);
      const mark = tall || body.includes('\\tfrac') ? '\x00' : '\x01';
      return mark + (keep.length - 1) + mark;
    };
    let prev = null;
    while (prev !== tex) { prev = tex; tex = tex.replace(INNER, one); }
    while (/[\x00\x01]/.test(tex)) tex = tex.replace(/[\x00\x01](\d+)[\x00\x01]/g, (m, n) => keep[Number(n)]);
    return tex;
  }
  const FRAC = /\\d?frac(?![a-zA-Z])/;
  function scriptFrac(tex) {
    if (tex.includes('\\tfrac') && !FRAC.test(tex)) return tex;
    let out = '', i = 0;
    const n = tex.length;
    while (i < n) {
      const c = tex[i];
      if ((c === '^' || c === '_') && i + 1 < n && tex[i + 1] === '{') {
        const j = groupEnd(tex, i + 1);
        let inner = tex.slice(i + 2, j - 1);
        if (FRAC.test(inner)) {
          inner = wrapFracs(plainDelims(inner));
          if (c === '^' && inner.startsWith('{\\tfrac') && !INT_LIMIT.test(out)) inner = '\\mkern2mu' + inner;
        }
        out += c + '{' + inner + '}';
        i = j; continue;
      }
      if ((c === '^' || c === '_') && /^\\d?frac(?![a-zA-Z])/.test(tex.slice(i + 1))) {
        let k = i + 1 + /^\\d?frac/.exec(tex.slice(i + 1))[0].length;
        while (k < n && tex[k] === ' ') k++;
        const b = groupEnd(tex, groupEnd(tex, k));
        out += c + '{' + (c === '^' && !INT_LIMIT.test(out) ? '\\mkern2mu' : '') + wrapFracs(tex.slice(i + 1, b)) + '}';
        i = b; continue;
      }
      out += c; i++;
    }
    return baseDelims(out);
  }
  const BRACKET_END = /(?<!\\vphantom\{\\dfrac\{1\}\{2\}\})\\right\](?=(?:[_^](?:\{(?:[^{}]|\{[^{}]*\})*\}|\\[a-zA-Z]+|\w)){1,2})/g;
  const SCRIPTS = /(?:[_^](?:\{(?:[^{}]|\{[^{}]*\})*\}|\\[a-zA-Z]+|\w)){1,2}/y;
  function sqrtBeforeRight(tex) {
    tex = tex.replace(/\\left\[(?!\\,)\s*(?=\\sqrt)/g, '\\left[\\,');
    let out = '', last = 0;
    for (const m of tex.matchAll(/\\right\]/g)) {
      const k = m.index;
      if (k > 0 && tex[k - 1] === '}') {
        let depth = 0, j = k - 1;
        while (j >= 0) {
          if (tex[j] === '}') depth++;
          else if (tex[j] === '{') { depth--; if (depth === 0) break; }
          j--;
        }
        if (j > 0 && /\\sqrt(?:\[[^\]]*\])?$/.test(tex.slice(0, j))) { out += tex.slice(last, k) + '\\,'; last = k; }
      }
    }
    return out + tex.slice(last);
  }
  function bracketStrut(tex) {
    tex = sqrtBeforeRight(tex);
    let out = '', i = 0;
    for (const m of tex.matchAll(BRACKET_END)) {
      SCRIPTS.lastIndex = m.index + m[0].length;
      const tail = (SCRIPTS.exec(tex) || [''])[0];
      out += tex.slice(i, m.index) + (tail.includes('frac') ? '\\vphantom{\\dfrac{1}{2}}' : '') + m[0];
      i = m.index + m[0].length;
    }
    return out + tex.slice(i);
  }

  // Body glyphs keep the surrounding problem/solution baseline, including nested
  // fractions and radicals. Genuine scripts, limits and radical indices retain
  // their authored compact context. Only presentation tokens are rewritten.
  function bodyFrac(tex, literals=null, promoteBody=true) {
    tex=String(tex);let i=0,depth=0;
    const literalNames=new Set(['text','textrm','textnormal','textbf','textmd','textup','textit','textsl','textsf','texttt','textsc','emph','mbox','hbox','operatorname','url']);
    const sizeNames=new Set(['tiny','scriptsize','footnotesize','small','normalsize','large','Large','LARGE','huge','Huge']);
    function keep(value){if(!literals)return value;const key='\uE000'+literals.length+'\uE001';literals.push(value);return key;}
    function space(){const start=i;while(/\s/.test(tex[i]||'')&&i<tex.length)i++;return tex.slice(start,i);}
    function atom(compact,literal=false){const prefix=space();if(i>=tex.length)return prefix;
      if(tex[i]==='{'){i++;return prefix+'{'+scan('}',compact,literal)+'}';}
      if(tex[i]==='\\')return prefix+command(compact,literal);
      return prefix+tex[i++];
    }
    function command(compact,literal){
      const start=i,match=/^\\[a-zA-Z]+|^\\[\s\S]/.exec(tex.slice(i));if(!match)return tex[i++];
      const raw=match[0],name=raw.slice(1);i+=raw.length;
      if(literal)return raw;
      if(name==='verb'){
        if(tex[i]==='*')i++;
        const delimiter=tex[i++];if(!delimiter||/\s/.test(delimiter))throw Error('invalid_verbatim');
        while(i<tex.length&&tex[i]!==delimiter)i++;
        if(i>=tex.length)throw Error('unclosed_verbatim');i++;return keep(tex.slice(start,i));
      }
      if(['def','gdef','edef','xdef','let','futurelet','newcommand','renewcommand','providecommand','newenvironment','renewenvironment','csname','catcode'].includes(name))throw Error('unsupported_macro_definition');
      if(name==='colorbox')return keep(raw+atom(compact,true)+atom(compact,true));
      if(name==='fcolorbox')return keep(raw+atom(compact,true)+atom(compact,true)+atom(compact,true));
      if(['textcolor','href'].includes(name))return raw+atom(compact,true)+atom(compact);
      if(name==='color'||name==='end')return raw+atom(compact,true);
      if(name==='begin'){const environment=atom(compact,true);return raw+environment+(environment.trim()==='{array}'?atom(compact,true):'');}

      if(['frac','dfrac','tfrac'].includes(name))return (compact||!promoteBody?raw:'\\dfrac')+atom(compact)+atom(compact);
      if(name==='sqrt'){let out=raw+space();if(tex[i]==='['){i++;out+='['+scan(']',true,false)+']';}return out+atom(compact);}
      if(literalNames.has(name)){let star='';if(name==='operatorname'&&tex[i]==='*')star=tex[i++];return keep(raw+star+atom(compact,true));}
      if(name==='htmlClass')return raw+atom(compact,true)+atom(compact);
      if(['overset','underset','stackrel'].includes(name))return raw+atom(true)+atom(compact);
      if(name==='substack')return raw+atom(true);
      if(['xrightarrow','xleftarrow'].includes(name)){let out=raw+space();if(tex[i]==='['){i++;out+='['+scan(']',true,false)+']';}return out+atom(true);}
      if(promoteBody&&!compact&&['scriptstyle','scriptscriptstyle'].includes(name))return '\\textstyle';
      if(promoteBody&&!compact&&sizeNames.has(name))return '\\normalsize';
      return raw;
    }
    function scan(end,compact,literal){if(++depth>256)throw Error('fraction_depth_limit');let out='';
      while(i<tex.length){const c=tex[i];
        if(c===end){i++;depth--;return out;}
        if(c==='%'){const start=i;while(i<tex.length&&tex[i]!=='\n')i++;out+=tex.slice(start,i);continue;}
        if(c==='\\'){out+=command(compact,literal);continue;}
        if(c==='{'){i++;out+='{'+scan('}',compact,literal)+'}';continue;}
        if(!literal&&(c==='^'||c==='_')){i++;out+=c+atom(true);continue;}
        out+=c;i++;
      }
      depth--;if(end)throw Error('unbalanced_fraction_group');return out;
    }
    try{return scan(null,false,false);}catch{if(literals)literals.failed=true;return tex;}
  }

  function prepare(tex, options = {}) {
    const original=String(tex),literals=[];
    // Shield exact literal commands through ALL older style/spacing passes too.
    let s=bodyFrac(original,literals,options.bodyFrac!==false);
    if(literals.failed)return original;
    s=scriptFrac(bracketStrut(fixTeX(s)));
    return s.replace(/\uE000(\d+)\uE001/g,(token,index)=>literals[Number(index)]??token);
  }

  const failures = [];
  const escapeHTML = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  // Restore the exact author-owned annotation after presentation-only layout.
  function preserveTeXAnnotation(html, source) {
    return html.replace(/(<annotation\b[^>]*\bencoding=(["'])application\/x-tex\2[^>]*>)[\s\S]*?(<\/annotation>)/gi,
      (all,open,quote,close)=>open+escapeHTML(source)+close);
  }
  // The two canonical marks for tall formulas inside a text line (R5): the line opens around them, the
  // paragraph line-height stays one value.
  function mark(html, display) {
    if (display) return html;
    if (/class="mfrac"/.test(html)) return html.replace('class="katex"', 'class="katex 인라인분수"');
    if (/op-limits|op-symbol/.test(html)) return html.replace('class="katex"', 'class="katex 인라인큰연산"');
    return html;
  }
  function html(tex, options = {}) {
    const display = Boolean(options.display);
    if (!global.katex?.renderToString) throw Object.assign(Error('math_renderer_unavailable'), { code: 'math_renderer_unavailable' });
    try {
      const prepared = prepare(tex, options);
      const functionView=global.DSFunctionArgumentLayoutV1?.prepareDisplayTeX(prepared,{displayMode:display})??prepared;
      const shown = global.DSLimLayoutV1?.prepareDisplayTeX(functionView,{displayMode:display})??functionView;
      const out = global.katex.renderToString(shown, {
        displayMode: display, throwOnError: true, trust: false, output: 'htmlAndMathml',
        strict: options.strict === undefined ? 'ignore' : options.strict, maxExpand: 1000
      });
      const marked = mark(preserveTeXAnnotation(out, String(tex)), display);
      const painted=options.gap && !display ? marked.replace(/class="katex( |")/, (m, end) => 'class="katex wm23-gap' + end) : marked;
      return global.DSNeqPresentationV1?.html(painted)??painted;
    } catch (error) {
      failures.push({ reason: String(error?.message || error).slice(0, 120) });
      if (typeof document !== 'undefined') document.documentElement.dataset.mathTexErrors = String(failures.length);
      if (options.throw) throw error;
      // Never a silent red source: a marked, readable fallback the page checks can count.
      return '<span class="tex-fail" data-tex-fail="">' + escapeHTML(tex) + '</span>';
    }
  }
  // 선지 폭(render_items.mjs 선지폭 · 렌더규격 §2-3): fraction = wider part · \ln-like = 2 · \sqrt = inside + 1.5.
  function choiceWidth(tex) {
    let s = String(tex).replace(/^\s*[①②③④⑤]\s*/, '');
    let guard = 0;
    while (/\\[dt]?frac\s*\{/.test(s) && guard++ < 20) {
      s = s.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/, (m, a, b) => {
        const w = x => choiceWidth(x); return 'W'.repeat(Math.ceil(Math.max(w(a), w(b))));
      });
      if (/\\[dt]?frac\s*\{[^{}]*\{/.test(s)) break;
    }
    s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, (m, a) => 'W'.repeat(Math.ceil(choiceWidth(a) + 1.5)));
    s = s.replace(/\\(?:ln|log|sin|cos|tan|lim|max|min|exp)(?![a-zA-Z])/g, 'WW');
    s = s.replace(/\\[a-zA-Z]+/g, 'W').replace(/[{}\s^_$]/g, '').replace(/\\./g, 'W');
    return s.length;
  }
  const choiceRow = list => { const w = Math.max(0, ...list.map(choiceWidth)); return w <= 3.2 ? 'ch5' : w <= 12 ? 'ch3' : 'ch2'; };

  function dollars(text, escape, options = {}) {
    const parts = String(text).split('$');
    return parts.map((part, i) => i % 2 ? html(part, { ...options, gap: /[^\s(\[{]$/.test(parts[i - 1] || '') && !/(?:^|[\s(])제$/.test(parts[i - 1] || '') && !/^\s*[,.;:)\]]/.test(part) }) : escape(part)).join('');
  }
  global.DSMathTypeset = Object.freeze({ dollars, prepare, fixTeX, scriptFrac, bracketStrut, bodyFrac, preserveTeXAnnotation, html, choiceWidth, choiceRow, failures: () => failures.slice() });
})(typeof window !== 'undefined' ? window : globalThis);
