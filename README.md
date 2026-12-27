# Gumi

App de turnos para comercios que dan clases: el profe arma sus horarios y sus alumnos reservan.
Web primero; Android e iOS después. El plan completo está en [`docs/PLAN.md`](docs/PLAN.md).

## Requisitos

- Node 22 o más nuevo (ver `.nvmrc`) y npm.

## Correr en local

```sh
npm install
npm run web        # levanta la app en el navegador (http://localhost:8081)
```

`npm start` abre el menú de Expo para probar también en Android/iOS con Expo Go.

## Calidad

```sh
npm run check      # lint + formato + typecheck + tests (corre también en CI)
npm run e2e        # Playwright contra Supabase local (`supabase start` antes, con el runtime de Edge Functions: sin `-x edge-runtime`; primera vez: npx playwright install chromium)
npm run format     # aplica Prettier
npm test           # solo los tests (Jest + Testing Library)
```

## Entornos: dev y producción

`main` es siempre lo que está en producción (https://gumi.ar). La rama `dev` se publica en https://dev.gumi.ar, con su propia base de Supabase, para probar antes de mergear. Detalle en [`docs/DEPLOY.md`](docs/DEPLOY.md).

Pasar algo de `dev` a `main`:

```sh
git checkout main && git pull
git merge dev          # merge normal, sin force
git push origin main   # publica producción
```

Para llevar solo algunos cambios, `git cherry-pick <commit>` sobre `main`. Después, que `dev` alcance a `main` (`git checkout dev && git merge main && git push`).

## Build web

```sh
npm run build:web  # exporta la web estática a dist/
```

## Estructura

- `src/app/`: rutas (Expo Router).
- `src/features/`: pantallas y lógica por funcionalidad, con sus tests al lado.
- `src/theme.ts`: colores y espaciados.
