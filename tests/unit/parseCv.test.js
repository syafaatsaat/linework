import { describe, expect, it } from 'vitest'
import { buildBlocks } from '../../src/cv/blocks.js'
import { parseCv } from '../../src/import/parseCv.js'
import { full, sample } from '../fixtures.js'

// Lines in the shape readDocx produces (see pdfLines.js), here built from
// Linework's own blocks: what importing one of its exports without the
// embedded data looks like.
function blocksToLines(blocks) {
  const line = (text, extra = {}) => ({ text, parts: [text], bullet: false, ...extra })
  const lines = []
  for (const b of blocks) {
    if (b.kind === 'header') {
      lines.push(line(b.name, { title: true }))
      if (b.contact) lines.push(line(b.contact))
      if (b.links) lines.push(line(b.links))
    } else if (b.kind === 'heading') {
      lines.push(line(b.label, { heading: true }))
    } else {
      if (b.primary) {
        const parts = [b.primary, b.meta].filter(Boolean)
        lines.push({ text: parts.join(' '), parts, bullet: false })
      }
      if (b.lead) lines.push(line(`${b.lead}: ${b.secondary}`))
      else if (b.secondary) lines.push(line(b.secondary))
      if (b.body) lines.push(line(b.body))
      for (const bullet of b.bullets) lines.push(line(bullet, { bullet: true }))
    }
  }
  return lines
}

