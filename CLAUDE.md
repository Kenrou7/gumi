# Gumi

App de gestión de turnos para comercios que dan clases (profe/dueño y sus alumnos). Web primero, después Android/iOS.
El plan completo, las reglas de negocio y las fases están en `docs/PLAN.md`: leelo antes de cada carta.

## Stack
- Expo (React Native + Expo Router + react-native-web), TypeScript strict.
- Supabase (Postgres + Auth + RLS + Edge Functions + pg_cron). Local con `supabase start`.
- Web estática en Cloudflare Pages.

## Reglas de código
- Código prolijo: funciones chicas, nombres claros en inglés; textos de la UI en español rioplatense.
- Preferir librerías ya probadas antes que escribir algo propio.
- Toda tabla nueva lleva RLS activado y políticas explícitas; nunca exponer la service role key al cliente.
- Operaciones que tocan cupos o créditos (reservar, cancelar, lista de espera, ajustes) van en funciones RPC transaccionales de Postgres, con tests.
- Multi-tenant: toda fila de negocio lleva `business_id`; pensar siempre en varios profes por comercio (v2).
- Migraciones compatibles hacia atrás: toda migración tiene que seguir funcionando con la versión de la web que está en producción, porque quien tiene Gumi abierta durante un Deploy sigue usándola contra la base nueva (92hs0UZX, GQApO3L2). Primero se agrega lo nuevo (columna, función, parámetro con valor por defecto); borrar o renombrar va en una migración posterior, cuando ya nadie use lo viejo (30 días, igual que los archivos). Si no se puede cumplir (ej. un arreglo de seguridad), la migración lleva `-- breaking-change-ok: <motivo>` y el ✅ lo dice. `src/lib/migrations/breakingMigrations.test.ts` (parte de `npm run check`) falla con migraciones nuevas que borran o renombran sin ese comentario.
- Precios, límites de planes y códigos promo viven en la base, nunca hardcodeados.
- Zona horaria: America/Argentina/Buenos_Aires. Moneda: ARS.
- Diseño: usar la skill `frontend-design` en toda carta con UI.
- Botones: ícono antes que palabra (lápiz para editar, tacho para borrar, calendario con cruz para cancelar una clase, etc.), con `accessibilityLabel` y una descripción al pasar el mouse en web. Llevan texto solo "Aceptar" y "Cancelar" en confirmaciones y diálogos, y la acción principal de una pantalla si no hay un ícono que se entienda solo (ej. "Reservar").
- Accesibilidad (toda carta con UI): contraste de texto WCAG AA (4,5:1; 3:1 en textos grandes e íconos); el color nunca es la única señal (sumar texto o ícono, ej. "Quedan 2 lugares"); áreas de toque de 44 px como mínimo; `accessibilityLabel`/`accessibilityRole` en todo lo que se toca; los textos crecen con el tamaño de letra del sistema sin romperse; probar a ojo en ancho de celular.
- Estilos: usar solo clases que existen en los tokens (`src/design/tokens.ts` reemplaza la escala de Tailwind: no hay `bg-black`, `h-7` solo porque se agregó, etc.). Si falta un valor, sumarlo a los tokens.
- Seguridad: correr `insecure-defaults` en cartas de auth/config, `differential-review` antes de cerrar cartas que tocan RLS, RPC o pagos, y `supply-chain-risk-auditor` al sumar dependencias.
- Deploy y tokens: `docs/DEPLOY.md` lista qué secret/variable y qué permisos de cada token usa cada paso del Deploy. Si una carta suma un uso nuevo (comando, secret o permiso), actualizar ese archivo y avisar con `❓` qué hay que agregar **antes** de pushear; si algo deja de usarse, sacarlo del archivo y avisar en el `✅` qué permiso o secret se puede quitar (el sync de Auth falló días porque el token se había generado solo para Edge Functions).
- `npm run check` (lint + typecheck + tests) tiene que pasar antes de cada commit.
- E2E: `npm run check` NO corre el e2e de Playwright. Toda carta que toque pantallas o flujos corre `npm run e2e` (con `supabase start`) antes de cerrar y lo arregla si falla; el e2e bloquea el deploy. Si no se puede correr, decirlo en "Sin verificar".
- Prueba real en dev (sin mocks): los unitarios y el e2e reemplazan las Edge Functions y los servicios externos por respuestas falsas, así que no ven permisos, secrets ni configuración de dev. Toda carta que suma o cambia una Edge Function, o una llamada a un servicio externo:
  1. Suma su chequeo al smoke de dev (`scripts/smoke-dev.sh`, paso final del Deploy de `dev`, después de publicar): llama de verdad a lo desplegado con datos del seed (ej. `business-map?slug=gumi` → 200 e imagen) y deja el Deploy en rojo si la respuesta no es la esperada. Si el script todavía no existe, lo crea esa carta (actualizando `docs/DEPLOY.md`).
  2. Antes del ✅, con el Deploy de `dev` terminado, la llama a mano en dev y pone en "Cómo probar" qué respondió. Sin respuesta correcta en dev no hay ✅; si falta algo que no puede resolver (un secret, un permiso), `❓`.
  3. Si la pantalla esconde un elemento cuando falla (ej. una imagen que no carga), deja el error en la consola: nunca fallar en silencio.
  (jisCNox7: el mapa pasó todo el CI con la función reemplazada y en dev respondía 500; la pantalla lo escondía y nadie se enteró hasta probarlo a mano.)
