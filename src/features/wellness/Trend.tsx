import { formatDate, addDays } from '../../core/model'

export function Trend({
  title,
  first,
  last,
  values,
  selected,
  onPick,
  hours = false,
}: {
  title: string
  first: string
  last: string
  values: Map<string, number>
  selected?: string
  onPick?: (date: string) => void
  hours?: boolean
}) {
  const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)
  const span = days(first, last)
  const dots = [...values]
    .filter(([d]) => d >= first && d <= last)
    .sort(([a], [b]) => a.localeCompare(b))
  const min = hours ? 0 : 1
  let max = hours ? 8 : 5
  for (const [, n] of dots) if (n > max) max = Math.ceil(n)
  const x = (date: string) => (span ? 8 + (304 * days(first, date)) / span : 160)
  const y = (n: number) => 82 - (72 * (n - min)) / (max - min)
  const short = (date: string) =>
    formatDate(date, { day: 'numeric', month: 'short', year: '2-digit' })
  return (
    <figure className="well-chart">
      <figcaption>
        {title}
        <span>{hours ? 'Horas' : 'Escala 1–5'}</span>
      </figcaption>
      {dots.length ? (
        <>
          <div className="plot">
            <span>
              {max}
              <br />
              {min}
            </span>
            <svg
              role="img"
              aria-label={title + ' · ' + dots.length + ' registros'}
              viewBox="0 0 320 92"
              preserveAspectRatio="none"
              onClick={(e) => {
                if (!onPick) return
                const box = e.currentTarget.getBoundingClientRect()
                const ratio = (((e.clientX - box.left) * 320) / box.width - 8) / 304
                onPick(addDays(first, Math.max(0, Math.min(span, Math.round(ratio * span)))))
              }}
            >
              {[10, 46, 82].map((v) => (
                <path
                  key={v}
                  d={'M0 ' + v + 'H320'}
                  stroke="var(--control-border)"
                  strokeDasharray="2 4"
                  opacity=".45"
                />
              ))}
              {selected && (
                <path d={'M' + x(selected) + ' 0v92'} stroke="currentColor" opacity=".55" />
              )}
              <path
                d={dots
                  .map(
                    ([d, n], i) =>
                      (i && days(dots[i - 1][0], d) === 1 ? 'L' : 'M') + x(d) + ' ' + y(n),
                  )
                  .join(' ')}
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
              />
              {dots.map(([d, n]) => (
                <circle
                  key={d}
                  cx={x(d)}
                  cy={y(n)}
                  r={selected === d ? 5 : span > 40 ? 2.3 : 3.5}
                  fill="currentColor"
                >
                  <title>{short(d) + ' · ' + n}</title>
                </circle>
              ))}
            </svg>
          </div>
          <div className="plot-dates">
            <span>{short(first)}</span>
            {first !== last && <span>{short(last)}</span>}
          </div>
        </>
      ) : (
        <p className="muted">Sin registros en este periodo.</p>
      )}
    </figure>
  )
}
