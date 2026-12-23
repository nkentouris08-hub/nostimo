-- Sign-up fills profiles.display_name with the email's local part when no name is given, so a public review
-- could show part of someone's email address. Only show a name the person chose (not equal to that local part);
-- otherwise the app shows "Anonymous". Same signature and grants as before.
create or replace function public.recipe_reviews(rid uuid, lim int default 20)
returns table (stars int, review text, created_at timestamptz, name text)
language sql stable security definer set search_path = public as $$
  select r.stars, r.review, r.created_at,
         case
           when p.display_name is null or trim(p.display_name) = '' then null
           when lower(trim(p.display_name)) = lower(split_part(u.email, '@', 1)) then null
           when p.display_name like '%@%' then null
           else nullif(split_part(trim(p.display_name), ' ', 1), '')
         end as name
  from ratings r
  left join profiles p on p.id = r.user_id
  left join auth.users u on u.id = r.user_id
  where r.recipe_id = rid and r.review is not null and length(trim(r.review)) > 0
  order by r.created_at desc
  limit least(greatest(lim, 1), 50);
$$;
revoke all on function public.recipe_reviews(uuid, int) from public;
grant execute on function public.recipe_reviews(uuid, int) to anon, authenticated;