- E2E, selectores: por rol y nombre accesible de las acciones (botones, pestañas, campos), nunca por títulos de sección; los pasos compartidos viven en `e2e/support/flows.ts`. Para esperar, esperar el estado (`expect`), nunca `waitForTimeout`.

## Criterios de Dani
Reglas que surgieron de cartas devueltas o aclaraciones. Cortas y generales; si una queda vieja, sacarla.
- Nada de "cambiar de lado" profe/alumno: una sola barra por cuenta; si es profe, se le suman las opciones de su comercio y las ve también desde las pantallas de alumno (en bqkLdmhe se pidió que sea más sencillo que un selector).
- La barra tiene 3 estados que dependen solo de la sesión y los roles, nunca de un "lado" elegido: sin sesión (mínima: ingresar y explorar), alumna (opciones de alumna), profe (las de alumna más las del comercio). Perfil y Ajustes son rutas únicas de la cuenta (CIlrjLOU: al elegir "Mis clases" la barra cambiaba).
- Reutilizar la navegación y los componentes existentes antes de crear otros; con sesión, nunca sacar las pestañas (en la 36 se armó una barra nueva y el alumno quedaba sin cómo moverse).
- Toda pantalla tiene salida: ninguna ruta deja al usuario sin forma de ir a otro lado.
- Si una acción pide login, al volver del login se retoma esa acción (ej. reservar), no se pierde la intención.
- Sin pasos previos que el sistema puede hacer solo: reservar suma al alumno al comercio en la misma acción (el aviso "Primero tenés que sumarte" trababa el flujo principal).
- Una cuenta puede ser profe de un comercio y alumna de cualquier otro, nunca alumna de los propios; las reglas de rol se validan en la base (no solo en la UI) y los comercios propios no se ofrecen en el lado alumno (en la 34 se había dejado abierto "o del propio").
- Quién asiste a una clase (nombre, foto, id) lo ve solo el profe de esa clase: ni otro profe del mismo comercio, ni el dueño, ni alumnos, ni sin sesión; el resto ve solo cuántos. Se valida en RLS/RPC con `is_session_instructor`, no con `is_business_staff` (en la TqC2km0U alcanzaba con ser staff).
- La identidad de quien asiste la ve solo el profe de esa clase; los demás solo ven cuántos. Toda función o policy nueva que devuelve datos de personas lleva su test de privacidad: `supabase/tests/database/person_privacy.test.sql` falla el CI (`npm run db:test`) si una función `security definer` o una tabla con datos de personas no está en sus listas de "revisadas".
- Preferir íconos con descripción (tooltip + accessibilityLabel, `IconButton`) antes que palabras en las acciones de editar, borrar o cancelar; el texto queda para confirmaciones y acciones principales.
- Cada flujo tiene que poder probarse de punta a punta con los datos de prueba (ej. el alumno de prueba ve clases del comercio); si no, la carta no está lista para testear.
- Una cuenta puede estar en varios comercios como alumna: las pantallas de alumno parten de `get_my_businesses` (solo membresías propias, sin comercios donde es staff), nunca de "el último comercio" ni de una consulta a `membership` sin filtrar por `user_id` (7SYaZ8c0: Mis turnos mostraba un solo comercio).
- Un ✅ solo vale con el CI del PR en verde y, si la carta entró a `dev`, con el Deploy de `dev` publicado: decí que ya se ve en dev.gumi.ar. Las ramas `card/*` y `next` no tienen preview (el Deploy solo publica `dev` y `main`): nunca pongas el link de `kanbot preview`. Un job opcional en rojo nunca debe frenar la web (7zRvHXuy: auth-config bloqueó la web y Ajustes no mostraba lo nuevo).
- Un ajuste se aplica al instante en las pantallas ya abiertas, sin recargar: las pestañas siguen montadas, así que todo ajuste guardado en el dispositivo avisa con `notifyPrefsChanged` (`src/lib/prefsChanged.ts`) y su hook recarga (D7n6BOqB: había que refrescar la página).

