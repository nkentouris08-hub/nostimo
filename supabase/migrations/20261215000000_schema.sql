-- Nostimo schema. Public catalogue tables are read-only for clients (edge functions write with the service role).
-- Private tables (favorites, ratings, lists, plans) are owner-only through RLS.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  language text not null default 'el' check (language in ('el', 'en')),
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ------------------------------------------------------------- catalogue
create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,                    -- english slug, e.g. "feta_cheese"
  name_el text not null,
  name_en text not null,
  unit text not null check (unit in ('kg', 'l', 'piece')),   -- canonical unit prices are quoted in
  category text not null default 'other' check (category in ('produce','meat_fish','dairy_eggs','bakery','pantry','spices','frozen','drinks','other')),
  grams_per_piece numeric,                     -- for converting "2 onions" into kg when unit is kg
  aliases text[] not null default '{}',        -- extra names (both languages) used for matching AI output
  created_at timestamptz not null default now()
);

create table public.price_snapshots (
  id bigint generated always as identity primary key,
  ingredient_id uuid not null references public.ingredients (id) on delete cascade,
  store text check (store in ('sklavenitis','ab','masoutis','lidl','mymarket','kritikos','galaxias','chalkiadakis','synka','marketin')),
  price numeric(10, 2) not null check (price >= 0),          -- euros per `unit`
  unit text not null check (unit in ('kg', 'l', 'piece')),
  captured_on date not null default current_date,
  source text not null check (source in ('posokanei', 'ai_estimate')),
  products_sampled int,                                      -- how many real products the median came from
  created_at timestamptz not null default now(),
  -- an AI estimate is store-agnostic; a real price always names its store
  constraint store_matches_source check ((source = 'posokanei') = (store is not null))
);
create index price_snapshots_lookup on public.price_snapshots (ingredient_id, source, captured_on desc);

-- Latest price per ingredient per store (real), plus the latest AI estimate (store null).
create view public.latest_prices with (security_invoker = true) as
select distinct on (ingredient_id, coalesce(store, '~estimate'))
  ingredient_id, store, price, unit, captured_on, source
from public.price_snapshots
order by ingredient_id, coalesce(store, '~estimate'), captured_on desc, id desc;

-- --------------------------------------------------------------- recipes
create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  generation_group_id uuid not null,
  source text not null default 'ai' check (source = 'ai'),
  cost_tier text not null check (cost_tier in ('low', 'medium', 'high')),
  lang text not null check (lang in ('el', 'en')),
  title text not null,
  description text not null default '',
  servings int not null check (servings between 1 and 40),
  prep_min int not null default 0,
  cook_min int not null default 0,
  total_cost numeric(10, 2) not null,
  cost_per_person numeric(10, 2) not null,
  kcal int not null,
  protein_g numeric(6, 1) not null,
  carbs_g numeric(6, 1) not null,
  fat_g numeric(6, 1) not null,
  fibre_g numeric(6, 1) not null,
  occasion text,
  cuisine text,
  diets text[] not null default '{}',
  tags text[] not null default '{}',
  image_url text,
  image_prompt text,
  video_id text,
  video_title text,
  video_checked_at timestamptz,
  rating_avg numeric(3, 2),
  rating_count int not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index recipes_group on public.recipes (generation_group_id);
create index recipes_demo on public.recipes (is_demo, created_at desc);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  ingredient_id uuid references public.ingredients (id),
  name text not null,                          -- as written for this recipe, in the recipe's language
  quantity numeric not null,
  unit text not null,                          -- g, ml, pcs, tbsp, tsp, cup, pinch
  quantity_canonical numeric,                  -- quantity in the catalogue unit (kg, l, piece)
  optional boolean not null default false,
  category text not null default 'other',
  est_price numeric(10, 2) not null default 0, -- for `quantity` at the recipe's base servings
  price_source text not null check (price_source in ('posokanei', 'ai_estimate')),
  price_date date,
  position int not null default 0
);
create index recipe_ingredients_recipe on public.recipe_ingredients (recipe_id, position);

create table public.recipe_steps (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  position int not null,
  text text not null,
  image_prompt text,
  image_url text,
  unique (recipe_id, position)
);

