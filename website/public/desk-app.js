const app = document.getElementById('app'), toast = document.getElementById('toast');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const money = (c) => (c < 0 ? '−' : '') + '$' + (Math.abs(c) / 100).toLocaleString('en-AU', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const cents = (v) => { const n = Math.round(parseFloat(String(v).replace(/[$,\s]/g, '')) * 100); if (!Number.isFinite(n)) throw new Error('Put the price in as a number, like 435.'); return n; };
const day = (d) => (d ? new Intl.DateTimeFormat('en-AU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z')) : 'No date yet');
const clock = (m) => (m == null ? '' : `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')}${m < 720 ? 'am' : 'pm'}`);
const hm = (m) => (m == null ? '' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
const mins = (s) => { const x = /^(\d{1,2}):(\d\d)$/.exec(String(s).trim()); if (!x || +x[1] > 23 || +x[2] > 59) throw new Error('Write times like 07:30 or 15:00.'); return +x[1] * 60 + +x[2]; };
const stamp = (t) => new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Australia/Sydney' }).format(new Date(t));
const NAMES = { quoted: 'Quote sent', held: 'Waiting on deposit', requested: 'Needs your OK', confirmed: 'Booked', done: 'Balance owing', paid: 'Paid', cancelled: 'Cancelled', new: 'New', handled: 'Handled', to_send: 'To send', sent: 'Sent', skipped: 'Skipped', sending: 'Sending' };
const tag = (s) => `<span class="tag ${esc(s)}">${esc(NAMES[s] || s)}</span>`;
const say = (t, bad) => { toast.textContent = t; toast.className = 'show' + (bad ? ' bad' : ''); clearTimeout(say.t); say.t = setTimeout(() => { toast.className = ''; }, bad ? 6000 : 2500); };
async function api(path, data) {
  const r = await fetch('/api/' + path, data ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) } : {}).catch(() => null);
  if (!r) throw new Error('No connection. Nothing was saved.');
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path.startsWith('desk/')) { document.body.dataset.in = '0'; login(); }
  if (!r.ok) throw new Error(j.error || 'That didn’t work.');
  return j;
}
const desk = (p, d) => api('desk/' + p, d);
const V = (f) => { const o = Object.fromEntries(new FormData(f)); f.querySelectorAll('input[type=checkbox][name]').forEach((c) => { o[c.name] = c.checked; }); return o; };
const inp = (label, name, val = '', x = '') => `<label>${label}<input name="${name}" value="${esc(val)}" ${x}></label>`;
const area = (label, name, val = '', rows = 3) => `<label>${label}<textarea name="${name}" rows="${rows}">${esc(val)}</textarea></label>`;
const chk = (label, name, on) => `<label class="tick"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><span>${label}</span></label>`;
const on = (sel, ev, fn) => app.querySelectorAll(sel).forEach((e) => e.addEventListener(ev, async (x) => {
  if (ev === 'submit') x.preventDefault();
  const b = ev === 'submit' ? e.querySelector('button:not([type=button])') : e;
  if (b) b.disabled = true;
  try { await fn(e, x); } catch (y) { say(y.message, true); } finally { if (b) b.disabled = false; }
}));

