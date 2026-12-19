-- Store comparison on saved lists needs the amount in the catalogue unit (kg, l or piece).
alter table public.shopping_list_items add column quantity_canonical numeric;
