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
- Seguridad: correr `insecure-defaults` en cartas de auth/config, `differential-review` antes de cerrar cartas que tocan RLS, RPC o pagos, y `supply-chain-risk-auditor` al sumar dependencias.
- `npm run check` (lint + typecheck + tests) tiene que pasar antes de cada commit.

@~/.claude/skills/kanbot/rules/dev.md
