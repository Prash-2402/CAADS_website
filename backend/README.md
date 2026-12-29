# CAADS — Supabase Backend

## Migrations

Run these SQL files in order in your **Supabase SQL Editor** (Database → SQL Editor → New query).

| File | What it does |
|---|---|
| `001_initial_schema.sql` | Creates all enums, tables, indexes, and the `handle_new_user()` trigger |
| `002_rls_policies.sql` | Enables RLS on every table, writes all policies, creates helper functions and the `events_public` view |
| `003_rls_tests.sql` | Verification queries — run after 001 + 002 to confirm security is correct |
| `004` – `009` | Reviews/contact, site settings, rate limiting, signup trigger, volunteer status |
| `010_schema_alignment.sql` | Adds columns and enum values the app uses that no earlier migration created |
| `011_security_hardening.sql` | **Required before launch.** Closes privilege-escalation and data-leak holes in 002 and 008 |

`seed.sql` is optional and creates test accounts with a known password. Never run it on the live database.

## Setup Steps

1. Go to [supabase.com](https://supabase.com) → create a new project
2. Wait for provisioning (~2 min)
3. Go to **SQL Editor** → paste and run `001_initial_schema.sql`
4. Run `002_rls_policies.sql`
5. Run `003_rls_tests.sql` and confirm all expected results (see comments in the file)
6. Run `004` to `011` in order, one file at a time
7. Copy your project credentials into `frontend/.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
   SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
   ```

## Key Design Decisions

- **`events.budget` and `events.requirements`** are never queryable by students/volunteers. The `events_public` view physically excludes these columns. Column grants on `events` (011) also hide them, and `qr_secret`, from every signed-in user; the server reads them with the service role after checking the caller is a leader.
- **Attendance and yellow form status** is forced to `pending` in the server action **and** by RLS (011): a user can only insert a pending self-claim or request. Verified QR check-ins are written by the server with the service role.
- **`handle_new_user()` trigger** fires on every new `auth.users` row, creating a `profiles` row with `role = 'student'` and `is_staff = false`.
- **`is_leader()` / `is_admin()`** are security-definer SQL functions that read from `profiles`. They are used in all RLS policies.

## Edge Functions

The `functions/` directory is reserved for Supabase Edge Functions (Resend email sending, cron-adjacent logic). None are written yet — populated in Phase 5.
