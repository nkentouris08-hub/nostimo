# Nostimo

Bilingual (Greek + English) AI recipe and budget app. A search takes a budget in euros, an
occasion and a number of people and returns three recipes (budget, mid, treat) priced with real
Greek supermarket data from the PosoKanei archive where possible, AI estimates otherwise.
A DET (AUEB) class project. Live at https://nostimo-ten.vercel.app (Vercel deploys every push to `main`).

## Stack

- Vite + React + TypeScript + Tailwind v4 + shadcn/ui, i18next (el default, en), PWA
- Supabase project `nostimo` (`wnbewhdvasxyfrudajos`, eu-central-1): Postgres + RLS, auth, storage, edge functions
- Gemini (recipes), YouTube Data API (videos), Cloudflare Workers AI FLUX (step and hero images)
- Site imagery in `public/img/` was made once with Kie.ai on Nikolas's machine. Visitors never trigger Kie.

## Run locally

```
npm install
npm run dev            # http://localhost:5173
node scripts/check-i18n.mjs
```

`.env.local` holds the public Supabase URL and publishable key (see `.env.example`).

## Status

| Phase | What | State |
|---|---|---|
| 0 | Scaffold, schema, RLS, auth | done (RLS test 32/32) |
| 1 | Ingredient catalogue + PosoKanei prices | done (173 ingredients, 1,061 real prices) |
| 2 | AI generation, images, video | done |
| 3 | Landing, search | done |
| 4 | Recipe page, cook mode | done |
| 5 | Shopping list | done (e2e: `scripts/e2e-list.mjs` against `vite preview`) |
| 6 | Cook with what you have | done |
| 7 | Favourites, profile, planner | done (e2e: `scripts/e2e-plan.mjs`) |

## Before going live (pre-deployment checklist)

- [x] **Gemini billing** (paid tier with a spend cap, 2026-12-19). Turn on billing for the Gemini API key with a spending cap (about €5) in
      Google AI Studio. The free tier must not serve users in the EU/UK/Switzerland. Remind Nikolas. Steps: AI Studio → set up billing on the key's project (prepay min $5) → Spend → Monthly spend cap.
- [x] Google OAuth: Branding links + Publish app (2026-12-19)
- [x] Privacy page in the app (`/privacy`; set `CONTACT_EMAIL` in `src/config.ts` to show a contact line)
- [x] Supabase auth `site_url` and redirect URLs set to https://nostimo-ten.vercel.app (2026-12-19)
- [x] PWA icons (`scripts/make-icons.mjs`)
- [x] Delete the `health` edge function (anyone could spend Gemini quota through it)
- [x] Clear test rows from `ai_requests`; keep the 12 demo recipes
- [x] RLS test (32/32), i18n check, build, screenshots on mobile and desktop (2026-12-19; rerun after changes)

## Gotchas

- `supabase config push` overwrites dashboard auth settings. Google is enabled in the dashboard,
  not in `config.jsonc`: add it there before pushing, or the push turns it off.
- PostgREST returns at most 1000 rows: page catalogue loads with `.range()`.
- Cloudflare FLUX schnell accepts no width/height and always returns a square image.
