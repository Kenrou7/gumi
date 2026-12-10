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
- Precios, límites de planes y códigos promo viven en la base, nunca hardcodeados.
- Zona horaria: America/Argentina/Buenos_Aires. Moneda: ARS.
- Diseño: usar la skill `frontend-design` en toda carta con UI.
- Accesibilidad (toda carta con UI): contraste de texto WCAG AA (4,5:1; 3:1 en textos grandes e íconos); el color nunca es la única señal (sumar texto o ícono, ej. "Quedan 2 lugares"); áreas de toque de 44 px como mínimo; `accessibilityLabel`/`accessibilityRole` en todo lo que se toca; los textos crecen con el tamaño de letra del sistema sin romperse; probar a ojo en ancho de celular.
- Estilos: usar solo clases que existen en los tokens (`src/design/tokens.ts` reemplaza la escala de Tailwind: no hay `bg-black`, `h-7` solo porque se agregó, etc.). Si falta un valor, sumarlo a los tokens.
- Seguridad: correr `insecure-defaults` en cartas de auth/config, `differential-review` antes de cerrar cartas que tocan RLS, RPC o pagos, y `supply-chain-risk-auditor` al sumar dependencias.
- `npm run check` (lint + typecheck + tests) tiene que pasar antes de cada commit.

@~/.claude/skills/kanbot/rules/dev.md