- Un diálogo cuyo aviso habla de cancelar algo (ej. una reserva) no usa "Cancelar" para descartar: usa textos que dicen la acción ("Sí, dejar" / "No, quedarme"), porque "Cancelar" se leía como cancelar la reserva (M6ABe8oc).
- Un selector de orden separa el criterio (créditos, nombre…) de la dirección (ascendente/descendente, un botón de ícono aparte); nunca una opción por cada combinación ("Más créditos"/"Menos créditos") (R857ce7p).

- Un campo que busca algo externo (direcciones, lugares) sugiere mientras se escribe, sin botón de buscar, y se elige un servicio que permita ese uso; antes de proponerlo, leer su política (Nominatim prohíbe el autocompletado, Kr1GbRRd).

- Ningún grupo de opciones se sale de la pantalla en 360 px con letra grande; si no entra, pasa a lista (`SegmentedControl` lo hace solo; en Ajustes, Recordatorio de clases se salía en un Moto Edge 50 Pro, XAyKov6N).

- Toda fecha se elige con el selector de calendario compartido (`src/ui/DateField.tsx`), nunca escribiéndola a mano en un campo de texto; y lo que queda cerrado o inactivo en el calendario se marca en toda la columna del día, no solo con una etiqueta arriba (Dit76Gav).

- Toda hora se elige con `TimeField` (`src/ui/TimeField.tsx`: un input chico con máscara, siempre 24 h) y toda duración con `DurationField` (dos cajitas, horas y minutos), nunca minutos sueltos; se guardan igual. Sin opciones predefinidas ni selectores: un input compacto del tamaño de su contenido, no a todo el ancho (4quhvsYy: se rechazaron las opciones rápidas y la grilla).

- Un campo que no aplica en el estado actual se oculta, no se muestra deshabilitado: un input deshabilitado con el puntero encima parece editable (eYtWPl1p: «Vencen en» al quitar créditos).

- Ejemplos: barrio Barracas, actividad Alfarería. Todo placeholder, ayuda, galería o dato de prueba que ve el usuario usa esos dos, nunca otro barrio ni otra actividad (YmuKMd5q).

- En todo menú o lista de opciones de la cuenta, Cerrar sesión es siempre la última opción; las acciones peligrosas (desactivar, eliminar) van juntas en una "Zona de peligro" marcada con borde y título, no sueltas entre las demás (pL4atq1v).
- Un elemento con mucha información (packs, comercios, clases) se muestra en una fila compacta con lo esencial y un menú ⋮ con sus acciones; el detalle completo va en "Más detalles" (modal con las mismas acciones). Nunca toda la información a la vista (los packs se pidieron más compactos en varias cartas, PTH5gjYv).
- Los datos se muestran fijos (sin inputs) y cada sección tiene un lápiz que abre un modal con sus campos editables; no hay formularios siempre abiertos (d5BhTPcc).
- Todo campo de precio usa el componente de precio compartido: "$" adelante, "." de miles y "," decimal mientras se escribe; nunca un input numérico suelto (Aqxc8Sgf).
- Un cambio visual se mira en una captura antes del ✅: lo de marca (logo, texto sobre una forma) va centrado en su espacio y no más grande de lo necesario (esgoosB7: el logo de la barra quedó corrido a la izquierda y ocupaba mucho).
- Todo modal se cierra con un botón de ícono X arriba a la derecha (tooltip y `accessibilityLabel` "Cerrar"), nunca con un "Cerrar" de texto abajo de las acciones (pedido en el detalle de los packs).
- Todo lo que interrumpe la pantalla para una tarea aparte (crear o editar un elemento, elegir de una lista, confirmar, ver un detalle, cargar datos de un paso) va en un modal (`EditModal` para editar una sección, `PanelModal` para el resto), nunca como campos o tarjetas que aparecen dentro de un formulario o una lista y empujan lo demás. En la pantalla queda solo su tarea principal. Antes de sumar un bloque que aparece y desaparece, preguntarse si corresponde un modal (Dani, 26/12: muchos flujos se resolvían sumando componentes al formulario y quedaban desprolijos).
  - Excepción ("elegir de una lista"): un filtro corto de pocas opciones (ej. Todas / Doy / Tomo en la Agenda) va en un desplegable que flota pegado a su botón (`AgendaFilterControl`), con la opción actual con tilde; cierra al elegir, al tocar afuera y con Escape. No en un modal centrado (bsWThTHD).

