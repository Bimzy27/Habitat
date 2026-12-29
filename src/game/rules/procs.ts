import { TUNING as T } from './tuning'

/**
 * What talents set loose in the fight: overcrits, lightning, poison and the like (talents.ts). Each number is a chance or a share, added up from the ranks he has.
 * worth() says what they come to on average, from his own crit, dodge and parry, so they feed each other in the rules just as they do on screen (../art/procs.js), where the same chances are rolled for real.
 */
export type Proc = 'riposte' | 'bleed' | 'over' | 'mega' | 'thirst' | 'cleave' | 'quake' | 'exec' | 'frenzy' | 'titan'
  | 'bounce' | 'venom' | 'double' | 'mark' | 'step' | 'first' | 'blast' | 'rain' | 'pierce'
  | 'bolt' | 'chain' | 'god' | 'burn' | 'frost' | 'echo' | 'star' | 'siphon' | 'void'
/** gold only shows in the fight: the coins themselves are counted in layers.ts. */
export type Procs = Partial<Record<Proc | 'gold', number>>
/** Good against many at once, or against one that stands for long. A boss fights alone, so what jumps to the next enemy is worth less there. */
export const CROWD: Proc[] = ['cleave', 'bounce', 'blast', 'chain', 'void', 'rain', 'pierce', 'first'], LONE: Proc[] = ['frenzy', 'exec', 'venom', 'burn']
const D = T.talents.dmg
/** How hard he hits on average, next to 1 for a plain hit, and the part of that which is critical. */
export function worth(p: Procs, s: { crit: number; dodge: number; parry: number }, boss = false): { hits: number; crits: number } {
  const n = (k: Proc) => (p[k] ?? 0) * (boss && CROWD.includes(k) ? T.talents.alone : !boss && LONE.includes(k) ? T.talents.brief : 1)
  const c = Math.min(1, s.crit + (1 - s.crit) * s.dodge * n('step')), crits = c * (2 + n('mark') + 2 * n('bleed') + n('over') * (2 + 4 * n('mega')))
  const more = n('riposte') * (s.dodge + s.parry) * D.riposte + n('cleave') + n('quake') * D.quake + n('exec') * T.talents.low + n('frenzy') + n('titan') * D.titan
    + n('bounce') + n('double') + n('venom') * D.venom + n('first') * T.talents.full + n('blast') * D.blast + c * n('rain') * D.rain + n('pierce') * D.pierce
    + n('bolt') * D.bolt * (1 + n('chain')) * (1 + n('god')) + n('burn') * D.burn + n('frost') * .5 + n('star') * D.star + c * n('void') * D.void
  return { hits: (1 - c + crits) * (1 + more), crits: crits / (1 - c + crits) }
}
