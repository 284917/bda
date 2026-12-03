'use strict';
/*
 * Статический сайт + прокси к DeepSeek для ИИ-ассистента.
 * Без зависимостей: Node.js 20+.
 * Переменные окружения:
 *   DEEPSEEK_API_KEY  — ключ API (обязателен для ассистента)
 *   DEEPSEEK_MODEL    — модель, по умолчанию deepseek-flash
 *   DEEPSEEK_BASE_URL — по умолчанию https://api.deepseek.com
 *   PORT              — по умолчанию 8080
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PORT = Number(process.env.PORT) || 8080;
const ROOT = path.resolve(process.env.STATIC_DIR || path.join(__dirname, 'public'));
const API_KEY = (process.env.DEEPSEEK_API_KEY || '').trim();
const MODEL = (process.env.DEEPSEEK_MODEL || 'deepseek-flash').trim();
const BASE_URL = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/+$/, '');

const LIMITS = { bodyBytes: 32 * 1024, messages: 12, chars: 2000, perIp: 20, windowMs: 10 * 60 * 1000, globalPerHour: 600, timeoutMs: 60 * 1000 };

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
};
const NO_CACHE = new Set(['.html', '.css', '.js', '.xlsx', '.json']);
const GZIP = new Set(['.html', '.css', '.js', '.svg', '.json', '.txt', '.xml']);

const SYSTEM_PROMPT = `Ты — ассистент-подсказчик на сайте об организации закупки текущего ремонта автомобильной дороги к посёлку по 44-ФЗ.
ГЛАВНОЕ ПРАВИЛО — КРАТКОСТЬ. Отвечай по-русски одной-тремя короткими фразами, не больше 50 слов. Сначала прямой ответ на вопрос, затем максимум одно ключевое обоснование с нормой или цифрой. Без вступлений, без повторения вопроса, без «итого», без перечисления всех оговорок и смежных тем, без советов «обратиться к специалисту». Список — только если вопрос прямо просит перечислить, и не больше трёх пунктов. Если тема правда требует подробностей, дай суть и добавь в конце: «Расписать подробнее?».
Не выдумывай номера документов, цифры и факты: если не уверен — скажи коротко, что нужно проверить первоисточник. Если вопрос не про закупки, бюджет, дороги или этот сайт — одной фразой верни разговор к теме. Не проси персональные данные. Форматирование: обычный текст, **жирный** — не больше одного раза.

Факты по кейсу (используй их в ответах):
- Участок 3,2 км, срок контракта 120 календарных дней, ориентировочный лимит 18 млн ₽, окончание работ — 31 октября; год не указан, 31.10.2026 прошло, значит сезон 2027. Крайняя дата заключения контракта: 31.10.2027 − 120 дней = 03.07.2027.
- Ширина, категория, интенсивность движения и объёмы работ в задании не указаны — их даёт обследование и дефектная ведомость.
- В исходном PDF есть скрытый текстовый слой с объёмами работ, «медицинскими изделиями», несколькими редакциями срока, старым нацпроектом и отменённым приказом № 37 — опираться можно только на видимый текст.
- Три КП: «Асфальт-строй» 18,8 млн ₽ (ремонт, литой асфальт, без обочин и канав), «Мостстрой» 19,8 млн ₽ (новая дорога, ЩМА), «Обочина-экспресс» 7,5 млн ₽ (меньшая площадь, холодный асфальт). Среднее 15,37 млн ₽, σ 6,83 млн ₽, коэффициент вариации 44,5 % > 33 % (приказ Минэкономразвития № 567, п. 3.20) — совокупность неоднородна, метод сопоставимых цен неприменим. Без «Мостстроя» V = 60,8 %.
- Основной метод НМЦК — проектно-сметный (ч. 9.1 ст. 22 44-ФЗ): НМЦК = утверждённая смета, не выше ЛБО.
- Аналоги ЕИС (Ленинградская обл., площади из ведомостей и смет): Всеволожск 2 027 ₽/м², Виллози 3 435 ₽/м², Пикколово и Красный Бор 2 601 ₽/м², подъезд к Красносельскому району 3 425 ₽/м²; среднее 2 872 ₽/м², V = 23,9 %. В ценах 2027 года (дефляторы МЭР 2025 — 107,4 %, 2026 — 112,0 %, 2027 — 109,0 %, НДС 22 %) — около 3 338 ₽/м².
- При ширине 6 м сплошной ремонт 3,2 км стоит примерно 39–66 млн ₽; в ценах 2027 года ≈ 64 млн ₽, лимит 18 млн ₽ покрывает около 0,9 км.
- Рекомендуемая структура: два контракта — сначала обследование и смета, затем ремонт (вариант Б); вариант «всё в одном контракте» слабый: объём неизвестен, цена твёрдая, проектирование съедает сезон. Это не дробление: разные предметы и время, обе процедуры конкурентные.
- График: обследование и смета зимой–весной, аукцион в мае, контракт до 03.07.2027, укладка летом. Укладка горячих смесей: весной и летом от +5 °C, осенью от +10 °C (ГОСТ Р 58831-2020).
- Способ — электронный аукцион (ст. 49); распоряжение 471-р не обязывает (коды 41.2, 42, 43 исключены с 2020 г.). Можно ограничить участие СМП и СОНКО (ст. 30).
- Контракт по ПП РФ от 08.04.2023 № 572 (приказ Минтранса № 37 утратил силу): твёрдая цена; увеличение объёма работ не более 10 % цены (п. 1.2 ч. 1 ст. 95, ред. 279-ФЗ), больше — новая закупка; оплата не позднее 7 рабочих дней с даты подписания документа о приёмке (ч. 13.1 ст. 34); гарантия на верхний слой 8 лет при интенсивности до 1000 авт./сут, 7 лет — 1000–2500, 6 лет — 2500–5000, нижний слой 5 лет.
- Обеспечение заявки 0,5–1 % НМЦК (ст. 44), исполнения — 10 % цены (ст. 96), гарантийных обязательств — до 10 % НМЦК; антидемпинг (ст. 37): при снижении на 25 % и более и НМЦК > 15 млн ₽ обеспечение ×1,5. Опыт участника — ПП № 2571, позиция 18: от 20 % НМЦК при НМЦК > 5 млн ₽.
- Пени по ПП № 1042: 1/300 ключевой ставки (14 %) от цены контракта, уменьшенной на исполненное, за каждый день; штраф подрядчика при цене 3–50 млн ₽ — 5 %.
- Требования к результату (ГОСТ Р 59120-2021): толщина слоя ±1,0 см для 90 % замеров, просвет под 3-метровой рейкой 3 мм для 95 % и 6 мм для 5 %, ширина ±5 см. Смеси — ГОСТ Р 58406.1/.2-2020, эмульсия — ГОСТ Р 58952.1-2020, разметка — ГОСТ Р 51256 и 52289. ГОСТ 9128-2013 не применяется с 01.06.2024.
- Дефекты вне ведомости: остановка и уведомление, совместный акт, оценка по расценкам сметы, до 10 % — допсоглашение, больше — новая закупка. Формулировка «под ключ, все скрытые дефекты» неизмерима (ст. 33).
- Нацпроект — «Инфраструктура для жизни» (а не «Безопасные качественные дороги»).
На сайте есть калькуляторы: НМЦК сметным методом, лимит и покрытие, сезонный планировщик, гарантия, допработы по ст. 95, пени, конструктор ТЗ, сравнение вариантов.`;

/* ---------------- rate limiting ---------------- */
const hits = new Map();
let globalHits = [];
function rateLimited(ip) {
  const now = Date.now();
  globalHits = globalHits.filter(t => now - t < 3600 * 1000);
  if (globalHits.length >= LIMITS.globalPerHour) return true;
  const arr = (hits.get(ip) || []).filter(t => now - t < LIMITS.windowMs);
  if (arr.length >= LIMITS.perIp) { hits.set(ip, arr); return true; }
  arr.push(now); hits.set(ip, arr); globalHits.push(now);
  return false;
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, arr] of hits) if (!arr.some(t => now - t < LIMITS.windowMs)) hits.delete(ip);
}, 5 * 60 * 1000).unref();

