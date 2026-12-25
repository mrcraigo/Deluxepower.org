# Deluxe Power website

The public site, online booking and Craig's desk. It runs on Cloudflare Workers with a D1 database.

## Put it online
0. Get this folder onto the Mac: on GitHub choose Code > Download ZIP and open it, then go into `website`. You need Node.js (LTS) from nodejs.org.
1. Double-click `Deploy.command`. If the Mac blocks it, right-click it and choose Open.
2. Sign in to Cloudflare and pick the account. Use the one where deluxepower.org is **Active**.
3. Open the address it prints with `/desk` on the end, type in the setup code and choose a password.

The public sees only a "New website on the way" page until you launch from Settings.

## Name and licence
The site shows "Craig McMillan" and licence 199811541. The Deluxe Power name and logo stay off every public page, email and invoice until you tick **The Deluxe Power name is registered to me** in Settings.

Launch stays locked until Settings also has:
- your ABN
- your public liability insurer and amount
- your ticks that the licence is current, the prices are right, and you have read the terms and privacy pages

## Connect deluxepower.org
In Cloudflare: Workers & Pages > deluxe-power > Settings > Domains & Routes > Add > Custom domain.
Remove the old A and AAAA records for the root and `www` first.
**Leave the MX, SPF, DKIM (`sig1._domainkey`) and `apple-domain` records alone. They run your email.**

## Card deposits
Until this is done, bookings come in without payment and wait for your OK. Once you confirm one, the customer’s page asks for the deposit by bank transfer, so fill in your bank details in Settings.
1. In Stripe, add a webhook to `https://YOUR-ADDRESS/api/stripe` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`.
2. In `~/dev/deluxe-power-site`, run `npx wrangler secret put STRIPE_SECRET_KEY`, then `npx wrangler secret put STRIPE_WEBHOOK_SECRET`. Paste each value when it asks. Start with Stripe's test keys.

## Automatic email
Until this is done, every message is written for you and waits at the desk to be texted or emailed.
On Cloudflare’s free plan, email only goes to addresses you have verified in your account. That is enough to alert you to new bookings and enquiries. Emailing customers automatically needs the Workers Paid plan. Anything that can’t be sent still waits at the desk.

Turn on Email Sending for deluxepower.org in Cloudflare, verify your own address there, uncomment `send_email` in `wrangler.jsonc`, and deploy again.

## Files
- `src/` back end and pages. `public/` styles, logo and browser code. `migrations/` database and starting prices.
- `npm test` runs the whole system on this computer. It never touches the live site.
- This repository is public. Never commit keys, setup codes, bank details or customer records. They belong in Settings or `wrangler secret`.
