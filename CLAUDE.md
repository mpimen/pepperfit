# PepperFit

App web (PWA) para apuntar entrenos al estilo Hevy, con un apartado "Entrenador". Uso personal de Marc, pensada para el móvil
(iPhone) en el gimnasio, incluso sin cobertura. Interfaz y textos en español. Publicada en https://mpimen.github.io/pepperfit/
(repo público `mpimen/pepperfit`, rama `main`).

## Qué hace
- **Entrenar:** rutinas; al empezar una, cada serie lleva kg/reps sugeridos (objetivo de sobrecarga progresiva o, si no hay, lo de la última sesión). ✓ acepta lo sugerido.
- **Progresión por rutina:** cada rutina progresa con su propio historial (otro orden/fatiga); sin historial en esa rutina, la última sesión de cualquier entreno es solo referencia. Si no llegas al mínimo del rango: *consolidar*, y tras 2 sesiones, volver al peso anterior. Una serie "al fallo" cuenta como RIR 0.
- **Celebración al marcar ✓:** aviso si superas la serie equivalente de la última vez y confeti (`canvas-confetti`) si es récord del ejercicio (`lib/celebrate.ts`).
- **Agarres:** cada ejercicio de rutina/entreno puede llevar agarre (`grip`); historial, récords, sugerencias y progresión van por *variante* = ejercicio + agarre (`lib/variant.ts`: `sameVariant`, `occurrenceOf`, `gripsFor`). Comparar ejercicios siempre con `sameVariant`, no solo por `exerciseId`.
- **Músculos:** además de los grandes, `Aductores`, `Trapecio` y `Lumbar` (opcionales: no puntúan); `SEED_MUSCLE_FIXES` en `db/schema.ts` corrige el grupo de ejercicios del catálogo ya guardados (aductores, encogimientos, hiperextensiones) sin pisar ediciones.
- **Partes del músculo:** `REGIONS`/`REGION_FOCUS` en `coach/muscles.ts` (pecho superior/medio/inferior, deltoides, bíceps/braquial, etc.), ajustadas por agarre con `GRIP_REGION_FOCUS` (`exerciseRegions(ex, id, grip)`). Hecho por partes: `loggedRegionSets`; el cuerpo (`BodyMap`) y los iconos (`MuscleIcon`) se dibujan por zonas = parte o músculo sin partes (`BodyZone`, `zoneWeights`, `zoneMuscle`); gráfica de 8 semanas por músculo (`weeklyMuscleHistory`, `components/MuscleHistory.tsx` + `WeekBars.tsx`) al tocar un músculo en *Plan* o en el cuerpo del Resumen. Orientativo, no puntúa.
- **Dibujo de cada ejercicio:** miniatura con la figura del Entrenador y los músculos que trabaja coloreados (principal fuerte, secundarios suaves; `components/MuscleIcon.tsx`, sale de `exerciseProfile`, vale también para ejercicios propios). Sin fotos reales a propósito: Marc quiere un único estilo dibujado. Se puede poner una foto propia a cualquier ejercicio desde su ficha (se reduce a 512 px y se guarda en la tabla `photos`) y gana al dibujo. `components/ExerciseThumb.tsx`.
- **Superseries:** ejercicios seguidos con el mismo `supersetId` (rutina y entreno); solo se descansa al marcar una serie del último de la vuelta (`lib/superset.ts`; al mover o quitar, `normalizeSupersets`). Se unen desde el editor de rutinas o el menú ⋯ del ejercicio.
- **Calentamiento automático:** menú ⋯ → "Añadir series de calentamiento": rampa 50/70/85 % del peso de trabajo redondeada al salto del material, barra ≥ 20 kg (`lib/warmup.ts`). Las series de calentamiento descansan como mucho 1 min y no cuentan en volumen, récords ni progresión.
- **Editar entrenos terminados:** detalle del entreno → ⋯ → "Editar entreno": corregir kg/reps y borrar series (`lib/workout-edit.ts`); se guarda en cada cambio y récords/progresión se recalculan solos porque se calculan siempre desde el historial.
- **Resumen al terminar:** al acabar un entreno se abre su detalle con `?resumen=1` y un banner (récords batidos, volumen vs la última vez de la misma rutina; `summarizeWorkout` en `lib/stats.ts`).
- **Calculadora de discos:** menú ⋯ de un ejercicio con barra → discos por lado para el peso de la próxima serie (`lib/plates.ts`, `components/PlateCalculator.tsx`).
- **Récords por repeticiones:** en la ficha del ejercicio, mejor peso a 1/3/5/8/10/12+ reps (`repRecords` en `lib/stats.ts`).
- **Racha semanal:** semanas seguidas que cumplen los entrenos planificados, en el Resumen del Entrenador (`weeklyStreak` en `lib/calendar.ts`).
- **Temporizador de descanso** al marcar una serie; historial en calendario mensual con PRs; catálogo de ejercicios (incluye máquinas de gimnasio, sin marca) + ejercicios propios.
- **Entrenador** (`/coach`, pestaña en `?tab=`): *Resumen* (próximos pasos de `coach/summary.ts`, esta semana hecho vs planificado y cuerpo hombre/mujer de `components/BodyMap.tsx` coloreado por valoración de cada músculo), *Ejercicios* (progresión agrupada por ejercicio+agarre con mini gráfica de 1RM) y *Plan* (series semanales por músculo; **se valoran las series apuntadas de una semana entera** (`ratedWeek` en `coach/week.ts`: la actual en cuanto llevas tantos entrenos como la de referencia; si no, la última completa) con `rateWeek(..., ratedWeek)` — el mismo número que su barra (recuadrada) en la gráfica de semanas —; una sola barra por músculo coloreada por valoración y, si se valora la semana pasada, texto "esta semana llevas X"; solo sin semanas con entrenos se valora el plan de las rutinas; criterios con los cumplidos plegados y rutinas). Sin nota 0–100: "N de M criterios cumplidos" y cada criterio dice en qué se basa. Evidencia y decisiones en `docs/coach-evidence.md`.
- **Semana de referencia** (`coach/week.ts`): la última semana completa con entrenos (hasta 4 atrás). "Hoy toca" sigue su orden tachando lo hecho esta semana y avisa si hoy ya entrenaste; sin plan guardado, esa semana es el plan (`weekPlanFor`, usado en Entrenar y en todo el Entrenador). Un plan guardado a mano manda.
- **Diseño "hierro y tiza" + modo oscuro:** grafito y rojo guindilla; títulos grandes en las pestañas (`Header large`), tarjeta destacada de hierro (`IronCard`), anillos de la semana (`ProgressRings`, datos de `coach/week.ts`: `weekProgress`, `nextRoutine` = "Hoy toca"). Tema Sistema/Claro/Oscuro en Ajustes (`lib/theme.ts`, guardado en localStorage y aplicado antes de pintar por un script de `index.html`).
- **Ajustes:** tus datos (figura hombre/mujer, peso corporal; opcionales), objetivo (hipertrofia / fuerza / mixto), sugerencias de progresión, anotar esfuerzo (RIR opcional por serie), exportar (menú de compartir del sistema, con descarga de respaldo: `deliverBackup`)/importar copia JSON, recordatorio de copia.

