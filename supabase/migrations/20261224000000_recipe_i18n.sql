-- Additive only: new columns with safe defaults and one read-only function. Nothing existing changes.

-- 1. Translations of a recipe into the other app language, made on first view and kept:
-- { "en": { "title", "description", "tags": [], "ingredients": { "<line id>": "name" }, "steps": { "<step id>": "text" } } }
alter table public.recipes add column if not exists i18n jsonb not null default '{}'::jsonb;

-- 2. A short written review next to the star rating. Still one row per user and recipe.
alter table public.ratings add column if not exists review text;
alter table public.ratings add constraint ratings_review_length check (review is null or char_length(review) <= 600);

-- Reviews are public, but only stars, text, date and the reviewer's first name: never user ids.
-- Ratings themselves stay own-rows-only under RLS; this function is the one public window onto them.
create or replace function public.recipe_reviews(rid uuid, lim int default 20)
returns table (stars int, review text, created_at timestamptz, name text)
language sql stable security definer set search_path = public as $$
  select r.stars, r.review, r.created_at,
         nullif(split_part(trim(coalesce(p.display_name, '')), ' ', 1), '') as name
  from ratings r
  left join profiles p on p.id = r.user_id
  where r.recipe_id = rid and r.review is not null and length(trim(r.review)) > 0
  order by r.created_at desc
  limit least(greatest(lim, 1), 50);
$$;
revoke all on function public.recipe_reviews(uuid, int) from public;
grant execute on function public.recipe_reviews(uuid, int) to anon, authenticated;
