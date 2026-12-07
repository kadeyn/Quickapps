# Working in this repo

PostLook runs on organized files and structured data. These files are the source of truth, not chat history.

## Where things live

| Path | What it holds |
|---|---|
| `docs/product.md` | Identity, audience, guiding principle. Read first. |
| `docs/decisions.md` | Dated decision log. Add a row for every product or tech decision. |
| `docs/roadmap.md` | What is in v1, what is next, what is parked. |
| `docs/guidelines.md` | Community rules shown to users. |
| `docs/setup.md` | How to run, deploy and connect Supabase. |
| `data/schema.md` | Data dictionary: every table, column and rule, in plain words. |
| `data/*.json` | Structured content the app reads (audiences, challenge, sample posts). |
| `supabase/migrations/` | Numbered SQL files. Never edit an applied one; add a new file. |
| `src/` | The web app (Vite, plain JavaScript, Supabase JS). |

## Rules

- Change the schema only through a new numbered migration, and update `data/schema.md` in the same commit.
- Product copy that could change (audiences, challenge, samples) lives in `data/*.json`, not hard-coded in `src/`.
- Judge every change by the house rule: minimize the technology, optimize the opportunity, strategize within both.
- Never commit keys other than the Supabase anon key. `.env` stays out of git.
