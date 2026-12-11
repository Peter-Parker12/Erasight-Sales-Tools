# Erasight Sales Tools

Internal tool for the sales team (B2C). Admins manage products, documents and scenarios.
Sales agents search content and manage their own leads. Products are the Twenty `courses`
object, and leads sync to Twenty `leads`.

## Setup

```bash
npm install
cp .env.example .env      # fill in Twenty URL/key and the seed accounts
npx prisma db push        # creates prisma/dev.db
npm run db:seed           # creates the admin and agent accounts from .env
npm run dev               # http://localhost:3000
```

## Verify the Twenty integration first

`lib/twenty.ts` uses Twenty's REST conventions. Check these once against your instance:

1. `GET {TWENTY_BASE_URL}/rest/courses?limit=200` returns `{ data: { courses: [...] } }`.
   Run **Sync from Twenty** on the Courses page, or `npm run sync:courses`.
2. `GET /rest/leads?filter=phones.primaryPhoneNumber[eq]:"338363418"` works (duplicate check).
3. `POST /rest/leads` returns `{ data: { createLead: { id } } }`.

If any of these differ, the fix is local to `lib/twenty.ts`.

## Field mapping (leads)

| Tool field | Twenty field | Type |
|---|---|---|
| name | `name` | text |
| email | `emails.primaryEmail` | email |
| phone | `phones.primaryPhoneNumber` (national, no leading 0) + `primaryPhoneCountryCode` = `VN`, `primaryPhoneCallingCode` = `+84` | phone |
| source | `source` | select |
| channel | `channel` | select |
| lead type | `leadType` | select |
| course | `courseList` | array of course names |

Select values are stored exactly as Twenty defines them. Readable labels live in
`lib/crm-labels.ts`. Only the right-hand side is a placeholder to fill in.

## Roles

- **ADMIN:** products (courses) sync, document upload and delete, scenario create/edit/delete, all leads,
  **Settings** (Twenty URL and API key), and **Users** (add users, change roles, activate/deactivate, reset passwords).
- **AGENT:** search, read products/documents/scenarios, create and edit their own leads, push them to Twenty.

Set `APP_SECRET` in `.env` before saving the Twenty API key in Settings. The key is encrypted with it.
Admins can change the Twenty settings in the tool, so `.env` is only needed for the first run.

## Known limits (v1)

- Search is substring match on SQLite. Vietnamese diacritics and accent-insensitive search need a
  later upgrade (Postgres full-text or a search index).
- PPTX files are stored and downloadable but not text-searchable.
- Users can't be deleted, only deactivated. Use `npm run db:seed` for the first accounts.
- Leads are created in this tool only. Existing Twenty leads are not imported yet.
- Only Twenty pull for courses. Changes made in Twenty to leads are not pulled back.

## Deploying on the VPS

- Run with Docker: `docker compose up -d --build`. The app listens on `127.0.0.1:7472` (container port 3000), so it is not reachable from the internet directly.
- Create the first accounts: `docker compose exec app npx tsx prisma/seed.ts`.
- Public address: `https://sales.erasight.net`. Cloudflare Tunnel ingress for it:

  ```yaml
  - hostname: sales.erasight.net
    service: http://localhost:7472
  ```
- The shared Garage network must exist first: start Erasight-Taskboard's stack once.
- Files go to the shared Garage storage service, which runs as a Docker service in Erasight-Taskboard. Get the `S3_*` values with `Erasight-Taskboard/deploy/provision-app.sh sales-tools` and put them in `.env`. See `Erasight-Taskboard/docs/STORAGE.md`.
- Cron example for course sync: `0 * * * * cd /srv/erasight-sales-tools && npm run sync:courses`.
