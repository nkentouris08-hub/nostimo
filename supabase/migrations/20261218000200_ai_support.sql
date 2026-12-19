-- Lazy step/hero images: a claim timestamp stops two visitors generating the same picture at once.
alter table public.recipe_steps add column if not exists image_claimed_at timestamptz;
alter table public.recipe_steps add column if not exists image_failed boolean not null default false;
alter table public.recipes add column if not exists image_claimed_at timestamptz;
-- Filters the recipe was generated for (used by "cook with what you have" and the planner).
alter table public.recipes add column if not exists filters jsonb not null default '{}';
create index if not exists ai_requests_user on public.ai_requests (user_id, created_at desc);
