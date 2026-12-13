# Evidencia detrás del Entrenador

Qué dice la literatura (según lo que pude leer) y cómo se traduce en reglas de la app. **Solo pude leer resúmenes, abstracts y
páginas secundarias; no los textos completos.** Cada fila indica la confianza: *alta* = varias fuentes coinciden, *media* = una
fuente o solo abstract, *baja* = solo resúmenes de terceros o sin confirmar. Las cifras sueltas deben contrastarse con el artículo
antes de citarlas en otro sitio.

## Reglas con respaldo

| Tema | Fuente | Qué se puede afirmar | Confianza | Regla en la app |
|---|---|---|---|---|
| Volumen semanal | Schoenfeld, Ogborn y Krieger 2017 (*J Sports Sci*, 15 estudios / 34 grupos); Pelland et al. 2024 (meta-regresiones) | Más series semanales por músculo se asocian a más hipertrofia, con rendimientos decrecientes. Hay que distinguir series directas y "fraccionadas" (indirectas) | Media-alta | Un criterio por músculo principal: series semanales dentro del rango del objetivo (hipertrofia 10–20, fuerza 6–12, mixto 8–16). Las series indirectas cuentan 0,5. Se cuentan las series de trabajo planificadas en las rutinas; **el calentamiento no cuenta** (los estudios cuentan series exigentes, cerca del fallo) |
| Cercanía al fallo | Robinson et al. 2024 (55 estudios, RIR estimado); Grgic et al. 2021 | Efecto pequeño a favor de acabar las series más cerca del fallo; no hay evidencia de que el fallo total sea superior; el RIR estimado es poco fiable | Media | RIR opcional por serie; una serie marcada "al fallo" cuenta como RIR 0. Una serie al fallo no pide +1 rep al siguiente entreno |
| Progresión de carga | ACSM 2009 (*Med Sci Sports Exerc* 41(3):687–708) | Subir la carga un 2–10 % cuando se pueden hacer 1–2 reps por encima del objetivo en **dos sesiones seguidas**; el porcentaje bajo es para músculos pequeños | Alta (posición oficial) | Un salto superior al 10 % no se propone: antes se suman reps (hasta 2 por encima del tope). **Diferencia con el ACSM:** la app sube tras **una** sesión completando todas las series al tope (doble progresión habitual), no dos |
| Descansos | Schoenfeld et al. 2016 (1 vs 3 min, 21 hombres entrenados, 8 semanas); Singer et al. 2024 (meta-análisis bayesiano) | Descansar menos de ~60 s probablemente rinde peor; más de 60 s da un beneficio pequeño. No hay evidencia firme de 3 min frente a 2. La mayoría de participantes de Singer no estaban entrenados | Media | Criterio "descansos de al menos 60 s". No se exige más |
| Rango de repeticiones | Schoenfeld et al. 2021 (revisión narrativa) | Un rango amplio (≈6–20 reps) sirve para hipertrofia si las series acaban cerca del fallo | Media | Rangos aceptables por objetivo (`repsOk` en `src/coach/goals.ts`); sin rango definido, la progresión usa el del objetivo |

## Reglas propias de la app (no salen de un estudio)

- **Reps tras subir peso:** se estiman con Epley (`repsAtWeight` en `src/lib/stats.ts`, inversa de `estimate1RM`) y se limitan al rango. Ejemplo: 80 kg × 10 con salto de 2,5 kg → 82,5 kg × 9. Epley es una aproximación y pierde precisión con muchas repeticiones.
- **Subir con series fáciles:** si en **todas** las series anotaste 3 o más reps en reserva y llegaste al mínimo del rango, el entrenador propone subir aunque no hayas llegado al tope. El umbral (3) es una decisión de la app; las fuentes no fijan un valor.
- **Cada rutina progresa por separado:** solo se usan las sesiones de la misma rutina, porque en otra el ejercicio puede ir en otro orden o con más fatiga. Si nunca lo hiciste en esa rutina (o es un entreno libre), la última sesión de cualquier entreno se muestra como referencia, sin proponer subir.
- **Consolidar y volver al peso anterior:** si con el peso actual alguna serie no llega al mínimo del rango, se pide repetir el peso ("consolidar") en vez de +1 rep. Si pasa 2 sesiones seguidas, se propone volver al peso anterior (o bajar un salto) y subir de nuevo al completar el rango. Los umbrales son decisión de la app.
- **Tope del rango al fallo:** si llegaste al tope con RIR 0–1 anotado en todas las series, al subir peso el objetivo es el mínimo del rango en vez de la estimación de Epley (que sobreestima cuando no quedaba margen). Decisión de la app; confianza baja.
- **Estancamiento:** 3 sesiones sin superar tu mejor marca (1RM estimado, o reps máximas sin carga; el RIR cuenta como reps extra) → aviso. Con 4 o más sugiere otra variante o agarre, o quitar una serie durante una semana. Solo propone bajar el peso en el caso de "volver al peso anterior" de arriba.
- **Descarga automática (eliminada):** antes se bajaba un 10 % tras 4 sesiones sin mejorar. No encontré respaldo para esa regla concreta. Lo que vi sobre descargas (Coleman et al. 2024, una semana de descarga en un estudio supervisado) apunta a que no mejoran claramente la hipertrofia y que podrían reducir algo de fuerza; confianza baja, solo resúmenes. Esto no significa que las descargas sean malas, solo que la app no las impone.

