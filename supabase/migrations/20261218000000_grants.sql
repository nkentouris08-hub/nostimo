-- New Supabase projects don't grant table privileges to the API roles by default.
-- Grants say which role may touch a table at all; RLS policies (first migration) still decide which rows.

-- Public catalogue: read-only for everyone
grant select on public.ingredients, public.price_snapshots, public.latest_prices,
  public.recipes, public.recipe_ingredients, public.recipe_steps
  to anon, authenticated;

-- Private user data: logged-in users only, rows limited by RLS
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.ratings, public.favorites,
  public.shopping_lists, public.shopping_list_items,
  public.meal_plans, public.meal_plan_entries
  to authenticated;

-- Edge functions use the service role for everything
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
