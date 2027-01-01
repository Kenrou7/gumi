# Gumi: app de gestión de turnos

## Contexto
App nueva (carpeta `app-turnos` vacía) para que un comercio (profe/dueño) gestione turnos de clases y sus clientes reserven.
Prioridades: local + web primero; Android/iOS después. Costo de infra ~0 (serverless). Desarrollo autónomo con kanbot (cards que se mergean solas a main). Competidor de referencia: Kumaly ($34.900 hasta 500 clientes; $44.900 hasta 3.000), hay que ofrecer algo mejor.

## Stack
- **Frontend**: Expo (React Native + Expo Router + react-native-web), TypeScript strict. Un código para web, Android e iOS.
- **Backend**: Supabase (Postgres + Auth + RLS + Edge Functions + pg_cron). Local con `supabase start`.
- **Hosting web**: Cloudflare Pages.
- **Login**: Google + email con código de 6 dígitos (OTP), sin contraseña; Apple al salir iOS. Mails vía Resend (SMTP).
- **Pagos**: Mercado Pago (suscripción del comercio + Checkout Pro para packs de clases de los alumnos).
- **Notificaciones**: email + web push de base; WhatsApp Cloud API (Meta) en Deluxe.
- **Mascota**: SVG por capas en v1, Rive después.
- **Calidad**: ESLint + Prettier + typecheck + tests (Vitest/Jest) + Playwright smoke; CI en GitHub Actions obligatorio para el automerge.
- **Skills**: `frontend-design` (anthropics/skills); `trailofbits/skills` + `/security-review`.

## Modelo de datos (multi-tenant y multi-profe desde el día 1)
business, instructor, class_template (día/hora/cupo), class_session, booking (pending/confirmed/cancelled/attended/no_show), waitlist_entry (con `offer_expires_at`), credit_pack (cantidad, vence), credit_ledger (movimientos, incluye ajustes manuales del profe), membership, plan, subscription, price (editable), promo_code, referral, xp_event, pet_item/user_item, daily_chest_claim, announcement.
Reserva, cancelación y promoción de lista de espera = funciones RPC transaccionales en Postgres.

