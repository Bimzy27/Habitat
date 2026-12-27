import { useState } from 'react'
import { SCHOOLS, STAT, type Attr } from '../rules/stats'
import { BUILDS_UP, FROM, REALMS } from '../rules/items'
import type { Kind, View } from '../rules/types'

const pct = (n: number) => `${(n * 100).toFixed(1)}%`, n0 = (n: number) => n >= 100 ? Math.round(n).toLocaleString() : (Math.round(n * 10) / 10).toString(), a = (n: number) => Math.round(n).toLocaleString()
type Row = [name: string, value: string, says: string]
const KIDS = (k: Attr) => (Object.keys(BUILDS_UP) as Kind[]).filter(x => BUILDS_UP[x] === k).map(x => FROM[x].toLowerCase()).join(', ')

/** The character sheet. Tapping a line says what it does, with his own numbers. */
export function Character({ v }: { v: View }) {
  const s = v.sheet, [tab, setTab] = useState(0), [open, setOpen] = useState(''), st = v.style, an = `${/^[aeiou]/i.test(st.name) ? 'An' : 'A'} ${st.name}`, lean = (k: Attr) => st.lean[k] > 1.1 ? ` ${an} gets more out of it than most.` : st.lean[k] < .8 ? ` ${an} gets less out of it than most.` : '', next = REALMS[v.realm].school
  const groups: [string, Row[]][] = [
    ['Attributes', [
      ['Strength', a(s.attr.str), `Gives ${a(s.attr.str * 2)} attack power, and helps to parry and block. Built by: ${KIDS('str')}.${lean('str')}`], ['Agility', a(s.attr.agi), `Gives ${a(s.attr.agi)} attack power and ${a(s.attr.agi * 2)} armor, and raises critical strikes and dodge. Built by: ${KIDS('agi')}.${lean('agi')}`],
      ['Stamina', a(s.attr.sta), `Each point above 20 gives 15 health. Built by: ${KIDS('sta')}.${lean('sta')}`], ['Intellect', a(s.attr.int), `Gives ${a(s.attr.int * 15)} mana and ${a(s.attr.int)} spell power, and raises spell critical strikes. Built by: ${KIDS('int')}.${lean('int')}`],
      ['Spirit', a(s.attr.spi), `Brings health and mana back between blows. Built by: ${KIDS('spi')}.${lean('spi')}`]
    ]],
    ['Attack', [
      ['Damage per second', n0(s.dps), 'Weapon, attack power and spell power together, with misses and critical strikes counted in. 14 attack power add 1.'], ['Attack power', a(s.ap), 'From Strength, Agility and gear.'], ['Hit chance', pct(1 - s.miss), `He misses ${pct(s.miss)} of the time, and ${pct(s.missBoss)} against bosses. Hit on gear takes that away.`],
      ['Critical strike', pct(s.crit), 'A critical strike does double damage.'], ['Expertise', pct(s.expertise), 'How often an enemy fails to dodge or parry him.'], ['Weapon skill', a(s.skill), 'Five for every level.']
    ]],
    ['Magic', [['Spell power', a(s.sp), 'From Intellect and gear. Staves and wands use it best.'], ['Healing power', a(s.heal), 'Adds to how fast he recovers. A third of it counts as spell power.'], ['Spell critical', pct(s.spellCrit), 'A critical spell does double damage.'], ['Mana', a(s.mana), '15 for each point of Intellect.'], ['Mana per 5 sec', n0(s.mp5), 'From Spirit and gear.']]],
    ['Defense', [
      ['Health', a(s.health), 'From Stamina and his level.'], ['Armor', a(s.armor), `Takes ${pct(s.absorb)} off every blow. Never more than 75%.`], ['Dodge', pct(s.dodge), 'A dodged blow does nothing at all.'], ['Parry', pct(s.parry), 'A parried blow does nothing, and leaves the enemy open.'],
      ['Block', s.block ? pct(s.block) : 'No shield', s.block ? `Stops ${a(s.blockValue)} damage each time.` : 'Only a shield can block.'], ['Defense skill', a(s.defense), 'Five for every level, plus gear. Raises dodge, parry and block.'], ['Health per 5 sec', n0(s.hp5), 'From Spirit and gear.']
    ]],
    ['Resistances', SCHOOLS.map((k): Row => [STAT[k].replace(' Resistance', ''), a(s.resist[k]), `Takes ${pct(s.resisted[k])} off ${k} damage.${k === next ? ` This is the magic of ${REALMS[v.realm].name}, so it helps right now.` : ''}`])]
  ]
  const [name, rows] = groups[tab]
  return <div className="stats"><div className="slots five" role="tablist" aria-label="Stats">{groups.map(([g], i) => <button key={g} role="tab" aria-selected={tab === i} onClick={() => { setTab(i); setOpen('') }}>{g}</button>)}</div>
    <div className="lines" role="tabpanel" aria-label={name}>{rows.map(([k, val, says]) => <div key={k}><button aria-expanded={open === k} onClick={() => setOpen(open === k ? '' : k)}><span>{k}</span><b>{val}</b></button>{open === k && <p>{says}</p>}</div>)}</div></div>
}
