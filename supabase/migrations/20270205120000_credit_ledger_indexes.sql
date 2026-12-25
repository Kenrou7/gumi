-- Carta gJQYDyHn (diagnóstico de performance): con 300 alumnos y 5.700 movimientos de créditos,
-- get_students_overview tardaba ~55 ms porque cada pack sumaba su saldo con un Seq Scan de
-- credit_ledger (sin índice por pack_id). Lo mismo pasa al buscar los movimientos de una reserva
-- (booking_id) y al borrar una reserva, que revisa la clave foránea.
create index credit_ledger_pack_idx on public.credit_ledger (pack_id);
create index credit_ledger_booking_idx on public.credit_ledger (booking_id) where booking_id is not null;
