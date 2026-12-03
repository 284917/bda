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
  /* =================== v3 modules =================== */
  const rub = v => fmt(Math.round(v), 0) + ' ₽';
  const mln = (v, d = 2) => fmt(v / 1e6, d) + ' млн ₽';
  const LIMIT = 18e6, VAT = 0.22;
  const num = el => { const v = parseFloat(String(el.value).replace(',', '.')); return isFinite(v) ? v : NaN; };

  /* ---------- НМЦК сметным методом ---------- */
  const NM = [
    { k: 'mill', n: 'Фрезерование покрытия', d: 'глубина 5 см', u: 'м²', q: (L, W) => L * W, p: 180 },
    { k: 'prime', n: 'Подгрунтовка эмульсией', d: '0,4 л/м²', u: 'м²', q: (L, W) => L * W, p: 45 },
    { k: 'level', n: 'Выравнивающий слой', d: '4 см, 2,4 т/м³', u: 'т', q: (L, W) => L * W * 0.04 * 2.4, p: 9500 },
    { k: 'sma', n: 'Верхний слой ЩМА-16', d: '5 см', u: 'м²', q: (L, W) => L * W, p: 1350 },
    { k: 'shoulder', n: 'Укрепление обочин', d: 'с двух сторон', u: 'пог. м', q: L => 2 * L, p: 650 },
    { k: 'mark', n: 'Разметка', d: 'ось и края, 225 м² на км', u: 'м²', q: L => L * 0.225, p: 450 },
  ];
  const NMC = ['var(--accent)', 'var(--text-3)', '#5B8DB8', 'var(--ok)', 'var(--bad)', 'var(--bg-5)'];
  const nmBody = $('#nm-rows');
  if (nmBody) {
    nmBody.innerHTML = NM.map((r, i) => `<tr data-i="${i}"><td class="body-5">${r.n}<span class="caption-5">${r.d}</span></td><td>${r.u}</td>
      <td><input class="num-in nm-q" type="number" min="0" step="1" aria-label="Объём: ${r.n}"></td>
      <td><input class="num-in nm-p" type="number" min="0" step="1" value="${r.p}" aria-label="Расценка: ${r.n}"></td>
      <td class="mono nm-r nm-c">—</td></tr>`).join('');
    const nmL = $('#nm-l'), nmW = $('#nm-w'), nmD = $('#nm-d'), nmRes = $('#nm-res');
    const qIn = $$('.nm-q', nmBody), pIn = $$('.nm-p', nmBody), cOut = $$('.nm-c', nmBody);
    const dirty = new Set();
    const fillQty = () => {
      const L = +nmL.value * 1000, W = +nmW.value;
      NM.forEach((r, i) => { if (!dirty.has(i)) qIn[i].value = Math.round(r.q(L, W)); });
    };
    const nmCalc = () => {
      const L = +nmL.value * 1000, W = +nmW.value;
      $('#nm-lv').textContent = fmt(+nmL.value, 2) + ' км';
      $('#nm-wv').textContent = fmt(W, 1) + ' м';
      const costs = NM.map((r, i) => {
        const q = num(qIn[i]), p = num(pIn[i]);
        qIn[i].setAttribute('aria-invalid', String(!(q >= 0)));
        pIn[i].setAttribute('aria-invalid', String(!(p >= 0)));
        const c = (q >= 0 && p >= 0) ? q * p : 0;
        cOut[i].textContent = rub(c);
        return c;
      });
      const direct = costs.reduce((a, b) => a + b, 0);
      const resP = Math.max(0, num(nmRes) || 0) / 100;
      const res = direct * resP, net = direct + res, vat = net * VAT, total = net + vat;
      $('#nm-direct').textContent = rub(direct);
      $('#nm-resv').textContent = rub(res);
      $('#nm-net').textContent = rub(net);
      $('#nm-vat').textContent = rub(vat);
      $('#nm-total').textContent = rub(total);
      $('#nm-big').textContent = mln(total);
      const scale = Math.max(25e6, total * 1.1);
      const bar = $('#nm-bar');
      bar.style.width = Math.min(100, total / scale * 100) + '%';
      bar.style.background = total > LIMIT ? 'var(--bad)' : 'var(--ok)';
      $('#nm-thr').style.left = (LIMIT / scale * 100) + '%';
      $('#nm-scale').textContent = fmt(scale / 1e6, 0) + ' млн';
      const area = L * W;
      $('#nm-m2').textContent = area > 0 ? fmt(Math.round(total / area), 0) + ' ₽' : '—';
      const gap = LIMIT - total;
      $('#nm-gap').textContent = (gap >= 0 ? '' : '−') + mln(Math.abs(gap), 1);
      $('#nm-gap').style.color = gap >= 0 ? 'var(--ok)' : 'var(--bad)';
      const lmax = total > 0 ? Math.min(3.2, (+nmL.value) * LIMIT / total) : 3.2;
      $('#nm-max').textContent = (dirty.size ? '≈ ' : '') + fmt(lmax, 2) + ' км';
      const v = $('#nm-verdict');
      if (total <= LIMIT) { v.className = 'verdict-big ok body-4'; v.innerHTML = `<i class="ph ph-check-circle"></i>В лимите: запас ${mln(gap, 1)}. НМЦК = утверждённая смета.`; }
      else { v.className = 'verdict-big bad body-4'; v.innerHTML = `<i class="ph ph-x-circle"></i>Выше лимита на ${mln(-gap, 1)}: сократите участок до ${fmt(lmax, 2)} км или уточните расценки.`; }
      // structure
      const svg = $('#nm-struct');
      let x = 0;
      svg.innerHTML = costs.map((c, i) => {
        const w = direct > 0 ? c / direct * 1000 : 0;
        const r = `<rect x="${x.toFixed(1)}" y="0" width="${Math.max(0, w).toFixed(1)}" height="48" fill="${NMC[i]}"/>`;
        x += w; return r;
      }).join('');
      $('#nm-legend').innerHTML = NM.map((r, i) => `<span><i style="background:${NMC[i]}"></i>${r.n} ${direct > 0 ? fmt(costs[i] / direct * 100, 0) : 0} %</span>`).join('');
      // procurement
      const d = +nmD.value / 100;
      $('#nm-dv').textContent = nmD.value + ' %';
      const price = total * (1 - d);
      const dump = d >= 0.25;
      const perf = price * 0.1 * (dump ? 1.5 : 1);
      $('#nm-price').textContent = rub(price);
      $('#nm-bid').textContent = rub(total * 0.01);
      $('#nm-perf').textContent = rub(perf) + (dump ? ' (×1,5)' : '');
      $('#nm-war').textContent = rub(total * 0.1);
      $('#nm-exp').textContent = total > 5e6 ? rub(total * 0.2) : 'не требуется';
      const dv = $('#nm-dump');
      if (!dump) { dv.className = 'verdict-big ok body-4'; dv.innerHTML = '<i class="ph ph-shield-check"></i>Снижение меньше 25 %: антидемпинговые меры ст. 37 не применяются.'; }
      else if (total > 15e6) { dv.className = 'verdict-big bad body-4'; dv.innerHTML = `<i class="ph ph-warning"></i>Снижение ${nmD.value} % при НМЦК больше 15 млн ₽: обеспечение исполнения ×1,5 = ${rub(perf)} (ч. 1 ст. 37).`; }
      else { dv.className = 'verdict-big warn body-4'; dv.innerHTML = `<i class="ph ph-warning"></i>Снижение ${nmD.value} %: обеспечение ×1,5 или подтверждение добросовестности (ч. 2 ст. 37).`; }
      window.__nm = { L: +nmL.value, W };
    };
    qIn.forEach((el, i) => on(el, 'input', () => { dirty.add(i); nmCalc(); }));
    pIn.forEach(el => on(el, 'input', nmCalc));
    on(nmRes, 'input', nmCalc);
    on(nmD, 'input', nmCalc);
    [nmL, nmW].forEach(el => on(el, 'input', () => { fillQty(); nmCalc(); }));
    on($('#nm-reset'), 'click', () => {
      dirty.clear(); nmL.value = 0.85; nmW.value = 6; nmD.value = 5; nmRes.value = 2;
      pIn.forEach((el, i) => { el.value = NM[i].p; });
      [nmL, nmW, nmD].forEach(fill); fillQty(); nmCalc();
    });
    fillQty(); nmCalc();
  }

  /* ---------- Конструктор ТЗ ---------- */
  const TZW = [
    { k: 'mill', s: 'Фрезерование', n: 'Холодное фрезерование асфальтобетонного покрытия', u: 'м²', on: true, q: (L, W) => L * W },
    { k: 'prime', s: 'Подгрунтовка', n: 'Подгрунтовка основания битумной эмульсией', u: 'м²', on: true, q: (L, W) => L * W },
    { k: 'level', s: 'Выравнивающий слой', n: 'Устройство выравнивающего слоя из горячей асфальтобетонной смеси', u: 'т', on: true, q: (L, W) => L * W * 0.04 * 2.4 },
    { k: 'sma', s: 'Верхний слой ЩМА-16', n: 'Устройство верхнего слоя покрытия из ЩМА-16 толщиной 5 см', u: 'м²', on: true, q: (L, W) => L * W },
    { k: 'shoulder', s: 'Обочины', n: 'Укрепление обочин', u: 'пог. м', on: true, q: L => 2 * L },
    { k: 'curb', s: 'Бортовой камень', n: 'Замена бортового камня на бетонном основании', u: 'пог. м', on: false, q: () => 200 },
    { k: 'ditch', s: 'Канавы', n: 'Очистка и восстановление водоотводных канав', u: 'пог. м', on: true, q: L => 2 * L },
    { k: 'mark', s: 'Разметка', n: 'Нанесение горизонтальной дорожной разметки', u: 'м²', on: true, q: L => L * 0.225 },
  ];
  const tzBox = $('#tz-works');
  if (tzBox) {
    tzBox.innerHTML = TZW.map((w, i) => `<label class="tz-work${w.on ? '' : ' off'}" data-i="${i}"><input type="checkbox" ${w.on ? 'checked' : ''} aria-label="${w.s}">
      <span class="caption-1">${w.s}</span><input class="num-in tz-q" type="number" min="0" step="1" aria-label="Объём: ${w.s}"><span class="caption-5 dim">${w.u}</span></label>`).join('');
    const rowsT = $$('.tz-work', tzBox), tzQ = $$('.tz-q', tzBox), tzC = $$('input[type=checkbox]', tzBox);
    const tzDirty = new Set();
    const tzA = $('#tz-a'), tzB = $('#tz-b'), tzW = $('#tz-w'), tzDays = $('#tz-days'), tzEnd = $('#tz-end'), tzInt = $('#tz-int');
    const pk = km => { const m = Math.round(km * 1000); return Math.floor(m / 1000) + '+' + String(m % 1000).padStart(3, '0'); };
    const dmy = v => { const p = (v || '').split('-'); return p.length === 3 ? `${p[2]}.${p[1]}.${p[0]}` : '[дата]'; };
    const geo = () => { const a = num(tzA), b = num(tzB); const L = Math.max(0, (b - a) * 1000); return { a, b, L, W: num(tzW) || 0 }; };
    const tzFill = () => { const g = geo(); TZW.forEach((w, i) => { if (!tzDirty.has(i)) tzQ[i].value = Math.round(w.q(g.L, g.W)); }); };
    const tzBuild = () => {
      const g = geo(), sel = TZW.map((w, i) => ({ ...w, use: tzC[i].checked, qty: num(tzQ[i]) })).filter(w => w.use);
      rowsT.forEach((r, i) => r.classList.toggle('off', !tzC[i].checked));
      const has = k => sel.some(w => w.k === k);
      const yrs = tzInt.value;
      const okGeo = g.b > g.a;
      const pkTxt = okGeo ? `км ${pk(g.a)} – км ${pk(g.b)}` : '<span class="ph-fill">[участок]</span>';
      const mats = [];
      if (has('sma')) mats.push('Щебёночно-мастичная асфальтобетонная смесь ЩМА-16 — по ГОСТ Р 58406.1-2020.');
      if (has('level')) mats.push('Горячая асфальтобетонная смесь для выравнивающего слоя — по ГОСТ Р 58406.2-2020; тип и марка — по проекту.');
      if (has('prime')) mats.push('Битумная эмульсия для подгрунтовки — по ГОСТ Р 58952.1-2020.');
      if (has('mark')) mats.push('Материалы для разметки — по ГОСТ Р 51256-2018; схема разметки — по ГОСТ Р 52289-2019.');
      if (has('curb')) mats.push('Бортовой камень — бетонный, на бетонном основании; марка — по проекту.');
      const res = [];
      if (has('level') || has('sma')) res.push('Толщина слоя: отклонение от проектной не более ±1,0 см для 90 % определений (ГОСТ Р 59120-2021).');
      if (has('sma')) res.push('Ровность покрытия: просвет под трёхметровой рейкой не более 3 мм для 95 % и не более 6 мм для 5 % определений (ГОСТ Р 59120-2021).');
      if (has('sma') || has('mill')) res.push('Ширина покрытия: отклонение не более ±5 см (ГОСТ Р 59120-2021).');
      if (has('ditch')) res.push('Канавы: восстановленный продольный уклон по проекту, без застоя воды; проверка нивелированием.');
      if (has('shoulder')) res.push('Обочины: ширина и поперечный уклон по проекту, уклон — от кромки покрытия.');
      if (has('mark')) res.push('Разметка: геометрия и световозвращение по ГОСТ Р 51256-2018.');
      const total = sel.length;
      const tbl = total ? `<table><thead><tr><th>№</th><th>Вид работ</th><th>Ед.</th><th>Объём</th></tr></thead><tbody>${sel.map((w, i) => `<tr><td>${i + 1}</td><td>${w.n}</td><td>${w.u}</td><td>${isFinite(w.qty) ? fmt(Math.round(w.qty), 0) : '<span class="ph-fill">[объём]</span>'}</td></tr>`).join('')}</tbody></table>` : '<p><span class="ph-fill">[выберите виды работ]</span></p>';
      $('#tz-out').innerHTML = `
        <h4>ТЕХНИЧЕСКОЕ ЗАДАНИЕ</h4>
        <p class="tz-sub">на выполнение работ по ремонту автомобильной дороги к посёлку</p>
        <h5>1. Объект закупки</h5>
        <p>Выполнение работ по ремонту автомобильной дороги к посёлку на участке ${pkTxt}${okGeo ? ` протяжённостью ${fmt(g.L, 0)} м, ширина покрытия ${fmt(g.W, 1)} м` : ''}.</p>
        <h5>2. Место выполнения работ</h5>
        <p><span class="ph-fill">[муниципальное образование, наименование дороги]</span>, ${pkTxt}.</p>
        <h5>3. Срок выполнения работ</h5>
        <p>В течение ${num(tzDays) || '[N]'} календарных дней с даты заключения контракта, но не позднее ${dmy(tzEnd.value)}. Укладка горячих асфальтобетонных смесей — при температуре воздуха не ниже +5 °C весной и летом и не ниже +10 °C осенью (ГОСТ Р 58831-2020).</p>
        <h5>4. Виды и объёмы работ</h5>
        <p>Объёмы определены дефектной ведомостью и сметной документацией (приложения № 1 и № 2). Перечень работ закрытый.</p>
        ${tbl}
        <h5>5. Требования к материалам</h5>
        ${mats.length ? `<ul>${mats.map(m => `<li>${m}</li>`).join('')}</ul>` : '<p>По проекту.</p>'}
        <p>Материалы подтверждаются документами о качестве. Указание товарных знаков не допускается.</p>
        <h5>6. Требования к результату работ</h5>
        ${res.length ? `<ul>${res.map(m => `<li>${m}</li>`).join('')}</ul>` : '<p>По проекту.</p>'}
        <h5>7. Порядок приёмки</h5>
        <ul><li>Освидетельствование скрытых работ с оформлением актов до выполнения последующих работ.</li>
        <li>Исполнительная документация: исполнительные схемы, общий журнал работ, документы о качестве материалов, результаты лабораторных испытаний кернов.</li>
        <li>Приёмка — электронным документом о приёмке в ЕИС (ст. 94 44-ФЗ); оплата — не позднее 7 рабочих дней с даты его подписания (ч. 13.1 ст. 34 44-ФЗ).</li></ul>
        <h5>8. Гарантийные обязательства</h5>
        <p>Гарантийный срок на верхний слой покрытия — не менее ${yrs} лет, на нижние слои — не менее 5 лет (ПП РФ от 08.04.2023 № 572).</p>
        <h5>9. Работы, не учтённые дефектной ведомостью</h5>
        <p>При выявлении дефектов, не учтённых ведомостью, подрядчик приостанавливает работы на участке и письменно уведомляет заказчика. Стороны составляют совместный акт с привязкой к пикетам, объёмами, фото и замерами. Изменение объёма работ — в пределах 10 % цены контракта по п. 1.2 ч. 1 ст. 95 44-ФЗ; сверх этого — новая закупка.</p>
        <h5>10. Безопасность движения</h5>
        <p>Работы выполняются по согласованной с заказчиком схеме организации движения на период ремонта.</p>
        <p class="tz-note">Шаблон. Значения в квадратных скобках заполняет заказчик; объёмы уточняются по дефектной ведомости.</p>`;
    };
    tzQ.forEach((el, i) => on(el, 'input', () => { tzDirty.add(i); tzBuild(); }));
    tzC.forEach(el => on(el, 'change', tzBuild));
    [tzA, tzB, tzW].forEach(el => on(el, 'input', () => { tzFill(); tzBuild(); }));
    [tzDays, tzEnd, tzInt].forEach(el => { on(el, 'input', tzBuild); on(el, 'change', tzBuild); });
    on($('#tz-from-nm'), 'click', () => {
      const n = window.__nm; if (!n) return;
      tzA.value = 0; tzB.value = n.L; tzW.value = n.W; tzDirty.clear(); tzFill(); tzBuild();
      $('#tz-status').textContent = 'Взято: ' + fmt(n.L, 2) + ' км × ' + fmt(n.W, 1) + ' м';
    });
    const status = t => { const s = $('#tz-status'); s.textContent = t; setTimeout(() => { if (s.textContent === t) s.textContent = ''; }, 2500); };
    on($('#tz-copy'), 'click', async () => {
      const text = $('#tz-out').innerText;
      try { await navigator.clipboard.writeText(text); status('Скопировано'); }
      catch (e) {
        const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); status('Скопировано'); } catch (err) { status('Не удалось скопировать'); }
        ta.remove();
      }
    });
    on($('#tz-print'), 'click', () => {
      document.body.classList.add('print-tz');
      const off = () => document.body.classList.remove('print-tz');
      window.addEventListener('afterprint', off, { once: true });
      window.print();
      setTimeout(off, 1000);
    });
    on($('#tz-doc'), 'click', () => {
      const html = `<html><head><meta charset="utf-8"><style>body{font-family:'Times New Roman',serif;font-size:12pt;line-height:1.4}h4{text-align:center;font-size:14pt;margin:0}.tz-sub{text-align:center;margin:0 0 12pt}h5{font-size:12pt;margin:12pt 0 4pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #000;padding:3pt 5pt;font-size:11pt;text-align:left}.tz-note{font-size:10pt;color:#444}</style></head><body>${$('#tz-out').innerHTML}</body></html>`;
      const blob = new Blob(['﻿', html], { type: 'application/msword' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ТЗ_ремонт_дороги.doc';
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      status('Файл скачан');
    });
    tzFill(); tzBuild();
  }

  /* ---------- Сравнение вариантов ---------- */
  const VAR_C = [['Измеримость ТЗ и приёмки', 25, [1, 5, 5]], ['Обоснованность НМЦК', 25, [1, 5, 5]], ['Риск срыва сезона', 20, [1, 4, 4]],
    ['Конкуренция на торгах', 15, [2, 5, 5]], ['Доп. расходы и сложность', 15, [4, 4, 2]]];
  const VAR_N = ['А. Один контракт', 'Б. Обследование, затем ремонт', 'В. Б + стройконтроль'];
  const varRows = $('#var-rows');
  if (varRows) {
    varRows.innerHTML = VAR_C.map((c, i) => `<tr><td class="body-5">${c[0]}</td><td><input type="range" min="0" max="50" step="1" value="${c[1]}" class="var-w" aria-label="Важность: ${c[0]}"></td><td class="mono nm-r var-pc">—</td>${c[2].map(s => `<td class="vc">${s}</td>`).join('')}</tr>`).join('');
    $('#var-bars').innerHTML = VAR_N.map(n => `<div class="var-bar"><div class="top"><span class="title-4">${n}</span><span class="mono title-4" data-s>—</span></div><div class="track"><b></b></div></div>`).join('');
    const ws_ = $$('.var-w', varRows), pcs = $$('.var-pc', varRows), bars = $$('.var-bar');
    const varCalc = () => {
      const w = ws_.map(e => +e.value), sum = w.reduce((a, b) => a + b, 0);
      pcs.forEach((p, i) => { p.textContent = sum ? fmt(w[i] / sum * 100, 0) + ' %' : '—'; });
      const sc = [0, 1, 2].map(j => sum ? VAR_C.reduce((a, c, i) => a + c[2][j] * w[i] / sum, 0) : 0);
      const mx = Math.max(...sc);
      bars.forEach((b, j) => {
        $('[data-s]', b).textContent = fmt(sc[j], 2);
        $('.track b', b).style.width = (sc[j] / 5 * 100) + '%';
        b.classList.toggle('win', sum > 0 && Math.abs(sc[j] - mx) < 1e-9);
      });
      const v = $('#var-win');
      if (!sum) { v.className = 'verdict-big warn body-4'; v.innerHTML = '<i class="ph ph-warning"></i>Задайте важность хотя бы одному критерию.'; return; }
      const wins = [0, 1, 2].filter(j => Math.abs(sc[j] - mx) < 1e-9).map(j => VAR_N[j].split('.')[0]);
      v.className = 'verdict-big ok body-4';
      v.innerHTML = wins.length > 1 ? `<i class="ph ph-scales"></i>Варианты ${wins.join(' и ')} равны: ${fmt(mx, 2)} из 5.` : `<i class="ph ph-trophy"></i>Лучший: ${VAR_N[sc.indexOf(mx)]} — ${fmt(mx, 2)} из 5.`;
    };
    ws_.forEach(e => { fill(e); on(e, 'input', () => { fill(e); varCalc(); }); });
    on($('#var-reset'), 'click', () => { ws_.forEach((e, i) => { e.value = VAR_C[i][1]; fill(e); }); varCalc(); });
    varCalc();
  }

  /* ---------- Пени по ПП № 1042 ---------- */
  const pnP = $('#pn-p');
  if (pnP) {
    const pnE = $('#pn-e'), pnD = $('#pn-d'), pnR = $('#pn-r'), ch = $('#pn-chart');
    const tier = p => p <= 3e6 ? 0.10 : p <= 50e6 ? 0.05 : p <= 100e6 ? 0.01 : 0.005;
    const pnCalc = () => {
      const p = +pnP.value * 1e6, e = +pnE.value / 100, d = +pnD.value, r = Math.max(0, num(pnR) || 0) / 100;
      $('#pn-pv').textContent = fmt(+pnP.value, 1) + ' млн ₽';
      $('#pn-ev').textContent = pnE.value + ' %';
      $('#pn-dv').textContent = d + ' дн.';
      const day = p * (1 - e) * r / 300, sum = Math.min(day * d, p), t = tier(p), fine = p * t;
      $('#pn-day').textContent = rub(day);
      $('#pn-sum').textContent = rub(sum);
      $('#pn-fine').textContent = rub(fine);
      $('#pn-fl').textContent = 'Штраф ' + fmt(t * 100, t < 0.01 ? 1 : 0) + ' %';
      const cross = day > 0 ? Math.ceil(fine / day) : Infinity;
      // chart
      const VW = Math.max(320, Math.min(600, Math.round(ch.getBoundingClientRect().width) || 600));
      const X0 = 56, X1 = VW - 12, Y0 = 188, Y1 = 16, D = 120;
      const ymax = Math.max(fine * 1.5, day * D) || 1;
      const X = v => X0 + v / D * (X1 - X0), Y = v => Y0 - Math.min(v, ymax) / ymax * (Y0 - Y1);
      const kfmt = v => v >= 1e6 ? fmt(v / 1e6, 1) + ' млн' : fmt(Math.round(v / 1e3), 0) + ' тыс';
      let g = '';
      [0, 0.5, 1].forEach(f => { const yv = ymax * f; g += `<line x1="${X0}" y1="${Y(yv)}" x2="${X1}" y2="${Y(yv)}" stroke="var(--line)"/><text x="${X0 - 6}" y="${Y(yv) + 4}" text-anchor="end" font-size="11" fill="var(--text-3)">${kfmt(yv)}</text>`; });
      [0, 30, 60, 90, 120].forEach(v => { g += `<text x="${X(v)}" y="${Y0 + 18}" text-anchor="middle" font-size="11" fill="var(--text-3)">${v}</text>`; });
      g += `<line x1="${X0}" y1="${Y(fine)}" x2="${X1}" y2="${Y(fine)}" stroke="var(--text-3)" stroke-width="2" stroke-dasharray="6 5"/>`;
      g += `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(D)}" y2="${Y(day * D)}" stroke="var(--bad)" stroke-width="3" stroke-linecap="round"/>`;
      g += `<line x1="${X(d)}" y1="${Y1}" x2="${X(d)}" y2="${Y0}" stroke="var(--accent)" stroke-width="2"/><circle cx="${X(d)}" cy="${Y(sum)}" r="6" fill="var(--accent)" stroke="var(--bg-0)" stroke-width="2"/>`;
      if (isFinite(cross) && cross <= D) g += `<circle cx="${X(cross)}" cy="${Y(fine)}" r="5" fill="var(--bad)"/><text x="${Math.min(X(cross) + 8, X1 - 90)}" y="${Y(fine) - 8}" font-size="11" fill="var(--bad)">${cross} дн.</text>`;
      g += `<text x="${X1}" y="${Y0 + 34}" text-anchor="end" font-size="11" fill="var(--text-3)">дней просрочки</text>`;
      ch.setAttribute('viewBox', `0 0 ${VW} 230`);
      ch.innerHTML = g;
      const v = $('#pn-verdict');
      if (d === 0) { v.className = 'verdict-big ok body-4'; v.innerHTML = '<i class="ph ph-check-circle"></i>Просрочки нет — пени не начисляются.'; }
      else {
        v.className = 'verdict-big ' + (sum >= fine ? 'bad' : 'warn') + ' body-4';
        v.innerHTML = `<i class="ph ph-clock-countdown"></i>За ${d} дн. пени — ${rub(sum)}, это ${fmt(fine ? sum / fine * 100 : 0, 0)} % штрафа.${isFinite(cross) ? ` Пени сравняются со штрафом через ${cross} дн.` : ''} Общая неустойка не может превышать цену контракта.`;
      }
    };
    [pnP, pnE, pnD].forEach(el => on(el, 'input', pnCalc));
    on(pnR, 'input', pnCalc);
    let rz; on(window, 'resize', () => { clearTimeout(rz); rz = setTimeout(pnCalc, 150); });
    pnCalc();
  }

  /* ---------- Подсказки к терминам ---------- */
  const TERMS = {
    'НМЦК': 'Начальная (максимальная) цена контракта — верхняя граница цены на торгах, обосновывается по ст. 22 44-ФЗ.',
    'ЛБО': 'Лимит бюджетных обязательств — сумма, которую заказчик вправе потратить в финансовом году.',
    'СМП': 'Субъекты малого предпринимательства. Закупку можно провести только среди них (ст. 30 44-ФЗ).',
    'СОНКО': 'Социально ориентированные некоммерческие организации; участвуют в закупках вместе с СМП (ст. 30).',
    'ПСД': 'Проектно-сметная документация — проект и смета, по которым выполняют и принимают работы.',
    'ЕИС': 'Единая информационная система в сфере закупок (zakupki.gov.ru): извещения, контракты, исполнение.',
    'КП': 'Коммерческое предложение поставщика с ценой — исходные данные для метода сопоставимых цен.',
    'ЩМА': 'Щебёночно-мастичный асфальтобетон — плотный износостойкий верхний слой покрытия (ГОСТ Р 58406.1).',
    'ПК': 'Пикет — отметка по оси дороги через каждые 100 м. «ПК 1+150» — 1 км 150 м от начала участка.',
    'коэффициент вариации': 'Отношение стандартного отклонения цен к средней. Больше 33 % — цены неоднородны (приказ № 567).',
    'Коэффициент вариации': 'Отношение стандартного отклонения цен к средней. Больше 33 % — цены неоднородны (приказ № 567).',
  };
  const keys = Object.keys(TERMS).sort((a, b) => b.length - a.length);
  const re = new RegExp('(^|[^А-Яа-яЁёA-Za-z])(' + keys.join('|') + ')(?![А-Яа-яЁёA-Za-z])');
  const SKIP = 'h1,h2,button,label,input,select,textarea,svg,script,style,a,th,.xr-frame,.tz-out,.term,.nav,.mmenu,.flip,.chip,.seg,.big-num,[id^="nm-"],[id^="pn-"],[id^="var-"],.verdict,.verdict-big,#zinfo,.kp2,.filters,footer';
  const pop = document.createElement('div');
  pop.className = 'tip-pop caption-2'; pop.id = 'tip-pop'; pop.setAttribute('role', 'tooltip');
  document.body.appendChild(pop);
  $$('main section[id]').forEach(sec => {
    const seen = new Set();
    const walker = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT, {
      acceptNode: n => (!n.nodeValue.trim() || (n.parentElement && n.parentElement.closest(SKIP))) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    const nodes = []; let n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(node => {
      let cur = node;
      for (let guard = 0; guard < 4 && cur; guard++) {
        const m = re.exec(cur.nodeValue);
        if (!m) break;
        const term = m[2], canon = term.toLowerCase();
        const start = m.index + m[1].length;
        if (seen.has(canon)) {
          // skip this occurrence, continue searching after it
          const rest = cur.splitText(start + term.length);
          cur = rest; continue;
        }
        seen.add(canon);
        const after = cur.splitText(start);
        const rest = after.splitText(term.length);
        const span = document.createElement('span');
        span.className = 'term'; span.tabIndex = 0; span.dataset.term = term;
        span.textContent = term;
        after.replaceWith(span);
        cur = rest;
      }
    });
  });
  let pinned = null;
  const showTip = el => {
    pop.innerHTML = `<b>${el.dataset.term}</b>${TERMS[el.dataset.term]}`;
    pop.classList.add('on');
    el.setAttribute('aria-describedby', 'tip-pop');
    const r = el.getBoundingClientRect(), pw = Math.min(320, innerWidth - 24);
    pop.style.maxWidth = pw + 'px';
    const ph = pop.offsetHeight;
    let left = Math.max(12, Math.min(r.left, innerWidth - pw - 12));
    let top = r.top - ph - 8; if (top < 8) top = r.bottom + 8;
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
  };
  const hideTip = el => { pop.classList.remove('on'); if (el) el.removeAttribute('aria-describedby'); };
  $$('.term').forEach(el => {
    on(el, 'mouseenter', () => showTip(el));
    on(el, 'mouseleave', () => { if (pinned !== el) hideTip(el); });
    on(el, 'focus', () => showTip(el));
    on(el, 'blur', () => { pinned = null; hideTip(el); });
    on(el, 'click', e => { e.stopPropagation(); if (pinned === el) { pinned = null; hideTip(el); } else { pinned = el; showTip(el); } });
  });
  on(document, 'click', () => { if (pinned) { hideTip(pinned); pinned = null; } });
  on(document, 'keydown', e => { if (e.key === 'Escape') { hideTip(pinned); pinned = null; } });
  on(window, 'scroll', () => { if (pop.classList.contains('on')) { hideTip(pinned); pinned = null; } }, { passive: true });

})();