function login() {
  const fresh = document.body.dataset.fresh === '1';
  app.innerHTML = `<div class="login">${document.body.dataset.brand === '1' ? '<img src="/logo.webp" alt="Deluxe Power">' : ''}<h1>Craig’s desk</h1><form>${fresh ? '<p>First time here. Put in the setup code from the deploy window and choose a password of 12 characters or more.</p>' + inp('Setup code', 'code', '', 'autocomplete="off" required') : ''}${inp('Password', 'password', '', `type="password" required autocomplete="${fresh ? 'new-password' : 'current-password'}"`)}<button class="btn">${fresh ? 'Set password' : 'Sign in'}</button></form></div>`;
  on('form', 'submit', async (f) => { await api(fresh ? 'setup' : 'login', V(f)); document.body.dataset.in = '1'; document.body.dataset.fresh = '0'; go(); });
}
const TABS = [['home', 'Today'], ['jobs', 'Jobs'], ['customers', 'Customers'], ['enquiries', 'Enquiries'], ['messages', 'Messages'], ['prices', 'Prices'], ['website', 'Website'], ['settings', 'Settings']];
const frame = (tab, body) => {
  toast.className = '';
  app.innerHTML = `<div class="dtop"><div><b>Craig’s desk</b><a href="/" target="_blank">See the site</a><button class="lk" style="color:#fff" id="out">Sign out</button></div><nav class="tabs" aria-label="Desk">${TABS.map(([k, n]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav></div><main class="dmain">${body}</main>`;
  on('#out', 'click', async () => { await api('logout', {}); document.body.dataset.in = '0'; login(); });
};
const jobRow = (j) => `<a href="#job/${j.id}"><div><b>${day(j.date)}</b><small>${j.date ? clock(j.start_min) : esc(j.ref)}</small></div><div><b>${esc(j.name)}</b>${j.suburb ? `, ${esc(j.suburb)}` : ''}<small>${esc(j.what)}</small></div><div class="right">${j.clash ? '<span class="tag bad">Double booked</span> ' : ''}${j.test ? '<span class="tag">Test</span> ' : ''}${tag(j.status)}<small>${money(j.total_cents)}${j.paid_cents ? `, ${money(j.paid_cents)} paid` : ''}</small></div></a>`;
const list = (rows, none) => `<div class="list">${rows.length ? rows.join('') : `<p class="none">${none}</p>`}</div>`;
const enqRow = (e) => `<div><div><b>${esc(e.name)}</b><small>${stamp(e.created_at)}</small></div><div><a href="tel:${esc(e.phone.replace(/[^\d+]/g, ''))}">${esc(e.phone)}</a>${e.suburb ? `, ${esc(e.suburb)}` : ''}<p>${esc(e.message)}</p></div><div class="right">${tag(e.status)}<br><button class="lk" data-quote="${e.id}">Write a quote</button><br><button class="lk" data-enq="${e.id}" data-to="${e.status === 'new' ? 'handled' : 'new'}">${e.status === 'new' ? 'Mark handled' : 'Mark new'}</button></div></div>`;
let draft = null;
const enqActs = (rows) => {
  on('[data-enq]', 'click', async (b) => { await desk('enquiries/' + b.dataset.enq, { status: b.dataset.to }); go(); });
  on('[data-quote]', 'click', async (b) => { draft = rows.find((e) => e.id === +b.dataset.quote); location.hash = 'new'; });
};

