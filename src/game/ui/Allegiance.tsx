import { useState } from 'react'
import type { State } from '../../lib/types'
import { Sheet } from '../../components/ui'
import { become } from '../rules/game'
import { ITEM } from '../rules/items'
import { RACES, SIDES, STYLES, raceOf, type RaceId, type Side, type StyleId } from '../rules/races'
import { ItemIcon, PixelButton, Portrait } from './bits'
import { play } from './useGame'

const CREST: Record<Side, string> = { dawn: 'of-aegis', maw: 'sh-dragon' }
/** Pick a side, a people and, before the first chest, a first weapon. Can be changed at any time and costs nothing. */
export function Allegiance({ s, onClose }: { s: State; onClose: () => void }) {
  const g = s.game, fresh = !g.loot['chest-0'], [side, setSide] = useState<Side>(raceOf(g.race).side), [race, setRace] = useState<RaceId>(raceOf(g.race).id), [path, setPath] = useState<StyleId>((g.path as StyleId) ?? 'heavy'), r = raceOf(race), first = STYLES.find(x => x.id === path)!
  const turn = (to: Side) => { if (to === side) return; setSide(to); setRace(RACES.find(x => x.side === to)!.id) }
  // The first weapon is shown in his hand, so the choice can be seen and not only read.
  const worn = fresh ? Object.fromEntries(first.first.map(id => [ITEM[id].slot, id])) : g.worn
  return <Sheet title="Choose your side" onClose={onClose} foot={<PixelButton main onClick={() => { play(x => become(x, race, fresh ? path : undefined)); onClose() }}>Fight as {/^[aeiou]/i.test(r.name) ? 'an' : 'a'} {r.name.toLowerCase()}</PixelButton>}>
    <div className={'game pick ' + side}>
      <div className="sides" role="radiogroup" aria-label="Side">{(Object.keys(SIDES) as Side[]).map(k => <button key={k} role="radio" aria-checked={side === k} className={k} onClick={() => turn(k)}><ItemIcon id={CREST[k]} size={44} /><b>{SIDES[k].name}</b><small>{SIDES[k].motto}</small></button>)}</div>
      <p>{SIDES[side].about}</p>
      <div className="who"><Portrait worn={worn} race={race} realm={side === 'dawn' ? 0 : 5} tier={1} motion={s.settings.motion} className="big-hero" shot={[1.5, -10, -66]} label={`${r.name} hero`} /><div><h3>{r.name}</h3><p>{r.about}</p><p className="trait">{r.trait}</p></div></div>
      <div className="slots" role="radiogroup" aria-label="People">{RACES.filter(x => x.side === side).map(x => <button key={x.id} role="radio" aria-checked={race === x.id} aria-selected={race === x.id} onClick={() => setRace(x.id)}>{x.name}</button>)}</div>
      {fresh ? <><h3>Your first weapon</h3><div className="styles" role="radiogroup" aria-label="First weapon">{STYLES.map(x => <button key={x.id} role="radio" aria-checked={path === x.id} onClick={() => setPath(x.id)}><ItemIcon id={x.first[0]} size={38} /><b>{x.name}</b><small>{x.about}</small></button>)}</div>
        <p>Your fighting style always follows the weapon in hand, so nothing here is final.</p></> : <p>Your fighting style follows the weapon in hand. Level, gear and talents stay exactly as they are.</p>}
    </div>
  </Sheet>
}
