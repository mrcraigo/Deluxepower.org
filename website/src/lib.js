// Shared helpers: settings, dates, money, sessions, messages, Stripe.

// The trading name and its logo stay off everything the public can see until the name is registered again (brand_ok).
export const BRAND = 'Deluxe Power';
export const brand = (s) => (s.business.brand_ok ? BRAND : s.business.name);

export const DEFAULTS = {
  business: {
    name: 'Craig McMillan', brand_ok: false, phone: '0424 313 427', email: 'craigmcmillan@deluxepower.org',
    base: 'Latham ACT 2615', abn: '', licence_name: 'Craig McMillan', licence_no: '199811541',
    licence_confirmed: false, insurance: '', prices_confirmed: false, terms_confirmed: false,
    gst: false, bank_name: '', bank_bsb: '', bank_acc: '',
  },
  booking: {
    deposit_pct: 30, lead_days: 2, window_days: 28, day_end: 1020,
    starts: { 1: [450, 570, 750, 900], 2: [450, 570, 750, 900], 3: [450, 570, 750, 900], 4: [450, 570, 750, 900], 5: [450, 570, 750, 900], 6: [], 0: [] },
  },
  site: {
    headline: 'Set prices. Pick a day. Sorted.',
    intro: 'I’m Craig McMillan, a Canberra electrician working out of Latham. Choose the job, see the price, and book the day that suits you.',
    story_title: 'Canberra on both sides',
    story: 'My family has been in Canberra for three generations, on Mum’s side and on Dad’s. I live in Latham.\n\nWhen you ring, you get me. When the van pulls up, that’s me too.',
    faq: 'What if the job turns out bigger than the listed price?\nI stop and show you what I found. You get a new price before I go any further, and you can say no.\n\nWhy do you take a deposit?\nIt holds the day and buys the materials. It comes straight off your bill.\n\nWhat do the prices cover?\nA normal single-storey house with decent roof access. Two storeys, tight roof spaces and old wiring can cost more, and I’ll tell you before I start.',
    show_prices: true, show_story: true, show_faq: true,
  },
  launched: false,
};

export async function getSettings(db) {
  const { results } = await db.prepare('SELECT key, value FROM settings').all();
  const saved = Object.fromEntries(results.map((r) => [r.key, JSON.parse(r.value)]));
  const s = {};
  for (const [k, d] of Object.entries(DEFAULTS)) s[k] = typeof d === 'object' ? { ...d, ...(saved[k] || {}) } : saved[k] ?? d;
  s.password = saved.password || null;
  s.missing = missingForLaunch(s);
  s.live = s.launched === true && s.missing.length === 0;
  return s;
}
export const putSetting = (db, key, value) =>
  db.prepare('INSERT INTO settings (key,value) VALUES (?1,?2) ON CONFLICT(key) DO UPDATE SET value=?2').bind(key, JSON.stringify(value)).run();

export function validAbn(abn) {
  const d = String(abn).replace(/\s/g, '');
  if (!/^\d{11}$/.test(d)) return false;
  const w = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
  return [...d].reduce((a, c, i) => a + (Number(c) - (i ? 0 : 1)) * w[i], 0) % 89 === 0;
}
export function missingForLaunch({ business: b }) {
  const m = [];
  if (!b.licence_name.trim()) m.push('The name on the electrical licence, exactly as Access Canberra has it');
  if (!b.licence_no.trim()) m.push('The electrical licence number');
  if (!b.licence_confirmed) m.push('Your tick that the licence is current and covers this business');
  if (!validAbn(b.abn)) m.push('A valid ABN');
  if (!b.phone.trim()) m.push('A phone number');
  if (!b.insurance.trim()) m.push('Your public liability cover (insurer and amount)');
  if (!b.prices_confirmed) m.push('Your tick that the prices are right');
  if (!b.terms_confirmed) m.push('Your tick that you have read the terms and privacy pages');
  return m;
}

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const money = (c) => {
  const s = (Math.abs(c) / 100).toLocaleString('en-AU', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
  return `${c < 0 ? '−' : ''}$${s}`;
};
export const now = () => new Date().toISOString();
export const today = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' }).format(d);
export const addDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const dow = (date) => new Date(date + 'T00:00:00Z').getUTCDay();
export const isDate = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && addDays(s, 0) === s;
export const niceDate = (date) => new Intl.DateTimeFormat('en-AU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
export const fullDate = (date) => new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
export const niceTime = (m) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')}${m < 720 ? 'am' : 'pm'}`;

export class Oops extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export const text = (v, max, label, required = true) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (required && !s) throw new Oops(`${label} is missing.`);
  if (s.length > max) throw new Oops(`${label} is too long. Keep it under ${max} characters.`);
  return s;
};
export const email = (v, required = true) => {
  const s = text(v, 200, 'Your email', required).toLowerCase();
  if (s && !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(s)) throw new Oops('That email address doesn’t look right.');
  return s;
};
export const phone = (v) => {
  const s = text(v, 30, 'Your phone number');
  if (s.replace(/\D/g, '').length < 8) throw new Oops('That phone number looks too short.');
  return s;
};
export const int = (v, min, max, label) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new Oops(`${label} needs to be between ${min} and ${max}.`);
  return n;
};