-- ------------------------------------------------------------ user data
create table public.ratings (
  user_id uuid not null references auth.users (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create function public.refresh_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare rid uuid := coalesce(new.recipe_id, old.recipe_id);
begin
  update public.recipes r set
    rating_avg = (select avg(stars) from public.ratings where recipe_id = rid),
    rating_count = (select count(*) from public.ratings where recipe_id = rid)
  where r.id = rid;
  return null;
end $$;
create trigger ratings_refresh after insert or update or delete on public.ratings
for each row execute function public.refresh_rating();

create table public.favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create table public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  budget numeric(10, 2),
  total numeric(10, 2) not null default 0,
  store_totals jsonb not null default '{}',
  recipes jsonb not null default '[]',         -- [{recipe_id, title, servings}]
  created_at timestamptz not null default now()
);

create table public.shopping_list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.shopping_lists (id) on delete cascade,
  ingredient_id uuid references public.ingredients (id),
  name text not null,
  quantity numeric not null,
  unit text not null,
  category text not null default 'other',
  est_price numeric(10, 2) not null default 0,
  price_source text not null default 'ai_estimate',
  checked boolean not null default false,
  position int not null default 0
);
create index shopping_list_items_list on public.shopping_list_items (list_id, position);

create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  period text not null check (period in ('weekly', 'monthly')),
  start_date date not null default current_date,
  meals_per_day int not null check (meals_per_day between 1 and 5),
  max_kcal_per_day int not null check (max_kcal_per_day between 800 and 6000),
  budget numeric(10, 2),
  diet text[] not null default '{}',
  exclusions text[] not null default '{}',
  in_mind text,
  lang text not null default 'el',
  title text,
  created_at timestamptz not null default now()
);

create table public.meal_plan_entries (
  id uuid primary key default gen_random_uuid(),
  meal_plan_id uuid not null references public.meal_plans (id) on delete cascade,
  day_index int not null check (day_index >= 0 and day_index < 31),
  meal_slot text not null check (meal_slot in ('breakfast', 'lunch', 'dinner', 'snack', 'snack2')),
  recipe_id uuid not null references public.recipes (id),
  servings int not null default 1,
  unique (meal_plan_id, day_index, meal_slot)
);
create index meal_plan_entries_plan on public.meal_plan_entries (meal_plan_id, day_index);

-- --------------------------------------------------- service-only tables
create table public.ai_requests (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  device_id text,
  ip_hash text,
  kind text not null,
  created_at timestamptz not null default now()
);
create index ai_requests_guest on public.ai_requests (created_at desc, device_id, ip_hash);

create table public.search_cache (
  key text primary key,                        -- sha256 of the normalised filter set + language + mode
  generation_group_id uuid not null,
  filters jsonb not null,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ RLS
alter table public.profiles enable row level security;
alter table public.ingredients enable row level security;
alter table public.price_snapshots enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.recipe_steps enable row level security;
alter table public.ratings enable row level security;
alter table public.favorites enable row level security;
alter table public.shopping_lists enable row level security;
alter table public.shopping_list_items enable row level security;
alter table public.meal_plans enable row level security;
alter table public.meal_plan_entries enable row level security;
alter table public.ai_requests enable row level security;   -- no policies: service role only
alter table public.search_cache enable row level security;  -- no policies: service role only

-- Public read-only catalogue
create policy "read ingredients" on public.ingredients for select to anon, authenticated using (true);
create policy "read prices" on public.price_snapshots for select to anon, authenticated using (true);
create policy "read recipes" on public.recipes for select to anon, authenticated using (true);
create policy "read recipe ingredients" on public.recipe_ingredients for select to anon, authenticated using (true);
create policy "read recipe steps" on public.recipe_steps for select to anon, authenticated using (true);

-- Profiles: own row only
create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Ratings and favourites: own rows only
create policy "own ratings" on public.ratings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own favorites" on public.favorites for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Shopping lists
create policy "own lists" on public.shopping_lists for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own list items" on public.shopping_list_items for all to authenticated
  using (exists (select 1 from public.shopping_lists l where l.id = list_id and l.user_id = auth.uid()))
  with check (exists (select 1 from public.shopping_lists l where l.id = list_id and l.user_id = auth.uid()));

-- Meal plans (entries are written by the plan edge function on the user's behalf, or by the owner)
create policy "own plans" on public.meal_plans for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own plan entries" on public.meal_plan_entries for all to authenticated
  using (exists (select 1 from public.meal_plans p where p.id = meal_plan_id and p.user_id = auth.uid()))
  with check (exists (select 1 from public.meal_plans p where p.id = meal_plan_id and p.user_id = auth.uid()));

-- Anonymous visitors get nothing on private tables: no policy targets the anon role there.
revoke all on public.ai_requests, public.search_cache from anon, authenticated;

-- ------------------------------------------------------------- storage
insert into storage.buckets (id, name, public) values ('recipe-images', 'recipe-images', true)
on conflict (id) do nothing;
create policy "public read recipe images" on storage.objects for select to anon, authenticated
  using (bucket_id = 'recipe-images');
-- Uploads happen only from edge functions with the service role, so no insert policy.