## Stack
React 19 + TypeScript + Vite, Tailwind v4, Dexie (IndexedDB), react-router (`HashRouter`), vite-plugin-pwa, vitest + fake-indexeddb, oxlint.
Sin backend ni cuentas: **todos los datos viven en IndexedDB del dispositivo** (el móvil y el ordenador no comparten datos; Safari y la app
instalada tampoco). Unidades: solo kg.

## Comandos
```bash
npm run dev       # http://localhost:5173/pepperfit/
npm test          # vitest run
npm run build     # tsc -b && vite build  → dist/
npm run preview   # sirve dist/
npm run lint      # oxlint (avisos de estilo conocidos, sin errores)
```

## Estructura (`src/`)
- `db/` — `types.ts` (modelo y `DEFAULT_SETTINGS`), `schema.ts` (Dexie + `ensureSeedExercises`), `repo.ts` (**todo el acceso a datos**: rutinas, entrenos, ajustes, export/import), `seed-exercises.ts` (catálogo), `hooks.ts` (live queries).
- `coach/` — lógica pura y testeada: `progression.ts`, `rating.ts` (criterios con nivel `good/warn/bad` que cuentan e `info` que no), `muscles.ts` (músculos por ejercicio, incrementos de peso), `goals.ts`.
- `docs/coach-evidence.md` — fuentes y confianza de cada regla del entrenador. **Toda regla nueva con respaldo debe añadirse ahí; si no tiene evidencia, va como `info` y no puntúa.**
- `lib/` — utilidades puras: `suggestions.ts` (valores de la sesión anterior), `stats.ts`, `rest.ts` (estado del descanso), `alert.ts` (audio), `backup.ts`, `format.ts`, `id.ts`.
- `pages/` y `components/` — pantallas y piezas de UI. `components/confirm.tsx` = diálogos de confirmación.
- Tests junto al código (`*.test.ts`). Los de `db/` usan fake-indexeddb (`vite.config.ts` → `test.setupFiles`).

