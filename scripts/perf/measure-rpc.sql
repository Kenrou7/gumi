-- Tiempo de cada RPC como la llama la app, sobre el seed de carga (scripts/perf/seed-load.sql).
--   supabase db query -f scripts/perf/measure-rpc.sql
-- El resultado sale como el mensaje de un error a propósito: la CLI no acepta varios statements
-- y así además se deshace todo lo que las llamadas escriban. Cada RPC corre 5 veces; se informa el
-- mínimo (caliente) y el máximo en milisegundos.
do $m$
declare
  biz text := uuid_generate_v5(uuid_nil(), 'perf-biz-1')::text;
  owner_id text := uuid_generate_v5(uuid_nil(), 'perf-user-1')::text;
  student_id text := uuid_generate_v5(uuid_nil(), 'perf-user-201')::text;
  week_ids text := format($q$(select array_agg(id) from public.class_session where business_id = '%s'
    and starts_at >= date_trunc('week', now()) and starts_at < date_trunc('week', now()) + interval '7 days')$q$, biz);
  month_ids text := format($q$(select array_agg(id) from public.class_session where business_id = '%s'
    and starts_at >= date_trunc('month', now()) and starts_at < date_trunc('month', now()) + interval '1 month')$q$, biz);
  cases text[][] := array[
    ['Explorar: list_public_businesses (20)', 'student', 'public.list_public_businesses(null, 20, 0)'],
    ['Explorar: busqueda "perf 1"', 'student', $q$public.list_public_businesses('perf 1', 20, 0)$q$],
    ['Explorar: pagina 3 de 50', 'student', 'public.list_public_businesses(null, 50, 100)'],
    ['Comercio: get_public_schedule (14 dias)', 'student', $q$public.get_public_schedule('perf-1')$q$],
    ['Mis turnos: get_my_bookings', 'student', $q$public.get_my_bookings('perf-1')$q$],
    ['Mis comercios: get_my_businesses', 'student', 'public.get_my_businesses()'],
    ['Creditos: get_my_credits', 'student', $q$public.get_my_credits('perf-1')$q$],
    ['Avisos: get_unread_notification_count', 'student', 'public.get_unread_notification_count()'],
    ['Alumnos: get_students_overview (300)', 'owner', format($q$public.get_students_overview('%s')$q$, biz)],
    ['Historial: get_session_history', 'owner', format($q$public.get_session_history('%s')$q$, biz)],
    ['Solicitudes: get_pending_requests', 'owner', format($q$public.get_pending_requests('%s')$q$, biz)],
    ['Agenda semana: get_sessions_attendees', 'owner', format('public.get_sessions_attendees(%L, %s)', biz, week_ids)],
    ['Agenda mes: get_sessions_attendees', 'owner', format('public.get_sessions_attendees(%L, %s)', biz, month_ids)]
  ];
  out text := '';
  i int;
  k int;
  t0 timestamptz;
  ms numeric;
  lo numeric;
  hi numeric;
begin
  for i in 1 .. array_length(cases, 1) loop
    lo := null; hi := 0;
    for k in 1 .. 5 loop
      perform set_config('request.jwt.claims',
        json_build_object('sub', case cases[i][2] when 'owner' then owner_id else student_id end,
                          'role', 'authenticated')::text, true);
      t0 := clock_timestamp();
      execute 'select count(*) from ' || cases[i][3];
      ms := extract(epoch from clock_timestamp() - t0) * 1000;
      lo := least(coalesce(lo, ms), ms);
      hi := greatest(hi, ms);
    end loop;
    out := out || format(E'\n%-45s min %s ms   max %s ms', cases[i][1],
                         lpad(round(lo, 2)::text, 8), lpad(round(hi, 2)::text, 8));
  end loop;
  raise exception E'RESULTADO%', out;
end $m$;