## Reglas de negocio
- **Reserva**: si tiene créditos, reservar descuenta 1 y queda confirmada. Sin créditos (primera vez o se quedó sin), la reserva queda pendiente, ocupa el lugar y le llega al profe; el profe carga un pack (cantidad + vencimiento, default 30 días). Si no responde, el lugar se libera 2h antes. **Un comercio solo abre reservas con al menos un precio activo (clase suelta o pack) y alias/CBU cargado** (`business_booking_ready`): si no, no sale en Explorar, su página dice "Este comercio todavía no abrió las reservas" sin mostrar clases, y la base rechaza la reserva sin créditos (`business_not_ready`). Quien ya tiene créditos ahí sigue viendo las clases y reservando con ellos aunque el comercio deje de estar listo; las reservas pendientes que ya existían no se tocan.
- **Reserva con pago por transferencia** (comercios con precios cargados): el alumno suma una o varias clases, ve el total (combinación más barata de clase suelta y packs; se ofrece el pack más grande por la diferencia; los créditos que ya tiene se usan primero, en las clases más cercanas) y paga por transferencia al alias del profe, avisando por WhatsApp. Las reservas quedan pendientes con el lugar guardado en un pedido de pago (`payment_request`) cuyo monto queda fijo aunque cambien los precios. El profe confirma el pago en Solicitudes: se cargan los créditos comprados (cada pack con su vencimiento; la clase suelta dura 30 días) y se confirman las reservas, todo en una transacción; "Rechazar" libera los lugares. La regla de liberar 2 h antes sigue valiendo (un pedido de reservas sin reservas pendientes deja de estar abierto). **Comprar sin reservar:** con precios cargados, el alumno ve "Comprar" junto a "Tus créditos" (página del comercio y Mis comercios; no en comercios propios) y puede pagar un pack o una clase suelta cuando quiera, aunque le queden créditos. Es el mismo pedido de pago pero sin reservas (`payment_request.purchase_only`, RPC `create_credit_purchase`): el profe lo confirma en Solicitudes y se cargan los créditos con su vencimiento contado desde la confirmación; "Rechazar" lo cierra sin tocar nada. Ese pedido no se cierra por la regla de 2 h (no tiene reservas) y mientras está pendiente el alumno lo ve ("Compra pendiente de confirmar") y no puede armar otro. El cobro dentro de la app (Mercado Pago) es la Fase 5. **Registro de pagos (yQ8Mnscb):** los pedidos no se borran (sin `cascade`: un comercio con pagos se archiva/pausa, salir del comercio no los toca; al eliminar la cuenta del alumno quedan con el id seudónimo) y cada alta o cambio de estado queda en `payment_event` (solo se agrega; devoluciones y contracargos también, y reflejan el estado del pago). `payment` es lo que Gumi le cobra a los comercios (ids de Mercado Pago, precio de lista, descuentos de código y anual, monto final, ARS, `retain_until` = 31/12 del año del pago + 10 años, sin datos de comprador ni fiscales; todavía lo escribe solo el servidor). Los packs se versionan en `price_option_version` (`valid_from`/`valid_to`, la vigente es `valid_to is null`) y cada pedido guarda en `lines[].version_id` la versión exacta que compró. Lo que el alumno le paga al comercio lo guarda Gumi mientras el comercio esté activo; no se guardan datos de alumnos 10 años.
- **Config "Validar cada reserva"** (`business.requires_validation`, para lugares con secretaría): toda reserva, aun con créditos, queda pendiente sin descontar (`book_session` y `create_payment_request`); el profe la confirma en Solicitudes (`validate_booking`, descuenta ahí el crédito) o la rechaza. Con crédito y a menos de 2 h se rechaza (`validation_too_late`). Si el comercio deja de estar listo, `business_not_ready` también frena estas pendientes.
- **Ajustes manuales**: el profe puede sumar/restar créditos y anotar a alguien por encima del cupo; todo queda en el ledger.
- **Lista de espera con margen**: al liberarse un lugar se ofrece al primero con ventana para confirmar (default 15 min, configurable); si no confirma pasa al siguiente. Si faltan menos de 30 min para la clase, se avisa a todos y el primero que confirma se lo queda. El crédito se descuenta recién al confirmar.
- **Cancelación**: gratis = on/off con 24h; pago = ventana configurable. Cancelación tardía pierde el crédito. **Deshacer**: durante 15 minutos después de reservar (`app_setting.booking_undo_minutes`, en la base) el alumno cancela gratis y recupera el crédito aunque esté fuera de la ventana o el comercio no permita cancelar; solo exige que la clase no haya empezado. Va por `cancel_booking`, sin aprobación; el profe lo ve como cualquier cancelación.

## Planes
| | Gratis | Intermedio $34.900/mes | Alto $44.900/mes |
|---|---|---|---|
| Clientes activos | hasta 30 | hasta 500 | ilimitados |
| Packs (además de la clase suelta) | 1 | hasta 5 | ilimitados |
| Destacado en Explorar (primero en la lista y sello) | no | no | sí |
| Cancelación | on/off 24h | configurable | configurable |
| Lista de espera, reservas recurrentes | no | sí | sí |
| Cobro de packs in-app (Mercado Pago) | no | sí | sí |
| Recordatorios | email + push | email + push | + WhatsApp (cupo mensual incluido) |
| Marca | Gumi | logo propio | logo + estilo propio (colores, tipografía) |
| Estadísticas | no | básicas | avanzadas + exportar |
| Varios profes (v2) | no | no | sí |
Precios finales (Dani es monotributista, sin IVA aparte). Límites en la base (tabla `plan`), no en el código.

