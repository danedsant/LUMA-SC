-- V-12: la relación de egresos 2026 usa categorías más finas que las cuatro iniciales.
alter table public.egresos drop constraint egresos_tipo_check;

alter table public.egresos
  add constraint egresos_tipo_check check (
    tipo in (
      'fijo',
      'variable',
      'nomina',
      'servicio',
      'compra',
      'gasto',
      'mantenimiento',
      'interno',
      'comision',
      'provision',
      'otro'
    )
  );
