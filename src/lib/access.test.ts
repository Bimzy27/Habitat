import { expect, it } from 'vitest'
import { arrow } from './access'

it('arrow keys go round a row of choices, and other keys are left alone', () => {
  expect(arrow('ArrowRight', 0, 3)).toBe(1); expect(arrow('ArrowDown', 2, 3)).toBe(0); expect(arrow('ArrowLeft', 0, 3)).toBe(2); expect(arrow('End', 0, 3)).toBe(2); expect(arrow('Home', 2, 3)).toBe(0)
  expect(arrow('ArrowRight', 1, 3, true)).toBe(0); expect(arrow('Enter', 1, 3)).toBe(null); expect(arrow('Tab', 1, 3)).toBe(null)
})
