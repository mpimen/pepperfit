# Evidencia detrás del Entrenador

Qué dice la literatura (según lo que pude leer) y cómo se traduce en reglas de la app. **Solo pude leer resúmenes, abstracts y
páginas secundarias; no los textos completos.** Cada fila indica la confianza: *alta* = varias fuentes coinciden, *media* = una
fuente o solo abstract, *baja* = solo resúmenes de terceros o sin confirmar. Las cifras sueltas deben contrastarse con el artículo
antes de citarlas en otro sitio.

## Reglas con respaldo

| Tema | Fuente | Qué se puede afirmar | Confianza | Regla en la app |
|---|---|---|---|---|
| Volumen semanal | Schoenfeld, Ogborn y Krieger 2017 (*J Sports Sci*, 15 estudios / 34 grupos); Pelland et al. 2024 (meta-regresiones) | Más series semanales por músculo se asocian a más hipertrofia, con rendimientos decrecientes. Hay que distinguir series directas y "fraccionadas" (indirectas) | Media-alta | Un criterio por músculo principal: series semanales dentro del rango del objetivo (hipertrofia 10–20, fuerza 6–12, mixto 8–16). Las series indirectas cuentan 0,5 |
| Cercanía al fallo | Robinson et al. 2024 (55 estudios, RIR estimado); Grgic et al. 2021 | Efecto pequeño a favor de acabar las series más cerca del fallo; no hay evidencia de que el fallo total sea superior; el RIR estimado es poco fiable | Media | RIR opcional por serie. Una serie al fallo (RIR 0) no pide +1 rep al siguiente entreno |
| Progresión de carga | ACSM 2009 (*Med Sci Sports Exerc* 41(3):687–708) | Subir la carga un 2–10 % cuando se pueden hacer 1–2 reps por encima del objetivo en **dos sesiones seguidas**; el porcentaje bajo es para músculos pequeños | Alta (posición oficial) | Un salto superior al 10 % no se propone: antes se suman reps (hasta 2 por encima del tope). **Diferencia con el ACSM:** la app sube tras **una** sesión completando todas las series al tope (doble progresión habitual), no dos |
| Descansos | Schoenfeld et al. 2016 (1 vs 3 min, 21 hombres entrenados, 8 semanas); Singer et al. 2024 (meta-análisis bayesiano) | Descansar menos de ~60 s probablemente rinde peor; más de 60 s da un beneficio pequeño. No hay evidencia firme de 3 min frente a 2. La mayoría de participantes de Singer no estaban entrenados | Media | Criterio "descansos de al menos 60 s". No se exige más |
| Rango de repeticiones | Schoenfeld et al. 2021 (revisión narrativa) | Un rango amplio (≈6–20 reps) sirve para hipertrofia si las series acaban cerca del fallo | Media | Rangos aceptables por objetivo (`repsOk` en `src/coach/goals.ts`); sin rango definido, la progresión usa el del objetivo |

## Reglas propias de la app (no salen de un estudio)

- **Reps tras subir peso:** se estiman con Epley (`repsAtWeight` en `src/lib/stats.ts`, inversa de `estimate1RM`) y se limitan al rango. Ejemplo: 80 kg × 10 con salto de 2,5 kg → 82,5 kg × 9. Epley es una aproximación y pierde precisión con muchas repeticiones.
- **Subir con series fáciles:** si en **todas** las series anotaste 3 o más reps en reserva y llegaste al mínimo del rango, el entrenador propone subir aunque no hayas llegado al tope. El umbral (3) es una decisión de la app; las fuentes no fijan un valor.
- **Estancamiento:** 3 sesiones sin superar tu mejor marca (1RM estimado, o reps máximas sin carga; el RIR cuenta como reps extra) → aviso. Con 4 o más sugiere variar el ejercicio o bajar el volumen una semana. **Nunca baja el peso por su cuenta.**
- **Descarga automática (eliminada):** antes se bajaba un 10 % tras 4 sesiones sin mejorar. No encontré respaldo para esa regla concreta. Lo que vi sobre descargas (Coleman et al. 2024, una semana de descarga en un estudio supervisado) apunta a que no mejoran claramente la hipertrofia y que podrían reducir algo de fuerza; confianza baja, solo resúmenes. Esto no significa que las descargas sean malas, solo que la app no las impone.

## Avisos orientativos (no puntúan)

No encontré evidencia de un valor concreto, así que se muestran como notas y **no cuentan** en "N de M criterios":
máximo de series por músculo en una sesión ("volumen basura"), series por ejercicio, orden aislamiento/compuesto, volumen semanal alto,
frecuencia de 1 vez por semana (con el volumen igualado el efecto parece pequeño), proporción empuje/tirón y cuádriceps/isquios.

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
