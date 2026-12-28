import { describe, expect, it } from 'vitest'
import { headingHints } from '../../src/lib/headings.js'

describe('headingHints', () => {
  const hints = (text) => headingHints('projects', 'Projects', text)

  it('accepts standard headings, variants and notes after them', () => {
    for (const text of ['', 'Projects', 'Selected Projects', 'Projects (done using Claude Code)', 'Projects – open source']) {
      expect(hints(text), text).toEqual([])
    }
  })

  it('warns about headings an ATS may not recognise, or that name another section', () => {
    for (const text of ['Things I built', 'Projects done using Claude Code', 'Education']) {
      expect(hints(text), text).toHaveLength(1)
    }
  })
})