describe('parseCv', () => {
  const { data, review, notes } = parseCv(blocksToLines(buildBlocks(sample)))

  it('reads the header', () => {
    expect(data.committed.general[0]).toEqual({
      name: 'Ada Tan',
      email: 'ada@example.com',
      phone: '+65 8123 4567',
      country: 'Singapore',
      linkedin: 'linkedin.com/in/adatan',
      github: 'github.com/adatan',
      portfolio: 'adatan.dev',
      summary: sample.committed.general[0].summary,
    })
    expect(notes).toEqual([])
  })

  it('keeps the section order and flags imported sections for review', () => {
    expect(data.order).toEqual(sample.order)
    expect(review).toEqual(sample.order)
  })

  it('reads skills, experience, education and projects', () => {
    expect(data.committed.skills).toEqual(sample.committed.skills)
    expect(data.committed.exp).toEqual([
      { company: 'Acme Pte Ltd', position: 'Senior Frontend Engineer', responsibilities: 'Led the design system rebuild\nCut bundle size by 40%', from: '2021-03', until: '' },
      { company: 'Globex', position: 'Frontend Developer', responsibilities: 'Built the checkout flow', from: '2018-07', until: '2021-02' },
    ])
    expect(data.committed.edu).toEqual(sample.committed.edu)
    expect(data.committed.projects).toEqual([{ name: 'Linework', link: 'github.com/ada/linework', description: 'A CV builder.' }])
  })

  it('reads volunteering, awards and publications', () => {
    const result = parseCv(blocksToLines(buildBlocks(full)))
    expect(result.data.order).toEqual(full.order)
    expect(result.data.committed.volunteer).toEqual(full.committed.volunteer)
    expect(result.data.committed.awards).toEqual(full.committed.awards)
    expect(result.data.committed.publications).toEqual([{ ...full.committed.publications[0], link: 'example.com/tokens' }])
    expect(result.notes).toEqual([])
  })

  it('maps heading variants of the new sections and puts the role first', () => {
    const line = (text, extra = {}) => ({ text, parts: [text], bullet: false, ...extra })
    const result = parseCv([
      line('Sam Lee', { title: true }),
      line('sam@example.com | 555 0100 200'),
      line('Community Involvement', { heading: true }),
      { text: 'Red Cross | Volunteer 2018 - 2020', parts: ['Red Cross | Volunteer', '2018 - 2020'], bullet: false },
      line('Honours and Awards', { heading: true }),
      { text: 'Best Paper Award, IEEE 2021', parts: ['Best Paper Award, IEEE', '2021'], bullet: false },
    ])
    expect(result.data.committed.volunteer).toEqual([
      { organization: 'Red Cross', role: 'Volunteer', description: '', from: '2018', until: '2020' },
    ])
    expect(result.data.committed.awards).toEqual([{ name: 'Best Paper Award', issuer: 'IEEE', date: '2021', description: '' }])
    expect(result.notes.join(' ')).not.toMatch(/Skipped/)
  })

  it('recognises common heading variants and letter-spaced headings', () => {
    const line = (text, extra = {}) => ({ text, parts: [text], bullet: false, ...extra })
    const result = parseCv([
      line('JAMIE RIVERA'),
      line('jamie@example.com | +1 555 010 2030'),
      line('E X P E R I E N C E'),
      { text: 'Designer at Initech Jan 2019 - Present', parts: ['Designer at Initech', 'Jan 2019 - Present'], bullet: false },
      line('Technical Skills'),
      line('Figma, Sketch; HTML'),
      line('Hobbies'),
      line('Climbing'),
      line('Languages'),
      line('English (native), Spanish: conversational'),
    ])
    expect(result.data.committed.general[0].name).toBe('Jamie Rivera')
    expect(result.data.committed.exp).toEqual([
      { company: 'Initech', position: 'Designer', responsibilities: '', from: '2019-01', until: '' },
    ])
    expect(result.data.committed.skills).toEqual([{ category: '', items: 'Figma, Sketch, HTML' }])
    expect(result.data.committed.languages).toEqual([
      { language: 'English', proficiency: 'Native' },
      { language: 'Spanish', proficiency: 'Conversational' },
    ])
    // Required sections that weren't found still appear, empty.
    expect(result.data.order).toEqual(['general', 'exp', 'skills', 'languages', 'edu'])
    expect(result.notes).toContain("Skipped sections Linework doesn't have: Hobbies.")
  })

  it('reads a long name from a PDF, picked by its larger text', () => {
    const line = (text, size) => ({ text, parts: [text], bullet: false, size })
    const result = parseCv([
      line('Muhammad Nur Syafaat Bin Mohamed Saat', 22),
      line('muhammad@example.com | +65 9123 4567 | Singapore', 12),
      line('Summary', 14),
      line('Aspiring web developer with hands-on experience.', 13),
    ])
    expect(result.data.committed.general[0].name).toBe('Muhammad Nur Syafaat Bin Mohamed Saat')
    expect(result.notes.join(' ')).not.toMatch(/name/)
  })

  it('keeps a heading with a note after it, but only when styled as a heading', () => {
    const headings = { projects: 'Projects (done using Claude Code)' }
    const custom = parseCv(blocksToLines(buildBlocks({ ...sample, headings })))
    expect(custom.data.headings).toEqual(headings)
    expect(custom.data.committed.projects).toHaveLength(1)
    expect(custom.data.committed.edu).toEqual(sample.committed.edu)

    const line = (text, size) => ({ text, parts: [text], bullet: false, size })
    const body = parseCv([line('Ada Tan', 22), line('Skills', 14), line('Languages: Python, Go', 13), line('Tools: Vite', 13)])
    expect(body.data.committed.skills).toEqual([
      { category: 'Languages', items: 'Python, Go' },
      { category: 'Tools', items: 'Vite' },
    ])
  })

  it('reads the header when the name is styled as a heading', () => {
    const line = (text, extra = {}) => ({ text, parts: [text], bullet: false, ...extra })
    const { data, notes } = parseCv([
      line('Ada Tan', { heading: true }),
      line('ada@example.com | +65 8123 4567 | LinkedIn | ada.dev | GitHub | Singapore', {
        links: [
          { text: 'LinkedIn', url: 'https://www.linkedin.com/in/adatan' },
          { text: 'ada.dev', url: 'https://www.ada.dev' },
          { text: 'GitHub', url: 'https://github.com/adatan' },
        ],
      }),
      line('Summary', { heading: true }),
      line('Engineer.'),
    ])
    expect(data.committed.general[0]).toEqual({
      name: 'Ada Tan',
      email: 'ada@example.com',
      phone: '+65 8123 4567',
      country: 'Singapore',
      linkedin: 'linkedin.com/in/adatan',
      github: 'github.com/adatan',
      portfolio: 'ada.dev',
      summary: 'Engineer.',
    })
    expect(notes).toEqual([])
  })

  it('still skips unknown sections after the contact details', () => {
    const line = (text, extra = {}) => ({ text, parts: [text], bullet: false, ...extra })
    const { data, notes } = parseCv([
      line('Curriculum Vitae', { heading: true }),
      line('Ada Tan', { heading: true }),
      line('Email me | +65 8123 4567', { links: [{ text: 'Email me', url: 'mailto:ada@example.com?subject=Hi' }] }),
      line('Key Strengths', { heading: true }),
      line('A long line about strengths that must not end up as the summary.'),
    ])
    expect(data.committed.general[0]).toMatchObject({ name: 'Ada Tan', email: 'ada@example.com', summary: '' })
    expect(notes).toContain("Skipped sections Linework doesn't have: Key Strengths.")
  })

  it('reads a plain bullet list of projects, with links showing or behind text', () => {
    const line = (text, extra = {}) => ({ text, parts: [text], bullet: true, ...extra })
    const { data } = parseCv([
      line('Projects (all built end to end with Claude Code)', { heading: true, bullet: false }),
      line('Linework: CV builder that runs in the browser. github.com/ada/linework'),
      line('Memory Legends: See See: a memory game. github.com/ada/memory-legends-see-see'),
      line('Holo Vault – a shopping app. GitHub', { links: [{ text: 'GitHub', url: 'https://github.com/ada/holo-vault' }] }),
    ])
    expect(data.headings).toEqual({ projects: 'Projects (all built end to end with Claude Code)' })
    expect(data.committed.projects).toEqual([
      { name: 'Linework', link: 'github.com/ada/linework', description: 'CV builder that runs in the browser.' },
      { name: 'Memory Legends: See See', link: 'github.com/ada/memory-legends-see-see', description: 'a memory game.' },
      { name: 'Holo Vault', link: 'github.com/ada/holo-vault', description: 'a shopping app.' },
    ])
  })

  it('uses the address behind a linked project name', () => {
    const { data } = parseCv([
      { text: 'Projects', parts: ['Projects'], bullet: false, heading: true },
      { text: 'Linework', parts: ['Linework'], bullet: false, links: [{ text: 'Linework', url: 'https://linework.example.com/' }] },
      { text: 'Built the editor', parts: ['Built the editor'], bullet: true },
    ])
    expect(data.committed.projects).toEqual([{ name: 'Linework', link: 'linework.example.com', description: 'Built the editor' }])
  })

  it('recognises headings that end like a standard one, merging repeats', () => {
    const line = (text, extra = {}) => ({ text, parts: [text], bullet: false, ...extra })
    const testing = [line('Software Testing Experience', { heading: true }), line('Tester, Ubisoft | May 2015 to Aug 2015')]
    expect(parseCv(testing).data.headings).toEqual({ exp: 'Software Testing Experience' })

    const both = parseCv([...testing, line('Other Experience', { heading: true }), line('Intern, SIT | Jan 2022 to Jul 2022')])
    expect(both.data.committed.exp.map((r) => r.company)).toEqual(['Ubisoft', 'SIT'])
    expect(both.data.headings).toBeUndefined()
  })

  it('notes missing contact details', () => {
    const result = parseCv([{ text: 'Sam Lee', parts: ['Sam Lee'], bullet: false, title: true }])
    expect(result.notes).toContain("Couldn't find your email, phone. Add them in General.")
  })
})
