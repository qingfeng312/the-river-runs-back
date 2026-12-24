'use strict';

(() => {
  const id = key => document.getElementById(key);
  const all = (selector, node = document) => [...node.querySelectorAll(selector)];
  const { ui, charms, pairs } = JSON.parse(id('page-data').textContent);
  const mql = matchMedia('(prefers-reduced-motion: reduce)');
  const menu = document.querySelector('.menu');
  const links = id('navlinks');
  const mast = document.querySelector('.mast');
  const mobile = matchMedia('(max-width: 860px)');
  const language = document.querySelector('.language');
  const params = new URLSearchParams(location.search);
  const switching = params.get('view') === 'river';
  const requested = key => switching ? params.get(key) : null;
  const show = (node, on) => node.setAttribute('aria-pressed', String(on));
  let suppressAlbumScroll = switching;
  const wordmark = document.querySelector('h1 img');
  function plainTitle() {
    wordmark.hidden = true;
    id('typed-title').hidden = false;
  }
  wordmark.addEventListener('error',plainTitle,{once:true});
  if (wordmark.complete && !wordmark.naturalWidth) plainTitle();

  function expand(open, returnFocus = false) {
    links.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? ui.menuClose : ui.menuOpen);
    if (returnFocus) menu.focus({ preventScroll: true });
  }
  menu.addEventListener('click', () => {
    const opening = !links.classList.contains('open');
    expand(opening);
    if (opening) links.querySelector('a').focus({preventScroll:true});
  });
  for (const event of ['click', 'focusin']) {
    document.addEventListener(event, e => {
      if (!e.target.closest('nav')) expand(false);
    });
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && links.classList.contains('open')) {
      e.preventDefault();
      expand(false, true);
    }
  });
  mobile.addEventListener?.('change', () => expand(false));
  for (const a of all('nav a[href^="#"], .down, .back, .status a, .skip')) {
    a.addEventListener('click', () => {
      expand(false);
      const target = id(a.hash.slice(1));
      if (target) {
        target.tabIndex = -1;
        target.focus({preventScroll:true});
      }
    });
  }

  // Keep every choice a native button. Arrow keys are optional shortcuts.
  function group(buttons, start, onChange) {
    function select(index, focus = false) {
      const ix = (index + buttons.length) % buttons.length;
      buttons.forEach((button, i) => {
        show(button, ix === i);
        const target = id(button.getAttribute('aria-controls'));
        target.hidden = ix !== i;
        // Firefox can defer a previously hidden picture until the next paint.
        // Selecting it explicitly should start its request in the same task.
        if (ix === i && (document.body.classList.contains('ready') || switching)) {
          const picture = target.querySelector('img');
          if (picture && !picture.naturalWidth && (!target.closest('details') || target.closest('details').open)) {
            picture.loading = 'eager';
          }
        }
      });
      onChange?.(ix);
      if (focus) buttons[ix].focus({ preventScroll:true });
    }
    buttons.forEach((button, i) => {
      button.addEventListener('click', () => select(i));
      button.addEventListener('keydown', e => {
        const n = {ArrowLeft:i-1, ArrowRight:i+1, Home:0, End:buttons.length-1}[e.key];
        if (Number.isInteger(n)) {
          e.preventDefault();
          select(n, true);
        }
      });
    });
    select(start);
    return select;
  }

  const picks = {};
  for (const row of all('.switch')) {
    const kind = row.dataset.kind;
    const buttons = all('button', row);
    const directTide = kind === 'scene' && location.hash === '#scene-fight';
    const start = buttons.findIndex(b => b.dataset.select === (directTide ? 'fight' : requested(kind)));
    group(buttons, Math.max(0, start), index => {
      picks[kind] = buttons[index].dataset.select;
    });
  }
  const album = id('objects');
  const marks = all('.pagekey');
  let page = 0;
  const first = Math.max(0, marks.findIndex(b => b.textContent === requested('leaf')));
  const turn = group(marks, first, i => {
    page = i;
    id('prev').disabled = page === 0;
    id('next').disabled = page === marks.length - 1;
    if (album.open) id(marks[i].getAttribute('aria-controls')).querySelector('img').loading = 'eager';
  });
  for (const [key, delta] of [['prev',-1],['next',1]]) {
    id(key).addEventListener('click', () => {
      turn(page + delta);
      if (id(key).disabled) marks[page].focus({preventScroll:true});
    });
  }
  let albumPositioned = false;
  album.addEventListener('toggle', () => {
    // Direct links to a specific leaf already positioned and focused the album.
    const positioned = albumPositioned;
    albumPositioned = false;
    if (!album.open || positioned) return;
    turn(page);
    if (!suppressAlbumScroll) album.scrollIntoView({ block:'start', behavior: 'instant' });
  });
  let touch;
  const gallery = document.querySelector('.leaf-stage');
  gallery.addEventListener('touchstart', e => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  gallery.addEventListener('touchcancel', () => { touch = null; }, {passive:true});
  gallery.addEventListener('touchend', e => {
    if (!touch || e.touches.length) { touch = null; return; }
    const last = Array.from(e.changedTouches).find(t => t.identifier === touch.identifier);
    if (!last) { touch = null; return; }
    const dx = last.clientX - touch.clientX;
    const dy = last.clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 2) {
      turn(Math.max(0, Math.min(marks.length - 1, page - Math.sign(dx))));
    }
  }, {passive:true});

  for (const button of all('.part-open')) {
    button.addEventListener('click', () => {
      albumPositioned = !album.open;
      album.open = true;
      turn(Number(button.dataset.page)-1);
      album.scrollIntoView({block:'start',behavior:'instant'});
      marks[page].focus({preventScroll:true});
    });
  }

  const stones = all('[data-jade]');
  const initial = requested('wear');
  let selected = initial !== null && /^[0-5]{0,2}$/.test(initial)
    ? [...new Set([...initial].map(Number))] : [3,4];
  function wear() {
    stones.forEach((b,i) => show(b,selected.includes(i)));
    id('wear').textContent = selected.length
      ? selected.map(i => charms[i][0]).join(' + ') : ui.none;
    id('tactic').textContent = selected.length === 2
      ? pairs[[...selected].sort().join('')] : selected.length
        ? charms[selected[0]][1] : ui.chooseOne;
  }
  stones.forEach((b,i) => b.addEventListener('click', () => {
    selected = selected.includes(i) ? selected.filter(n => n !== i) : [...selected,i].slice(-2);
    wear();
  }));
  wear();

  // A reversible diagram. The exact SVG path is sampled in opposite orders.
  const demo = id('trace');
  const primary = id('trace-primary');
  const lower = id('trace-low');
  const walker = id('walker');
  const traveller = id('traveller');
  let frame, path, phase = 'start', returning = false;
  function place(x,y,reverse = false) {
    walker.setAttribute('cx',x);
    walker.setAttribute('cy',y);
    traveller.setAttribute('transform','translate('+x+' '+y+') scale('+(reverse ? -1 : 1)+' 1)');
  }
  function step(next, message, label) {
    phase = next;
    id('trace-status').textContent = message;
    primary.textContent = label;
    lower.hidden = phase !== 'choose';
    primary.setAttribute('aria-disabled', 'false');
  }
  function move(back) {
    returning = back;
    const length = path.getTotalLength();
    const start = performance.now();
    if (lower === document.activeElement) primary.focus({preventScroll:true});
    lower.hidden = true;
    primary.setAttribute('aria-disabled','true');
    phase = 'moving';
    function draw(now) {
      const t = mql.matches ? 1 : Math.max(0, Math.min(1,(now-start)/(back ? 750 : 1200)));
      const n = .5 - .5 * Math.cos(t * Math.PI);
      const travelled = (back ? 1-n : n) * length;
      const point = path.getPointAtLength(travelled);
      place(point.x,point.y,back);
      path.style.strokeDasharray = travelled + ' ' + (length + 1);
      if (t < 1) frame = requestAnimationFrame(draw);
      else if (back) step('done',ui.demoDone,ui.demoAgain);
      else step('return', path.id === 'path-high' ? ui.demoUpper : ui.demoLower, ui.demoReturn);
    }
    draw(start);
  }
  function choose(which) {
    if (phase !== 'choose') return;
    path = id(which);
    path.classList.add('travelled');
    move(false);
  }
  function resetRoute() {
    cancelAnimationFrame(frame);
    demo.classList.remove('lit');
    if (path) {
      path.classList.remove('travelled');
      path.style.strokeDasharray = '';
    }
    place(46,76);
    step('start', ui.demoHelp,ui.demoStart);
  }
  primary.addEventListener('click', () => {
    if (phase === 'start') {
      demo.classList.add('lit');
      step('choose',ui.demoChoose,ui.demoTop);
    } else if (phase === 'choose') choose('path-high');
    else if (phase === 'return') move(true);
    else if (phase === 'done') resetRoute();
  });
  lower.addEventListener('click', () => choose('path-low'));
  demo.addEventListener('toggle', () => { if (!demo.open) resetRoute(); });

  const sections = all('[data-section]');
  const parents = {opening:'river', objects:'river', trace:'footage', charms:'footage',
    music:'people', faq:'trial', maker:'trial', farewell:'trial', credits:'trial'};
  const disclosures = [album, demo, ...all('.questions details'),id('about')];
  const anchor = id(location.hash.slice(1));
  if (anchor?.matches('details')) anchor.open = true;
  if (switching) {
    const open = (requested('open') || '').split(',');
    for (const d of disclosures) if (open.includes(d.id)) d.open = true;
    if (requested('diagram') === 'closed' && anchor !== demo) demo.open = false;
    const route = requested('path');
    if (demo.open && ['choose','high','low','done'].includes(route)) {
      demo.classList.add('lit');
      step('choose',ui.demoChoose,ui.demoTop);
      if (route === 'done') step('done',ui.demoDone,ui.demoAgain);
      else if (route !== 'choose') {
        path = id('path-'+route);
        path.classList.add('travelled');
        path.style.strokeDasharray = 'none';
        place(474,76);
        step('return', route === 'high' ? ui.demoUpper : ui.demoLower,ui.demoReturn);
      }
    }
    if (requested('answer') === '1') {
      const knock = document.querySelector('.knock');
      window.addEventListener('DOMContentLoaded', () => {
        knock.classList.add('answered');
        knock.querySelector('.inside').setAttribute('aria-hidden','false');
        knock.querySelector('.outside').setAttribute('aria-hidden','true');
        id('word').querySelector('span').textContent = ui.knockCall;
        id('word').querySelector('strong').textContent = ui.knockNumber;
        id('tap').setAttribute('aria-label', ui.knockAgain);
        id('tap').querySelector('span').textContent = ui.knockAgain;
      },{once:true});
    }
  }
  document.body.classList.add('ready');
  let active = '';
  const directionLinks = all('#navlinks a');
  function sectionAt() {
    // When the FAQ and playtest copy are side by side, keep the opened question.
    const readingY = Math.min(window.innerHeight*.37, 260);
    let here = 'home';
    for (const node of sections) {
      if (node.tagName === 'DETAILS' && !node.open) continue;
      const r = node.getBoundingClientRect();
      if (r.height && r.top <= readingY && r.bottom > readingY) here = node.dataset.section;
    }
    if (here === 'faq' && !id('faq').querySelector('details[open]') && innerWidth > 760) here = 'trial';
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2
        && (id('about').open || (here !== 'maker' && here !== 'faq' && here !== 'trial'))) here = 'credits';
    return here;
  }

  // The query carries only a small set of enumerated UI choices. No cookies or storage.
  function languageHref() {
    if (!language) return;
    const url = new URL(language.getAttribute('href'), location.href);
    if (location.protocol !== 'file:') url.pathname = url.pathname.replace(/index\.html$/,'');
    url.search = '';
    let section = sectionAt();
    if (section === 'faq') {
      const q = all('#faq details[open]').find(el => {
        const r = el.getBoundingClientRect();
        return r.bottom > mast.offsetHeight && r.top < innerHeight;
      });
      if (q) section = q.id;
    }
    if (section === 'footage' && picks.scene === 'fight' && id('scene-fight').getBoundingClientRect().top < innerHeight * .37) {
      section = 'scene-fight';
    }
    url.hash = section === 'home' ? '' : section;
    const open = disclosures.filter(node => node.open).map(node => node.id);
    const answered = document.querySelector('.knock.answered');
    if (!demo.open || open.length || page || selected.join('') !== '34' || picks.scene !== 'lamp' || picks.folk !== 'boy' || answered) {
      const p = url.searchParams;
      p.set('view','river');
      if (open.length) p.set('open',open.join(','));
      if (!demo.open) p.set('diagram','closed');
      if (page) p.set('leaf',marks[page].textContent);
      if (selected.join('') !== '34') p.set('wear',selected.join(''));
      if (picks.scene !== 'lamp') p.set('scene',picks.scene);
      if (picks.folk !== 'boy') p.set('folk',picks.folk);
      if (answered) p.set('answer','1');
      if (demo.open && phase !== 'start') {
        const state = phase === 'done' || (phase === 'moving' && returning)
          ? 'done' : phase === 'choose' ? 'choose' : path?.id.slice(5);
        if (state) p.set('path', state);
      }
    }
    // Carry only explicit reading preferences across the language link.
    const pref = window.RiverBreeze?.preferences();
    if (pref) url.searchParams.set('reader', pref);
    language.href = url.href;
  }

  function update() {
    const ratio = Math.min(1,Math.max(0,scrollY / Math.max(1,document.documentElement.scrollHeight - innerHeight)));
    mast.style.setProperty('--read',String(ratio));
    mast.classList.toggle('compact', scrollY > 42);
    const here = sectionAt();
    if (active !== here) {
      active = here;
      const hash = '#' + (parents[here] || here);
      for (const a of directionLinks) {
        if (a.hash === hash) a.setAttribute('aria-current','location');
        else a.removeAttribute('aria-current');
      }
      languageHref();
    }
  }
  let pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; update(); });
  }
  for (const event of ['scroll','resize','pageshow']) window.addEventListener(event,schedule,{passive:true});
  for (const event of ['focus','pointerenter','click','auxclick','contextmenu']) language?.addEventListener(event,languageHref);
  document.addEventListener('toggle',schedule,true);
  document.addEventListener('breeze-settings',languageHref);
  function jump() {
    const target = id(location.hash.slice(1));
    if (!target || !(target.matches('[data-section], #home, .questions details, #about, #scene-fight'))) return;
    if (target.matches('details')) target.open = true;
    target.scrollIntoView({block:'start',behavior:'instant'});
  }
  // Keep the hero quiet on return visits to an anchor and when motion is reduced.
  if (!location.hash && !switching && !mql.matches) {
    document.querySelector('.hero').classList.add('arriving');
  }
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    const mural = document.querySelector('.painting');
    mural.parentElement.addEventListener('pointermove',e => {
      if (mql.matches || scrollY > innerHeight) return;
      mural.style.setProperty('--drift',((.5-e.clientX / innerWidth)*12).toFixed(1)+'px');
    },{passive:true});
  }
  update();
  requestAnimationFrame(() => {
    if (location.hash) jump();
    update();
    requestAnimationFrame(() => { suppressAlbumScroll = false; });
  });
  window.addEventListener('hashchange', () => {
    const el = id(location.hash.slice(1));
    if (el?.id === 'scene-fight') {
      if (el.hidden) id('show-scene-fight').click();
      jump();
    }
    if (el?.matches('details') && !el.open) { el.open = true; jump(); }
  });
})();
