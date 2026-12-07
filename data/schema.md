# Data dictionary

Source: `supabase/migrations/`. Update this file in the same commit as any migration.

| Table | One row is | Key columns | Who can write |
|---|---|---|---|
| `profiles` | a signed-in person | `handle` (a-z, 0-9, _), `display_name`, `hue` (avatar colour), `is_adult` (must be true) | that person |
| `apps` | one posted app | `title`, `url` (https, unique: blocks exact reposts), `description`, `audience` (parents / teachers / field), `field` (e.g. nurses), `bottleneck`, `prompts`, `minutes`, `model`, `tags` (up to 5), `is_challenge` | the author |
| `likes` | one person liking one app | `app_id`, `user_id` | that person |
| `comments` | one comment | `app_id`, `body` (up to 280) | the author |
| `bottlenecks` | a problem someone wants solved | `body`, `audience` | the author |
| `bottleneck_votes` | one "me too" | `bottleneck_id`, `user_id` | that person |
| `reports` | a report on a post | `app_id`, `reason` | the reporter; only the owner reads them (Supabase dashboard) |

## Views
- `app_feed`: apps with author handle/name and `like_count`, `comment_count`.
- `bottleneck_board`: bottlenecks with `votes`.

## Derived in the app
- **Quick score** = prompts x minutes. 20 or less earns the "Quick build" badge.
- **For you** ranking = (likes + 4 x comments) / (hours + 2)^1.2, plus a small boost for quick builds.
- **Notifications** = likes and comments on your apps since you last opened the bell.

## Structured content (`data/*.json`)
- `audiences.json`: filter labels.
- `challenge.json`: this week's challenge.
- `samples.json`: sample posts and bottlenecks shown only when the database has no posts yet, or when Supabase isn't connected (demo mode).