## Reglas y trampas (aprendidas)
- **No usar `confirm()` / `alert()` nativos:** en iOS (Safari y app instalada) fallan o se silencian. Usar `useConfirm()` de `components/confirm.tsx`.
- **Colores solo con tokens:** todos salen de `@theme` en `src/index.css` y se redefinen en `:root[data-theme='dark']`. Nada de clases de color de Tailwind (`amber-700`, `text-white` sobre fondos que cambian…) ni hex en componentes o SVG: usar `text-warn`, `bg-bad-soft`, `var(--color-level-good)`, etc., o el tema oscuro se rompe.
- **Audio en iOS:** un `AudioContext` solo suena si se crea/reanuda dentro de un gesto del usuario → `unlockAudio()` (en `lib/alert.ts`) se llama al marcar ✓.
  Con el móvil bloqueado o en otra app **no hay aviso fiable** sin servidor de notificaciones push (descartado de momento). La vibración no existe en iOS.
- **`base: '/pepperfit/'`** en `vite.config.ts` (GitHub Pages sirve bajo ese subpath); mantenerlo al tocar la config. Rutas con `HashRouter`.
- **Service worker:** `registerType: 'autoUpdate'` y `main.tsx` comprueba actualizaciones al volver a la app y cada hora (una PWA de iOS se reanuda sin recargar).
- **Catálogo:** los ids de `seed-exercises.ts` son estables y no se reutilizan. `ensureSeedExercises` es idempotente (añade lo que falte, no pisa ediciones) y se llama al abrir la base y tras importar.
- **Esquema Dexie:** `version(1)` (exercises, routines, workouts, settings) y `version(2)` (+ `photos`); los campos nuevos de `Settings` se añaden en `DEFAULT_SETTINGS` (filas clave/valor, sin migración). Si cambian los índices o hay tablas nuevas, hay que subir la versión y mantener las anteriores.
- **Copia de seguridad:** `BackupFile.version` 2 incluye `photos` (imágenes en base64); `importAll` acepta v1 y v2 y descarta fotos que no sean imágenes válidas.
- **Marcadores de herramientas:** `src/guard.test.ts` falla si algún `.md`/`.ts`/`.tsx` contiene un texto de marcador de compresión de contexto (ocurrió una vez en `CLAUDE.md`). Tras escribir archivos con Write/Edit, comprobar con `npm test`.
- **Historial congelado:** un entreno guarda la rutina tal como era (nombre, orden, series y, al terminar, el nombre de cada ejercicio en `WorkoutExercise.name`, más `repsMin/repsMax`). Para mostrar nombres usar `workoutExerciseName` (`lib/format.ts`), que cae al catálogo en entrenos antiguos. Nunca reescribir entrenos terminados al editar rutinas o ejercicios.
- Los guardados del entreno en curso son inmediatos (efecto en `ActiveWorkout.tsx`); no reintroducir un debounce, perdería datos al cerrar la app.

## Despliegue
Cada push a `main` ejecuta `.github/workflows/deploy.yml` (tests → build → GitHub Pages). Un deploy con tests rotos no se publica.

## Git
- Identidad configurada solo en este repo. `.agents/skills/frontend-design` (skill de Anthropic) y `skills-lock.json` sí se versionan: usar esa skill al tocar la interfaz.
- Plugins del usuario: `typescript-lsp` (necesita `typescript-language-server` en `~/.local/bin`). `engineering-skills` se desinstaló por no usarse.
- Hacer commit/push solo cuando Marc lo pida.

## Fuera de alcance / próximas fases
Pendiente (solo si Marc lo pide):
importar desde Hevy, y cuentas + sincronización en la nube. No proponer backend ni login por iniciativa propia.
