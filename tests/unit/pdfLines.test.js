import { describe, expect, it } from 'vitest'
import { pdfItemsToLines } from '../../src/import/pdfLines.js'

const item = (str, x, y, size = 10) => ({ str, transform: [size, 0, 0, size, x, y], width: str.length * size * 0.5, height: size })

describe('pdfItemsToLines', () => {
  it('ignores a larger list marker when sizing a line, and joins wrapped bullets', () => {
    const lines = pdfItemsToLines([
      {
        items: [
          item('Skills', 72, 700, 11),
          item('●', 84, 680, 11),
          item('Testing: evaluating', 102, 680),
          item('AI training data', 102, 666),
          item('●', 84, 650, 11),
          item('Languages: Python', 102, 650),
        ],
      },
    ])
    expect(lines.map(({ text, bullet, size }) => [text, bullet, size])).toEqual([
      ['Skills', false, 11],
      ['Testing: evaluating AI training data', true, 10],
      ['Languages: Python', true, 10],
    ])
  })

  it('attaches hyperlinks to the line and text they cover', () => {
    const [first, second] = pdfItemsToLines([
      {
        items: [item('ada@example.com | ', 72, 700), item('LinkedIn', 162, 700), item('Summary', 72, 680)],
        links: [{ url: 'https://linkedin.com/in/ada', rect: [162, 698, 202, 710] }],
      },
    ])
    expect(first.links).toEqual([{ text: 'LinkedIn', url: 'https://linkedin.com/in/ada' }])
    expect(second.links).toBeUndefined()
  })
})