**Cliente activo** (Suscripciones 1/4): recibió o usó al menos 1 crédito en el comercio en los últimos 6 meses (`app_setting.active_client_window_months`); una clase suelta cuenta. El conteo se guarda por comercio (`business_client_stats`, lo renueva pg_cron de noche); Explorar lee ese número, la alta de clientes y el panel miran el comercio en vivo.
**Límites**: el del Gratis es duro: al pasar los 30 el comercio sale de Explorar y no suma clientes nuevos (los que ya tiene siguen reservando) hasta volver a estar dentro. El del Intermedio (500) solo avisa e invita al Alto, sin quitar la exposición. Packs: al bajar de plan conserva los que tiene y no puede crear ni reactivar hasta estar dentro del límite (trigger en `price_option`).
**Prueba premium**: 14 días del Intermedio (`app_setting.premium_trial_days`), sin tarjeta, solo con consentimiento, una vez por comercio; se ofrece al crear el comercio y queda en "Plan" de Mi comercio y en la etiqueta del panel. Al vencer vuelve al Gratis solo (el plan vigente lo calcula `effective_plan`).
**Interruptor**: todo esto sale apagado a producción (`app_setting.feature_plans` = 0: sin límites, sin avisos, sin sección Plan) y prendido en dev y local. Ver `docs/DEPLOY.md`.

## Descuentos y referidos
- Anual = 10 meses; código promo (ej. `VECINOSEBA`, 30%) se acumula. Básico: 30.000 / 21.000 / 300.000 / 210.000. Deluxe: 50.000 / 35.000 / 500.000 / 350.000.
- Códigos en base: %, vencimiento, usos máximos, planes aplicables.
- Referidos: cada comercio tiene código. La recompensa se otorga solo cuando el referido hace su primer pago aprobado (webhook de MP): ambos reciben +1 mes sobre su suscripción actual. Si el pago se reembolsa en 30 días, se revierte.

## Engagement diario
Cofre diario (accesorios/XP), racha de visitas diaria aparte de la racha semanal de asistencia, mascota con estado de ánimo, anuncios del comercio en el inicio, desafíos semanales. A futuro: sección "Beneficios del barrio" (comercios de EBA promocionándose) como forma de monetizar con publicidad.

## Legal
Términos y condiciones y política de privacidad (Ley 25.326) en la Fase 1, aceptación registrada con fecha y versión. Revisión por abogado antes del lanzamiento. Facturación: con el monotributo propio (Factura C), a confirmar con un contador.

## Fases (épicas para kanbot)
0. Setup: repo, lint/CI, Supabase local, deploy web vacío, CLAUDE.md con reglas de kanbot.
**Navegación (Agenda única):** barra del alumno **Agenda · Comercios · Perfil**; la del profe suma **Mi comercio**. No hay "Mis turnos": la Agenda (calendario o Lista) muestra lo que doy y lo que tomo, con "Anteriores" plegado en la Lista, un resumen de créditos por comercio y el detalle de cada clase tomada (cancelar, calendario, acompañante). El detalle de créditos y "Ver movimientos" siguen en Mis comercios. `/alumno/turnos` redirige a la Agenda.

1. MVP: login, alta de comercio, horarios y cupos, link/QR, reserva con créditos, aprobación y packs, ajustes manuales, mis turnos/historial, cancelación, calendario (.ics/Google), T&C y privacidad.
2. Notificaciones: recordatorio 30 min (email + web push), avisos al profe.
3. Lista de espera con margen + reservas recurrentes.
4. Planes, límites, códigos promo, precios editables, suscripción con Mercado Pago, referidos.
5. Cobro de packs in-app (créditos automáticos).
6. Gamificación y engagement diario.
7. Mascota Gumi con accesorios.
8. WhatsApp (Deluxe), estilo propio, estadísticas.
9. Mobile nativo (EAS) y push nativo; Apple login.
10. v2: varios profes. Config "requiere validación" (prioridad baja, puede entrar antes).

## Kanbot
Registro por proyecto en `~/.config/kanbot/projects.toml` con `five_hour_max = 40` y `weekly_max = 98` (equivale a 14% diario promedio; kanbot no tiene tope diario). Seguir "Sumar un proyecto" de `/Users/silkking/repos/kanbot/skill/SKILL.md`: `.agent/config.toml`, CLAUDE.md con `@~/.claude/skills/kanbot/rules/dev.md`, settings.json, `wip/` en .gitignore, `kanbot doctor`.

## Verificación
CI verde en cada card; Playwright E2E de: reservar sin créditos → profe carga pack → reservar descuenta → cancelar devuelve → lista de espera ofrece y confirma. Prueba manual en local con dos usuarios (profe y alumno).
