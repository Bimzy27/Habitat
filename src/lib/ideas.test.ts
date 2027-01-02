import { describe, expect, it } from 'vitest'
import { fromTemplate, likely, TEMPLATES } from './store'
import { stepOf } from './streaks'

describe('the first habit', () => {
  const like = (target: number, unit?: string) => ({ ...fromTemplate(TEMPLATES[0], 1), target, unit })
  it('goes up by five minutes at a time, and by one for anything that is counted', () => { expect(stepOf(like(30, 'minutes'))).toBe(5); expect(stepOf(like(10, 'minutes'))).toBe(1); expect(stepOf(like(8, 'glasses'))).toBe(1); expect(stepOf(like(30, 'pages'))).toBe(1); expect(stepOf(like(8000, 'steps'))).toBe(500) })
  it('needs no more than ten presses for any idea without a timer', () => { for (const t of TEMPLATES) if (!t.timer) expect(t.target / stepOf(like(t.target, t.unit)), t.name).toBeLessThanOrEqual(10) })
  it('gets a picture that fits what somebody typed', () => { for (const [name, icon] of [['Practise guitar', 'music'], ['30 pushups', 'gym'], ['Evening walk', 'steps'], ['Learn Spanish', 'code'], ['Read 10 pages', 'book']]) expect(likely(name), name).toBe(icon); expect(likely('Be kind')).toBeUndefined() })
})