## Avisos orientativos (no puntúan)

No encontré evidencia de un valor concreto, así que se muestran como notas y **no cuentan** en "N de M criterios":
máximo de series por músculo en una sesión ("volumen basura"), series por ejercicio, orden aislamiento/compuesto, volumen semanal alto,
frecuencia de 1 vez por semana (con el volumen igualado el efecto parece pequeño), proporción empuje/tirón y cuádriceps/isquios.

## Partes del músculo y agarres (orientativo, no puntúa)
- **Partes del músculo** (`REGIONS` y `REGION_FOCUS` en `src/coach/muscles.ts`): cada ejercicio reparte su peso entre las partes que más trabaja (p. ej. press inclinado → pecho superior; elevaciones laterales → deltoide lateral; extensión sobre la cabeza → cabeza larga del tríceps). Se basa en biomecánica y en algunos estudios de hipertrofia regional (p. ej. Maeo et al. 2023 sobre extensiones de tríceps por encima de la cabeza); la evidencia es limitada y el reparto es aproximado. Solo se muestra como desglose y como aviso `info` cuando pecho superior, deltoide lateral o posterior tienen menos de 2 series semanales.
- **El agarre cambia las partes** (`GRIP_REGION_FOCUS`, `regionFocus` en `src/coach/muscles.ts`): jalones, dominadas y remos abiertos/pronos reparten entre dorsal, espalda alta y deltoide posterior, y cerrados/neutros/supinos van al dorsal; press de banca cerrado suma cabezas lateral y medial del tríceps; curls neutros, con cuerda o pronos → braquial, cerrados → cabeza larga, abiertos → cabeza corta. Base: EMG y biomecánica (p. ej. Lusk et al. 2010 en jalones; Lehman 2005 en press cerrado; estudios de curl martillo y braquial); es activación, no hipertrofia medida, así que **confianza baja**. Solo reparte el peso dentro de cada músculo: el total del músculo no cambia y no puntúa. Se usa en el desglose hecho/planificado del Plan y en la gráfica de semanas de cada músculo.
- **Agarres** (`src/lib/variant.ts`): cambian qué parte trabaja más y cuánta carga mueves, así que el historial, los récords y la progresión van por ejercicio + agarre. No cambian el recuento por músculo.

## Fuentes consultadas

- Schoenfeld BJ, Ogborn D, Krieger JW. Dose-response relationship between weekly resistance training volume and increases in muscle mass. *J Sports Sci* 2017.
- Pelland JC, Remmert JF, Robinson ZP, Hinson SR, Zourdos MC. The resistance training dose-response: meta-regressions exploring the effects of weekly volume and frequency on muscle hypertrophy and strength gain. 2024.
- Robinson ZP et al. Exploring the dose-response relationship between estimated resistance training proximity to failure, strength gain, and muscle hypertrophy: a series of meta-regressions. 2024.
- Grgic J, Schoenfeld BJ et al. Effects of resistance training performed to repetition failure or non-failure on muscular strength and hypertrophy: a systematic review and meta-analysis. 2021.
- American College of Sports Medicine. Progression models in resistance training for healthy adults. *Med Sci Sports Exerc* 2009;41(3):687–708.
- Schoenfeld BJ et al. Longer interset rest periods enhance muscle strength and hypertrophy in resistance-trained men. *J Strength Cond Res* 2016.
- Singer A et al. Give it a rest: a systematic review with Bayesian meta-analysis on the effect of inter-set rest interval duration on muscle hypertrophy. *Front Sports Act Living* 2024.
- Schoenfeld BJ et al. No time to lift? Designing time-efficient training programs for strength and hypertrophy: a narrative review. *Sports Med* 2021.
- Coleman M et al. Gaining more from doing less? The effects of a one-week deload period during supervised resistance training on muscular adaptations. 2024.

No existe ningún plugin o skill de entrenamiento en los marketplaces configurados (busqué fitness, strength, workout, training, hypertrophy, gym, coach…); la base es esta literatura.

## Músculos añadidos (aductores, trapecio, lumbar)
- Se cuentan aparte en vez de mezclarlos en cuádriceps o espalda: aductores en máquina → aductores; encogimientos → trapecio; hiperextensiones y extensión lumbar → lumbar. Sentadillas, zancadas y búlgaras suman 0,5 a aductores (el aductor mayor trabaja en la sentadilla profunda; Kubo et al. 2019 vio hipertrofia de aductores con sentadilla); peso muerto y remos suman lumbar/trapecio como secundarios. Son **opcionales (`info`)**: no hay rango de series semanales con respaldo para ellos, así que no puntúan.
- La valoración semanal usa las series **apuntadas** en la última semana completa con entrenos (lo que de verdad hiciste), no las plantillas de las rutinas; las plantillas solo se usan si aún no hay ninguna semana con entrenos.
