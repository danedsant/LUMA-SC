-- 0024 · Módulo de mensajes y notas (RF-53/RF-54):
--        observación general del periodo y políticas de notas por apartamento.

-- RF-54: observación general del periodo (visible en el recibo/estado de cuenta).
alter table public.periodos
  add column if not exists observacion text;

-- RF-53: el CONTADOR puede consultar las notas en solo lectura.
create policy notas_apto_contador_select on public.notas_apto
  for select to authenticated using (public.is_contador());

-- RF-53: el VECINO puede enviar mensajes a la junta en su propio apartamento.
-- Las notas del vecino siempre son internas (visible_vecino = false).
create policy notas_apto_vecino_insert on public.notas_apto
  for insert to authenticated
  with check (
    apto_id = public.current_apto_id()
    and autor_id = auth.uid()
    and visible_vecino = false
  );