// ---- sessions and passwords ----
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
export const token = () => hex(crypto.getRandomValues(new Uint8Array(24)));
export const same = async (a, b) => {
  const [x, y] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(a)), crypto.subtle.digest('SHA-256', enc.encode(b))]);
  return crypto.subtle.timingSafeEqual(x, y);
};
// Kept light enough for Cloudflare's free plan. The 12-character minimum and sign-in limit do the rest.
export async function hashPassword(pw, salt = token(), rounds = 20000) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: rounds }, key, 256);
  return { salt, rounds, hash: hex(bits) };
}
export async function newSession(db) {
  const t = token();
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now()),
    db.prepare('INSERT INTO sessions VALUES (?,?)').bind(await sha(t), new Date(Date.now() + 30 * 864e5).toISOString()),
  ]);
  return t;
}
export const cookie = (req) => (req.headers.get('cookie') || '').match(/(?:^|;\s*)desk=([0-9a-f]{48})/)?.[1];
export async function isAdmin(req, db) {
  const t = cookie(req);
  return !!t && !!(await db.prepare('SELECT 1 FROM sessions WHERE hash=? AND expires_at>?').bind(await sha(t), now()).first());
}
export async function throttle(db, req, what, max, minutes) {
  const key = `${what}:${await sha(req.headers.get('cf-connecting-ip') || 'local')}`;
  const since = Date.now() - minutes * 60000;
  const [, , c] = await db.batch([
    db.prepare('DELETE FROM attempts WHERE at < ?').bind(Date.now() - 864e5),
    db.prepare('INSERT INTO attempts VALUES (?,?)').bind(key, Date.now()),
    db.prepare('SELECT COUNT(*) n FROM attempts WHERE key=? AND at>?').bind(key, since),
  ]);
  if (c.results[0].n > max) throw new Oops('Too many tries. Give it a few minutes, or ring me.', 429);
}

// ---- messages: sent by Cloudflare Email if connected, otherwise queued at the desk ----
export async function message(env, s, m) {
  const status = env.EMAIL && m.to_email ? 'sending' : 'to_send';
  const row = await env.DB.prepare(
    'INSERT INTO messages (dedupe,job_id,to_name,to_email,to_phone,subject,body,status,created_at) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(dedupe) DO NOTHING RETURNING id',
  ).bind(m.dedupe ?? null, m.job_id ?? null, m.to_name || '', m.to_email || '', m.to_phone || '', m.subject, m.body, status, now()).first();
  if (!row || status !== 'sending') return;
  let result = 'sent';
  try {
    await env.EMAIL.send({
      to: m.to_email, from: { email: env.MAIL_FROM || 'bookings@deluxepower.org', name: brand(s) },
      replyTo: s.business.email, subject: m.subject, text: m.body,
      html: `<div style="font:16px/1.5 Arial,sans-serif;max-width:560px">${esc(m.body).replace(/https?:\/\/\S+/g, (u) => `<a href="${u}">${u}</a>`).replace(/\n/g, '<br>')}</div>`,
    });
  } catch (e) {
    result = 'to_send';
    console.error(JSON.stringify({ at: 'email', id: row.id, error: String(e) }));
  }
  await env.DB.prepare('UPDATE messages SET status=? WHERE id=?').bind(result, row.id).run();
}

// ---- Stripe ----
export async function checkout(env, origin, job, kind, cents) {
  const back = `${origin}/job/${job.token}`;
  const p = new URLSearchParams({
    mode: 'payment', success_url: `${back}?paid=1`, cancel_url: back, client_reference_id: job.ref,
    'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'aud',
    'line_items[0][price_data][unit_amount]': String(cents),
    'line_items[0][price_data][product_data][name]': `${kind === 'deposit' ? 'Deposit' : 'Balance'} for job ${job.ref}`,
    'metadata[job_id]': String(job.id), 'metadata[kind]': kind,
    'payment_intent_data[description]': `${job.ref} ${kind}`,
  });
  if (job.email) p.set('customer_email', job.email);
  if (job.status === 'held') p.set('expires_at', String(Math.floor(Date.now() / 1000) + 31 * 60));
  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST', body: p, headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}` },
  }).catch(() => null);
  const j = await r?.json().catch(() => null);
  if (!r?.ok || !j?.url) {
    console.error(JSON.stringify({ at: 'stripe', status: r?.status ?? 'unreachable', type: j?.error?.type, code: j?.error?.code }));
    throw new Oops('The card payment page didn’t open. Your booking is saved, so try again or ring me.', 502);
  }
  return j.url;
}
export async function stripeEvent(env, req) {
  const raw = await req.text();
  const parts = (req.headers.get('stripe-signature') || '').split(',').map((x) => x.split('='));
  const t = parts.find(([k]) => k === 't')?.[1];
  if (!t || Math.abs(Date.now() / 1000 - Number(t)) > 300) throw new Oops('Bad signature');
  const key = await crypto.subtle.importKey('raw', enc.encode(env.STRIPE_WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const want = hex(await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${raw}`)));
  for (const [k, v] of parts) if (k === 'v1' && (await same(v, want))) return JSON.parse(raw);
  throw new Oops('Bad signature');
}
export const cardsOn = (env) => !!(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET);
