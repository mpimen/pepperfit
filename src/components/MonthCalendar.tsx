import { addMonths, dayKey, formatMonth, monthGrid } from '../lib/calendar'

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

/** Calendario mensual: los días con entreno van marcados y se pueden tocar. */
export function MonthCalendar({
  year,
  month,
  trained,
  selected,
  onMonth,
  onSelect,
}: {
  year: number
  month: number
  /** nº de entrenos por día (clave `AAAA-MM-DD`) */
  trained: Map<string, number>
  selected: string | null
  onMonth: (m: { year: number; month: number }) => void
  onSelect: (day: string | null) => void
}) {
  const today = dayKey(Date.now())
  const now = new Date()
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth()

  return (
    <div>
      <div className="flex items-center justify-between">
        <button
          className="grid h-10 w-10 place-items-center rounded-full text-xl text-muted active:bg-field"
          aria-label="Mes anterior"
          onClick={() => onMonth(addMonths(year, month, -1))}
        >
          ‹
        </button>
        <h2 className="text-[17px] font-bold tracking-tight first-letter:uppercase">{formatMonth(year, month)}</h2>
        <button
          className="grid h-10 w-10 place-items-center rounded-full text-xl text-muted active:bg-field disabled:opacity-30"
          aria-label="Mes siguiente"
          disabled={isCurrentMonth}
          onClick={() => onMonth(addMonths(year, month, 1))}
        >
          ›
        </button>
      </div>

      <div className="mt-2 grid grid-cols-7 text-center text-xs font-medium text-faint" aria-hidden>
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-1" role="grid">
        {monthGrid(year, month)
          .flat()
          .map((d, i) => {
            if (!d) return <div key={`x${i}`} />
            const key = dayKey(d)
            const count = trained.get(key) ?? 0
            const isSel = key === selected
            const isToday = key === today
            const label = `${d.getDate()}${count ? `, ${count === 1 ? '1 entreno' : `${count} entrenos`}` : ''}`
            return (
              <div key={key} className="flex justify-center">
                <button
                  aria-label={label}
                  aria-pressed={isSel}
                  disabled={count === 0}
                  onClick={() => onSelect(isSel ? null : key)}
                  className={`relative grid h-10 w-10 place-items-center rounded-full text-[15px] tabular-nums transition ${
                    isSel
                      ? 'bg-iron font-semibold text-iron-ink'
                      : count
                        ? 'bg-accent font-semibold text-white active:bg-accent-strong'
                        : isToday
                          ? 'font-semibold text-accent ring-1 ring-accent/40'
                          : 'text-ink-2'
                  }`}
                >
                  {d.getDate()}
                  {count > 1 && (
                    <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-card px-1 text-[10px] font-bold text-accent ring-1 ring-accent/40">
                      {count}
                    </span>
                  )}
                </button>
              </div>
            )
          })}
      </div>
    </div>
  )
}
