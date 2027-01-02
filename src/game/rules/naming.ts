import type { Side } from './races'

/**
 * What the hero is called. Everybody names theirs while making them, long before there is an account, so a name is kept on the hero (`name` in Game) and nobody else sees it. It turns
 * into the name others see only when the player joins the leaderboard (claim_name on the server), which is where it has to be free. Until then two heroes may share one.
 */
export const nameOk = (n: unknown): n is string => typeof n === 'string' && /^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(n)
/** A sign that no name may hold, or a wrong beginning. What is only too short yet is left alone while somebody types. */
export const nameOdd = (n: string) => !/^([A-Za-z][A-Za-z0-9_]*)?$/.test(n)

// Names for who has no idea of their own. They go through the server's own rules, so nothing in here may be a word that is barred there, and none is a name from another game.
const PARTS: Record<Side, [string[], string[]]> = {
  dawn: [['Oath', 'Dawn', 'Iron', 'Star', 'Silver', 'Stone', 'Bright', 'Storm', 'True', 'Sun', 'Frost', 'Hearth', 'Oak', 'Lion', 'Gold'], ['ward', 'guard', 'song', 'helm', 'brand', 'crest', 'vow', 'shield', 'heart', 'mark', 'warden', 'strider']],
  maw: [['Skull', 'Grim', 'Ash', 'Bone', 'Rage', 'Night', 'Thorn', 'Hex', 'Gloom', 'Iron', 'Raven', 'Wolf', 'Cinder', 'Dread'], ['fang', 'maw', 'claw', 'jaw', 'tusk', 'howl', 'stalker', 'scar', 'spite', 'snarl', 'axe', 'grin']]
}
/** Every name that can be offered for a side. Two parts that would double a letter are left out. */
export const namesFor = (side: Side): string[] => PARTS[side][0].flatMap(a => PARTS[side][1].filter(b => a.at(-1) !== b[0]).map(b => a + b))
/** One of them, never the same twice in a row. */
export const someName = (side: Side, not = '', luck: () => number = Math.random): string => { const all = namesFor(side).filter(n => n !== not); return all[Math.floor(luck() * all.length)] }
/** Three names close to one that somebody else has already. */
export const nearName = (name: string, luck: () => number = Math.random): string[] => { const out = new Set<string>(), stem = name.slice(0, 13); for (let i = 0; out.size < 3; i++) out.add(stem + (out.size === 1 ? '_' : '') + (10 + (Math.floor(luck() * 90) + i) % 90)); return [...out] }
