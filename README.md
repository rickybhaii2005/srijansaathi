# SrijanSaathi

A cybersecurity learning platform for challenge assignments, completion verification, and a points-based leaderboard.

## Technology

- Next.js App Router, React, and TypeScript
- Clerk for authentication and account management
- Supabase PostgreSQL, Storage, and Row Level Security
- Cloudflare Workers with OpenNext and Wrangler
- Zod

## Local setup

1. Install dependencies with `npm install`.
2. Link this project to the intended Clerk application and pull its development keys:

   ```bash
   npx -y clerk@latest init --app <CLERK_APPLICATION_ID>
   npx -y clerk@latest env pull --instance dev
   ```

   If Clerk has already been initialized, skip `init`. Localhost must use Clerk development keys (`pk_test_` and `sk_test_`), not production keys (`pk_live_` and `sk_live_`). The pull updates the Clerk values in `.env.local`; keep the other local values and add any missing Supabase settings from `.env.example`. Set `NEXT_PUBLIC_SITE_URL=http://localhost:3000` for local development.
3. Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`; legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` values are also supported. Set `SUPABASE_SERVICE_ROLE_KEY` to the server-only legacy `service_role` key from the Supabase dashboard. Never expose or commit that key or any environment file.
4. Configure Clerk as a third-party auth provider for the Supabase project: enable the Supabase integration in Clerk, then add the Clerk provider in Supabase Authentication > Sign In / Providers.
5. Apply every SQL migration in `supabase/migrations/` in filename order, including the Clerk identity and database-hardening migrations.
6. In the linked Clerk application, enable Google, GitHub, and username sign-in. Require users to have a verified email address. Challenge completion is reviewed against the submitted platform achievement link.
7. To show API-key management under Clerk's Manage account, enable **API keys** and **User API keys** in the Clerk Dashboard's API keys settings. Clerk supplies the tab automatically; API-key usage may incur usage-based charges.
8. Start the app with `npm run dev`.

The app remains closed to member and admin data until the Clerk and Supabase settings above are configured and the migrations are applied.

## Existing-user migration

Import existing Supabase Auth users before opening sign-up to the community. Clerk's Supabase migration preserves supported password hashes and records each Supabase user UUID as the Clerk user's `external_id`; SrijanSaathi uses that ID to keep existing profile, assignment, submission, and points records attached to the same member.

Run the export and dry run yourself from the project directory. The export reads `auth.users` and writes account data locally under `.clerk/migrate/`; do not commit those files or share database connection strings, exports, or password hashes:

```bash
npx -y clerk@latest migrate export supabase
npx -y clerk@latest migrate import <EXPORT_RUN_ID> --dry-run
```

Review the dry-run results and enabled social providers. Only after confirming them, run the corresponding import without `--dry-run` and with `--yes`. Existing sessions do not transfer, so members will sign in again. Google and GitHub identities are linked to imported users only when the provider supplies a matching verified email. Do not use email alone to manually map unrelated accounts.

Apply the Clerk auth migration before serving Clerk-authenticated traffic. It preserves internal UUIDs, adds a Clerk ID mapping for new accounts, and updates RLS policies and workflow functions to resolve Clerk sessions to those internal profile IDs. New profiles receive the default `member` role; administrator privileges remain in the database.

## Validation

```bash
npm run lint
npm run typecheck
npm run build
```

## Cloudflare Workers deployment

This project uses the OpenNext Cloudflare adapter to run Next.js on Cloudflare Workers. Install dependencies with `npm ci`, authenticate Wrangler with `npx wrangler login`, then use `npm run preview` to test in the Workers runtime and `npm run deploy` to build and deploy.

Set these values in your local `.env.local` for the Next.js build and configure the corresponding variables or secrets in the Cloudflare Worker:

| Variable | Required | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | Use the key for the same Clerk instance as `CLERK_SECRET_KEY`. |
| `CLERK_SECRET_KEY` | Yes | Keep server-only; never use a `NEXT_PUBLIC_` prefix. |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Yes | Set to `/sign-in`. |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Yes | Set to `/sign-up`. |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | Yes | Set to `/dashboard`. |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | Yes | Set to `/dashboard`. |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable key. The legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` name is also accepted. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only Supabase service-role key. |
| `NEXT_PUBLIC_SITE_URL` | Yes | Canonical origin for that environment, such as `https://your-domain.example`; do not leave it as localhost. |
| `CLERK_AUTHORIZED_PARTIES` | Optional | Comma-separated exact origins if authenticated extension requests can come from origins beyond `NEXT_PUBLIC_SITE_URL`. |

