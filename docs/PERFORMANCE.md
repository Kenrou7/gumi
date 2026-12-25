# Performance: cómo medir y qué controla el CI

Medición de la carta gJQYDyHn (2026-12-25). Los números son de una Mac local (base local con el seed de
carga); sirven para comparar antes/después, no como promesa para producción.

## Base de datos

```bash
npm run db:reset                                          # base limpia con el seed normal
supabase db query -f scripts/perf/seed-load.sql           # carga: 200 comercios, 300 alumnos, 6 meses, ~5.000 reservas
supabase db query -f scripts/perf/measure-rpc.sql         # tiempos de cada RPC (sale como mensaje de error a propósito)
```

`measure-rpc.sql` corre cada RPC 5 veces y muestra el mínimo (caliente) y el máximo. Para mirar el plan de una
consulta: `supabase db query "explain (analyze, buffers) …"`. `pg_stat_statements` ya está activo en la base
local; en dev/producción se lee desde Reports > Query Performance del panel de Supabase.

Seed de carga: nunca contra dev ni producción (desactiva triggers).

## Peso de la web (CI)

`node scripts/bundle-size.mjs dist` corre en el job `check` después de `build:web` y falla si el JS exportado
(gzip) supera `scripts/bundle-budget.json`: valor actual + ~5 % de margen. Si una carta hace crecer la web a
propósito, sube el máximo en ese archivo en el mismo PR y lo explica.

## Lighthouse

`.github/workflows/lighthouse.yml` (lunes de madrugada y a pedido desde Actions; **no** forma parte del Deploy
ni del CI de los PRs): exporta la web contra una Supabase local con el seed, la sirve y corre Lighthouse
(modo celular, mediana de 3 corridas) sobre portada, comercio, Explorar e Ingresar. Los mínimos están en
`scripts/lighthouse-budget.json`: accesibilidad, buenas prácticas y SEO no pueden bajar de lo medido;
performance tiene 10 puntos de margen por el ruido. Local: servir `dist` con `node scripts/serve-dist.mjs dist 4173`
y `node scripts/lighthouse.mjs http://127.0.0.1:4173 1`. Los mínimos se calibraron en una Mac con un servidor sin
compresión (peor que Cloudflare); si la primera corrida en Actions da distinto, ajustar el archivo.
