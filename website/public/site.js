const send = async (url, data) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data || {}) }).catch(() => null);
  if (!r) throw new Error('No connection. Check your signal and try again.');
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'That didn’t work. Try again, or ring me.');
  return j;
};
const err = (el, t) => { const e = (el || document).querySelector('.err'); if (e) e.textContent = t; };
document.querySelectorAll('[data-ask]').forEach((a) => a.addEventListener('click', () => {
  const t = document.querySelector('#enquiry [name=message]');
  if (t && !t.value) t.value = `${a.dataset.ask}: `;
}));
const f = document.getElementById('enquiry');
if (f) f.addEventListener('submit', async (e) => {
  e.preventDefault(); err(f, '');
  const b = f.querySelector('button'); b.disabled = true;
  try {
    await send('/api/enquiry', Object.fromEntries(new FormData(f)));
    const p = document.createElement('p'); p.className = 'lead'; p.tabIndex = -1; p.textContent = 'Got it. I’ll ring you back.';
    f.replaceWith(p); p.focus();
  } catch (x) { err(f, x.message); b.disabled = false; }
});
document.querySelectorAll('[data-post]').forEach((b) => b.addEventListener('click', async () => {
  b.disabled = true; err(null, '');
  try { const r = await send(b.dataset.post); location.href = r.url || location.pathname; } catch (x) { err(null, x.message); b.disabled = false; }
}));
document.querySelectorAll('[data-print]').forEach((b) => b.addEventListener('click', () => print()));
