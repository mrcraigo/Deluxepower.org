const f = document.getElementById('book'), days = document.getElementById('days'), lines = document.getElementById('lines');
const btn = f.querySelector('aside .btn'), errEl = f.querySelector('.err');
const money = (c) => '$' + (c / 100).toLocaleString('en-AU', { minimumFractionDigits: c % 100 ? 2 : 0 });
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const say = (t) => { btn.before(errEl); errEl.textContent = t; };
// Put the message beside the thing that needs fixing, and take them to it.
const fail = (t, target) => {
  const label = target.closest('label:not(.tick)'), set = target.closest('fieldset');
  if (label && set.contains(f.agree)) label.append(errEl); else if (target === f.agree) target.closest('label').after(errEl); else set.querySelector('legend').after(errEl);
  errEl.textContent = t;
  target.focus({ preventScroll: true }); errEl.scrollIntoView({ block: 'center' });
};
const NEEDED = { name: 'Your name', phone: 'Your phone number', email: 'Your email', address: 'The street address', suburb: 'The suburb' };
const post = async (u, d) => {
  const r = await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) }).catch(() => null);
  if (!r) throw new Error('No connection. Check your signal and try again.');
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'That didn’t work. Try again, or ring me.'), { status: r.status });
  return j;
};
const picks = () => ({
  items: [...f.querySelectorAll('[name=job]:checked')].map((c) => ({ id: +c.value, qty: +(f.querySelector(`[data-qty="${c.value}"]`)?.value || 1) })),
  zone: +(f.querySelector('[name=zone]:checked')?.value || 0),
});
const row = (a, b, sum) => el('div', { className: sum ? 'row sum' : 'row' }, el('span', { textContent: a }), el('span', { textContent: b }));
let run = 0, allDays = false;
async function update() {
  const p = picks(), mine = ++run, was = f.querySelector('[name=slot]:checked')?.value;
  if (!p.items.length || !p.zone) {
    lines.replaceChildren(el('p', { textContent: p.items.length ? 'Now pick your area.' : 'Nothing picked yet.' }));
    days.replaceChildren(el('p', { textContent: 'Pick a job and an area, and the free days show up here.' }));
    return;
  }
  let q;
  try { q = await post('/api/times', p); } catch (e) { if (mine === run) say(e.message); return; }
  if (mine !== run) return;
  say('');
  lines.replaceChildren(...q.items.map((i) => row(i.qty > 1 ? `${i.qty} × ${i.name}` : i.name, money(i.qty * i.unit_cents))), row('Total', money(q.total), true), ...(q.deposit ? [row('Deposit to book', money(q.deposit))] : []));
  if (!q.days.length) { days.replaceChildren(el('p', { textContent: 'That’s more than fits in one free day. Ring me, or send a question from the front page, and we’ll work it out.' })); return; }
  const later = q.days.length - 14, showAll = allDays || q.days.slice(14).some((d) => was?.startsWith(d.date));
  days.replaceChildren(...(showAll ? q.days : q.days.slice(0, 14)).map((d) => el('div', { className: 'day' }, el('b', { textContent: d.label }), el('div', { className: 'slots' }, ...d.times.map((t) => {
    const v = `${d.date}|${t.m}`;
    return el('label', {}, el('input', { type: 'radio', name: 'slot', value: v, checked: v === was, ariaLabel: `${d.label}, ${t.label}` }), el('span', { textContent: t.label }));
  })))), ...(later > 0 && !showAll ? [el('button', { type: 'button', className: 'btn ghost later', textContent: `Show ${later} more day${later > 1 ? 's' : ''}`, onclick: async () => { allDays = true; await update(); days.querySelectorAll('.day')[14]?.querySelector('input')?.focus(); } })] : []));
}
f.addEventListener('change', (e) => { if (e.target.matches('[name=job],[name=zone],[data-qty]')) update(); });
f.addEventListener('input', (e) => { if (errEl.textContent && !e.target.matches('[name=job],[name=zone],[data-qty]')) say(''); });
f.addEventListener('submit', async (e) => {
  e.preventDefault(); say('');
  const d = Object.fromEntries(new FormData(f)), p = picks();
  if (!p.items.length) return fail('Pick at least one job.', f.querySelector('[name=job]'));
  if (!p.zone) return fail('Pick your part of Canberra.', f.querySelector('[name=zone]'));
  if (!d.slot) return fail('Pick a day and time.', f.querySelector('[name=slot]') || f.querySelector('[name=zone]:checked'));
  for (const [k, label] of Object.entries(NEEDED)) if (!d[k].trim()) return fail(`${label} is missing.`, f.elements[k]);
  if (d.phone.replace(/\D/g, '').length < 8) return fail('That phone number looks too short.', f.elements.phone);
  if (!f.elements.email.checkValidity()) return fail('That email address doesn’t look right.', f.elements.email);
  if (!f.agree.checked) return fail('Tick the box to say you’re happy with the terms.', f.agree);
  const [date, start] = d.slot.split('|');
  btn.disabled = true;
  try {
    const r = await post('/api/book', { ...p, date, start: +start, name: d.name, phone: d.phone, email: d.email, address: d.address, suburb: d.suburb, notes: d.notes, website: d.website, agree: f.agree.checked });
    location.href = r.url;
  } catch (x) { btn.disabled = false; if (x.status === 409) await update(); say(x.message); }
});
const want = new URLSearchParams(location.search).get('job');
const box = want && f.querySelector(`[name=job][value="${CSS.escape(want)}"]`);
if (box) box.checked = true;
addEventListener('pageshow', () => { btn.disabled = false; update(); });
