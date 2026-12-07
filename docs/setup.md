# Setup

## 1. Run it on your computer
```
npm install
npm run dev
```
Without a `.env` file the app runs in **demo mode**: sample posts, and anything you post stays in your browser.

## 2. Connect Supabase (the "Quick Apps" project)
1. In Supabase, open the project, then **SQL Editor > New query**. Paste all of `supabase/migrations/0001_init.sql` and press **Run**.
2. **Authentication > URL Configuration**: set **Site URL** to the live site address (step 3) and add `http://localhost:5173` under **Redirect URLs**.
3. **Project Settings > API**: copy the **Project URL** and the **anon public** key.
4. Local: copy `.env.example` to `.env` and paste both values.
5. Live site: GitHub repo **Settings > Secrets and variables > Actions > Variables**. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Then re-run the **Deploy to GitHub Pages** workflow.

Optional: rename the Supabase project to PostLook under **Project Settings > General**. Nothing in the code depends on the name.

## 3. Hosting
One-time: repo **Settings > Pages > Build and deployment > Source: GitHub Actions**.
Optional rename: repo **Settings > General > Repository name** to `postlook` (old links redirect).

GitHub Pages, free. Every push to `main` builds and deploys through `.github/workflows/deploy.yml`.
Live address: `https://kadeyn.github.io/<repo name>/`.

## 4. Custom domain (later)
When a domain is bought (postlook.app or similar), add it under repo **Settings > Pages > Custom domain**, then update the Supabase Site URL.

## Moderation
Reports land in the `reports` table. Read them in Supabase **Table Editor > reports**. Delete a bad post in **Table Editor > apps**.
