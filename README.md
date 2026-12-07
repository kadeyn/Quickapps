# PostLook

A scrolling feed of small AI-built apps that crush real bottlenecks for parents, teachers and people in any job.
**Find the gap. Find the bottleneck. Crush it.**

- Product and identity: [docs/product.md](docs/product.md)
- Decisions: [docs/decisions.md](docs/decisions.md)
- Roadmap: [docs/roadmap.md](docs/roadmap.md)
- Data model: [data/schema.md](data/schema.md)
- Setup, Supabase and hosting: [docs/setup.md](docs/setup.md)

## Folder map
```
docs/                 product, decisions, roadmap, guidelines, setup
data/                 schema dictionary + JSON content the app reads
supabase/migrations/  numbered SQL, applied in order
src/                  the web app (main.js renders, api.js talks to Supabase)
public/               static files (favicon)
.github/workflows/    deploy to GitHub Pages
```

## Stack
Vite + plain JavaScript + Supabase. Free to host on GitHub Pages.
House rule: minimize the technology, optimize the opportunity, strategize within both.
