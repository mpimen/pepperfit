# PepperFit

App para apuntar entrenos al estilo Hevy: creas rutinas y, cada vez que entrenas, apuntas kg y reps
de cada serie. Incluye un **Entrenador** con nota de rutinas, series semanales por músculo y
sobrecarga progresiva (objetivo de cada serie durante el entreno).

PWA offline: los datos viven en el navegador (IndexedDB), no hay servidor ni cuentas.

## Usarla en el móvil

App publicada en **https://mpimen.github.io/pepperfit/**

- **Android (Chrome):** abre la URL → menú ⋮ → "Instalar aplicación".
- **iPhone (Safari):** abre la URL → botón Compartir → "Añadir a pantalla de inicio".

Una vez abierta con conexión, funciona sin cobertura. Se actualiza sola al abrirla con internet
cuando hay una versión nueva.

**Copias de seguridad:** los datos están solo en ese dispositivo (el del móvil y el del ordenador no se
comparten) y se pierden si borras los datos del navegador. Usa **Ajustes → Exportar** de vez en cuando;
la app te lo recuerda si pasan 30 días.

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:5173/pepperfit/
npm test           # tests (vitest)
npm run build      # build de producción en dist/
npm run preview    # sirve dist/ en local
```

## Despliegue

Cada push a `main` ejecuta `.github/workflows/deploy.yml`: pasa los tests, compila y publica en GitHub Pages.
La app se sirve bajo `/pepperfit/` (ver `base` en `vite.config.ts`).
