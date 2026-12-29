# Parosa

Real-time restaurant ordering. Guests scan a QR code on their table, order from their phone and watch the order progress. Staff see every order live on a dashboard.

**Live demo:** https://real-time-ordering-system.vercel.app (use **Continue as guest** to try the staff dashboard with sample data, no sign-up needed)

## How it works

**Guest (no login)**
1. Scan the QR code on the table. It opens the menu for that table.
2. Pick dishes, choose portion, spice and add-ons, then place the order.
3. Follow the order live: New, Preparing, Ready, Served, with an estimated serve time.

**Staff (login)**
1. Sign in, sign up, or continue as guest (a throwaway demo account with its own sample restaurant).
2. **Live orders**: new orders appear instantly. Move them forward or drag them between columns.
3. **Overview**: today's sales, orders by status, late orders, best sellers.
4. **Menu**: set how many minutes each dish takes to serve. Guests see it.
5. **Tables**: see which tables are occupied, print the bill, clear the table.
6. **QR codes**: print a QR code for every table.

## Features

- Live updates over Supabase Realtime, with polling as a fallback
- QR table menus with an unguessable token per table
- Prices are always read from the database, never trusted from the browser
- Staff-only API routes checked on the server, restaurant and role taken from the session
- Multi-restaurant database: every table, dish and order belongs to a restaurant, enforced by composite foreign keys
- Order rate limiting per table and per IP, safe against double submits
- Light and dark mode, mobile-first dashboard, offline-friendly error messages

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Prisma 7 + PostgreSQL, Supabase (auth and realtime), Recharts. Deployed on Vercel.

## Run it locally

```bash
npm install
cp .env.example .env   # then fill in the values below
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Open http://localhost:3000. It redirects to `/login`.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection used by the app (pooled) |
| `DIRECT_URL` | Direct Postgres connection used by migrations |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
| `NEXT_PUBLIC_SITE_URL` | Public site URL, used inside the printed QR codes |
| `STAFF_EMAILS` | Optional. Comma-separated emails allowed to use the dashboard. Empty means any signed-in user (demo mode) |
| `RATE_LIMIT_SALT` | Optional. Secret salt for hashing IPs in the order rate limit |

## Project layout

```
src/app/m/[tableToken]   guest menu
src/app/order/[orderId]  guest order status
src/app/dashboard        staff dashboard (Overview, Live orders, Menu, Tables, QR codes)
src/app/login, signup    staff auth and the guest demo
src/app/api              orders, tables, prep times
src/lib                  order store, pricing, menu, Supabase helpers
prisma                   schema, migrations, seed
```

## Notes

- Guest demo accounts end with `@guest.<site host>` and each gets its own demo restaurant. They pile up over time and need a periodic cleanup.
- To lock the dashboard to your own team, set `STAFF_EMAILS`.
