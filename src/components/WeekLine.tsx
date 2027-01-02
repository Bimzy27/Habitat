import type { readWeek } from '../lib/together'
import { tr } from '../lib/words'

/** Seven days of somebody else, oldest first: full, partly done, missed, and a gap for days without plans or that nobody knows about yet. */
export function WeekLine({ week }: { week: ReturnType<typeof readWeek> }) {
  if (!week) return null
  const known = week.filter(d => !!d), done = known.reduce((a, d) => a + d[0], 0), due = known.reduce((a, d) => a + d[1], 0)
  return <span className="weekline" role="img" aria-label={tr('{k} of {n} habits kept in the last 7 days', { k: done, n: due })}>{week.map((d, i) => <i key={i} className={!d || !d[1] ? 'gap' : d[1] > 0 && d[0] >= d[1] ? 'on' : d[0] > 0 ? 'part' : ''} />)}<b aria-hidden>{done}/{due}</b></span>
}
