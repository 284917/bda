(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fmt = (n, d = 1) => n.toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d });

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
  burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- Current section in nav ---------- */
  const links = $$('.nav-links a');
  const secObs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + e.target.id)));
  }), { rootMargin: '-45% 0px -50% 0px' });
  links.forEach(a => { const s = $(a.getAttribute('href')); if (s) secObs.observe(s); });

  /* ---------- Scroll reveals (once) ---------- */
  const rvObs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); rvObs.unobserve(e.target); }
  }), { threshold: 0.12 });
  $$('.rv, #gantt').forEach(el => rvObs.observe(el));

  /* ---------- Tagline: word by word ---------- */
  const tag = $('#tagline');
  if (tag) {
    const hl = (tag.dataset.hl || '').split('|');
    tag.innerHTML = tag.textContent.trim().split(/\s+/).map(w => `<span class="w${hl.includes(w) ? ' hl' : ''}">${w}</span>`).join(' ');
    const words = $$('.w', tag);
    if (reduce) words.forEach(w => w.classList.add('on'));
    else {
      let ticking = false;
      const update = () => {
        const line = window.innerHeight * 0.62;
        words.forEach(w => { if (w.getBoundingClientRect().top < line) w.classList.add('on'); });
        ticking = false;
      };
      const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (e.isIntersecting) window.addEventListener('scroll', onScroll, { passive: true });
        else window.removeEventListener('scroll', onScroll);
      }));
      io.observe(tag);
      update();
    }
  }

  /* ---------- KP homogeneity ---------- */
  const kpInputs = $$('#kps input');
  const calcKP = () => {
    const vals = kpInputs.filter(i => i.checked).map(i => +i.dataset.p);
    kpInputs.forEach(i => i.closest('.kp').classList.toggle('off', !i.checked));
    const v = $('#verdict');
    if (vals.length < 2) {
      $('#mean').textContent = vals.length ? fmt(vals[0], 2) + ' млн' : '—'; $('#sd').textContent = '—'; $('#cv').textContent = '—';
      $('#cvbar').style.width = '0';
      v.className = 'verdict body-5 bad'; v.textContent = 'Одного предложения мало: по рекомендациям нужно не менее трёх сопоставимых цен.';
      return;
    }
    const m = vals.reduce((a, b) => a + b, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((a, b) => a + (b - m) ** 2, 0) / (vals.length - 1));
    const cv = sd / m * 100;
    $('#mean').textContent = fmt(m, 2) + ' млн'; $('#sd').textContent = fmt(sd, 2) + ' млн'; $('#cv').textContent = fmt(cv, 1) + ' %';
    const bar = $('#cvbar'); bar.style.width = Math.min(cv, 100) + '%'; bar.style.background = cv > 33 ? 'var(--bad)' : 'var(--ok)';
    if (cv > 33) { v.className = 'verdict body-5 bad'; v.textContent = `Совокупность неоднородна: ${fmt(cv, 1)} % больше 33 %. Считать НМЦК по этим КП нельзя.`; }
    else if (vals.length < 3) { v.className = 'verdict body-5 bad'; v.textContent = `Разброс ${fmt(cv, 1)} %, но цен меньше трёх. Метод сопоставимых цен не применим.`; }
    else { v.className = 'verdict body-5 ok'; v.textContent = `Разброс ${fmt(cv, 1)} %. Цены однородны, но предметы КП всё равно различаются.`; }
  };
  kpInputs.forEach(i => i.addEventListener('change', calcKP));
  calcKP();

  /* ---------- EIS bars ---------- */
  const eis = [
    { n: 'Всеволожск, ул. Александровская', id: '0145300005226000277', price: 27383097.84, ok: 13511, raw: 9000 },
    { n: 'Виллозское ГП, 17 объектов', id: '0145300022226000024', price: 163305456.47, ok: 47541.5, raw: 40357, rawPrice: 33513417.43 },
    { n: 'Пикколово и Красный Бор', id: '0145300022226000057', price: 33513417.43, ok: 12887, raw: 4625 },
    { n: 'Подъезд к Красносельскому району', id: '0145200000424002246', price: 310327859.46, ok: 90600, raw: 66000 },
  ];
  const drawBars = mode => {
    const rows = eis.map(r => ({ ...r, v: (mode === 'raw' && r.rawPrice ? r.rawPrice : r.price) / (mode === 'raw' ? r.raw : r.ok) }));
    const max = 8000;
    $('#bars').innerHTML = rows.map(r => `
      <div class="bar-row">
        <div class="top"><span class="caption-1">${r.n}<br><span class="caption-5 dim mono">${r.id}</span></span><span class="title-3 mono">${fmt(Math.round(r.v), 0)} ₽/м²</span></div>
        <div class="bar${mode === 'raw' ? ' was' : ''}"><b data-w="${(r.v / max * 100).toFixed(1)}"></b></div>
      </div>`).join('');
    requestAnimationFrame(() => $$('#bars b').forEach(b => b.style.width = b.dataset.w + '%'));
    const vs = rows.map(r => r.v), m = vs.reduce((a, b) => a + b, 0) / vs.length;
    const cv = Math.sqrt(vs.reduce((a, b) => a + (b - m) ** 2, 0) / (vs.length - 1)) / m * 100;
    $('#bars-sum').innerHTML = `Среднее <b class="mono" style="color:var(--text)">${fmt(Math.round(m), 0)} ₽/м²</b> · разброс <b class="mono" style="color:${cv > 33 ? 'var(--bad)' : 'var(--ok)'}">V = ${fmt(cv, 1)} %</b>`;
    $('#bars-note').textContent = mode === 'raw'
      ? 'Черновые цифры участника: площади и цена Виллози взяты с ошибками.'
      : 'Площади сверены по ведомостям, сметам и дефектной ведомости в документации закупок.';
  };
  $$('[data-mode]').forEach(b => b.addEventListener('click', () => {
    $$('[data-mode]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    drawBars(b.dataset.mode);
  }));
  drawBars('ok');

  /* ---------- Budget calculator ---------- */
  let rate = 2027;
  const w = $('#w');
  const calc = () => {
    const width = +w.value, area = width * 3200, cost = area * rate;
    $('#wv').textContent = fmt(width, 1) + ' м';
    $('#cost').textContent = fmt(cost / 1e6, 1) + ' млн ₽';
    $('#cost').style.color = cost > 18e6 ? 'var(--bad)' : 'var(--ok)';
    const km = Math.min(3.2, 18e6 / rate / width / 1000);
    $('#cover').style.width = (km / 3.2 * 100) + '%';
    $('#coverkm').textContent = `≈ ${fmt(km, 2)} км (${fmt(Math.round(18e6 / rate), 0)} м²)`;
  };
  w.addEventListener('input', calc);
  $$('[data-r]').forEach(b => b.addEventListener('click', () => {
    $$('[data-r]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    rate = +b.dataset.r; calc();
  }));
  calc();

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
  const KEY = 'case3-checklist';
  let state = [];
  try { state = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { state = []; }
  const box = $('#checks');
  box.innerHTML = items.map((t, i) => `<label class="check"><input type="checkbox" data-i="${i}" ${state[i] ? 'checked' : ''}><span>${t}</span></label>`).join('');
  const prog = () => {
    const n = $$('input', box).filter(i => i.checked).length;
    $('#pc').textContent = `${n} / ${items.length}`;
    $('#pbar').style.width = (n / items.length * 100) + '%';
  };
  box.addEventListener('change', e => {
    const i = +e.target.dataset.i; state[i] = e.target.checked;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (err) { /* storage unavailable */ }
    prog();
  });
  $('#reset').addEventListener('click', () => {
    state = []; $$('input', box).forEach(i => i.checked = false);
    try { localStorage.removeItem(KEY); } catch (err) { /* ignore */ }
    prog();
  });
  prog();
})();