Store `CLERK_SECRET_KEY` and `SUPABASE_SERVICE_ROLE_KEY` as Cloudflare Worker secrets; add them with `npx wrangler secret put CLERK_SECRET_KEY` and `npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY`. Keep public configuration values such as `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_SUPABASE_URL` in Worker variables and provide all `NEXT_PUBLIC_` values to the build because Next.js embeds them in browser bundles. Never commit `.env.local` or expose the Supabase service-role key.

For local Wrangler preview, copy `.dev.vars.example` to `.dev.vars` and fill in the values needed at runtime. Wrangler uses `.dev.vars` instead of `.env*` files when it exists. No R2 cache bucket is configured; the app currently relies on dynamic server rendering rather than ISR or on-demand revalidation.

This project uses Next.js 16 `proxy.ts` for Clerk middleware. OpenNext's Node.js middleware support is experimental, so validate sign-in and protected routes in the Workers preview and after deployment. OpenNext also warns that Windows support is not guaranteed; use WSL or Linux CI if the local build is unreliable.

Apply the SQL migrations in `supabase/migrations/` to the target Supabase project before directing users to the deployment. For production, also configure the Clerk production instance and allowed application domain, then verify sign-up, sign-in, challenge loading, and protected dashboard routes on the deployed URL.

## Security model

- Clerk authenticates users; Supabase remains the data and private-evidence store.
- Protected pages and API handlers check the authenticated Clerk user and active database profile. Admin privileges come only from the trusted database profile role.
- Supabase requests use Clerk session tokens and RLS. Service-role credentials are server-only.
- New auth accounts receive the `member` role. Profile synchronization never accepts a role from Clerk metadata.
- Submission status and points are server-controlled.
- Sign-in and sign-up use branded Clerk routes with a `/dashboard` fallback. If a Clerk session is already active, the routes offer a sign-out action before switching accounts or creating another account. The legacy `/login` route forwards to `/sign-in` and preserves account-status messages. The profile page reads verified emails and connected sign-in accounts from Clerk; name and username changes are written to Clerk, while bio, location, website, and selected areas of interest are stored in the SrijanSaathi profile. Email and security changes remain in Clerk's Manage account UI.
- Evidence belongs in the private `submission-evidence` Storage bucket.
- A new published challenge is assigned to all active members; future new members also receive published challenges.
- New challenge completion submissions use an HTTPS achievement/completion link hosted on the assigned platform. An administrator reviews the link, and points are awarded only after approval.

## Lab links and completion checks

Administrators can paste a supported HTTPS lab URL when creating a challenge. The app detects the provider and lab identifier, publishes the challenge, and atomically creates assignments for active members. Set the reward points in the creation form, or update them from the challenge list; updates apply to future completions, while the points ledger preserves already-awarded points. It never fetches an arbitrary URL during link parsing.

The creation form also attempts to read public page metadata from the supported provider link and prefill the title and description. Review those values before publishing; if the provider page cannot be read, the form shows that it is using link-derived fallback details. Reward points remain an administrator decision and are never inferred from provider metadata.

Members sign in, open an assigned challenge, complete it on the external platform, then submit that platform's shareable achievement or completion URL. HTTPS links are restricted to the assigned provider's domain. Every link waits for administrator review; approving a valid completion adds the task's points to the member's leaderboard total. A submitted link by itself never awards points.

Administrators should open the submitted URL and confirm that it shows the member and the assigned lab as completed before approving. The app does not scrape platform sessions or treat a matching email as proof. Existing screenshot/PDF submissions and PortSwigger extension submissions remain available for administrator review.

## Legacy PortSwigger browser extension

The Manifest V3 extension remains in `extension/portswigger/` for compatibility with existing claims. New completions should be submitted through the assigned challenge's shareable achievement-link form. Extension reports are never automatically verified; any report already in the review queue still requires administrator approval.

The public leaderboard is calculated from verified entries in the points ledger only.

Provider documentation:

- [Clerk and Next.js](https://clerk.com/docs/nextjs/getting-started/quickstart)
- [Clerk and Supabase integration](https://clerk.com/docs/guides/development/integrations/databases/supabase)
- [Migrate users from Supabase to Clerk](https://clerk.com/docs/guides/development/migrating/supabase)
- [TryHackMe Enterprise & Education API](https://help.tryhackme.com/en/articles/16974211-tryhackme-enterprise-education-api)
- [HTB Enterprise Public API](https://enterprise-help.hackthebox.com/en/articles/13375637-introduction-to-enterprise-public-api)
- [PortSwigger Web Security Academy](https://portswigger.net/web-security)

## Application areas

- Public landing, challenge discovery, and leaderboard.
- Member dashboard, assignments, challenge details, submissions, achievements, accounts, leaderboard, and profile.
- Admin overview, task management, submission review, member management, audit logs, and settings.
