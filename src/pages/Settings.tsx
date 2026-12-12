import { getThemePref, setThemePref, type ThemePref } from '../lib/theme'
import { useRef, useState } from 'react'
import { useSettings } from '../db/hooks'
import { exportAll, importAll, setSetting } from '../db/repo'
import { formatClock, formatKg, parseNumber } from '../lib/format'
import { GOALS } from '../coach/goals'
import { backupLabel, deliverBackup } from '../lib/backup'
import type { Goal } from '../db/types'
import { useConfirm } from '../components/confirm'
import { Button, Card, Header, Segmented, Spinner } from '../components/ui'

export default function Settings() {
  const [theme, setTheme] = useState<ThemePref>(getThemePref)
  const settings = useSettings()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [ask, dialog] = useConfirm()

  if (!settings) return <Spinner />

  async function doExport() {
    const data = await exportAll()
    const how = await deliverBackup(JSON.stringify(data), `pepperfit-${new Date().toISOString().slice(0, 10)}.json`)
    if (how === 'cancelled') return
    await setSetting('lastBackupAt', Date.now())
    setMsg(`${how === 'shared' ? 'Compartidos' : 'Exportados'} ${data.workouts.length} entrenos y ${data.routines.length} rutinas.`)
  }

  async function doImport(file: File) {
    setMsg(null)
    try {
      // se lee antes de preguntar: en iOS el archivo puede dejar de ser legible si el selector se reinicia
      const data = JSON.parse(await file.text()) as { workouts?: unknown[]; routines?: unknown[] }
      const n = Array.isArray(data.workouts) ? data.workouts.length : 0
      const ok = await ask({
        title: '¿Importar esta copia?',
        message: `Reemplaza TODOS los datos actuales por los del archivo (${n} entrenos). No se puede deshacer.`,
        confirmLabel: 'Importar',
        danger: true,
      })
      if (!ok) return
      await importAll(data)
      setMsg('Datos importados correctamente.')
    } catch (e) {
      setMsg(e instanceof SyntaxError ? 'El archivo no es un JSON válido' : e instanceof Error ? e.message : 'Error al importar')
    }
  }

  return (
    <>
      {dialog}
      <Header large title="Ajustes" />
      <div className="space-y-4 p-4">
        <Card className="p-4">
          <label className="flex items-center justify-between gap-3">
            <span>Descanso por defecto</span>
            <select
              className="rounded-md border border-line-strong bg-field px-2 py-1.5"
              value={settings.defaultRestSeconds}
              onChange={(e) => setSetting('defaultRestSeconds', Number(e.target.value))}
            >
              {[0, 30, 45, 60, 90, 120, 150, 180, 240, 300].map((s) => (
                <option key={s} value={s}>
                  {s === 0 ? 'Desactivado' : formatClock(s)}
                </option>
              ))}
            </select>
          </label>
          <p className="mt-2 text-xs text-faint">Se aplica a los ejercicios nuevos que añadas. Unidades: kg.</p>
        </Card>

        <Card className="flex items-center justify-between gap-3 p-4">
          <span>
            <h2 className="font-semibold">Apariencia</h2>
            <span className="block text-xs text-faint">«Sistema» sigue el modo claro u oscuro del móvil.</span>
          </span>
          <Segmented
            label="Tema"
            value={theme}
            onChange={(v) => (setTheme(v), setThemePref(v))}
            options={[
              { value: 'system', label: 'Sistema' },
              { value: 'light', label: 'Claro' },
              { value: 'dark', label: 'Oscuro' },
            ]}
          />
        </Card>

        <Card className="space-y-3 p-4">
          <div>
            <h2 className="font-semibold">Tus datos</h2>
            <p className="text-xs text-faint">Opcionales. Solo se guardan en este dispositivo.</p>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>
              Figura
              <span className="block text-xs text-faint">Solo para el dibujo del cuerpo en el Entrenador.</span>
            </span>
            <Segmented
              label="Figura"
              value={settings.sex}
              onChange={(x) => setSetting('sex', settings.sex === x ? null : x)}
              options={[
                { value: 'hombre', label: 'Hombre' },
                { value: 'mujer', label: 'Mujer' },
              ]}
            />
          </div>
          <label className="flex items-center justify-between gap-3">
            <span>
              Peso corporal
              <span className="block text-xs text-faint">Se suma en las gráficas de dominadas, fondos y otros de peso corporal.</span>
            </span>
            <span className="flex shrink-0 items-center gap-1">
              <input
                key={settings.bodyWeightKg ?? 'none'}
                type="text"
                inputMode="decimal"
                className="w-20 rounded-md border border-line-strong bg-field px-2 py-1.5 text-right text-[16px]"
                defaultValue={settings.bodyWeightKg != null ? formatKg(settings.bodyWeightKg) : ''}
                placeholder="—"
                onBlur={(e) => {
                  const n = parseNumber(e.target.value)
                  void setSetting('bodyWeightKg', n != null && n >= 25 && n <= 300 ? n : null)
                }}
              />
              kg
            </span>
          </label>
        </Card>

        <Card className="space-y-4 p-4">
          <h2 className="font-semibold">Entrenador</h2>
          <div>
            <div className="mb-2 text-sm text-muted">Objetivo</div>
            <div className="grid grid-cols-3 rounded-xl bg-field p-1 text-sm font-semibold">
              {(Object.keys(GOALS) as Goal[]).map((g) => (
                <button
                  key={g}
                  className={`rounded-lg py-1.5 ${settings.goal === g ? 'bg-card text-ink shadow-sm' : 'text-muted'}`}
                  onClick={() => setSetting('goal', g)}
                >
                  {GOALS[g].label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-faint">
              Reps por defecto {GOALS[settings.goal].reps.join('–')} · {GOALS[settings.goal].weeklySets.join('–')} series semanales por músculo. Los rangos que pongas en
              cada rutina tienen prioridad.
            </p>
          </div>
          <label className="flex items-center justify-between gap-3">
            <span>
              Objetivos de sobrecarga en el entreno
              <span className="block text-xs text-faint">Sugiere peso y reps para progresar en vez de repetir la última sesión</span>
            </span>
            <input
              type="checkbox"
              className="h-6 w-6 shrink-0 accent-[var(--color-accent)]"
              checked={settings.progressionHints}
              onChange={(e) => setSetting('progressionHints', e.target.checked)}
            />
          </label>
          <label className="flex items-center justify-between gap-3">
            <span>
              Anotar esfuerzo (reps en reserva)
              <span className="block text-xs text-faint">Opcional por serie. Con él, el entrenador sabe si una serie fue fácil o al límite</span>
            </span>
            <input
              type="checkbox"
              className="h-6 w-6 shrink-0 accent-[var(--color-accent)]"
              checked={settings.trackRir}
              onChange={(e) => setSetting('trackRir', e.target.checked)}
            />
          </label>
        </Card>

        <Card className="space-y-3 p-4">
          <h2 className="font-semibold">Copia de seguridad</h2>
          <p className="text-sm text-muted">
            Tus datos se guardan solo en este dispositivo. Exporta de vez en cuando para no perderlos (o para pasarlos a otro móvil).
          </p>
          <p className="text-sm font-medium text-ink-2">{backupLabel(settings.lastBackupAt)}</p>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={doExport}>
              Exportar
            </Button>
            <Button className="flex-1" variant="secondary" onClick={() => fileRef.current?.click()}>
              Importar
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const input = e.target
              const f = input.files?.[0]
              if (f) void doImport(f).finally(() => (input.value = '')) // permite elegir el mismo archivo otra vez
            }}
          />
          {msg && <p className="text-sm text-accent">{msg}</p>}
        </Card>

        <Card className="p-4 text-sm text-muted">
          <h2 className="mb-1 font-semibold text-ink">Instalar en el móvil</h2>
          <p>
            <b>Android (Chrome):</b> menú ⋮ → "Instalar aplicación".
            <br />
            <b>iPhone (Safari):</b> botón Compartir → "Añadir a pantalla de inicio".
          </p>
        </Card>
      </div>
    </>
  )
}
