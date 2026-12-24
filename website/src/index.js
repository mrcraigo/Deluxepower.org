import * as L from './lib.js';
import * as J from './jobs.js';
import * as P from './pages.js';
import { deskApi } from './desk.js';

const SECURE = {
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; form-action 'self' https://checkout.stripe.com; frame-ancestors 'none'; base-uri 'none'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'DENY',
};
const html = (body, { status = 200, index = false, headers = {} } = {}) =>
  new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', ...(index ? {} : { 'x-robots-tag': 'noindex' }), ...SECURE, ...headers } });
const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });
const setCookie = (t, url, age = 2592000) => `desk=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${url.protocol === 'https:' ? '; Secure' : ''}`;

async function body(req) {
  if (Number(req.headers.get('content-length') || 0) > 100000) throw new L.Oops('That’s too much at once.', 413);
  const t = await req.text();
  if (t.length > 100000) throw new L.Oops('That’s too much at once.', 413);
  try { const v = JSON.parse(t); if (v && typeof v === 'object') return v; } catch { /* handled below */ }
  throw new L.Oops('That didn’t come through properly. Try again.');
}

async function route(req, env, url) {
  const path = url.pathname.replace(/\/+$/, '') || '/', db = env.DB, post = req.method === 'POST';
  if (!post && req.method !== 'GET' && req.method !== 'HEAD') throw new L.Oops('Not allowed', 405);

  if (path === '/api/stripe' && post) {
    if (!L.cardsOn(env)) throw new L.Oops('Card payments are off', 404);
    const ev = await L.stripeEvent(env, req), o = ev.data?.object;
    if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(ev.type) && o.payment_status === 'paid' && o.currency === 'aud' && o.metadata?.job_id) {
      const id = Number(o.metadata.job_id);
      if (await db.prepare('SELECT 1 FROM jobs WHERE id=?').bind(id).first())
        await J.recordPayment(env, await L.getSettings(db), url.origin, id, { kind: o.metadata.kind, method: 'card', cents: o.amount_total, stripe_id: o.id });
    }
    return json({ ok: true });
  }
  // Every other change must come from this site's own pages.
  if (post && req.headers.get('origin') !== url.origin) throw new L.Oops('That request didn’t come from this site.', 403);

  const s = await L.getSettings(db), admin = await L.isAdmin(req, db);

  if (path === '/desk') return html(P.desk(s, admin, !s.password));
  if (path === '/api/setup' && post) {
    await L.throttle(db, req, 'login', 10, 15);
    const b = await body(req);
    if (s.password) throw new L.Oops('The desk already has a password. Sign in instead.');
    if (!env.SETUP_CODE || !(await L.same(String(b.code || ''), env.SETUP_CODE))) throw new L.Oops('That setup code isn’t right.', 401);
    if (String(b.password || '').length < 12) throw new L.Oops('Use at least 12 characters for the password.');
    await L.putSetting(db, 'password', await L.hashPassword(b.password));
    return json({ ok: true }, 200, { 'set-cookie': setCookie(await L.newSession(db), url) });
  }
  if (path === '/api/login' && post) {
    await L.throttle(db, req, 'login', 10, 15);
    const b = await body(req);
    const h = s.password && (await L.hashPassword(String(b.password || ''), s.password.salt, s.password.rounds));
    if (!h || !(await L.same(h.hash, s.password.hash))) throw new L.Oops('That password isn’t right.', 401);
    return json({ ok: true }, 200, { 'set-cookie': setCookie(await L.newSession(db), url) });
  }
  if (path === '/api/logout' && post) {
    const t = L.cookie(req);
    if (t) await db.prepare('DELETE FROM sessions WHERE hash=?').bind(await L.sha(t)).run();
    return json({ ok: true }, 200, { 'set-cookie': setCookie('', url, 0) });
  }
  if (path.startsWith('/api/desk/')) {
    if (!admin) throw new L.Oops('Sign in again to carry on.', 401);
    return json(await deskApi(env, s, url, path.slice(10), post ? await body(req) : null));
  }

  // A customer's own job page. The long random link is the key.
  const m = path.match(/^\/job\/([0-9a-f]{48})(\/pay|\/accept)?$/);
  if (m) {
    const j = await J.getJob(db, 'token', m[1]);
    if (!j || (j.test && !admin)) return html(s.live || admin ? P.notFound(s) : P.holding(s), { status: 404 });
    if (m[2] && !post) return Response.redirect(`${url.origin}/job/${m[1]}`, 303);
    if (m[2] === '/accept') { await J.acceptQuote(env, s, url.origin, j); return json({ ok: true }); }
    if (m[2] === '/pay') {
      const d = J.due(j);
      if (!d || !L.cardsOn(env)) throw new L.Oops('There’s nothing to pay by card right now.');
      if (J.holdLapsed(j)) throw new L.Oops('That time was only held for 40 minutes. Book again to pick a new one.', 409);
      if (j.status === 'quoted' && L.today() > L.addDays(L.today(new Date(j.created_at)), 30)) throw new L.Oops('This quote is more than 30 days old. Ring me and I’ll refresh it.');
      return json({ url: await L.checkout(env, url.origin, j, d.kind, d.cents) });
    }
    return html(P.job(s, j, { due: J.due(j), cards: L.cardsOn(env), lapsed: J.holdLapsed(j), paidNow: url.searchParams.has('paid') }));
  }

  if (path === '/robots.txt') return new Response(s.live ? `User-agent: *\nDisallow: /desk\nDisallow: /job/\nSitemap: ${url.origin}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');

  // Until launch, the public only ever sees the holding page. Craig sees the full site when signed in.
  if (!s.live && !admin) {
    if (path.startsWith('/api/')) throw new L.Oops('Bookings aren’t open yet.', 403);
    return html(P.holding(s), { status: path === '/' ? 200 : 404 });
  }
  const index = s.live;
  if (path === '/sitemap.xml') return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/book', '/terms', '/privacy'].map((p) => `<url><loc>${url.origin}${p}</loc></url>`).join('')}</urlset>`, { headers: { 'content-type': 'application/xml' } });
  if (path === '/') return html(P.home(s, await J.menu(db), url.origin), { index });
  if (path === '/book') return html(P.book(s, await J.menu(db), L.cardsOn(env)), { index });
  if (path === '/terms') return html(P.terms(s, L.cardsOn(env)), { index });
  if (path === '/privacy') return html(P.privacy(s, L.cardsOn(env)), { index });

  if (path === '/api/times' && post) {
    const q = await J.priceUp(db, s, await body(req));
    return json({ ...q, days: await J.freeTimes(db, s, q.minutes) });
  }
  if (path === '/api/book' && post) {
    if (!admin) await L.throttle(db, req, 'book', 8, 60);
    const b = await body(req);
    if (b.website) return json({ url: '/' }); // bots fill the hidden box
    const r = await J.book(env, s, url.origin, b);
    if (r.pay) {
      const j = await J.getJob(db, 'token', r.token);
      try { return json({ url: await L.checkout(env, url.origin, j, 'deposit', j.deposit_cents) }); } catch (e) { if (!(e instanceof L.Oops)) throw e; }
    }
    return json({ url: r.url });
  }
  if (path === '/api/enquiry' && post) {
    if (!admin) await L.throttle(db, req, 'enquiry', 6, 60);
    const b = await body(req);
    if (b.website) return json({ ok: true });
    const e = { name: L.text(b.name, 100, 'Your name'), phone: L.phone(b.phone), email: L.email(b.email, false), suburb: L.text(b.suburb, 80, 'Your suburb', false), message: L.text(b.message, 3000, 'What needs doing') };
    await db.prepare('INSERT INTO enquiries (name,phone,email,suburb,message,test,created_at) VALUES (?,?,?,?,?,?,?)').bind(e.name, e.phone, e.email, e.suburb, e.message, s.live ? 0 : 1, L.now()).run();
    if (env.EMAIL) await L.message(env, s, { to_name: 'Craig', to_email: s.business.email, subject: `New enquiry from ${e.name}`, body: `${e.name}, ${e.phone}${e.suburb ? `, ${e.suburb}` : ''}\n\n${e.message}\n\n${url.origin}/desk#enquiries` });
    return json({ ok: true });
  }
  if (path.startsWith('/api/')) throw new L.Oops('Not found', 404);
  return html(P.notFound(s), { status: 404 });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      return await route(req, env, url);
    } catch (e) {
      const known = e instanceof L.Oops;
      if (!known) console.error(JSON.stringify({ at: url.pathname, error: String(e), stack: e.stack }));
      const msg = known ? e.message : 'Something broke at my end. Try again, or ring me.';
      const status = known ? e.status : 500;
      return url.pathname.startsWith('/api/') || req.method === 'POST' ? json({ error: msg }, status) : new Response(msg, { status });
    }
  },
  async scheduled(_event, env) {
    await J.daily(env, await L.getSettings(env.DB));
  },
};