- Lo obligatorio que aparece con la cuenta ya en uso (textos legales nuevos) va como modal que no se cierra sobre la pantalla actual, nunca como redirección a otra ruta: las rutas públicas la saltaban y la persona perdía lo que estaba haciendo (12lNjZAb). La salida de quien no acepta (descargar, darse de baja) queda a la vista pero secundaria, sin estilo de peligro. Lo que la UI exige, la base también (`legal_acceptance_guard`); subir la versión de un texto legal pide actualizar `legal_current_version` en una migración (lo verifica `legalVersionSync.test.ts`).

- Cada comercio reserva de UNA forma (`business.booking_mode`: horarios fijos u horas libres); las pantallas y la base muestran y ofrecen solo lo de ese formato, y cambiarlo nunca cancela reservas ni toca créditos (carta KVgkpNia, charlado el 29/12; reemplaza la decisión del 24/12 de que clases y servicios conviven).

- Si falta algo para activar una opción, no se muestra un error: un aviso en modal dice qué falta y al aceptar se abre el formulario para cargarlo, y al guardar el flujo sigue solo (KVgkpNia devuelta: pasar a horas libres tiraba "cargá un servicio" sin decir dónde).

## Aprender de las correcciones
Al retomar una carta rechazada o al recibir una aclaración de Dani, antes de cerrarla: agregar a "Criterios de Dani" lo aprendido si es generalizable (una línea con el porqué, sin duplicar) y mencionarlo en el ✅. Si la regla nueva contradice una existente, preguntar con ❓ en vez de elegir.

@~/.claude/skills/kanbot/rules/train.md

- Una función que pide un permiso del navegador (ubicación, cámara) se prueba contra los headers reales (`Permissions-Policy` en `scripts/pages-headers-lib.cjs`): el e2e local no los tiene y no ve el bloqueo (N3njgPKO: la ubicación nunca pedía permiso en dev).
- Todo pedido de permiso del navegador (avisos, ubicación, cámara) cubre sus tres finales: concedido, denegado y sin respuesta (el diálogo no abre o queda abierto). Los dos últimos se dicen a la vista con los pasos para arreglarlo (sitio, navegador y sistema), no gastan el ofrecimiento y nunca dejan el botón cargando para siempre (E46VHMVg: en Android el pedido no se abría, el modal se daba por respondido y no decía nada).
- Todo archivo suelto que se sirve en la raíz (favicon, manifest, robots.txt…) necesita su regla en `_redirects` (`scripts/pages-redirects-lib.cjs`): en Pages la ruta `/:slug` de los comercios corre antes que los archivos y los pisa. Un cambio de marca/SEO se da por visto solo si el archivo se abre en dev.gumi.ar (6P7Jy3Kk: el favicon y el ícono se veían como una letra genérica).

- Vocabulario por comercio (7jiF5TQF): lo que se reserva (clase/turno/sesión…) es de cada actividad y quienes reservan (alumnos/clientes/pacientes) de cada comercio; por defecto "turno" y "clientes". Todo texto nuevo de una pantalla de comercio usa esas palabras con `phrase()` (`src/features/vocabulary`) y `useBusinessVocabulary`; nunca "clase"/"alumno" fijos. Las pantallas que mezclan comercios usan "reserva". Las dos palabras se editan igual desde Mi comercio (la de lo que se reserva se aplica a todos los horarios; cada horario puede elegir la suya), y un ajuste no puede existir para una sola (7jiF5TQF devuelta: Precios, agenda, avisos y la pestaña seguían con "alumno"/"clase" fijos). Antes de cerrar una carta con UI, buscar `alumn|clase` en `src` y revisar cada texto visible.

- Un contador − / + también se puede escribir: el número es un input que, al perder el foco, se redondea al múltiplo más cercano dentro de los límites (vix2dmIQ: bajar de 30 a 5 min no puede ser 5 toques).
