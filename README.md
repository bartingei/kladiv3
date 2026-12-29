# Kladi

A full shop built from the Kladi 2.0 blueprint: same name, tagline, colours and catalogue, on a new base that can take real orders.
Next.js, Postgres (Drizzle), Better Auth, Tailwind.

## Run it

```bash
npm install
cp .env.example .env      # fill in the first three values, and set PAYMENTS_DEMO=true to try checkout
npm run db:migrate
npm run db:seed           # sample catalogue, only when there are no products yet
npm run dev
```

Make yourself an admin: sign up on the site, then run `npm run admin:grant -- you@example.com`. The admin is at `/admin`.
On Vercel, put the address in `ADMIN_EMAILS` and release again.
There is no way to become an admin from the website itself. Admins invite staff at `/admin/staff`.

Checks: `npm test` (needs a Postgres database with "test" in its name, set in `TEST_DATABASE_URL`; the tests wipe it), `npm run typecheck`, `npm run lint`, `npm run build`.

## Online

The test shop runs on Vercel (project `kladiv3`, region Dublin) with a Supabase database (project `kladi`, Ireland). Every push to `main` updates the database and publishes the site.
The site signs in to Postgres as its own user, `kladi_app`, through Supabase's transaction pooler. The settings are in Vercel, under Environment Variables; `.env.example` explains each one.
`SITE_URL` is the one address of the shop. Google sign-in, the Paystack webhook and the links in emails use it, so change it in those places too when the shop gets its own domain.

To turn the test shop into the real one: fill in the payment and email values, remove `TEST_SHOP`, `PAYMENTS_DEMO` and `SEED_SAMPLE_DATA`, and start from an empty database.

## Before launch

- **Delivery fees** in `src/config/shop.ts` are placeholders.
- **Contacts, social links, delivery times and the returns policy** on the test shop are samples (`samples` in `src/config/shop.ts`). They vanish when `TEST_SHOP` is removed. Put the real contacts in the settings, and the real returns policy and delivery times in `src/app/(store)/help/page.tsx`.
- **The seeded catalogue is sample data.** Names, prices and photos come from Kladi 2.0. Sizes, stock, conditions and old prices are made up. Many photos are brand or stock pictures, so replace them with photos of the real pieces.
- **Terms, privacy and returns** pages describe what the site does. Have them checked and add your business details.
- Fill in the Paystack and Resend values. Paystack takes both M-Pesa and cards; the Safaricom values are only for M-Pesa without Paystack. Do one small real payment with each method.

## How the important parts work

- **Stock** is taken when an order is placed, under a row lock, so a single piece cannot be sold twice. Unpaid orders are cancelled after 30 minutes and the stock goes back. This happens during normal visits, and also through `/api/cron/release`.
- **Payments** are confirmed only by the provider: a Paystack lookup, or the Safaricom callback or status check. Wrong amounts, double payments and payments that arrive after the piece was sold are flagged as "refund due" in the admin. Refunds themselves are made in M-Pesa or Paystack.
- **Profit** is what pieces sold for, after discounts, less their buying cost. The cost is copied onto each sale, so changing it later does not rewrite old profit. Pieces without a cost are left out and counted separately. Expenses come off on the day they were paid. Delivery fees and Paystack's charges are not part of it.
- **Suppliers and purchases** (`/admin/suppliers`) show what was spent and what is still owed. A purchase is not taken off the profit, because the buying cost of each sold piece already is. It does not change stock either.
- **Staff** have the role `staff`. They can handle orders, in-person sales, stock and messages, and never see buying costs, profit or totals. Only the owner can cancel, refund or undo. The owner sends an invitation link, which works once and for 7 days, so it does not depend on email.
- **In-person sales** are orders with the channel `in_person`, recorded at `/admin/sell`. They use the same stock, so a piece cannot also be sold online.
- **Deliveries** get a tracking number (`KT-…`) when an order is marked as sent, unless the courier's own number is typed in. The customer sees the rider's name and number on the order page and in the email, until the order is delivered. The rider gets the customer's details through a WhatsApp message that the admin sends with one tap (`src/lib/rider.ts`).
- **Prices and discounts** are always worked out on the server.
- **Reviews and comments** need an account, and are checked by an admin before they show (Admin, Reviews). Reviews by people with a paid order for the piece are marked "Bought this". Comments and replies by an admin show at once, under the name of the shop.
- **Rating an order**: once an online order is marked delivered, its page asks for a star rating and a comment, guests included. The customer also gets an email, a reminder in their account, and the admin can ask on WhatsApp from the order. Only admins see these.
- **Newsletter** sign-ups confirm by email. The admin exports the list; sending campaigns is done in your email tool.
- **WhatsApp** uses links that open a chat with the message already typed, so no WhatsApp API account is needed.
- **Product photos** uploaded in the admin are resized, stripped of location data and stored in the database.
