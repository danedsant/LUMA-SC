-- V-11: la base 2026 trae egresos sin fecha (filas "Tasa PROM").
-- Se conserva null para no inventar una fecha contable.
alter table public.egresos alter column fecha drop not null;
