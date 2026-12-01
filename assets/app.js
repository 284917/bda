(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fmt = (n, d = 1) => n.toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d });
  const on = (el, ev, fn, o) => el && el.addEventListener(ev, fn, o);
  const press = (group, btn) => group.forEach(x => x.setAttribute('aria-pressed', String(x === btn)));

  /* ---------- Theme ---------- */
  const root = document.documentElement, tbtn = $('#theme'), meta = $('meta[name="theme-color"]');
  const applyTheme = t => {
    root.setAttribute('data-theme', t);
    tbtn.setAttribute('aria-label', t === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему');
    meta.setAttribute('content', t === 'light' ? '#FFFFFF' : '#000000');
  };
  applyTheme(root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
  on(tbtn, 'click', () => {
    const t = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    applyTheme(t);
    try { localStorage.setItem('theme', t); } catch (e) { /* storage unavailable */ }
  });

  /* ---------- Mobile menu ---------- */
  const burger = $('.burger'), menu = $('#mmenu');
  const setMenu = open => {
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    menu.classList.toggle('open', open);
    menu.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
    $$('a', menu).forEach((a, i) => { a.style.transitionDelay = open ? Math.min(i * 60, 400) + 'ms' : '0ms'; });
  };
  on(burger, 'click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  $$('a', menu).forEach(a => on(a, 'click', () => setMenu(false)));
  on(document, 'keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- Nav state + scroll progress ---------- */
  const links = $$('.nav-links a');
  const secObs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + e.target.id)));
  }), { rootMargin: '-45% 0px -50% 0px' });
  links.forEach(a => { const s = $(a.getAttribute('href')); if (s) secObs.observe(s); });
  const sp = $('#sp');
  let spTick = false;
  const spUpdate = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    sp.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`;
    if (scrollY < innerHeight * 0.5) links.forEach(a => a.setAttribute('aria-current', 'false'));
    spTick = false;
  };
  on(window, 'scroll', () => { if (!spTick) { spTick = true; requestAnimationFrame(spUpdate); } }, { passive: true });
  spUpdate();

  /* ---------- Reveals + count-up ---------- */
  const countUp = el => {
    const to = +el.dataset.to, d = +el.dataset.d || 0;
    if (reduce) { el.textContent = fmt(to, d); return; }
    const t0 = performance.now(), dur = 1200;
    const step = t => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(to * e, d);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const rvObs = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    $$('.count', e.target).forEach(countUp);
    if (e.target.classList.contains('count')) countUp(e.target);
    rvObs.unobserve(e.target);
  }), { threshold: 0.12 });
  $$('.rv, #gantt, .facts .count').forEach(el => rvObs.observe(el));

  /* ---------- Tagline word by word ---------- */
  const tag = $('#tagline');
  if (tag) {
    const hl = (tag.dataset.hl || '').split('|');
    tag.innerHTML = tag.textContent.trim().split(/\s+/).map(w => `<span class="w${hl.includes(w) ? ' hl' : ''}">${w}</span>`).join(' ');
    const words = $$('.w', tag);
    if (reduce) words.forEach(w => w.classList.add('on'));
    else {
      let ticking = false;
      const update = () => {
        const line = innerHeight * 0.62;
        words.forEach(w => { if (w.getBoundingClientRect().top < line) w.classList.add('on'); });
        ticking = false;
      };
      const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
      new IntersectionObserver(es => es.forEach(e => {
        if (e.isIntersecting) addEventListener('scroll', onScroll, { passive: true });
        else removeEventListener('scroll', onScroll);
      })).observe(tag);
      update();
    }
  }

  /* ---------- Hero video: pause when off-screen / reduced motion ---------- */
  const hv = $('#hero-video');
  if (hv) {
    if (reduce) { hv.removeAttribute('autoplay'); hv.pause(); }
    else new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) hv.play().catch(() => {}); else hv.pause();
    })).observe(hv);
  }

  /* ---------- Range fill ---------- */
  const fill = r => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%');
  $$('input[type=range]').forEach(r => { fill(r); on(r, 'input', () => fill(r)); });

  /* ---------- X-ray ---------- */
  const xr = $('#xr');
  const xrSet = () => {
    const v = +xr.value;
    $('#xr-hidden').style.clipPath = `inset(0 0 0 ${v}%)`;
    $('#xr-handle').style.left = v + '%';
  };
  on(xr, 'input', xrSet); xrSet();

  /* ---------- Trap filters ---------- */
  const fbtns = $$('[data-f]');
  fbtns.forEach(b => on(b, 'click', () => {
    press(fbtns, b);
    const f = b.dataset.f;
    $$('#traps .trap').forEach(c => c.classList.toggle('fade', f !== 'all' && c.dataset.c !== f));
  }));

  /* ---------- Before / after switch ---------- */
  const ba = $('#ba');
  const baSet = () => { $('#ba-was').classList.toggle('hide', ba.checked); $('#ba-now').classList.toggle('hide', !ba.checked); };
  on(ba, 'change', baSet); baSet();

  /* ---------- Interactive scheme ---------- */
  const zones = {
    pave: { t: 'Покрытие', c: 'ok', l: 'Основной объём', w: 'Фрезерование, подгрунтовка, выравнивающий и верхний слой', u: 'м², т', k: 'Толщина ±1,0 см (90 %), рейка 3 мм (95 %)', n: 'ГОСТ Р 58406.1/.2, 59120' },
    pot: { t: 'Выбоины глубже 5 см', c: 'bad', l: 'Дефект', w: 'Вырубка или фрезерование карт, заполнение горячей смесью', u: 'м²', k: 'Площадь карт по исполнительной съёмке', n: 'ГОСТ Р 50597, 59120' },
    rut: { t: 'Колея и просадки', c: 'bad', l: 'Дефект', w: 'Фрезерование на глубину колеи, выравнивающий слой', u: 'м², см', k: 'Глубина колеи до и после, ровность', n: 'Приказ Минтранса № 402' },
    edge: { t: 'Разрушение кромки', c: 'bad', l: 'Дефект', w: 'Восстановление кромки и укрепление обочины', u: 'пог. м', k: 'Линейность кромки, ширина ±5 см', n: 'ГОСТ Р 59120' },
    shoulder: { t: 'Обочины', c: 'warn', l: 'Сопутствующие работы', w: 'Досыпка и укрепление, уклон от покрытия', u: 'м², пог. м', k: 'Ширина и поперечный уклон', n: 'СП 78.13330' },
    ditch: { t: 'Водоотводные канавы', c: 'warn', l: 'Сопутствующие работы', w: 'Очистка и восстановление продольного уклона', u: 'пог. м', k: 'Нивелирование, отсутствие застоя воды', n: 'СП 78.13330' },
    curb: { t: 'Бортовой камень', c: 'warn', l: 'Место уточнить', w: 'Замена бетонного камня на бетонном основании', u: 'пог. м', k: 'Линейность, высота над покрытием', n: 'Проект по обследованию' },
    mark: { t: 'Разметка', c: 'ok', l: 'Финальный этап', w: 'Нанесение продольной разметки по схеме', u: 'м²', k: 'Геометрия, световозвращение', n: 'ГОСТ Р 51256, 52289' },
  };
  const hits = $$('#scheme .hit'), zinfo = $('#zinfo');
  const showZone = z => {
    const d = zones[z];
    hits.forEach(h => h.classList.toggle('sel', h.dataset.z === z));
    zinfo.innerHTML = `<div class="swap stack"><span class="chip caption-4 ${d.c} pill">${d.l}</span><div class="heading-6">${d.t}</div>
      <dl class="caption-2"><dt>Работы</dt><dd>${d.w}</dd><dt>Единица</dt><dd class="mono">${d.u}</dd><dt>Приёмка</dt><dd>${d.k}</dd><dt>Норма</dt><dd>${d.n}</dd></dl></div>`;
  };
  hits.forEach(h => {
    on(h, 'click', () => showZone(h.dataset.z));
    on(h, 'keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showZone(h.dataset.z); } });
  });
  showZone('pot');

  /* ---------- Video player with chapters ---------- */
  const pv = $('#pv'), pplay = $('#pplay'), ptrack = $('#ptrack'), chs = $$('#chapters .chapter');
  if (pv) {
    const DUR = 10;
    const setIcon = () => { pplay.innerHTML = pv.paused ? '<i class="ph ph-play"></i>' : '<i class="ph ph-pause"></i>'; pplay.setAttribute('aria-label', pv.paused ? 'Воспроизвести' : 'Пауза'); };
    const sync = () => {
      const d = pv.duration || DUR, t = pv.currentTime;
      $('#pfill').style.width = (t / d * 100) + '%';
      $('#ptime').textContent = '0:' + String(Math.floor(t)).padStart(2, '0');
      ptrack.setAttribute('aria-valuenow', t.toFixed(1));
      const idx = Math.min(4, Math.floor(t / 2));
      chs.forEach((c, i) => c.classList.toggle('on', i === idx));
    };
    on(pplay, 'click', () => { if (pv.paused) pv.play().catch(() => {}); else pv.pause(); });
    on(pv, 'play', setIcon); on(pv, 'pause', setIcon); on(pv, 'timeupdate', sync);
    on(pv, 'ended', () => { setIcon(); });
    chs.forEach(c => on(c, 'click', () => { pv.currentTime = +c.dataset.t + 0.05; sync(); pv.play().catch(() => {}); }));
    const seekX = x => { const r = ptrack.getBoundingClientRect(); pv.currentTime = Math.max(0, Math.min(1, (x - r.left) / r.width)) * (pv.duration || DUR); sync(); };
    let drag = false;
    on(ptrack, 'pointerdown', e => { drag = true; ptrack.setPointerCapture(e.pointerId); seekX(e.clientX); });
    on(ptrack, 'pointermove', e => { if (drag) seekX(e.clientX); });
    on(ptrack, 'pointerup', () => { drag = false; });
    on(ptrack, 'keydown', e => {
      if (e.key === 'ArrowRight') { pv.currentTime = Math.min((pv.duration || DUR), pv.currentTime + 1); sync(); }
      if (e.key === 'ArrowLeft') { pv.currentTime = Math.max(0, pv.currentTime - 1); sync(); }
    });
    setIcon();
  }

  /* ---------- KP lab + gauge ---------- */
  const rows = $$('#kps .kp2');
  const calcKP = () => {
    const vals = [];
    rows.forEach(r => {
      const cb = $('input[type=checkbox]', r), ni = $('.num-in', r), v = parseFloat(String(ni.value).replace(',', '.'));
      const bad = !(v > 0);
      ni.setAttribute('aria-invalid', String(bad));
      r.classList.toggle('off', !cb.checked);
      if (cb.checked && !bad) vals.push(v);
    });
    const vEl = $('#verdict'), needle = $('#needle');
    if (vals.length < 2) {
      $('#mean').textContent = vals.length ? fmt(vals[0], 2) + ' млн' : '—'; $('#sd').textContent = '—'; $('#cv').textContent = '—';
      needle.style.transform = 'rotate(-90deg)';
      vEl.className = 'verdict body-5 bad'; vEl.textContent = 'Одного предложения мало: нужно не менее трёх сопоставимых цен.';
      return;
    }
    const m = vals.reduce((a, b) => a + b, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((a, b) => a + (b - m) ** 2, 0) / (vals.length - 1));
    const cv = sd / m * 100;
    $('#mean').textContent = fmt(m, 2) + ' млн'; $('#sd').textContent = fmt(sd, 2) + ' млн'; $('#cv').textContent = fmt(cv, 1) + ' %';
    needle.style.transform = `rotate(${-90 + Math.min(cv, 100) * 1.8}deg)`;
    if (cv > 33) { vEl.className = 'verdict body-5 bad'; vEl.textContent = `Совокупность неоднородна: ${fmt(cv, 1)} % больше 33 %. Считать НМЦК по этим КП нельзя.`; }
    else if (vals.length < 3) { vEl.className = 'verdict body-5 bad'; vEl.textContent = `Разброс ${fmt(cv, 1)} %, но цен меньше трёх. Метод сопоставимых цен неприменим.`; }
    else { vEl.className = 'verdict body-5 ok'; vEl.textContent = `Разброс ${fmt(cv, 1)} %: цены однородны. Но предметы КП всё равно должны совпадать.`; }
  };
  rows.forEach(r => { $$('input', r).forEach(i => on(i, 'input', calcKP)); on($('input[type=checkbox]', r), 'change', calcKP); });
  on($('#kp-reset'), 'click', () => { rows.forEach(r => { $('input[type=checkbox]', r).checked = true; const n = $('.num-in', r); n.value = n.dataset.def; }); calcKP(); });
  calcKP();

  /* ---------- EIS chart ---------- */
  const eis = [
    { n: 'Всеволожск, ул. Александровская', id: '0145300005226000277', price: 27383097.84, area: 13511 },
    { n: 'Виллозское ГП, 17 объектов', id: '0145300022226000024', price: 163305456.47, area: 47541.5 },
    { n: 'Пикколово и Красный Бор', id: '0145300022226000057', price: 33513417.43, area: 12887 },
    { n: 'Подъезд к Красносельскому району', id: '0145200000424002246', price: 310327859.46, area: 90600 },
  ];
  const metrics = {
    rate: { v: r => r.price / r.area, f: v => fmt(Math.round(v), 0) + ' ₽/м²', max: 4000 },
    price: { v: r => r.price / 1e6, f: v => fmt(v, 1) + ' млн ₽', max: 320 },
    area: { v: r => r.area / 1000, f: v => fmt(v, 1) + ' тыс. м²', max: 95 },
  };
  const chart = $('#chart');
  chart.innerHTML = eis.map((r, i) => `<div class="c-row" tabindex="0" data-i="${i}"><div class="top"><span class="caption-1">${r.n}<br><span class="caption-5 dim mono">${r.id}</span></span><span class="title-3 mono" data-val></span></div>
    <svg viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true"><rect x="0" y="2" width="100" height="12" rx="6" fill="var(--bg-4)"/><rect class="barr" x="0" y="2" width="100" height="12" rx="6" fill="var(--accent)" style="transform:scaleX(0)"/></svg></div>`).join('')
    + '<div class="c-mean" id="cmean"><span class="caption-5 dim mono"></span></div><div class="tip caption-2" id="tip"></div>';
  const tip = $('#tip');
  let metric = 'rate';
  const drawChart = () => {
    const M = metrics[metric], vs = eis.map(M.v);
    $$('.c-row', chart).forEach((row, i) => {
      $('[data-val]', row).textContent = M.f(vs[i]);
      $('.barr', row).style.transform = `scaleX(${Math.min(1, vs[i] / M.max)})`;
    });
    const m = vs.reduce((a, b) => a + b, 0) / vs.length;
    const cv = Math.sqrt(vs.reduce((a, b) => a + (b - m) ** 2, 0) / (vs.length - 1)) / m * 100;
    const cm = $('#cmean');
    cm.style.left = (Math.min(1, m / M.max) * 100) + '%';
    $('span', cm).textContent = 'среднее';
    $('#chart-sum').innerHTML = metric === 'rate'
      ? `Среднее <b class="mono" style="color:var(--text)">${M.f(m)}</b> · разброс <b class="mono" style="color:var(--ok)">V = ${fmt(cv, 1)} %</b> · данные однородны`
      : `Среднее <b class="mono" style="color:var(--text)">${M.f(m)}</b> · разброс <b class="mono" style="color:var(--bad)">V = ${fmt(cv, 1)} %</b> · объекты разного масштаба, сравнивать можно только ₽/м²`;
  };
  $$('.c-row', chart).forEach(row => {
    const show = () => {
      const r = eis[+row.dataset.i];
      tip.innerHTML = `<b class="mono">${fmt(r.price / 1e6, 2)} млн ₽</b> / <b class="mono">${fmt(r.area, 0)} м²</b> = <b class="mono">${fmt(Math.round(r.price / r.area), 0)} ₽/м²</b>`;
      tip.style.top = (row.offsetTop + row.offsetHeight + 4) + 'px';
      tip.style.left = '0px';
      tip.classList.add('on');
    };
    on(row, 'mouseenter', show); on(row, 'focus', show);
    on(row, 'mouseleave', () => tip.classList.remove('on')); on(row, 'blur', () => tip.classList.remove('on'));
  });
  const mbtns = $$('[data-m]');
  mbtns.forEach(b => on(b, 'click', () => { press(mbtns, b); metric = b.dataset.m; drawChart(); }));
  const chartObs = new IntersectionObserver(es => { if (es[0].isIntersecting) { drawChart(); chartObs.disconnect(); } }, { threshold: 0.2 });
  chartObs.observe(chart);

  /* ---------- Coverage calculator ---------- */
  const w = $('#w'), rate = $('#rate'), rbtns = $$('[data-r]');
  const calc = () => {
    const width = +w.value, r = +rate.value, area = width * 3200, cost = area * r;
    $('#wv').textContent = fmt(width, 1) + ' м';
    $('#rv').textContent = fmt(r, 0) + ' ₽/м²';
    $('#cost').textContent = fmt(cost / 1e6, 1) + ' млн ₽';
    $('#cost').style.color = cost > 18e6 ? 'var(--bad)' : 'var(--ok)';
    const km = Math.min(3.2, 18e6 / r / width / 1000), frac = km / 3.2;
    $('#covr').style.transform = `scaleX(${frac})`;
    $('#covl').setAttribute('x1', frac * 1000); $('#covl').setAttribute('x2', frac * 1000);
    $('#ckm').textContent = fmt(km, 2) + ' км';
    $('#carea').textContent = fmt(Math.round(Math.min(area, 18e6 / r)), 0) + ' м²';
    const gap = Math.max(0, cost - 18e6);
    $('#cgap').textContent = gap > 0 ? fmt(gap / 1e6, 1) + ' млн ₽' : 'хватает';
    $('#cgap').style.color = gap > 0 ? 'var(--bad)' : 'var(--ok)';
    rbtns.forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.r === r)));
  };
  on(w, 'input', calc); on(rate, 'input', calc);
  rbtns.forEach(b => on(b, 'click', () => { rate.value = b.dataset.r; fill(rate); calc(); }));
  calc();

  /* ---------- Season planner ---------- */
  const DAYS = 244, X = d => d / DAYS * 1000;
  const date = d => new Date(2027, 3, 1 + d);
  const dstr = d => { const t = date(d); return String(t.getDate()).padStart(2, '0') + '.' + String(t.getMonth() + 1).padStart(2, '0') + '.' + t.getFullYear(); };
  const WARM = [30, 167], COOL = [167, 192], DEAD = 213, ACC = 15;
  const ns = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs) => { const n = document.createElementNS(ns, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); return n; };
  const bands = $('#s-bands'), grid = $('#s-grid'), barsG = $('#s-bars');
  bands.append(el('rect', { x: X(WARM[0]), y: 24, width: X(WARM[1] - WARM[0]), height: 130, fill: 'var(--ok)', opacity: 0.12 }));
  bands.append(el('rect', { x: X(COOL[0]), y: 24, width: X(COOL[1] - COOL[0]), height: 130, fill: 'var(--accent)', opacity: 0.16 }));
  [['Апр', 0], ['Май', 30], ['Июн', 61], ['Июл', 91], ['Авг', 122], ['Сен', 153], ['Окт', 183], ['Ноя', 214]].forEach(([m, d]) => {
    grid.append(el('line', { x1: X(d), y1: 24, x2: X(d), y2: 154, stroke: 'var(--line)', 'stroke-width': 1 }));
    const t = el('text', { x: X(d) + 6, y: 16 }); t.textContent = m; grid.append(t);
  });
  bands.append(el('line', { x1: X(DEAD), y1: 20, x2: X(DEAD), y2: 158, stroke: 'var(--bad)', 'stroke-width': 3 }));
  const lane = (y, label) => { const t = el('text', { x: 8, y: y + 20, class: 'sv-t', 'font-size': 13 }); t.textContent = label; return t; };
  const rPsd = el('rect', { y: 40, height: 28, rx: 6, fill: 'var(--bg-5)' });
  const rWork = el('rect', { y: 76, height: 28, rx: 6, fill: 'var(--accent)' });
  const rAcc = el('rect', { y: 112, height: 28, rx: 6, fill: 'var(--text-3)' });
  const mk = el('g', {});
  const mkLine = el('line', { y1: 24, y2: 154, stroke: 'var(--text)', 'stroke-width': 2, 'stroke-dasharray': '4 4' });
  const mkDot = el('circle', { cy: 30, r: 6, fill: 'var(--text)' });
  mk.append(mkLine, mkDot);
  barsG.append(rPsd, rWork, rAcc, mk);
  let pm = 'b';
  const cd = $('#cd'), psd = $('#psd'), pmb = $$('[data-pm]');
  const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));
  const plan = () => {
    const c = +cd.value, p = pm === 'a' ? +psd.value : 0;
    const ws = c + p, we = c + 120 - ACC, end = c + 120;
    $('#cdv').textContent = dstr(c);
    $('#psdv').textContent = psd.value + ' дн.';
    psd.disabled = pm !== 'a';
    $('#psd-row').classList.toggle('off', pm !== 'a');
    rPsd.setAttribute('x', X(c)); rPsd.setAttribute('width', Math.max(0, X(p)));
    rWork.setAttribute('x', X(ws)); rWork.setAttribute('width', Math.max(0, X(we - ws)));
    rAcc.setAttribute('x', X(we)); rAcc.setAttribute('width', X(ACC));
    mkLine.setAttribute('x1', X(c)); mkLine.setAttribute('x2', X(c)); mkDot.setAttribute('cx', X(c));
    const warm = overlap(ws, we, WARM[0], WARM[1]), cool = overlap(ws, we, COOL[0], COOL[1]);
    $('#se').textContent = dstr(end);
    $('#se').style.color = end > DEAD ? 'var(--bad)' : 'var(--text)';
    $('#sw').textContent = warm + ' дн.';
    $('#sw').style.color = warm < 30 ? 'var(--bad)' : 'var(--ok)';
    const rest = DEAD - end;
    $('#sr').textContent = rest >= 0 ? rest + ' дн.' : 'просрочка ' + (-rest) + ' дн.';
    $('#sr').style.color = rest < 0 ? 'var(--bad)' : 'var(--text)';
    const v = $('#sv');
    if (end > DEAD) { v.className = 'verdict-big body-4 bad'; v.innerHTML = `<i class="ph ph-x-circle"></i>Контракт не исполнится к 31.10.2027: окончание ${dstr(end)}. Заключите его раньше.`; }
    else if (we - ws < 45) { v.className = 'verdict-big body-4 bad'; v.innerHTML = `<i class="ph ph-hourglass-low"></i>ПСД съедает срок: на сами работы остаётся ${we - ws} дн. из 120.`; }
    else if (warm + cool < 30) { v.className = 'verdict-big body-4 bad'; v.innerHTML = '<i class="ph ph-snowflake"></i>Окна для горячей укладки почти нет: работы уходят в холодный сезон.'; }
    else if (warm < 30) { v.className = 'verdict-big body-4 warn'; v.innerHTML = `<i class="ph ph-thermometer-cold"></i>Тёплых дней для работ — ${warm}: укладка в сентябре–октябре только при +10 °C.`; }
    else if (pm === 'a') { v.className = 'verdict-big body-4 warn'; v.innerHTML = `<i class="ph ph-warning"></i>Укладка возможна, но на работы остаётся ${we - ws} дн. вместо ${120 - ACC}, а объём неизвестен до конца ПСД.`; }
    else { v.className = 'verdict-big body-4 ok'; v.innerHTML = `<i class="ph ph-check-circle"></i>Укладывается: тёплых дней для работ — ${warm}, окончание ${dstr(end)}.`; }
  };
  on(cd, 'input', plan); on(psd, 'input', plan);
  pmb.forEach(b => on(b, 'click', () => { press(pmb, b); pm = b.dataset.pm; plan(); }));
  plan();
  const sc = $('#season').closest('.scheme-scroll');
  if (sc && sc.scrollWidth > sc.clientWidth) sc.scrollLeft = Math.max(0, (+cd.value / DAYS) * sc.scrollWidth - 60);

  /* ---------- Guarantee ring ---------- */
  const intS = $('#int'), C1 = 427.26;
  const guar = () => {
    const i = +intS.value, y = i < 1000 ? 8 : i < 2500 ? 7 : 6;
    $('#intv').textContent = fmt(i, 0) + ' авт./сут';
    $('#ring-top').style.strokeDashoffset = (C1 * (1 - y / 8)).toFixed(1);
    $('#ring-v').textContent = y;
    $('#g-top').textContent = y + ' лет';
    $('#g-note').textContent = i < 1000 ? 'До 1000 авт./сут: максимальный срок.' : i < 2500 ? 'От 1000 до 2500 авт./сут.' : 'От 2500 до 5000 авт./сут.';
  };
  on(intS, 'input', guar); guar();

  /* ---------- Art. 95 calculator ---------- */
  const cp = $('#cp'), ex = $('#ex');
  const a95 = () => {
    const p = +cp.value, e = +ex.value, pct = e / p * 100;
    $('#cpv').textContent = fmt(p, 1) + ' млн ₽';
    $('#exv').textContent = fmt(e, 2) + ' млн ₽';
    const b = $('#exbar'); b.style.width = Math.min(100, pct / 20 * 100) + '%'; b.style.background = pct > 10 ? 'var(--bad)' : 'var(--ok)';
    const v = $('#exverdict');
    if (e === 0) { v.className = 'verdict-big body-4 ok'; v.innerHTML = '<i class="ph ph-check-circle"></i>Допработ нет, контракт исполняется по смете.'; }
    else if (pct <= 10) { v.className = 'verdict-big body-4 ok'; v.innerHTML = `<i class="ph ph-check-circle"></i>${fmt(pct, 1)} % от цены: допсоглашение возможно при наличии лимитов. Новая цена ${fmt(p + e, 2)} млн ₽.`; }
    else { v.className = 'verdict-big body-4 bad'; v.innerHTML = `<i class="ph ph-x-circle"></i>${fmt(pct, 1)} % больше 10 %: нужна новая закупка. Без неё работы не выполняются.`; }
  };
  on(cp, 'input', a95); on(ex, 'input', a95); a95();

  /* ---------- Stepper ---------- */
  const steps = [
    ['Стоп и уведомление', 'Подрядчик останавливает работы на участке и в течение рабочего дня письменно уведомляет заказчика (ст. 716, 743 ГК РФ).', 'ph-hand-palm'],
    ['Совместный акт', 'Вид дефекта, привязка к ПК, объём и причина, почему он не выявлен обследованием. Фото и замеры прилагаются.', 'ph-file-text'],
    ['Оценка стоимости', 'По единичным расценкам сметы. Отдельно решается, нужна ли работа для результата контракта.', 'ph-calculator'],
    ['До 10 % — допсоглашение', 'Увеличение предусмотренных работ по п. 1.2 ч. 1 ст. 95 44-ФЗ при наличии лимитов. Цена меняется пропорционально.', 'ph-handshake'],
    ['Больше 10 % — новая закупка', 'Новый вид работ или превышение 10 %. Без допсоглашения или нового контракта работы не выполняются и не оплачиваются.', 'ph-arrows-split'],
  ];
  const sts = $$('#stepper .st'), sd = $('#st-detail');
  const setStep = i => {
    sts.forEach((s, j) => { s.classList.toggle('on', j === i); s.classList.toggle('done', j < i); s.setAttribute('aria-current', String(j === i)); });
    const [t, d, ic] = steps[i];
    sd.style.animation = 'none'; void sd.offsetWidth; sd.style.animation = '';
    sd.innerHTML = `<div style="display:flex;gap:16px;align-items:flex-start"><div class="icon" style="margin:0;flex:none"><i class="ph ${ic}"></i></div><div><div class="title-2">${t}</div><p class="body-6 muted" style="margin-top:4px">${d}</p>
      ${i < steps.length - 1 ? '<button class="btn btn-ghost button-sm" type="button" id="st-next" style="margin-top:12px">Следующий шаг<i class="ph ph-arrow-right"></i></button>' : '<button class="btn btn-ghost button-sm" type="button" id="st-next" style="margin-top:12px"><i class="ph ph-arrow-counter-clockwise"></i>Сначала</button>'}</div></div>`;
    on($('#st-next'), 'click', () => setStep(i < steps.length - 1 ? i + 1 : 0));
  };
  sts.forEach((s, i) => on(s, 'click', () => setStep(i)));
  setStep(0);

  /* ---------- Flip cards ---------- */
  $$('#flips .flip').forEach(f => on(f, 'click', () => {
    const o = !f.classList.contains('on');
    f.classList.toggle('on', o); f.setAttribute('aria-pressed', String(o));
  }));

  /* ---------- Checklist ---------- */
  const items = [
    'Закупка в плане-графике, лимиты на 2027 год подтверждены',
    'Утверждены дефектная ведомость и смета, НМЦК не выше лимитов',
    'ТЗ: закрытый перечень работ, объёмы, измеримые параметры',
    'Нет ссылок на ГОСТ 9128-2013 и приказ Минтранса № 37',
    'Нет товарных знаков и лишних требований к технологии',
    'Проект контракта соответствует ПП № 572',
    'Обеспечение в пределах ст. 44 и 96 44-ФЗ',
    'Решены вопросы СМП (ст. 30) и опыта (ПП № 2571)',
    'Нацрежим указан корректно',
    'Контракт успевает до 03.07.2027',
    'Нет данных из скрытого слоя PDF и «медизделий»',
    'Скриншоты источников цен сохранены с датой и временем',
  ];
  const KEY = 'road-checklist';
  let state = [];
  try { state = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { state = []; }
  const box = $('#checks');
  box.innerHTML = items.map((t, i) => `<label class="check"><input type="checkbox" data-i="${i}" ${state[i] ? 'checked' : ''}><span>${t}</span></label>`).join('');
  const prog = () => {
    const n = $$('input', box).filter(i => i.checked).length, f = n / items.length;
    $('#pc').textContent = `${n} / ${items.length}`;
    $('#cring').style.strokeDashoffset = (163.36 * (1 - f)).toFixed(2);
    $('#cring').setAttribute('stroke', n === items.length ? 'var(--ok)' : 'var(--accent)');
    $('#pmsg').textContent = n === 0 ? 'Начните с первого пункта' : n === items.length ? 'Готово к размещению' : `Осталось ${items.length - n}`;
  };
  on(box, 'change', e => {
    const i = +e.target.dataset.i; state[i] = e.target.checked;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (err) { /* storage unavailable */ }
    prog();
  });
  on($('#reset'), 'click', () => {
    state = []; $$('input', box).forEach(i => { i.checked = false; });
    try { localStorage.removeItem(KEY); } catch (err) { /* ignore */ }
    prog();
  });
  prog();
})();
