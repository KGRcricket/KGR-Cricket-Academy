# KGR Academy

The web app for KGR Academy, a cricket academy, to manage **students, monthly fees, discounts, stock and reports**. It's built from `Cricket_Academy_Management_BRD.docx` and runs entirely on **free** tools and free hosting tiers (see `../TECH_STACK.md`).

Staff can use it from a phone, tablet or laptop browser.

| Module | BRD IDs | What it does |
|---|---|---|
| Students | STU-01…07 | Auto student IDs (`STU-0001`), father/guardian contact, Regular/Special training, custom fee, active/inactive, search & filter |
| Monthly fees | FEE-01…08 | One-click monthly fee generation (also automatic on the 1st), partial payments, receipts (`RCPT-2026-00001`), void instead of delete, WhatsApp reminder links |
| Discounts | DSC-01…06 | Fixed ₹ or %, month ranges, staff request → admin approval, payable never below ₹0 |
| Stock | INV-01…08 | Item master (`ITM-0001`), stock in / issue / sale / usage, running balance, low-stock alerts, no overselling |
| Dashboard & reports | §5.5 | Collected vs outstanding, arrears, trends, CSV & Excel export |
| Security | §6 | Admin / Staff / Read-only roles enforced **inside the database** (row-level security), full audit log, nightly encrypted backups |

---

## Tech stack (all free)

- **Next.js 16** (App Router, Server Actions) + **TypeScript**
- **Tailwind CSS v4** + **shadcn/ui** (Base UI)
- **Supabase free tier**: Postgres, Auth, row-level security, `pg_cron` for the monthly fee job
- **Zod** for validation, **TanStack Table** for tables, **Recharts** for charts
- **Papa Parse** (CSV) and **SheetJS CE** (Excel), both exporting in the browser
- **Vitest**, plus **PGlite** to run the real migrations in tests without Docker, and **Playwright** for end-to-end tests
- **Netlify free** for hosting, **GitHub Actions** for CI and nightly backups

### Business rules live in the database
All money and stock writes go through Postgres functions in `supabase/migrations/` that check the caller's role and enforce the rules:
- Payable = base fee − approved discounts, never below 0.
- No overpayment.
- No negative stock.
- Only admins can void anything.
- Nothing is ever deleted.

The UI can't bypass any of these. `npm run test:db` checks them on a real Postgres engine.

---

## 1. Set up Supabase (free, about 10 minutes)

1. Create a free account at <https://supabase.com>, then click **New project**.
   - Region: **Mumbai (ap-south-1)**.
   - Save the database password somewhere safe.
2. **Turn off public sign-ups.** Go to Authentication → Sign In / Providers and disable "Allow new users to sign up". Only the admin creates logins.
3. **Create the tables.** From this folder, run:
   ```bash
   supabase login            # once
   npm run db:link           # pick your project, enter the DB password
   npm run db:push           # creates all tables, rules and the monthly fee job
   # optional demo stock items:  npm run db:seed-demo
   ```
4. **Create the first admin.** Go to Authentication → Users → **Add user** → "Create new user". Enter an email and password and tick *Auto Confirm User*.
   The **first user ever created becomes Admin automatically**. Later users are created from the app (**Settings → Users**).

## 2. Run locally

```bash
cp .env.example .env.local   # then fill in the 3 values from Supabase → Project Settings → API Keys
npm install
npm run dev                  # http://localhost:3000
```

Sign in as the admin, then:
1. **Settings:** set the academy name and the Regular / Special monthly fees. The defaults are placeholders: ₹1,500 and ₹3,000.
2. **Students:** add students.
3. **Fees:** press **Create fees** for the month, then record payments.

## 3. Deploy (free)

1. Push this folder to a **private GitHub repo**.
2. On <https://app.netlify.com>, choose **Add new site → Import from Git** and pick the repo. `netlify.toml` already holds the build settings.
3. Under **Site settings → Environment variables**, add the same 3 variables as in `.env.local`.
4. In Supabase → Authentication → URL Configuration, set the **Site URL** to your Netlify URL.

On Vercel, `vercel.json` runs the app in Mumbai (`bom1`), next to the database. Every page asks the database several things, so if your
Supabase project is in another region, change `regions` to match or every page becomes slow.

> Vercel's free "Hobby" plan is for non-commercial use only. The academy charges fees, so it should use Netlify (or Cloudflare) instead.

## 4. Backups (important on the free tier)

The Supabase free plan has **no automatic backups**. `.github/workflows/backup.yml` dumps the database every night at 02:00 IST, encrypts it, and keeps 30 days of copies as GitHub artifacts. The daily run also stops the free project from pausing when nobody uses it.

To set it up, go to GitHub → repo → Settings → Secrets and variables → Actions and add:
- `SUPABASE_DB_URL`: from Supabase → **Connect** → *Session pooler*, with your password filled in.
- `BACKUP_PASSPHRASE`: a long random passphrase. Keep it in a password manager; without it the backups can't be opened.

Then run it once by hand (Actions → Database backup → Run workflow) to check that it works.

### Restoring a backup
```bash
gpg -d backup-YYYY-MM-DD.tar.gz.gpg > backup.tar.gz && tar -xzf backup.tar.gz
# into a NEW empty Supabase project:
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file backup/roles.sql --file backup/schema.sql \
  --command 'SET session_replication_role = replica' \
  --file backup/data.sql --dbname "$NEW_DB_URL"
```
Do a test restore every few months.

---

## Roles

