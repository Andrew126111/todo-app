import { describe, expect, it } from 'vitest'
import { splitLines } from './brainDump'

describe('splitLines', () => {
  it('makes one item per non-empty line and strips list markers', () => {
    const text = `
- buy milk
* call mom fri
• pay rent
1. book flights
2) pack
[ ] email prof
- [x] water plants

   just text
`
    expect(splitLines(text)).toEqual([
      'buy milk',
      'call mom fri',
      'pay rent',
      'book flights',
      'pack',
      'email prof',
      'water plants',
      'just text',
    ])
  })

  it('keeps hyphens and numbers that are part of the task', () => {
    expect(splitLines('re-read chapter 2\n2024 taxes')).toEqual(['re-read chapter 2', '2024 taxes'])
  })
})
