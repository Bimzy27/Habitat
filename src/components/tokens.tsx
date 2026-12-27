const files = import.meta.glob('../assets/icons/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const url = (name: string) => files[`../assets/icons/${name}.webp`]

/** The picture for each habit. Habits store the key, so never rename one. Drawn in game/art/tokens.js. */
export const TOKENS: Record<string, string> = {
  stretch: 'Longbow', gym: 'Iron weight', food: 'Roast leg', water: 'Water flask', steps: 'Winged boot', book: 'Spellbook', moon: 'Moon', calm: 'Candle', heart: 'Heart', pill: 'Tonic',
  sun: 'Sun', pen: 'Quill and ink', music: 'Lyre', code: 'Rune stone', leaf: 'Herbs', bike: 'Cart wheel', brush: 'Paintbrush', star: 'Star'
}
export const Token = ({ name, size = 30 }: { name: string; size?: number }) => <img className="token" src={url(name) ?? url('star')} width={size} height={size} alt="" draggable={false} />