const pages = {
  async home() {
    const d = await desk('home');
    frame('home', `<h1>${new Intl.DateTimeFormat('en-AU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d.today + 'T00:00:00Z'))}</h1>
${d.live ? '' : `<section class="lock"><h2>The public can’t see the site yet</h2><p>Have a play. Everything you book now is marked as a test. ${d.missing.length ? 'Before you can launch:' : 'Everything’s filled in, so you can launch from Settings.'}</p>${d.missing.length ? `<ul>${d.missing.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}<a class="btn" href="#settings">Go to Settings</a></section>`}
<dl class="nums"><div><dt>booked in</dt><dd>${money(d.sum.booked)}</dd></div><div><dt>owed to you</dt><dd>${money(d.sum.owed)}</dd></div><div><dt>banked this month</dt><dd>${money(d.sum.banked)}</dd></div><div><dt>in quotes</dt><dd>${money(d.sum.quoted)}</dd></div></dl>
${d.to_send ? `<p class="hint"><a href="#messages"><b>${d.to_send} message${d.to_send > 1 ? 's' : ''} ready to send.</b></a> Automatic email isn’t connected, so tap to text or email each one.</p>` : ''}
<h2>Needs you</h2>${list(d.action.map(jobRow), 'Nothing waiting on you.')}<h2>Next seven days</h2>${list(d.next.map(jobRow), 'No jobs booked.')}<h2>New enquiries</h2>${list(d.enquiries.map(enqRow), 'No new enquiries.')}`);
    enqActs(d.enquiries);
  },
  async jobs() {
    const rows = await desk('jobs');
    frame('jobs', `<div class="headrow"><h1>Jobs</h1><a class="btn" href="#new">New quote or job</a></div><label>Show<select id="flt"><option value="">All jobs</option>${['requested', 'confirmed', 'quoted', 'held', 'done', 'paid', 'cancelled'].map((k) => `<option value="${k}">${NAMES[k]}</option>`).join('')}</select></label><div id="rows"></div>`);
    const draw = () => { const k = app.querySelector('#flt').value; app.querySelector('#rows').innerHTML = list(rows.filter((r) => !k || r.status === k).map(jobRow), 'No jobs here yet.'); };
    app.querySelector('#flt').onchange = draw; draw();
  },
  async job(id) {
    const j = await desk('jobs/' + id), link = `${location.origin}/job/${j.token}`;
    const b = (to, t, c = 'btn') => `<button class="${c}" data-st="${to}">${t}</button>`;
    const acts = { quoted: b('confirmed', 'Accepted, book it in') + b('cancelled', 'Lost it', 'btn ghost'), held: b('confirmed', 'Book it in without the deposit') + b('cancelled', 'Cancel', 'btn ghost'), requested: b('confirmed', 'Confirm the booking') + b('cancelled', 'Turn it down', 'btn ghost'), confirmed: b('done', 'Job’s finished') + b('cancelled', 'Cancel', 'btn ghost'), done: b('confirmed', 'Not finished after all', 'btn ghost'), paid: '', cancelled: b('requested', 'Bring it back', 'btn ghost') }[j.status];
    frame('jobs', `<div class="headrow"><h1>${esc(j.name)}</h1><div>${j.clash ? '<span class="tag bad">Double booked</span> ' : ''}${j.test ? '<span class="tag">Test</span> ' : ''}${tag(j.status)}</div></div>
<p><b>${day(j.date)} ${clock(j.start_min)}</b>, ${esc([j.address, j.suburb].filter(Boolean).join(', ') || 'no address')}<br><a href="tel:${esc(j.phone.replace(/[^\d+]/g, ''))}">${esc(j.phone)}</a>${j.email ? `, <a href="mailto:${esc(j.email)}">${esc(j.email)}</a>` : ''}${j.address ? `, <a target="_blank" rel="noopener" href="https://maps.google.com/?q=${encodeURIComponent(`${j.address} ${j.suburb} ACT`)}">map</a>` : ''}, <a href="#customer/${j.customer_id}">customer profile</a></p>
${j.notes ? `<p class="hint"><b>Notes, the customer sees these:</b> ${esc(j.notes)}</p>` : ''}<div class="btns">${acts}<button class="btn ghost" id="copy">Copy their link</button><a class="btn ghost" href="${link}" target="_blank">See what they see</a></div>
<div class="cols"><form class="panel" id="edit"><h2>The job</h2><div id="lines"></div><button type="button" class="lk" id="add">Add a line</button><p id="tot"></p><div class="three">${inp('Date', 'date', j.date || '', 'type="date"')}${inp('Start', 'start', hm(j.start_min), 'type="time"')}${inp('Hours', 'hours', j.dur_min / 60, 'type="number" step="0.25" min="0.25" max="24"')}</div><div class="two">${inp('Address', 'address', j.address)}${inp('Suburb', 'suburb', j.suburb)}</div>${area('Private notes, only you see these', 'private_notes', j.private_notes, 4)}<button class="btn">Save changes</button></form>
<div><section class="panel"><h2>Money</h2><div class="row"><span>Total</span><span>${money(j.total_cents)}</span></div><div class="row"><span>Deposit</span><span>${money(j.deposit_cents)}</span></div>${j.payments.map((p) => `<div class="row"><span>${p.amount_cents < 0 ? 'Refund' : 'Paid'}, ${esc(p.method)}, ${stamp(p.created_at)}</span><span>${money(p.amount_cents)}</span></div>`).join('')}<div class="row sum"><span>Owing</span><span>${money(j.owing_cents)}</span></div>
<form id="pay"><div class="two">${inp('Amount', 'amount', '', 'inputmode="decimal" placeholder="0.00"')}<label>How<select name="method"><option>bank transfer</option><option>cash</option><option>card</option></select></label></div><button class="btn">Record a payment</button><p class="fine">For a refund, put a minus in front. Card refunds happen in Stripe first.</p></form></section>
<section class="panel"><h2>What’s happened</h2>${j.events.map((e) => `<div class="row"><span>${esc(e.what)}</span><small>${stamp(e.created_at)}</small></div>`).join('')}</section></div></div>`);
    lineEditor(j.items);
    on('[data-st]', 'click', async (x) => { const to = x.dataset.st; if (to === 'cancelled' && !confirm('Cancel this job? The customer gets a message.')) return; await desk(`jobs/${id}/status`, { to }); await go(); say('Done'); });
    on('#copy', 'click', async () => { await navigator.clipboard.writeText(link); say('Link copied'); });
    on('#edit', 'submit', async (f) => { const v = V(f); await desk('jobs/' + id, { ...when(v), items: readLines(), address: v.address, suburb: v.suburb, private_notes: v.private_notes }); await go(); say('Saved'); });
    on('#pay', 'submit', async (f) => { const v = V(f); await desk(`jobs/${id}/payment`, { cents: cents(v.amount), method: v.method }); await go(); say('Recorded'); });
  },
  async new() {
    const [p, cs, st] = await Promise.all([desk('prices'), desk('customers'), desk('settings')]), e = draft; draft = null;
    frame('jobs', `<h1>New quote or job</h1><form class="panel" id="make"><h2>Who’s it for?</h2><label>Customer<select name="customer_id"><option value="">Someone new</option>${cs.map((c) => `<option value="${c.id}">${esc(c.name)}${c.suburb ? `, ${esc(c.suburb)}` : ''}</option>`).join('')}</select></label>
<div id="who"><div class="two">${inp('Name', 'name', e?.name)}${inp('Phone', 'phone', e?.phone, 'type="tel"')}${inp('Email', 'email', e?.email, 'type="email"')}${inp('Suburb', 'suburb', e?.suburb)}</div>${inp('Address', 'address')}</div>
<h2>What’s the work?</h2><label>Add from your price list<select id="from"><option value="">Pick one</option>${p.services.filter((x) => x.kind !== 'quote').map((x) => `<option value="${x.id}">${esc(x.name)}, ${money(x.price_cents)}</option>`).join('')}</select></label><div id="lines"></div><button type="button" class="lk" id="add">Add a line</button><p id="tot"></p>
<h2>When?</h2><p>Leave the date empty if it’s not settled.</p><div class="three">${inp('Date', 'date', '', 'type="date"')}${inp('Start', 'start', '07:30', 'type="time"')}${inp('Hours', 'hours', 2, 'type="number" step="0.25" min="0.25" max="24"')}</div>${inp('Deposit %', 'deposit_pct', st.booking.deposit_pct, 'type="number" min="0" max="100"')}${area('Notes the customer sees on the quote', 'notes', e?.message)}
<div class="btns"><button class="btn" value="quoted">Send as a quote</button><button type="button" class="btn ghost" id="straight">Book it straight in</button></div></form>`);
    lineEditor([{ name: '', qty: 1, unit_cents: 0 }]);
    const f = app.querySelector('#make'), sel = f.customer_id;
    sel.onchange = () => { app.querySelector('#who').hidden = !!sel.value; };
    app.querySelector('#from').onchange = (x) => { const s = p.services.find((y) => y.id === +x.target.value); if (s) { addLine({ name: s.name, qty: 1, unit_cents: s.price_cents }, true); f.hours.value = s.minutes / 60; } x.target.value = ''; };
    const save = async (status) => { const v = V(f); const r = await desk('jobs', { ...v, ...when(v), customer_id: +v.customer_id || null, deposit_pct: +v.deposit_pct, items: readLines(), status }); if (e?.id) await desk('enquiries/' + e.id, { status: 'handled' }); location.hash = 'job/' + r.id; };
    on('#make', 'submit', () => save('quoted')); on('#straight', 'click', () => save('confirmed'));
  },
  async customers() {
    const rows = await desk('customers');
    frame('customers', `<h1>Customers</h1><label>Find<input id="q" type="search" placeholder="Name, suburb, phone or email"></label><div id="rows"></div>`);
    const q = app.querySelector('#q'), draw = () => { const t = q.value.toLowerCase(); app.querySelector('#rows').innerHTML = list(rows.filter((c) => [c.name, c.suburb, c.phone, c.email, c.address].join(' ').toLowerCase().includes(t)).map((c) => `<a href="#customer/${c.id}"><div><b>${esc(c.name)}</b><small>${esc(c.suburb)}</small></div><div>${esc(c.phone)}<small>${esc(c.email || '')}</small></div><div class="right">${c.test ? '<span class="tag">Test</span> ' : ''}${c.jobs} job${c.jobs === 1 ? '' : 's'}<small>${money(c.paid_cents)} paid</small></div></a>`), t ? 'Nobody matches that.' : 'Customers appear here when they book, or when you write a quote.'); };
    q.oninput = draw; draw();
  },
  async customer(id) {
    const c = await desk('customers/' + id);
    frame('customers', `<h1>${esc(c.name)}</h1><div class="cols"><div><h2 style="margin-top:0">Jobs</h2>${list(c.jobs.map(jobRow), 'No jobs yet.')}</div><form class="panel" id="cust"><h2>Details</h2>${inp('Name', 'name', c.name)}${inp('Phone', 'phone', c.phone, 'type="tel"')}${inp('Email', 'email', c.email || '', 'type="email"')}${inp('Address', 'address', c.address)}${inp('Suburb', 'suburb', c.suburb)}${area('Notes about the place: switchboard, roof access, dogs', 'notes', c.notes, 5)}<button class="btn">Save</button></form></div>`);
    on('#cust', 'submit', async (f) => { await desk('customers/' + id, V(f)); await go(); say('Saved'); });
  },
  async enquiries() { const r = await desk('enquiries'); frame('enquiries', `<h1>Enquiries</h1>${list(r.map(enqRow), 'Questions from the website land here.')}`); enqActs(r); },
  async messages() {
    const r = await desk('messages');
    frame('messages', `<h1>Messages</h1><p>Each one is written for you. Tap to open it in your own texts or email, then mark it sent.</p>${list(r.map((m) => { const p = m.to_phone.replace(/[^\d+]/g, ''); return `<div><div><b>${esc(m.to_name)}</b><small>${stamp(m.created_at)}</small></div><div><b>${esc(m.subject)}</b><p>${esc(m.body)}</p></div><div class="right">${tag(m.status)}${m.status === 'to_send' ? `<br>${p ? `<a href="sms:${esc(p)}?&body=${encodeURIComponent(m.body)}">Text it</a><br>` : ''}${m.to_email ? `<a href="mailto:${esc(m.to_email)}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}">Email it</a><br>` : ''}<button class="lk" data-msg="${m.id}" data-to="sent">Mark sent</button><br><button class="lk" data-msg="${m.id}" data-to="skipped">Skip</button>` : ''}</div></div>`; }), 'Confirmations, reminders and quote follow-ups show up here.')}`);
    on('[data-msg]', 'click', async (b) => { await desk('messages/' + b.dataset.msg, { status: b.dataset.to }); go(); });
  },
  async prices() {
    const d = await desk('prices'), nextSort = Math.max(0, ...d.services.map((x) => x.sort)) + 1;
    const form = (x) => `<form data-svc="${x.id || ''}">${x.note ? `<p class="hint">${esc(x.note)}</p>` : ''}${inp('Name', 'name', x.name)}${area('What they get', 'blurb', x.blurb, 2)}<div class="three"><label>Price type<select name="kind">${[['fixed', 'Set price, book online'], ['from', 'From, needs a quote'], ['quote', 'Quote only']].map(([k, n]) => `<option value="${k}" ${k === x.kind ? 'selected' : ''}>${n}</option>`).join('')}</select></label>${inp('Price $', 'price', x.price_cents ? x.price_cents / 100 : '', 'inputmode="decimal"')}${inp('Hours each', 'hours', x.minutes / 60, 'type="number" step="0.25" min="0.25"')}${inp('Most in one booking', 'max_qty', x.max_qty, 'type="number" min="1" max="50"')}${inp('Order on the page', 'sort', x.sort, 'type="number" min="0"')}</div>${inp('Note to self', 'note', x.note)}${chk('Show it on the website', 'active', x.active)}<button class="btn">Save</button></form>`;
    frame('prices', `<h1>Prices</h1><p>Open one to change it. The website updates as soon as you save.</p>${d.services.map((x) => `<details class="svc"><summary><span>${esc(x.name)}</span><span>${x.active ? '' : '<span class="tag">Hidden</span>'}</span><span>${x.kind === 'quote' ? 'Quote' : (x.kind === 'from' ? 'from ' : '') + money(x.price_cents)}</span></summary>${form(x)}</details>`).join('')}<details class="svc"><summary><span>Add a new job</span></summary>${form({ name: '', blurb: '', kind: 'fixed', minutes: 120, max_qty: 1, sort: nextSort, active: 1, note: '' })}</details>
<h2>Travel</h2>${[...d.zones, { name: '', areas: '', fee_cents: 0, active: 1, sort: d.zones.length + 1 }].map((z) => `<details class="svc"><summary><span>${esc(z.name || 'Add an area')}</span><span>${z.active ? '' : '<span class="tag">Hidden</span>'}</span><span>${z.id ? money(z.fee_cents) : ''}</span></summary><form data-zone="${z.id || ''}">${inp('Name', 'name', z.name)}${inp('Suburbs', 'areas', z.areas)}<div class="two">${inp('Travel charge $', 'fee', z.fee_cents / 100, 'inputmode="decimal"')}${inp('Order', 'sort', z.sort, 'type="number" min="0"')}</div>${chk('Work in this area', 'active', z.active)}<button class="btn">Save</button></form></details>`).join('')}`);
    on('[data-svc]', 'submit', async (f) => { const v = V(f); await desk('services', { ...v, id: +f.dataset.svc || null, price_cents: v.kind === 'quote' ? 0 : cents(v.price), minutes: Math.round(v.hours * 60), max_qty: +v.max_qty, sort: +v.sort }); await go(); say('Saved'); });
    on('[data-zone]', 'submit', async (f) => { const v = V(f); await desk('zones', { ...v, id: +f.dataset.zone || null, fee_cents: cents(v.fee), sort: +v.sort }); await go(); say('Saved'); });
  },
  async website() {
    const { site: s } = await desk('settings');
    frame('website', `<h1>Website</h1><p>Change the words on the front page here. Leave a blank line between paragraphs.</p><form id="site"><section class="panel"><h2>Top of the page</h2>${inp('Headline', 'headline', s.headline)}${area('Intro', 'intro', s.intro)}</section><section class="panel"><h2>Price list</h2>${chk('Show the price list', 'show_prices', s.show_prices)}<p>Edit the jobs in <a href="#prices">Prices</a>.</p></section><section class="panel"><h2>Your story</h2>${chk('Show it', 'show_story', s.show_story)}${inp('Heading', 'story_title', s.story_title)}${area('Story', 'story', s.story, 7)}</section><section class="panel"><h2>Questions</h2>${chk('Show them', 'show_faq', s.show_faq)}${area('Question on one line, answer underneath, blank line, then the next one', 'faq', s.faq, 12)}</section><div class="btns"><button class="btn">Save the website</button><a class="btn ghost" href="/" target="_blank">See it</a></div></form>`);
    on('#site', 'submit', async (f) => { await desk('settings', { site: V(f) }); say('Website updated'); });
  },
  async settings() {
    const d = await desk('settings'), b = d.business, k = d.booking, D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    frame('settings', `<h1>Settings</h1><section class="lock ${d.live ? 'on' : ''}"><h2>${d.live ? 'The site is live' : 'The site is private'}</h2>${d.live ? '<p>Anyone can see it and book.</p><button class="btn ghost" id="launch" data-on="0">Take it offline</button>' : d.missing.length ? `<p>In the ACT an ad for electrical work has to show the licence holder’s name and licence number. The launch button turns up when these are done:</p><ul>${d.missing.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : '<p>Everything’s here. Clear your test bookings first, then launch.</p><button class="btn" id="launch" data-on="1">Launch the website</button>'}</section>
<form id="biz" class="panel"><h2>Business</h2><div class="two">${inp('Your name (shown until Deluxe Power is registered)', 'name', b.name)}${inp('Phone', 'phone', b.phone)}${inp('Email', 'email', b.email)}${inp('Based in', 'base', b.base)}${inp('ABN', 'abn', b.abn)}${inp('Public liability (insurer and amount)', 'insurance', b.insurance)}${inp('Name on the electrical licence', 'licence_name', b.licence_name)}${inp('Licence number', 'licence_no', b.licence_no)}</div>${chk('The Deluxe Power name is registered to me. Show it and the logo to the public', 'brand_ok', b.brand_ok)}${chk('This licence is current and covers the work this business sells', 'licence_confirmed', b.licence_confirmed)}${chk('I’ve checked every price', 'prices_confirmed', b.prices_confirmed)}${chk('I’ve read the <a href="/terms" target="_blank">terms</a> and <a href="/privacy" target="_blank">privacy</a> pages', 'terms_confirmed', b.terms_confirmed)}${chk('Registered for GST. Prices then count as GST-inclusive', 'gst', b.gst)}<h2>Bank details for invoices</h2><div class="three">${inp('Account name', 'bank_name', b.bank_name)}${inp('BSB', 'bank_bsb', b.bank_bsb)}${inp('Account number', 'bank_acc', b.bank_acc)}</div><button class="btn">Save</button></form>
<form id="bk" class="panel"><h2>Bookings</h2><div class="two">${inp('Deposit %', 'deposit_pct', k.deposit_pct, 'type="number" min="0" max="100"')}${inp('Finish work by', 'day_end', hm(k.day_end), 'type="time"')}${inp('Days’ notice you need', 'lead_days', k.lead_days, 'type="number" min="0"')}${inp('How many days ahead people can book', 'window_days', k.window_days, 'type="number" min="7" max="120"')}</div><p>Start times for each day, with commas between. Leave a day empty to take it off.</p>${[1, 2, 3, 4, 5, 6, 0].map((n) => inp(D[n], 'd' + n, k.starts[n].map(hm).join(', '))).join('')}<button class="btn">Save</button></form>
<section class="panel"><h2>Days off</h2>${d.blocks.map((x) => `<div class="row"><span>${day(x.date)}${x.reason ? `, ${esc(x.reason)}` : ''}</span><button class="lk" data-unblock="${x.date}">Remove</button></div>`).join('') || '<p>None coming up.</p>'}<form id="blk"><div class="two">${inp('Date', 'date', '', 'type="date"')}${inp('Why', 'reason')}</div><button class="btn">Block the day</button></form></section>
<section class="panel"><h2>Connections</h2><div class="row"><span>Card payments (Stripe)</span><b>${d.cards ? 'On' : 'Off. Bookings wait for your OK'}</b></div><div class="row"><span>Automatic email</span><b>${d.email ? 'On' : 'Off. Messages queue for you to send'}</b></div><div class="btns"><button class="btn ghost" id="exp">Download a backup</button><button class="btn ghost" id="clr">Clear test bookings</button></div></section>`);
    on('#launch', 'click', async (x) => { if (!confirm(x.dataset.on === '1' ? 'Launch now? Anyone will be able to see the site and book.' : 'Take the site offline? Nobody will be able to book until you launch it again.')) return; await desk('launch', { on: x.dataset.on === '1' }); go(); });
    on('#biz', 'submit', async (f) => { const v = V(f), changed = (v.licence_no !== b.licence_no || v.licence_name !== b.licence_name) && b.licence_confirmed; await desk('settings', { business: v }); await go(); say(changed ? 'Licence changed, so tick it again' : 'Saved'); });
    on('#bk', 'submit', async (f) => { const v = V(f), starts = {}; for (let n = 0; n < 7; n++) starts[n] = v['d' + n].split(',').map((x) => x.trim()).filter(Boolean).map(mins); await desk('settings', { booking: { deposit_pct: +v.deposit_pct, lead_days: +v.lead_days, window_days: +v.window_days, day_end: mins(v.day_end), starts } }); say('Saved'); });
    on('#blk', 'submit', async (f) => { const v = V(f); await desk('blocks', v); await go(); say(`${day(v.date)} is blocked`); });
    on('[data-unblock]', 'click', async (x) => { await desk('blocks', { date: x.dataset.unblock, remove: true }); go(); });
    on('#clr', 'click', async () => { if (!confirm('Delete every booking, customer and enquiry marked Test?')) return; await desk('cleartests', {}); say('Test bookings cleared'); });
    on('#exp', 'click', async () => { const x = await desk('export'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(x, null, 2)], { type: 'application/json' })); a.download = `deluxe-power-backup-${x.made.slice(0, 10)}.json`; a.click(); });
  },
};
const when = (v) => ({ date: v.date || null, start_min: v.date ? mins(v.start || '') : null, dur_min: Math.round(v.hours * 60) });
const addLine = (i, replaceBlank) => {
  const box = app.querySelector('#lines');
  if (replaceBlank) [...box.children].forEach((r) => { if (!r.querySelector('[data-n]').value) r.remove(); });
  const d = document.createElement('div'); d.className = 'line';
  d.innerHTML = `<label>Work<input data-n value="${esc(i.name)}"></label><label>Qty<input data-q type="number" min="1" value="${i.qty}"></label><label>Each $<input data-c inputmode="decimal" value="${i.unit_cents / 100}"></label><button type="button" class="lk" aria-label="Remove this line">✕</button>`;
  d.querySelector('button').onclick = () => { d.remove(); sumLines(); }; d.oninput = sumLines; box.append(d); sumLines();
};
const readLines = () => [...app.querySelectorAll('.line')].map((r) => ({ name: r.querySelector('[data-n]').value, qty: +r.querySelector('[data-q]').value, unit_cents: cents(r.querySelector('[data-c]').value) }));
const sumLines = () => { let t = ''; try { t = `<b>Total ${money(readLines().reduce((a, i) => a + i.qty * i.unit_cents, 0))}</b>`; } catch { /* still typing */ } app.querySelector('#tot').innerHTML = t; };
const lineEditor = (items) => { items.forEach((i) => addLine(i)); app.querySelector('#add').onclick = () => addLine({ name: '', qty: 1, unit_cents: 0 }); };
async function go() {
  if (document.body.dataset.in !== '1') return login();
  const [p, id] = (location.hash.slice(1) || 'home').split('/'), y = go.last === location.hash ? scrollY : 0; go.last = location.hash;
  try { await (pages[p] || pages.home)(id); scrollTo(0, y); } catch (e) { if (document.body.dataset.in === '1' && !app.innerHTML) frame('home', '<h1>That didn’t load</h1><p>Refresh the page to try again.</p>'); say(e.message, true); }
}
addEventListener('hashchange', go); go();
