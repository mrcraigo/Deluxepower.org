// Every page the public sees. Plain server-rendered HTML.
import { BRAND, brand, esc, fullDate, money, niceDate, niceTime, today, addDays } from './lib.js';

const tel = (s) => `tel:${s.business.phone.replace(/[^\d+]/g, '')}`;
const paras = (t) => esc(t).split(/\n\s*\n/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
const hours = (m) => (m < 60 ? `${m} minutes` : `about ${String(m / 60).replace('.5', '½').replace(/\.\d+$/, '')} hour${m === 60 ? '' : 's'}`);
const priceText = (x) => (x.kind === 'quote' ? 'Quote' : `${x.kind === 'from' ? '<small>from</small> ' : ''}${money(x.price_cents)}`);

const icon = (s) => (s.business.brand_ok ? '<link rel="icon" href="/favicon.ico" sizes="any">' : '<link rel="icon" href="data:,">');

function shell(s, { title, desc = '', body, script = '', head = '', bare = false }) {
  const b = s.business;
  return `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>${desc ? `<meta name="description" content="${esc(desc)}">` : ''}<meta name="theme-color" content="#090A0A">
${icon(s)}<link rel="preload" href="/poppins-800.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/site.css">${head}</head><body>
${bare ? '' : `<a class="skip" href="#main">Skip to the page</a>${s.live ? '' : '<div class="preview">Private preview. Only you can see this until you launch. <a href="/desk">Back to the desk</a></div>'}
<header class="top"><a class="mark" href="/">${b.brand_ok ? '<img src="/icon.webp" alt="" width="52" height="51">' : ''}<span>${esc(brand(s))}</span></a>
<nav aria-label="Main"><a href="/#prices">Prices</a><a href="/#ask">Ask a question</a></nav><a class="ring" href="${tel(s)}">${esc(b.phone)}</a></header>`}
<main id="main">${body}</main>
${bare ? '' : `<footer><div class="wrap"><p><strong>${esc(brand(s))}</strong><br>${esc(b.base)}<br><a href="${tel(s)}">${esc(b.phone)}</a><br><a href="mailto:${esc(b.email)}">${esc(b.email)}</a></p>
<p>${b.licence_no ? `Electrician licence ${esc(b.licence_no)}<br>held by ${esc(b.licence_name)}` : 'Licence details go here before launch'}${b.abn ? `<br>ABN ${esc(b.abn)}` : ''}${b.insurance ? `<br>${esc(b.insurance)}` : ''}</p>
<p><a href="/book">Book a job</a><br><a href="/terms">Terms</a><br><a href="/privacy">Privacy</a></p></div></footer>`}${script ? `<script src="${script}" defer></script>` : ''}</body></html>`;
}

export const holding = (s) => shell(s, { title: s.business.brand_ok ? BRAND : 'New website on the way', bare: true, body: `<div class="holding">${s.business.brand_ok ? '<img src="/logo.webp" alt="Deluxe Power" width="420" height="410">' : ''}<h1>New website on the way</h1><p>Not open for bookings yet.</p></div>` });
export const notFound = (s) => shell(s, { title: 'Page not found', body: '<div class="wrap narrow page"><h1>That page isn’t here</h1><p>The link may be old, or missing a few letters at the end.</p><p><a class="btn" href="/">Go to the front page</a></p></div>' });

export function home(s, { services, zones }, origin) {
  const t = s.site, b = s.business;
  const ld = { '@context': 'https://schema.org', '@type': 'Electrician', name: brand(s), telephone: b.phone, email: b.email, url: origin, ...(b.brand_ok ? { image: `${origin}/logo.webp` } : {}), address: { '@type': 'PostalAddress', addressLocality: 'Latham', addressRegion: 'ACT', postalCode: '2615', addressCountry: 'AU' }, areaServed: 'Canberra ACT' };
  const faq = t.faq.split(/\n\s*\n/).map((x) => x.trim().split('\n')).filter((x) => x.length > 1);
  return shell(s, {
    title: `${brand(s)} | Canberra electrician with set prices, based in Latham`, desc: 'Canberra electrician based in Latham. See the price, pick a day and book online.',
    head: `<meta property="og:title" content="${esc(brand(s))}, Canberra electrician">${b.brand_ok ? `<meta property="og:image" content="${esc(origin)}/logo.webp">` : ''}<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`, script: '/site.js',
    body: `<section class="hero"><div class="wrap"><div><h1>${esc(t.headline)}</h1><p>${esc(t.intro)}</p><div class="acts"><a class="btn" href="/book">Book a job</a><a class="btn ghost" href="${tel(s)}">Ring ${esc(b.phone)}</a></div></div>${b.brand_ok ? '<img src="/logo.webp" alt="Deluxe Power logo: a red fist holding a power plug" width="420" height="410" fetchpriority="high">' : ''}</div></section>
<section class="urgent"><div class="wrap"><p><strong>No power, burning smell or a shock?</strong> Turn it off at the switchboard if you can get to it safely, then <a href="${tel(s)}">ring me</a>. For fire or danger to life, ring 000.</p></div></section>
${t.show_prices ? `<section id="prices" class="wrap page"><h2>What it costs</h2><p class="lead">${b.gst ? 'Prices include GST.' : 'No GST on top.'} Travel is extra in some areas, listed below. Each one is for a normal single-storey house with decent roof access.</p>
<ul class="menu">${services.map((x) => `<li><div><h3>${esc(x.name)}</h3><p>${esc(x.blurb)}</p></div><div class="amt"><b>${priceText(x)}</b>${x.kind === 'fixed' ? `<a href="/book?job=${x.id}">Book<span class="vh"> ${esc(x.name)}</span></a>` : `<a href="#ask" data-ask="${esc(x.name)}">Ask<span class="vh"> about ${esc(x.name)}</span></a>`}</div></li>`).join('')}</ul>
<h3 class="gap">Travel</h3><ul class="zones">${zones.map((z) => `<li><b>${esc(z.name)}</b><span>${esc(z.areas)}</span><em>${z.fee_cents ? `add ${money(z.fee_cents)}` : 'no charge'}</em></li>`).join('')}</ul></section>` : ''}
${t.show_story ? `<section class="story"><div class="wrap narrow"><h2>${esc(t.story_title)}</h2>${paras(t.story)}</div></section>` : ''}
${t.show_faq && faq.length ? `<section class="wrap narrow page"><h2>Fair questions</h2>${faq.map(([q, ...a]) => `<details><summary>${esc(q)}</summary><p>${esc(a.join(' '))}</p></details>`).join('')}</section>` : ''}
<section id="ask" class="ask"><div class="wrap narrow"><h2>Not on the list? Ask me</h2><p>Tell me what’s going on and I’ll ring you back.</p>
<form id="enquiry" novalidate><div class="two"><label>Your name<input name="name" autocomplete="name" required></label><label>Phone<input name="phone" type="tel" autocomplete="tel" required></label></div>
<div class="two"><label>Suburb<input name="suburb" autocomplete="address-level2"></label><label>Email <i>optional</i><input name="email" type="email" autocomplete="email"></label></div>
<label>What needs doing?<textarea name="message" rows="4" required></textarea></label><label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
<p class="err" role="alert"></p><button class="btn">Send it</button></form></div></section>`,
  });
}

export function book(s, { services, zones }, cards) {
  const fixed = services.filter((x) => x.kind === 'fixed');
  return shell(s, {
    title: `Book a job | ${brand(s)}`, desc: 'Pick your electrical job, see the price and choose a day.', script: '/book.js',
    body: `<div class="wrap page"><h1>Book a job</h1><form id="book" class="booking" novalidate><div>
<fieldset><legend>What needs doing?</legend><ul class="picks">${fixed.map((x) => `<li><label class="pick"><input type="checkbox" name="job" value="${x.id}"><span><b>${esc(x.name)}</b><small>${esc(x.blurb)} Takes ${hours(x.minutes)}.</small></span><em>${money(x.price_cents)}</em></label>${x.max_qty > 1 ? `<label class="qty">How many?<select data-qty="${x.id}">${Array.from({ length: x.max_qty }, (_, i) => `<option>${i + 1}</option>`).join('')}</select></label>` : ''}</li>`).join('')}</ul><p>Something else? <a href="/#ask">Ask me for a quote</a>.</p></fieldset>
<fieldset><legend>Whereabouts are you?</legend><ul class="picks">${zones.map((z) => `<li><label class="pick"><input type="radio" name="zone" value="${z.id}"><span><b>${esc(z.name)}</b><small>${esc(z.areas)}</small></span><em>${z.fee_cents ? `+${money(z.fee_cents)}` : 'No charge'}</em></label></li>`).join('')}</ul></fieldset>
<fieldset><legend>Which day?</legend><div id="days" aria-live="polite"><p>Pick a job and an area, and the free days show up here.</p></div></fieldset>
<fieldset><legend>Your details</legend><div class="two"><label>Name<input name="name" autocomplete="name"></label><label>Phone<input name="phone" type="tel" autocomplete="tel"></label></div><label>Email<input name="email" type="email" autocomplete="email"></label>
<div class="two"><label>Street address<input name="address" autocomplete="street-address"></label><label>Suburb<input name="suburb" autocomplete="address-level2"></label></div>
<label>Anything I should know? <i>optional</i><textarea name="notes" rows="3" placeholder="Dogs, gate codes, two storeys, where to park"></textarea></label><label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
<label class="tick"><input type="checkbox" name="agree"><span>I’ve read the <a href="/terms" target="_blank">terms</a> and I’m happy with them.</span></label></fieldset></div>
<aside class="docket" aria-label="Your job"><h2>Your job</h2><div id="lines"><p>Nothing picked yet.</p></div><p class="err" role="alert"></p><button class="btn" data-cards="${cards ? 1 : 0}">${cards ? 'Pay the deposit' : 'Send the booking'}</button>
<p class="fine">${cards ? 'You’ll go to Stripe to pay the deposit by card. The day is yours once it’s paid.' : `I’ll check it and confirm with you. Nothing to pay yet.${s.booking.deposit_pct ? ' Once it’s confirmed, I’ll ask for the deposit.' : ''}`}</p></aside></form></div>`,
  });
}

const STATE = {
  quoted: ['Your quote', 'Have a read. If you’re happy, accept it below.'], held: ['One step left', 'Pay the deposit to lock in your day.'],
  requested: ['Booking received', 'I’ll look it over and confirm with you.'], confirmed: ['You’re booked in', ''],
  done: ['Job finished', ''], paid: ['All paid. Thank you', ''], cancelled: ['This booking is cancelled', ''],
};
export function job(s, j, { due, cards, lapsed, paidNow }) {
  const b = s.business, invoice = ['done', 'paid'].includes(j.status);
  let [title, line] = STATE[j.status];
  const expired = j.status === 'quoted' && today() > addDays(today(new Date(j.created_at)), 30);
  if (expired) [title, line] = ['This quote has run out', 'It’s more than 30 days old. Ring me and I’ll refresh it.'];
  if (lapsed) [title, line] = ['That time has gone back in the diary', 'I hold a time for 40 minutes while you pay. You can pick another one.'];
  if (paidNow && due && !invoice) [title, line] = ['Payment on its way', 'The bank is telling me now. Refresh this page in a minute to see it confirmed.'];
  // Without card payments, a confirmed customer still needs a way to pay the deposit.
  const bank = (invoice && j.owing_cents > 0) || (j.status === 'confirmed' && due && !cards);
  const payable = due && !lapsed && !expired && !paidNow;
  return shell(s, {
    title: `${j.ref} | ${brand(s)}`, script: '/site.js',
    body: `<div class="wrap narrow page"><h1>${title}</h1>${line ? `<p class="lead">${line}</p>` : ''}${j.date && !lapsed && j.status !== 'cancelled' ? `<p class="lead"><strong>${niceDate(j.date)}, ${niceTime(j.start_min)}</strong></p>` : ''}
<article class="docket paper"><header><div><b>${esc(brand(s))}</b>${b.abn ? `<br>ABN ${esc(b.abn)}` : ''}${b.licence_no ? `<br>Electrician licence ${esc(b.licence_no)}, ${esc(b.licence_name)}` : ''}<br>${esc(b.phone)}</div><div><b>${invoice ? (j.gst ? 'Tax invoice' : 'Invoice') : j.status === 'quoted' ? 'Quote' : 'Booking'} ${esc(j.ref)}</b><br>${fullDate(today(new Date(invoice ? j.done_at || j.created_at : j.created_at)))}</div></header>
<p>For ${esc(j.name)}${j.address || j.suburb ? `<br>${esc([j.address, j.suburb].filter(Boolean).join(', '))}` : ''}</p>
<table><thead><tr><th scope="col">Work</th><th scope="col">Qty</th><th scope="col">Amount</th></tr></thead><tbody>${j.items.map((i) => `<tr><td>${esc(i.name)}</td><td>${i.qty}</td><td>${money(i.qty * i.unit_cents)}</td></tr>`).join('')}</tbody>
<tfoot><tr class="sum"><th scope="row" colspan="2">Total</th><td>${money(j.total_cents)}</td></tr>${j.gst ? `<tr><th scope="row" colspan="2">GST included</th><td>${money(Math.round(j.total_cents / 11))}</td></tr>` : ''}
${j.payments.map((p) => `<tr><th scope="row" colspan="2">${p.amount_cents < 0 ? 'Refunded' : 'Paid'} by ${esc(p.method)}, ${fullDate(today(new Date(p.created_at)))}</th><td>${money(-p.amount_cents)}</td></tr>`).join('')}
${j.payments.length || invoice ? `<tr class="sum"><th scope="row" colspan="2">Left to pay</th><td>${money(Math.max(0, j.owing_cents))}</td></tr>` : j.deposit_cents ? `<tr><th scope="row" colspan="2">Deposit to book</th><td>${money(j.deposit_cents)}</td></tr>` : ''}</tfoot></table>${j.notes && !invoice ? `<p class="notes"><b>Notes</b><br>${esc(j.notes).replace(/\n/g, '<br>')}</p>` : ''}
${j.gst ? '' : '<p class="fine">No GST has been charged.</p>'}${bank && b.bank_acc ? `<p>${invoice ? '' : `Please pay the ${money(due.cents)} deposit to lock in your day. `}Bank transfer: ${esc(b.bank_name)}, BSB ${esc(b.bank_bsb)}, account ${esc(b.bank_acc)}. Use ${esc(j.ref)} as the reference.</p>` : ''}</article>
<p class="err" role="alert"></p><div class="acts">${payable && cards ? `<button class="btn" data-post="/job/${j.token}/pay">${j.status === 'quoted' ? 'Accept and pay' : 'Pay'} ${due.kind === 'deposit' ? 'the deposit, ' : ''}${money(due.cents)}</button>` : ''}
${j.status === 'quoted' && !expired && !(payable && cards) ? `<button class="btn" data-post="/job/${j.token}/accept">Accept this quote</button>` : ''}${lapsed ? '<a class="btn" href="/book">Pick another time</a>' : ''}<button class="btn ghost" data-print>Print or save</button></div>
${['confirmed', 'requested', 'quoted'].includes(j.status) ? `<p>Need to change something? Ring or text me on <a href="${tel(s)}">${esc(b.phone)}</a>.</p>` : ''}</div>`,
  });
}

const doc = (s, title, body) => shell(s, { title: `${title} | ${brand(s)}`, body: `<div class="wrap narrow page prose"><h1>${title}</h1>${body}</div>` });
export const terms = (s, cards) => doc(s, 'Terms', `
<h2>Prices</h2><p>Set prices are for a normal single-storey house with decent roof access and wiring in good order. If I find something that changes the job, I stop, show you, and give you a new price in writing. I don’t go ahead unless you say yes.</p>
<h2>Deposit</h2><p>${s.booking.deposit_pct ? `The deposit is ${s.booking.deposit_pct}% of the total. It holds your day and pays for materials, and it comes off your bill.` : 'There’s no deposit on standard bookings.'}</p>
<h2>Paying the rest</h2><p>The balance is due when the job’s finished${cards ? ', by card or bank transfer' : ''}. ${s.business.gst ? 'Prices include GST.' : 'I’m not registered for GST, so none is charged.'}</p>
<h2>Changing or cancelling</h2><p>Ring or text as early as you can. Cancel two or more business days ahead and you get your deposit back, less any materials already bought for you that can’t be returned. If I have to cancel, you get all of it back or a new day, whichever you’d rather.</p>
<h2>If I can’t start or finish</h2><p>If the job can’t be done safely, or needs something that wasn’t in the price, I’ll explain why and talk through what to do next. You only pay for work you agreed to.</p>
<h2>Your rights</h2><p>My work comes with guarantees under the Australian Consumer Law that can’t be excluded. Nothing here takes away from them. If something isn’t right, ring me first and I’ll come back and look at it.</p>
<h2>Paperwork</h2><p>You get a certificate of electrical safety wherever the job calls for one.</p>`);
export const privacy = (s, cards) => doc(s, 'Privacy', `
<h2>What I keep</h2><p>Your name, phone, email, address, what you asked for, and a record of the jobs and payments. I use it to do the work, send you messages about it, and keep my tax and electrical records.</p>
<h2>Who else sees it</h2><p>The website and its database run on Cloudflare, which may store data outside Australia.${cards ? ' Card payments go through Stripe. I never see or keep your card number.' : ''} I don’t sell your details or pass them on for marketing. Electrical certificates go to Access Canberra when the law says they have to.</p>
<h2>Your job link</h2><p>Your booking page has a long private link. Anyone you give that link to can see the page.</p>
<h2>Seeing or fixing your details</h2><p>Email <a href="mailto:${esc(s.business.email)}">${esc(s.business.email)}</a> and I’ll show you what I have, fix it, or delete what I’m not required to keep.</p>
<h2>Cookies</h2><p>There’s no advertising or tracking on this site.</p>`);

export const desk = (s, admin, fresh) => `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Craig’s desk</title><meta name="theme-color" content="#090A0A">${icon(s)}<link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="/desk.css"></head><body class="deskbody" data-in="${admin ? 1 : 0}" data-fresh="${fresh ? 1 : 0}" data-brand="${s.business.brand_ok ? 1 : 0}"><div id="app"></div><div id="toast" role="status"></div><script src="/desk-app.js" defer></script></body></html>`;
