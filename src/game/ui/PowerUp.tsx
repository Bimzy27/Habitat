import { ChevronRight } from 'lucide-react'
/** The bridge between the two sides: every habit due today fills one part, and a full bar is what drives the hero. */
export function PowerUp({ done, of, hours, onClick }: { done: number; of: number; hours: number; onClick: () => void }) {
  const full = done === of
  return <button className={'game powerup' + (full ? ' full' : '')} onClick={onClick} aria-label={`Hero power-up, ${done} of ${of} habits done`}>
    <span><b>{full ? 'Full day!' : 'Hero power-up'}</b><em>{full ? `+${Math.round(hours)} h of fighting` : `${done} of ${of}`}</em><i className="parts" aria-hidden>{Array.from({ length: of }, (_, i) => <i key={i} className={i < done ? 'on' : ''} />)}</i></span><ChevronRight size={22} />
  </button>
}