| | Admin | Staff | Read-only |
|---|:-:|:-:|:-:|
| View everything (except audit log) | ✅ | ✅ | ✅ |
| Add / edit students, stock items | ✅ | ✅ | |
| Generate fees, record payments | ✅ | ✅ | |
| Request discounts | ✅ (auto-approved) | ✅ (needs approval) | |
| Record stock in / issue / sale / usage | ✅ | ✅ | |
| Approve / reject / cancel discounts | ✅ | | |
| Void payments, fee records, stock entries | ✅ | | |
| Stock adjustments | ✅ | | |
| Settings, users, audit log | ✅ | | |
| Add, change or remove a student's photo | ✅ | ✅ | |
| Mark attendance (present / absent), today or earlier | ✅ | ✅ | |
| Check payment screenshots and make the receipt | ✅ | ✅ | |

Everyone above can see attendance and download the monthly register; students and parents see only their own, at `/portal/attendance`.

Students and parents can change their own photo too. Photos are private: they are kept in the database (`student_photos`), shown only to
the academy's users and that student, and included in the nightly backup.

### Payment screenshots

A student who paid by UPI or bank opens **My fees → I paid: send screenshot**. The app reads the UTR / transaction ID, date and amount from the
picture on the student's own device (Tesseract; files copied to `public/ocr` by `scripts/copy-ocr.mjs`), and the student corrects anything wrong.
The fee stays due until admin or staff open **Fees → Payment screenshots**, find the money in the academy's account and accept it; that makes the
receipt with the number on it. Staff are warned if the number is already on another receipt. Pictures are kept in the database
(`payment_proofs`, at most 300 KB each) and shown only to admin, staff and that student, not to view-only logins.

Each role has its own menu and home page. Admins get totals, approvals and today's money. Staff get "find a student and take
payment". Read-only users get reports. Students and parents get their own pages at `/portal`. The menus are in
`src/components/shell/menu.ts` and the home pages in `src/app/(app)/dashboard/` and `src/app/portal/page.tsx`.

## Decisions made for the BRD's open questions
These can be changed later. They are listed so the academy can confirm them.

1. **Logins:** each staff member has their own login, so the audit log shows who did what.
2. **Partial payments:** the unpaid balance stays on its own month and is shown as **arrears**. It isn't moved into the next month's fee.
3. **Fee generation:** fee records are created automatically at 05:35 IST on the 1st of each month, and can also be created any time with **Create fees**. Doing it twice never creates duplicates.
4. **Fee changes:** changing a training type's fee affects **future** months only. Existing fee records keep the fee they were created with.
5. **Discounts:** a discount covers a month range. A pending discount has no effect until an admin approves it.
6. **Stock sales:** sales to students are cash sales recorded in stock. They are **not** added to fee dues.
7. **Receipts:** every payment gets a receipt number and a printable receipt; use the browser's "Save as PDF" for a PDF copy.
8. **Exports:** both CSV and Excel are available on every list and report.
9. **Timezone:** “today”, payment dates and the monthly job use India time (Asia/Kolkata), even though the database runs in UTC.

## Development

```bash
npm run dev          # start the app
npm test             # unit + database tests (PGlite, no Docker needed)
npm run typecheck
npm run lint
npm run test:e2e     # Playwright smoke tests — needs a running app + E2E_EMAIL/E2E_PASSWORD
npm run db:types     # regenerate DB types from your linked project (compare with src/lib/database.types.ts)
```

To change the database, add a **new** file in `supabase/migrations/` and never edit one that has already been pushed. Then add a test in `tests/db/` and run `npm run db:push`.

### Look and wording

The design rules (colours, font, sizes, words to use) are in `design-system/kgr-academy/MASTER.md`. The product name is in
`src/lib/brand.ts`, the logo in `public/logo.svg` (browser tab: `src/app/icon.svg`). The name on receipts and in the menu
comes from **Settings → Academy name**.

The opening animation is in `src/components/splash/`. It plays once per browser tab, can be skipped with a tap or any key, and
is left out for people who turned on "reduce motion". To remove it, delete the `<script>` and `<Splash />` lines in
`src/app/layout.tsx`.

### Public page

Visitors who are not signed in see `/welcome`. Put the phone number, address and timings in `src/lib/contact.ts`; `phone`
turns on the call button, `whatsapp` the WhatsApp button and `mapUrl` the Directions button. The gallery photos are in `src/app/welcome/gallery/` and listed
in `PHOTOS` in `src/app/welcome/page.tsx`. The picture shown when the link is shared is `src/app/welcome/opengraph-image.png`.

### Project layout
```
supabase/migrations/   schema, business-rule functions, RLS policies, monthly cron
supabase/seed.sql      optional demo stock items
src/app/login/         sign-in
src/app/(app)/         signed-in pages: dashboard, students, fees, discounts, stock, reports, settings, audit, account
src/components/        shared UI (forms, data table, export buttons, badges, app shell)
src/lib/               supabase clients, auth/role helpers, formatting, DB types
src/proxy.ts           session refresh + redirect to /login
tests/db/              database tests (real migrations in PGlite)
tests/e2e/             Playwright smoke tests
.github/workflows/     CI and nightly backup
```

## Free-tier limits to watch
- **Supabase free:** about 500 MB of database (years of data for one academy) and 2 free projects. Projects pause after about a week with no activity; the nightly backup prevents this. There are no built-in backups; the nightly workflow covers this.
- **Netlify free:** generous bandwidth and build minutes, far more than one academy needs.
- Check the current limits on the providers' pricing pages; they change from time to time.
