# PepperFit

App para apuntar entrenos al estilo Hevy: creas rutinas y, cada vez que entrenas, apuntas kg y reps
de cada serie. Los valores de la última sesión salen sugeridos (✓ los acepta tal cual).

PWA offline: los datos viven en el navegador (IndexedDB). Haz copias desde **Ajustes → Exportar**.

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # tests (vitest)
npm run build      # build de producción en dist/
```

## Usarla en el móvil

- **Misma Wi‑Fi (pruebas):** `npm run dev -- --host` y abre la IP que muestra. El modo offline/instalable
  solo funciona con HTTPS, así que esto es solo para probar.
- **De verdad:** despliega `dist/` en un hosting estático con HTTPS (Netlify, Vercel, Cloudflare Pages,
  GitHub Pages…). Ábrela en el móvil y "Añadir a pantalla de inicio". Funciona sin cobertura.

Los datos son por navegador/dispositivo: el del ordenador y el del móvil no se comparten.
