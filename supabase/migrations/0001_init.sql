-- PostLook v1 schema. Apply once in Supabase: SQL Editor > paste > Run.
-- Documented in data/schema.md. Change only through a new numbered file.

create type public.audience as enum ('parents', 'teachers', 'field');

-- Profiles: one row per signed-in person
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  handle text unique not null check (handle ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  hue smallint not null default 230 check (hue between 0 and 359),
  is_adult boolean not null default false,
  created_at timestamptz not null default now()
);

-- Apps: one post per app
create table public.apps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  title text not null check (char_length(title) between 1 and 40),
  url text not null check (url ~ '^https://'),
  description text not null default '' check (char_length(description) <= 160),
  audience public.audience not null,
  field text check (char_length(field) <= 30),
  bottleneck text not null check (char_length(bottleneck) between 3 and 120),
  prompts int not null check (prompts between 1 and 999),
  minutes int not null check (minutes between 1 and 9999),
  model text check (char_length(model) <= 20),
  tags text[] not null default '{}' check (cardinality(tags) <= 5),
  is_challenge boolean not null default false,
  hue smallint not null default 230,
  created_at timestamptz not null default now()
);
create unique index apps_url_unique on public.apps (lower(url));  -- exact-repost check
create index apps_created on public.apps (created_at desc);

create table public.likes (
  app_id uuid references public.apps on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (app_id, user_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 280),
  created_at timestamptz not null default now()
);
create index comments_app on public.comments (app_id, created_at);

create table public.bottlenecks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(body) between 3 and 120),
  audience public.audience,
  created_at timestamptz not null default now()
);

create table public.bottleneck_votes (
  bottleneck_id uuid references public.bottlenecks on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  primary key (bottleneck_id, user_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  reason text not null check (char_length(reason) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (app_id, user_id)
);

-- Feed view with counts
create view public.app_feed with (security_invoker = true) as
select a.*, p.handle, p.display_name, p.hue as author_hue,
  (select count(*) from public.likes l where l.app_id = a.id)::int as like_count,
  (select count(*) from public.comments c where c.app_id = a.id)::int as comment_count
from public.apps a join public.profiles p on p.id = a.user_id;

create view public.bottleneck_board with (security_invoker = true) as
select b.*, (select count(*) from public.bottleneck_votes v where v.bottleneck_id = b.id)::int as votes
from public.bottlenecks b;

-- Row-level security: everyone reads, people write only their own rows
alter table public.profiles enable row level security;
alter table public.apps enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.bottlenecks enable row level security;
alter table public.bottleneck_votes enable row level security;
alter table public.reports enable row level security;

create policy "read profiles" on public.profiles for select using (true);
create policy "insert own profile" on public.profiles for insert with check (auth.uid() = id and is_adult);
create policy "update own profile" on public.profiles for update using (auth.uid() = id) with check (is_adult);

create policy "read apps" on public.apps for select using (true);
create policy "post own apps" on public.apps for insert with check (auth.uid() = user_id);
create policy "edit own apps" on public.apps for update using (auth.uid() = user_id);
create policy "delete own apps" on public.apps for delete using (auth.uid() = user_id);

create policy "read likes" on public.likes for select using (true);
create policy "like" on public.likes for insert with check (auth.uid() = user_id);
create policy "unlike" on public.likes for delete using (auth.uid() = user_id);

create policy "read comments" on public.comments for select using (true);
create policy "comment" on public.comments for insert with check (auth.uid() = user_id);
create policy "delete own comment" on public.comments for delete using (auth.uid() = user_id);

create policy "read bottlenecks" on public.bottlenecks for select using (true);
create policy "post bottleneck" on public.bottlenecks for insert with check (auth.uid() = user_id);
create policy "delete own bottleneck" on public.bottlenecks for delete using (auth.uid() = user_id);

create policy "read votes" on public.bottleneck_votes for select using (true);
create policy "vote" on public.bottleneck_votes for insert with check (auth.uid() = user_id);
create policy "unvote" on public.bottleneck_votes for delete using (auth.uid() = user_id);

-- Reports are private: people file them, only the owner reads them in the dashboard
create policy "file report" on public.reports for insert with check (auth.uid() = user_id);
