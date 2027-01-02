import { useSyncExternalStore } from 'react'
import { type Call, type Clan, type Found, type Known, type Listed, readClans, readFound, readListed } from '../game/rules/clan'
import type { Flag } from '../game/rules/banner'
import type { Side } from '../game/rules/races'
import { labelled } from './lab'
import { readPlayer, type Player } from '../game/rules/standing'
import { today } from './dates'
import { call, type Sort } from './ranks'
import { readWeek } from './together'
import { tr } from './words'
import { push } from './notes'

/** The clans of the signed-in player, as the server tells them (supabase/migrations/*_clans.sql). Nothing of it is saved on the device. */
interface Store { user: string | null; mine: Clan[]; calls: Call[]; asked: Known[]; won: string[]; /** clans that let the player in since the last look */ letIn: Known[]; at: number | null; busy: boolean; error: string; pick: string | null; sort: Sort; rows: Player[]; weeks: Record<string, ReturnType<typeof readWeek>>; of: string | null } // of: the clan the rows belong to
const none = (): Store => ({ user: null, mine: [], calls: [], asked: [], won: [], letIn: [], at: null, busy: false, error: '', pick: null, sort: 'renown', rows: [], weeks: {}, of: null })
let c = none(), turn = 0
const subs = new Set<() => void>(), put = (p: Partial<Store>) => { c = { ...c, ...p }; subs.forEach(f => f()) }
export const useClans = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => c, () => c)
/** How many clans ask for the player, and how many people wait for their answer, for the note on the tile. */
export const asking = () => c.calls.length + c.mine.reduce((a, x) => a + (x.leads ? x.asks : 0), 0)
/** Which clans were asked last time, so a yes can be told. Only on this device. */
const ASKED = labelled('streakbound-clans-asked'), waited = (): string[] => { try { const x = JSON.parse(localStorage.getItem(ASKED) ?? '[]'); return Array.isArray(x) ? x : [] } catch { return [] } }
export const toldLetIn = () => put({ letIn: [] })

const SAYS: Record<string, string> = {
  clan_shape: tr('Use 3 to 24 letters and numbers. Single spaces, hyphens and apostrophes may stand between them.'), one_clan: tr('You lead a clan already. You can join others.'), clans_full: tr('You are in five clans, and more are not possible. Leave one first.'), clan_full: tr('This clan is full.'),
  no_clan: tr('This invitation does not work any more. Ask for a new one.'), no_player: tr('There is no player with that name.'), already_in: tr('That player is in the clan already.'), already_asked: tr('That player was asked already.'), was_removed: tr('That player was removed. Only the leader can invite them again.'),
  too_many_calls: tr('That is enough invitations for one day.'), leads_already: tr('That player leads another clan already.'), not_leader: tr('Only the leader can do that.'), not_member: tr('You are not in this clan any more.'), no_name: tr('Choose your name first.'), name_wait: tr('You can change the name once a day. Try again tomorrow.'), clan_closed: tr('This clan is not open to you right now.'), too_many_asks: tr('You are waiting for enough answers. Ask more clans later.'), not_asking: tr('That player no longer wants to join.'), they_full: tr('That player is in five clans already.'), banner_locked: tr('Your clan has not won that part yet.')
}
const ask = (name: string, args: object = {}) => call(name, args, SAYS)
export const clanNameRule = SAYS.clan_shape

/** Loads the clans, and the leaderboard of the one that is open. A slow answer to an older question is dropped. */
export async function loadClans(user: string, p: { pick?: string; sort?: Sort } = {}) {
  if (c.user !== user) c = none()
  const n = ++turn; put({ user, ...p, busy: true, error: '' })
  try {
    const { mine, calls, asked, won } = readClans(await ask('clans')); if (n !== turn) return
    const was = waited(), letIn = p.pick ? [] : mine.filter(x => !x.leads && was.includes(x.id)); try { localStorage.setItem(ASKED, JSON.stringify(asked.map(x => x.id))) } catch { /* then a yes is not told */ }
    const pick = mine.find(x => x.id === c.pick)?.id ?? mine[0]?.id ?? null; put({ mine, calls, asked, won, letIn: [...c.letIn, ...letIn], pick, at: Date.now(), ...(c.of !== pick && { rows: [], of: null }) })
    if (pick) { const rows = await ask('clan_board', { which: pick, sort: c.sort }); if (n !== turn) return; const all = (Array.isArray(rows) ? rows : []).flatMap(x => { const p = readPlayer(x); return p ? [{ p, week: readWeek(x.week, today()) }] : [] }); put({ rows: all.map(x => x.p), weeks: Object.fromEntries(all.map(x => [x.p.name, x.week])), of: pick }) }
    put({ busy: false })
  } catch (e) { if (n === turn) put({ busy: false, error: (e as Error).message }) }
}
export const clearClans = () => { turn++; c = none(); subs.forEach(f => f()) }

/** Everything below changes something and then loads it all again, so the page shows what the server says. */
const then = async (name: string, args: object, pick?: string) => { const got = await ask(name, args); if (c.user) await loadClans(c.user, { pick: pick ?? (typeof got === 'string' ? got : c.pick ?? undefined) }) }
export const makeClan = async (name: string, listed: boolean) => { const id = await ask('clan_make', { wanted: name }); let e: unknown = null; if (listed) try { await ask('clan_list', { which: id, listed }) } catch (x) { e = x } /* it is there all the same, and private */ if (c.user) await loadClans(c.user, { pick: String(id) }); if (e) push({ says: (e as Error).message }) }
export const renameClan = (id: string, name: string) => then('clan_rename', { which: id, wanted: name })
export const setBanner = (id: string, banner: Flag) => then('clan_banner', { which: id, banner })
export const setSide = (id: string, wanted: Side) => then('clan_side', { which: id, wanted })
export const lookClan = async (code: string): Promise<Found | null> => readFound(await ask('clan_look', { invite: code }))
export const joinClan = (code: string) => then('clan_join', { invite: code })
export const answerClan = (id: string, yes: boolean) => then('clan_answer', { which: id, yes }, yes ? id : undefined)
export const inviteTo = (id: string, player: string) => ask('clan_invite', { which: id, player_name: player })
export const leaveClan = (id: string) => then('clan_leave', { which: id })
export const endClan = (id: string) => then('clan_end', { which: id })
export const newLink = (id: string) => then('clan_relink', { which: id })
export const removeFrom = (id: string, player: string) => then('clan_remove', { which: id, player_name: player })
export const handOver = (id: string, player: string) => then('clan_hand', { which: id, player_name: player })
export const reportClan = (id: string) => ask('clan_report', { which: id })

// ---- public clans
export const findClans = async (words: string): Promise<Listed[]> => readListed(await ask('clan_find', { words }))
/** 'in' when a member had invited the player already. */
export const applyTo = async (id: string): Promise<'in' | 'asked'> => { const how = await ask('clan_apply', { which: id }) === 'in' ? 'in' : 'asked'; if (c.user) await loadClans(c.user, { pick: how === 'in' ? id : c.pick ?? undefined }); return how }
export const unapply = (id: string) => then('clan_unapply', { which: id })
export const listClan = (id: string, listed: boolean) => then('clan_list', { which: id, listed })
/** Who waits for the leader's answer, with what the leaderboard shows of them. */
export const whoAsks = async (id: string): Promise<Player[]> => { const l = await ask('clan_asking', { which: id }); return (Array.isArray(l) ? l : []).map(readPlayer).filter(p => !!p) }
export const decide = (id: string, player: string, yes: boolean) => then('clan_decide', { which: id, player_name: player, yes })
