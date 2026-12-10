#!/usr/bin/env bash
# Prueba de concurrencia de book_session contra la base local (supabase start).
# pgTAP corre todo en una transacción y no puede simular conexiones simultáneas, por eso
# vive acá. Crea datos propios y los borra al final.
set -euo pipefail

DB_CONTAINER="${DB_CONTAINER:-supabase_db_gumi}"
BIZ=00000000-0000-4000-8000-000000000001
INSTR=00000000-0000-4000-8000-000000000011
TEACHER=00000000-0000-4000-8000-0000000000a1
ANA=00000000-0000-4000-8000-0000000000b1
BETO=00000000-0000-4000-8000-0000000000b2
SESSION=00000000-0000-4000-8000-0000000000c1
ROUNDS=15
TMP_DIR="$(mktemp -d)"

sql() { docker exec -i "$DB_CONTAINER" psql -U postgres -v ON_ERROR_STOP=1 -qtA -c "$1"; }

# $1 = id del usuario. Reserva como ese usuario; el resultado (ok o el error) va a stdout.
book_as() {
  docker exec -i "$DB_CONTAINER" psql -U postgres -qtA 2>&1 <<SQL | tr '\n' ' '
begin;
select set_config('request.jwt.claims', '{"sub":"$1","role":"authenticated"}', true);
set local role authenticated;
select 'booked' from public.book_session('$SESSION');
commit;
SQL
  echo
}

clear_session() {
  sql "delete from public.credit_ledger where booking_id in (select id from public.booking where session_id = '$SESSION')"
  sql "delete from public.class_session where id = '$SESSION'"
}

cleanup() {
  clear_session || true
  sql "delete from public.credit_ledger where note = 'concurrency-test'" || true
  sql "delete from public.credit_pack where id = '$PACK'" || true
  rm -rf "$TMP_DIR"
}

fail() { echo "FALLÓ: $1"; exit 1; }

# Ana con 100 créditos de prueba; Beto sin créditos (su reserva queda pendiente pero ocupa lugar).
PACK=$(sql "insert into public.credit_pack (business_id, user_id, quantity, expires_at, created_by)
  values ('$BIZ', '$ANA', 100, now() + interval '30 days', '$TEACHER') returning id" | head -1)
trap cleanup EXIT
sql "insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, note)
  values ('$BIZ', '$ANA', '$PACK', 100, 'pack_load', 'concurrency-test')"

for i in $(seq 1 "$ROUNDS"); do
  clear_session
  sql "insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity)
    values ('$SESSION', '$BIZ', '$INSTR', 'Concurrencia', now() + interval '3 days', now() + interval '3 days 1 hour', 1)"

  # 1) dos alumnos distintos por el último lugar
  book_as "$ANA" > "$TMP_DIR/a" &
  book_as "$BETO" > "$TMP_DIR/b" &
  wait
  live=$(sql "select count(*) from public.booking where session_id = '$SESSION' and status <> 'cancelled'")
  [ "$live" = "1" ] || fail "ronda $i: $live reservas vivas en una clase de cupo 1"

  # 2) mismo alumno con doble clic en una clase con lugar de sobra
  clear_session
  sql "insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity)
    values ('$SESSION', '$BIZ', '$INSTR', 'Concurrencia', now() + interval '3 days', now() + interval '3 days 1 hour', 5)"
  book_as "$ANA" > "$TMP_DIR/a" &
  book_as "$ANA" > "$TMP_DIR/b" &
  wait
  mine=$(sql "select count(*) from public.booking where session_id = '$SESSION' and user_id = '$ANA' and status <> 'cancelled'")
  debits=$(sql "select count(*) from public.credit_ledger where reason = 'booking' and booking_id in (select id from public.booking where session_id = '$SESSION')")
  [ "$mine" = "1" ] || fail "ronda $i: $mine reservas del mismo alumno"
  [ "$debits" = "1" ] || fail "ronda $i: $debits descuentos de crédito por una sola reserva"
done
echo "OK: $ROUNDS rondas sin sobrecupo ni doble descuento"
