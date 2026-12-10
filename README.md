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
npm run e2e        # Playwright contra Supabase local (`supabase start` antes; primera vez: npx playwright install chromium)
npm run format     # aplica Prettier
npm test           # solo los tests (Jest + Testing Library)
```

## Build web

```sh
npm run build:web  # exporta la web estática a dist/
```

## Estructura

- `src/app/`: rutas (Expo Router).
- `src/features/`: pantallas y lógica por funcionalidad, con sus tests al lado.
- `src/theme.ts`: colores y espaciados.