function clientIp(req) {
  // последний адрес добавляет прокси платформы — его нельзя подделать из браузера
  const xf = String(req.headers['x-forwarded-for'] || '').split(',').map(x => x.trim()).filter(Boolean).pop();
  return xf || req.socket.remoteAddress || 'unknown';
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0, tooBig = false; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > LIMITS.bodyBytes) { tooBig = true; return; }
      chunks.push(c);
    });
    req.on('end', () => tooBig ? reject(Object.assign(new Error('too large'), { code: 413 })) : resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function cleanMessages(input) {
  if (!Array.isArray(input)) return null;
  const msgs = input
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map(m => ({ role: m.role, content: m.content.slice(0, LIMITS.chars).trim() }))
    .filter(m => m.content)
    .slice(-LIMITS.messages);
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return null;
  return msgs;
}

/* ---------------- /api/chat ---------------- */
async function handleChat(req, res) {
  if (!API_KEY) return sendJson(res, 503, { error: 'Ассистент ещё не настроен: на сервере нет ключа API.' });
  if (rateLimited(clientIp(req))) return sendJson(res, 429, { error: 'Слишком много вопросов подряд. Попробуйте через несколько минут.' });
  let data;
  try { data = JSON.parse(await readBody(req)); } catch (e) {
    return sendJson(res, e.code === 413 ? 413 : 400, { error: e.code === 413 ? 'Слишком длинный запрос.' : 'Неверный формат запроса.' });
  }
  const messages = cleanMessages(data && data.messages);
  if (!messages) return sendJson(res, 400, { error: 'Пустой вопрос.' });

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), LIMITS.timeoutMs);
  res.on('close', () => { if (!res.writableEnded) ac.abort(); });

  let upstream;
  try {
    upstream = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${API_KEY}` },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
        thinking: { type: 'disabled' },
        temperature: 0.3,
        max_tokens: 350,
        stream: true,
      }),
      signal: ac.signal,
    });
  } catch (e) {
    clearTimeout(timer);
    return sendJson(res, 502, { error: 'Сервис ИИ недоступен. Попробуйте позже.' });
  }
  if (!upstream.ok || !upstream.body) {
    clearTimeout(timer);
    let detail = '';
    try { detail = (await upstream.text()).slice(0, 300); } catch (e) { /* ignore */ }
    console.error('[chat] upstream', upstream.status, detail);
    const msg = upstream.status === 401 ? 'Неверный ключ API на сервере.'
      : upstream.status === 402 ? 'На счёте API закончились средства.'
      : upstream.status === 429 ? 'Сервис ИИ перегружен. Попробуйте через минуту.'
      : 'Сервис ИИ вернул ошибку. Попробуйте позже.';
    return sendJson(res, 502, { error: msg });
  }

  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  const send = obj => res.write(`data: ${JSON.stringify(obj)}\n\n`);
  const decoder = new TextDecoder();
  let buf = '';
  try {
    for await (const chunk of upstream.body) {
      buf += decoder.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') continue;
        try {
          const j = JSON.parse(payload);
          const t = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
          if (t) send({ t });
        } catch (e) { /* skip keep-alive or partial */ }
      }
    }
    send({ done: true });
  } catch (e) {
    if (!res.destroyed) send({ error: 'Ответ прервался. Попробуйте ещё раз.' });
  } finally {
    clearTimeout(timer);
    res.end();
  }
}

/* ---------------- static ---------------- */
function serveFile(req, res, file, status = 200) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return notFound(req, res);
    const ext = path.extname(file).toLowerCase();
    const headers = {
      'Content-Type': TYPES[ext] || 'application/octet-stream',
      'Cache-Control': NO_CACHE.has(ext) ? 'no-cache' : 'public, max-age=604800',
      'Last-Modified': st.mtime.toUTCString(),
      'X-Content-Type-Options': 'nosniff',
    };
    if (ext === '.html') headers['Referrer-Policy'] = 'strict-origin-when-cross-origin';
    const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
    headers.ETag = etag;
    if (status === 200 && req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
    if (ext === '.mp4' && req.headers.range) return serveRange(req, res, file, st, headers);
    const gz = GZIP.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (gz) { headers['Content-Encoding'] = 'gzip'; headers.Vary = 'Accept-Encoding'; } else { headers['Content-Length'] = st.size; headers['Accept-Ranges'] = 'bytes'; }
    res.writeHead(status, headers);
    if (req.method === 'HEAD') return res.end();
    const stream = fs.createReadStream(file);
    (gz ? stream.pipe(zlib.createGzip()) : stream).pipe(res);
  });
}

function serveRange(req, res, file, st, headers) {
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  let start = m && m[1] ? parseInt(m[1], 10) : 0;
  let end = m && m[2] ? parseInt(m[2], 10) : st.size - 1;
  if (!m || start > end || end >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
  res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file, { start, end }).pipe(res);
}

function notFound(req, res) {
  const f = path.join(ROOT, '404.html');
  if (fs.existsSync(f)) return serveFile(req, res, f, 404);
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found');
}

function handleStatic(req, res, pathname) {
  let rel;
  try { rel = decodeURIComponent(pathname); } catch (e) { return notFound(req, res); }
  if (rel.includes('\0')) return notFound(req, res);
  let file = path.normalize(path.join(ROOT, rel));
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return notFound(req, res);
  if (rel.endsWith('/')) file = path.join(file, 'index.html');
  else if (!path.extname(file) && fs.existsSync(file + '.html')) file += '.html';
  serveFile(req, res, file);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/chat') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Метод не поддерживается.' });
    return handleChat(req, res).catch(e => { console.error('[chat]', e); if (!res.headersSent) sendJson(res, 500, { error: 'Внутренняя ошибка.' }); else res.end(); });
  }
  if (url.pathname === '/api/health') return sendJson(res, 200, { ok: true, ai: Boolean(API_KEY), model: MODEL });
  if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'Метод не поддерживается.' });
  handleStatic(req, res, url.pathname);
});
server.requestTimeout = 0;
server.headersTimeout = 30000;
server.listen(PORT, '0.0.0.0', () => console.log(`Сайт на порту ${PORT}; ассистент: ${API_KEY ? 'ключ задан' : 'ключа нет'}; модель ${MODEL}`));
