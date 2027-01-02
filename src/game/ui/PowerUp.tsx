import { ChevronRight } from 'lucide-react'
import { tr } from '../../lib/words'
/** The bridge between the two sides: every habit due today fills one part, and a full bar is what drives the hero. */
export function PowerUp({ done, of, hours, onClick }: { done: number; of: number; hours: number; onClick: () => void }) {
  const full = done === of
  return <button className={'game powerup' + (full ? ' full' : '')} onClick={onClick} aria-label={tr("Today's habits, {k} of {n} habits done", { k: done, n: of })}>
    <span><b>{full ? tr('Full day!') : tr("Today's habits")}</b><em>{full ? tr('+{n} h of fighting', { n: Math.round(hours) }) : tr('{n} of {max}', { n: done, max: of })}</em><i className="parts" aria-hidden>{Array.from({ length: of }, (_, i) => <i key={i} className={i < done ? 'on' : ''} />)}</i></span><ChevronRight size={22} />
  </button>
}
