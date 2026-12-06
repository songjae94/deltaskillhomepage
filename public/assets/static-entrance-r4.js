/* Synthetic homepage demonstrations only. No app bootstrap, API, account or storage. */
(() => {
  'use strict';
  const root = document.querySelector('.static-entrance');
  if (!root) return;
  const content = root.querySelector('#content');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let scene = 0, paused = motion.matches, timer, introTimer, replayFocus;
  let question = 0, mode = 25;
  const durations = [11000, 10000, 10000, 18000];
  function schedule() {
    clearTimeout(timer);
    if (!paused && !document.hidden && root.querySelector('#intro')?.hidden !== false)
      timer = setTimeout(() => show((scene + 1) % 4), durations[scene]);
  }
  function playback() {
    root.classList.toggle('static-paused', paused || document.hidden);
    const button = root.querySelector('[data-cinema-pause]');
    if (button) {
      button.textContent = paused ? '▶' : 'Ⅱ';
      button.setAttribute('aria-label', paused ? '배경 재생' : '배경 일시정지');
      button.setAttribute('aria-pressed', String(paused));
    }
    root.querySelectorAll('video').forEach(video => {
      video.muted = true; video.loop = true;
      if (paused || document.hidden) video.pause();
      else video.play().catch(() => {});
    });
    schedule();
  }
  function pause() { paused = true; playback(); }
  function updateSteps(track) {
    const cards = [...track.children];
    let index = cards.reduce((best, card, i) =>
      Math.abs(card.offsetLeft - cards[0].offsetLeft - track.scrollLeft) <
      Math.abs(cards[best].offsetLeft - cards[0].offsetLeft - track.scrollLeft) ? i : best, 0);
    if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 2) index = cards.length - 1;
    if (track.dataset.chosen !== undefined) index = Number(track.dataset.chosen);
    root.querySelectorAll('[data-fx60-step]').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  }
  function fitDemo() {
    root.querySelectorAll('.hd40-product').forEach(el => {
      const screen = el.querySelector('.hd40-screen'), display = el.querySelector('.hd48-display');
      const stage = el.querySelector('.hd40-stage');
      if (stage) stage.style.transform = 'none';
      if (screen && display) { screen.style.transform = 'none'; display.style.zoom = screen.clientWidth / 1024; }
    });
  }
  // Same fit rules as the original fourth-scene placer, without loading the app.
  function placeSteps() {
    const stage = root.querySelector('.cinema'), box = stage?.querySelector(':scope > .fx60-steps');
    if (!box) return;
    const bounds = stage.getBoundingClientRect(), title = root.querySelector('#cinema-title')?.getBoundingClientRect();
    let floor = bounds.bottom - 8;
    root.querySelectorAll('a,button').forEach(el => {
      if (box.contains(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width && r.height && r.top > bounds.top + bounds.height * .45) floor = Math.min(floor, r.top);
    });
    const x = title?.width ? Math.max(16, Math.round(title.left - bounds.left)) : Math.round(bounds.width * .05);
    const gap = bounds.height < 760 ? 16 : 24;
    const top = Math.round((title?.height ? title.bottom - bounds.top : 170) + gap);
    const room = floor - bounds.top - top - (bounds.height < 700 ? 8 : bounds.height < 760 ? 12 : 18);
    for (const [name, value] of Object.entries({x, xp:x, top, gap, card:Math.min(340, Math.round(bounds.width - x * 2 - 24))})) box.style.setProperty('--fx-' + name, value + 'px');
    const order = bounds.width >= 1025 ? ['row','grid','track'] : bounds.width >= 600 ? ['grid','track'] : ['track'];
    const narrow = () => [...box.querySelectorAll('.fx60-card')].some(card => {
      const edge = card.getBoundingClientRect().right - parseFloat(getComputedStyle(card).paddingRight) + 1;
      return [...card.querySelectorAll('.katex,.tsc60-choices')].some(m => m.getBoundingClientRect().right > edge);
    });
    outer: for (const mode of order) {
      box.dataset.mode = mode;
      for (const extra of [[], ['fx60-nocite'], ['fx60-nocite','fx60-short']]) {
        if (extra.includes('fx60-short') && mode !== 'track') continue;
        box.classList.remove('fx60-nocite','fx60-short'); box.classList.add(...extra);
        if (box.offsetHeight <= room && (mode === 'track' || !narrow())) break outer;
      }
    }
    box.dataset.fits = String(box.offsetHeight <= room);
  }
  function show(next, focusSelector) {
    const template = document.getElementById('static-scene-' + next);
    if (!template || !Number.isInteger(next)) return;
    scene = next;
    content.replaceChildren(template.content.cloneNode(true));
    root.querySelectorAll('[data-cinema]').forEach(button => {
      button.type = 'button';
      button.setAttribute('aria-pressed', String(Number(button.dataset.cinema) === scene));
      button.setAttribute('aria-controls', 'content');
    });
    const track = root.querySelector('.fx60-track');
    if (track) {
      track.tabIndex = 0;
      track.setAttribute('aria-label', '원문항과 네 단계 변형 시연');
      track.addEventListener('scroll', () => updateSteps(track), { passive: true });
      for (const name of ['pointerdown','wheel','touchstart','keydown']) track.addEventListener(name, () => { delete track.dataset.chosen; }, { passive: true });
    }
    question = 0;
    if (scene === 2) showQuestion(0);
    playback();
    fitDemo(); placeSteps();
    if (focusSelector) root.querySelector(focusSelector)?.focus({ preventScroll: true });
  }
  function showQuestion(index) {
    const template = document.getElementById('static-time-' + (index ? 'second' : 'first'));
    const old = root.querySelector('.hw41-question');
    if (!template || !old) return;
    question = index;
    old.replaceWith(template.content.cloneNode(true));
    const demo = root.querySelector('.hw41-demo');
    demo.setAttribute('aria-label', '타임어택 견본 시연. 답은 저장되지 않습니다.');
    demo.querySelectorAll('[data-answer]').forEach(button => button.setAttribute('aria-pressed', 'false'));
    demo.querySelectorAll('[data-slot]').forEach((slot, i) => {
      slot.hidden = i >= mode;
      slot.classList.toggle('current', i === question);
      slot.classList.toggle('answered', i < question);
    });
    const count = demo.querySelector('[data-hw41-count]');
    if (count) count.textContent = `답 입력 ${question} / ${mode}`;
    const next = demo.querySelector('[data-hw41="next"]');
    if (next) {
      next.disabled = !question;
      next.firstChild.nodeValue = question ? '다시 보기 ' : '다음 문제 ';
      next.setAttribute('aria-label', question ? '타임어택 시연 다시 보기' : '다음 문제로');
    }
  }
  function closeIntro() {
    clearTimeout(introTimer);
    const intro = root.querySelector('#intro');
    if (!intro || intro.hidden) return;
    intro.hidden = true;
    for (const id of ['header', 'content', 'dock']) root.querySelector('#' + id).inert = false;
    replayFocus?.focus({ preventScroll: true });
    schedule();
  }
  function replay() {
    const intro = root.querySelector('#intro');
    if (!intro) return;
    clearTimeout(timer); replayFocus = root.querySelector('[data-replay]');
    intro.hidden = false;
    for (const id of ['header', 'content', 'dock']) root.querySelector('#' + id).inert = true;
    const word = intro.querySelector('.intro-word');
    word.style.animation = 'none'; void word.offsetWidth; word.style.animation = '';
    intro.querySelector('button').focus();
    introTimer = setTimeout(closeIntro, motion.matches ? 1200 : 4100);
  }
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !root.contains(button)) return;
    if (button.hasAttribute('data-cinema')) show(Number(button.dataset.cinema), `[data-cinema="${button.dataset.cinema}"]`);
    else if (button.hasAttribute('data-cinema-pause')) { paused = !paused; playback(); }
    else if (button.hasAttribute('data-replay')) replay();
    else if (button.id === 'skip-intro') closeIntro();
    else if (button.hasAttribute('data-fx60-step')) {
      pause();
      const track = root.querySelector('.fx60-track');
      const card = track?.children[Number(button.dataset.fx60Step)];
      if (card) track.dataset.chosen = button.dataset.fx60Step;
      if (card) track.scrollTo({ left: card.offsetLeft - track.children[0].offsetLeft, behavior: motion.matches ? 'instant' : 'smooth' });
      root.querySelectorAll('[data-fx60-step]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    } else if (button.hasAttribute('data-hw41')) {
      pause();
      const demo = root.querySelector('.hw41-demo'), action = button.dataset.hw41;
      if (action === 'answer') {
        demo.querySelectorAll('[data-answer]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
        demo.querySelector('[data-hw41-count]').textContent = `답 입력 ${question + 1} / ${mode}`;
        demo.querySelector('[data-hw41="next"]').disabled = false;
        demo.querySelector(`[data-slot="${question}"]`)?.classList.add('answered');
      } else if (action === 'next') {
        showQuestion(question ? 0 : 1);
        root.querySelector('[data-hw41="next"]')?.focus();
      } else if (action === 'full' || action === 'half') {
        mode = action === 'full' ? 25 : 13;
        demo.querySelectorAll('[data-hw41="full"],[data-hw41="half"]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
        showQuestion(0);
      } else if (action === 'start') {
        demo.querySelector('.hw41-setup').hidden = true;
        demo.querySelector('.hw41-exam').hidden = false;
        showQuestion(0);
        demo.querySelector('[data-answer]')?.focus();
      } else if (action === 'replay') showQuestion(0);
      else if (action === 'pen') {
        const working = demo.querySelector('.ht23-working');
        if (working) {
          working.hidden = !working.hidden;
          button.setAttribute('aria-pressed', String(!working.hidden));
        }
      }
    }
  });
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape') { closeIntro(); return; }
    const button = event.target.closest('[data-cinema]');
    if (!button || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? 3 : (scene + (event.key === 'ArrowRight' ? 1 : 3)) % 4;
    show(next, `[data-cinema="${next}"]`);
  });
  addEventListener('resize', () => { fitDemo(); placeSteps(); });
  document.fonts?.ready.then(placeSteps);
  document.addEventListener('visibilitychange', playback);
  motion.addEventListener?.('change', () => { if (motion.matches) paused = true; playback(); });
  addEventListener('pagehide', () => { clearTimeout(timer); clearTimeout(introTimer); });
  show(0);
})();
