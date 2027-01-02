import { useState } from 'react'
import { useDesk } from '../../lib/desk'
import { SCHOOL, SCHOOLS, type Attr } from '../rules/stats'
import { STANCE, type StanceId } from '../rules/stances'
import { Stances } from './Stances'
import { BUILDS_UP, FROM, REALMS } from '../rules/items'
import type { Kind, View } from '../rules/types'
import { low, num, pct, short, tr } from '../../lib/words'

const n0 = (n: number) => n >= 1e5 ? short(n) : num(n, n >= 100 ? 0 : 1), a = (n: number) => short(n)
type Row = [name: string, value: string, says: string]
const KIDS = (k: Attr) => (Object.keys(BUILDS_UP) as Kind[]).filter(x => BUILDS_UP[x] === k).map(x => low(FROM[x])).join(', ')

/** The character sheet. Tapping a line says what it does, with his own numbers. */
export function Character({ v }: { v: View }) {
  const desk = useDesk(), [at, setAt] = useState<StanceId>(v.stance), s = v.stances[at].sheet, [tab, setTab] = useState(0), [open, setOpen] = useState(''), st = STANCE[at], by = (k: Attr) => `${tr('Built by: {habits}.', { habits: KIDS(k) })}${lean(k)}`, lean = (k: Attr) => st.lean[k] > 1.1 ? ` ${tr('This stance gets more out of it than the others.')}` : st.lean[k] < .8 ? ` ${tr('This stance gets less out of it than the others.')}` : '', next = REALMS[v.realm].school
  const groups: [string, Row[]][] = [
    [tr('Attributes'), [
      [tr('Strength'), a(s.attr.str), `${tr('Gives {n} attack power, and helps to parry and block.', { n: a(s.attr.str * 2) })} ${by('str')}`], [tr('Agility'), a(s.attr.agi), `${tr('Gives {n} attack power and {k} armor, and raises critical strikes and dodge.', { n: a(s.attr.agi), k: a(s.attr.agi * 2) })} ${by('agi')}`],
      [tr('Stamina'), a(s.attr.sta), `${tr('Each point above 20 gives 15 health.')} ${by('sta')}`], [tr('Intellect'), a(s.attr.int), `${tr('Gives {n} mana and {k} spell power, and raises spell critical strikes.', { n: a(s.attr.int * 15), k: a(s.attr.int) })} ${by('int')}`],
      [tr('Spirit'), a(s.attr.spi), `${tr('Brings health and mana back between blows.')} ${by('spi')}`]
    ]],
    [tr('Attack'), [
      [tr('Damage per second'), n0(s.dps), tr('Weapon, attack power and spell power together, with misses and critical strikes counted in. 14 attack power add 1.')], [tr('Attack power'), a(s.ap), tr('From Strength, Agility and gear.')], [tr('Hit chance'), pct(1 - s.miss), tr('Misses {p} of the time, and {q} against bosses. Hit on gear takes that away.', { p: pct(s.miss), q: pct(s.missBoss) })],
      [tr('Critical strike'), pct(s.crit), tr('A critical strike does double damage.')], [tr('Expertise'), pct(s.expertise), tr('How often an enemy fails to dodge or parry you.')], [tr('Weapon skill'), a(s.skill), tr('Five for every level.')]
    ]],
    [tr('Magic'), [[tr('Spell power'), a(s.sp), tr('From Intellect and gear. Staves and wands use it best.')], [tr('Healing power'), a(s.heal), tr('Adds to how fast your hero recovers. A third of it counts as spell power.')], [tr('Spell critical'), pct(s.spellCrit), tr('A critical spell does double damage.')], [tr('Mana'), a(s.mana), tr('15 for each point of Intellect.')], [tr('Mana per 5 sec'), n0(s.mp5), tr('From Spirit and gear.')]]],
    [tr('Defense'), [
      [tr('Health'), a(s.health), tr('From Stamina and level.')], [tr('Armor'), a(s.armor), tr('Takes {p} off every blow. Never more than {max}.', { p: pct(s.absorb), max: pct(.75) })], [tr('Dodge'), pct(s.dodge), tr('A dodged blow does nothing at all.')], [tr('Parry'), pct(s.parry), tr('A parried blow does nothing, and leaves the enemy open.')],
      [tr('Block'), s.block ? pct(s.block) : tr('No shield'), s.block ? tr('Stops {n} damage each time.', { n: a(s.blockValue) }) : tr('Only a shield can block.')], [tr('Defense skill'), a(s.defense), tr('Five for every level, plus gear. Raises dodge, parry and block.')], [tr('Health per 5 sec'), n0(s.hp5), tr('From Spirit and gear.')]
    ]],
    [tr('Resistances'), SCHOOLS.map((k): Row => [SCHOOL[k], a(s.resist[k]), `${tr('Takes {p} off every blow of this magic.', { p: pct(s.resisted[k]) })}${k === next ? ` ${tr('It is the magic of {realm}, so it helps right now.', { realm: REALMS[v.realm].name })}` : ''}`])]
  ]
  const [name, rows] = groups[tab], line = ([k, val, says]: Row) => <div key={k}><button aria-expanded={open === k} onClick={() => setOpen(open === k ? '' : k)}><span>{k}</span><b>{val}</b></button>{open === k && <p>{says}</p>}</div>
  // With room for all of it, nothing hides behind a tab.
  const pick = <Stances v={v} at={at} onPick={setAt} />
  if (desk) return <>{pick}<div className="stats sheets">{groups.map(([g, list]) => <section key={g} className="lines" aria-label={g}><h3>{g}</h3>{list.map(line)}</section>)}</div></>
  return <div className="stats">{pick}<div className="slots five" role="tablist" aria-label={tr('Stats')}>{groups.map(([g], i) => <button key={g} role="tab" aria-selected={tab === i} onClick={() => { setTab(i); setOpen('') }}>{g}</button>)}</div>
    <div className="lines" role="tabpanel" aria-label={name}>{rows.map(line)}</div></div>
}
