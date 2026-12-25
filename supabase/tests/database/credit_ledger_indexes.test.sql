-- Carta gJQYDyHn: el libro de créditos se consulta por pack y por reserva; sin estos índices
-- get_students_overview hacía un Seq Scan por pack (51 ms con 300 alumnos, 2 ms con índice).
begin;
select plan(2);

select has_index('public', 'credit_ledger', 'credit_ledger_pack_idx', 'pack_id', 'credit_ledger se busca por pack');
select has_index('public', 'credit_ledger', 'credit_ledger_booking_idx', 'booking_id', 'credit_ledger se busca por reserva');

select * from finish();
rollback;
