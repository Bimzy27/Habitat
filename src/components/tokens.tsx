import { tr } from '../lib/words'
const files = import.meta.glob('../assets/icons/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const url = (name: string) => files[`../assets/icons/${name}.webp`]

/** The picture for each habit. Habits store the key, so never rename one. Drawn in game/art/tokens.js. */
export const TOKENS: Record<string, string> = {
  stretch: tr('Longbow'), gym: tr('Iron weight'), food: tr('Roast leg'), water: tr('Water flask'), steps: tr('Winged boot'), book: tr('Spellbook'), moon: tr('Moon'), calm: tr('Candle'), heart: tr('Heart'), pill: tr('Tonic'),
  sun: tr('Sun'), pen: tr('Quill and ink'), music: tr('Lyre'), code: tr('Rune stone'), leaf: tr('Herbs'), bike: tr('Cart wheel'), brush: tr('Paintbrush'), star: tr('Star')
}
export const Token = ({ name, size = 30 }: { name: string; size?: number }) => <img className="token" src={url(name) ?? url('star')} width={size} height={size} alt="" draggable={false} />
