(() => {
  const $ = s => document.querySelector(s);
  const fab = $('#ai-fab'), panel = $('#ai-panel'), log = $('#ai-log'), form = $('#ai-form');
  const input = $('#ai-input'), sendBtn = $('#ai-send'), chips = $('#ai-chips');
  if (!fab || !panel) return;

  const KEY = 'road-ai-chat';
  const WELCOME = 'Здравствуйте! Я подскажу по закупке ремонта дороги: НМЦК, сроки, условия контракта по ПП № 572, расчёты на этом сайте. Спросите что-нибудь или выберите вопрос ниже.';
  const SUGGEST = ['Почему НМЦК нельзя считать по трём КП?', 'Как успеть с ремонтом до 31.10.2027?', 'Какую гарантию указать в контракте?', 'Что делать с дефектами вне ведомости?'];
  let history = [];
  let ctrl = null;

  try { history = JSON.parse(sessionStorage.getItem(KEY) || '[]').filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'); } catch (e) { history = []; }
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(history.slice(-20))); } catch (e) { /* storage unavailable */ } };

  /* --- safe mini-markdown --- */
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const inline = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
  const md = text => {
    const lines = text.replace(/\r/g, '').split('\n');
    let html = '', list = null, para = [];
    const flushP = () => { if (para.length) { html += `<p>${para.map(inline).join('<br>')}</p>`; para = []; } };
    const flushL = () => { if (list) { html += `<${list.t}>${list.items.map(i => `<li>${inline(i)}</li>`).join('')}</${list.t}>`; list = null; } };
    lines.forEach(raw => {
      const l = raw.trim();
      let m;
      if (!l) { flushP(); flushL(); return; }
      if ((m = /^[-*•]\s+(.*)$/.exec(l))) { flushP(); if (!list || list.t !== 'ul') { flushL(); list = { t: 'ul', items: [] }; } list.items.push(m[1]); return; }
      if ((m = /^\d+[.)]\s+(.*)$/.exec(l))) { flushP(); if (!list || list.t !== 'ol') { flushL(); list = { t: 'ol', items: [] }; } list.items.push(m[1]); return; }
      if ((m = /^#{1,6}\s+(.*)$/.exec(l))) { flushP(); flushL(); html += `<p><strong>${inline(m[1])}</strong></p>`; return; }
      flushL(); para.push(l);
    });
    flushP(); flushL();
    return html;
  };

  const bubble = (role, content, cls) => {
    const d = document.createElement('div');
    d.className = 'ai-msg ' + (cls || (role === 'user' ? 'me' : 'bot'));
    if (role === 'user') d.textContent = content; else d.innerHTML = md(content);
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  };
  const renderChips = () => {
    chips.innerHTML = history.length ? '' : SUGGEST.map(q => `<button type="button">${esc(q)}</button>`).join('');
    chips.querySelectorAll('button').forEach(b => b.addEventListener('click', () => ask(b.textContent)));
  };
  const renderAll = () => {
    log.innerHTML = '';
    bubble('assistant', WELCOME);
    history.forEach(m => bubble(m.role, m.content));
    renderChips();
  };

  const setBusy = busy => {
    sendBtn.classList.toggle('stop', busy);
    sendBtn.setAttribute('aria-label', busy ? 'Остановить ответ' : 'Отправить');
    sendBtn.innerHTML = busy ? '<i class="ph ph-stop"></i>' : '<i class="ph ph-paper-plane-right"></i>';
    sendBtn.type = busy ? 'button' : 'submit';
  };

  async function ask(text) {
    const q = (text || '').trim().slice(0, 2000);
    if (!q || ctrl) return;
    history.push({ role: 'user', content: q });
    save(); bubble('user', q); renderChips();
    input.value = ''; autosize();
    const out = bubble('assistant', '');
    out.innerHTML = '<span class="ai-typing" aria-label="Ассистент печатает"><i></i><i></i><i></i></span>';
    ctrl = new AbortController(); setBusy(true);
    let answer = '';
    try {
      const res = await fetch('/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.slice(-12) }), signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        let msg = 'Не удалось получить ответ. Попробуйте позже.';
        try { const j = await res.json(); if (j.error) msg = j.error; } catch (e) { /* not json */ }
        throw new Error(msg);
      }
      const reader = res.body.getReader(), dec = new TextDecoder();
      let buf = '', err = null;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const ev = buf.slice(0, i); buf = buf.slice(i + 2);
          const line = ev.split('\n').find(x => x.startsWith('data:'));
          if (!line) continue;
          try {
            const j = JSON.parse(line.slice(5));
            if (j.t) { answer += j.t; out.innerHTML = md(answer); log.scrollTop = log.scrollHeight; }
            if (j.error) err = j.error;
          } catch (e) { /* partial */ }
        }
      }
      if (!answer) throw new Error(err || 'Пустой ответ. Попробуйте переформулировать вопрос.');
      history.push({ role: 'assistant', content: answer }); save();
      if (err) bubble('assistant', err, 'err');
    } catch (e) {
      if (e.name === 'AbortError') {
        if (answer) { history.push({ role: 'assistant', content: answer }); save(); }
        else { out.remove(); history.pop(); save(); renderChips(); }
      } else {
        out.remove();
        history.pop(); save();
        bubble('assistant', e.message || 'Ошибка сети.', 'err');
        input.value = q; autosize();
        renderChips();
      }
    } finally {
      ctrl = null; setBusy(false);
      if (!panel.hidden) input.focus();
    }
  }

  const autosize = () => { input.style.height = 'auto'; input.style.height = Math.min(140, input.scrollHeight) + 'px'; };
  input.addEventListener('input', autosize);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); }
  });
  form.addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
  sendBtn.addEventListener('click', () => { if (ctrl) ctrl.abort(); });

  const open = () => {
    panel.hidden = false; fab.classList.add('hide'); fab.setAttribute('aria-expanded', 'true');
    if (!log.children.length) renderAll();
    setTimeout(() => input.focus(), 50);
    log.scrollTop = log.scrollHeight;
  };
  const close = () => {
    panel.hidden = true; fab.classList.remove('hide'); fab.setAttribute('aria-expanded', 'false'); fab.focus();
  };
  fab.addEventListener('click', open);
  $('#ai-close').addEventListener('click', close);
  $('#ai-clear').addEventListener('click', () => { if (ctrl) ctrl.abort(); history = []; save(); renderAll(); input.focus(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) close(); });
})();
