import { bareUrl } from '../lib/format.js'
import { matchAnnotatedHeading, matchHeading, matchLooseHeading } from '../lib/headings.js'
import { PROFICIENCY_LEVELS, SECTION_TYPES, SUMMARY_MAX } from '../sections/types.js'

// Rule-based mapping from extracted lines (see pdfLines.js) to Linework's
// sections. Works well on single-column CVs with standard headings, including
// Linework's own PDFs; layouts with columns or tables come out rougher, which
// is why imported sections are flagged for the user to check.
//
// Returns { data: { order, committed, headings? }, review: [sectionKey], notes: [string] }.

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const DATE = `(?:${MONTH}\\.?\\s+\\d{4}|\\d{1,2}[/.]\\d{4}|\\d{4}-\\d{2}|(?:19|20)\\d{2})`
const PRESENT = '(?:present|current|now|today|ongoing)'
const RANGE = new RegExp(`(${DATE})\\s*(?:–|—|-|to|until|till)\\s*(${DATE}|${PRESENT})`, 'i')
const ONLY_DATE = new RegExp(`^(${DATE})$`, 'i')

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/
const PHONE = /\+?\d[\d\s().-]{6,}\d/
// A link needs a scheme, www., or a common domain ending, so "Node.js" isn't one.
const URL = /\bhttps?:\/\/[^\s|,]+|\b(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|dev|io|org|net|app|me|co|ai|sg|uk|us|ca|au|de|xyz|site|page|tech|edu|gov|info|so|design)\b(?:\/[^\s|,]*)?/gi
const DEGREE = /\b(b\.?sc|b\.?a|b\.?eng|b\.?com|m\.?sc|m\.?a|m\.?eng|mba|ph\.?d|bachelor|master|doctor|diploma|degree|certificate|associate|a[- ]levels?|o[- ]levels?|high school|gce|igcse|honours|hons)\b/i

// Words that mark a line as a job title rather than a company name.
const JOB_TITLE = /\b(engineer|developer|manager|designer|analyst|intern|lead|director|consultant|specialist|officer|assistant|architect|scientist|coordinator|administrator|head|executive|associate|technician|teacher|lecturer|nurse|researcher|programmer|founder|ceo|cto|cfo|vp|president|accountant|editor|writer|producer|supervisor|representative|advisor|trainee|apprentice|owner|partner|tutor|instructor|strategist|marketer|recruiter|planner|operator|agent|clerk)s?\b/i

const words = (s) => s.split(/\s+/).filter(Boolean).length

// "JAMIE RIVERA" → "Jamie Rivera"; mixed-case names are left alone.
const fixCaps = (s) => (/[a-z]/.test(s) ? s : s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (c) => c.toUpperCase()))

// Titles above the name or contact details that are neither.
const HEADER_LABEL = /^(contact|contact (details|information|info)|personal (details|information)|curriculum vitae|cv|r[eé]sum[eé])$/i

function headingKey(line, bodySize, headingSizes) {
  if (line.bullet) return null
  const key = matchHeading(line.text)
  if (key) return key
  // "Projects (done using Claude Code)": only when it's styled as a heading,
  // so a body line like "Languages: English, Malay" isn't mistaken for one.
  const large = line.size > bodySize * 1.05
  const annotated = line.heading || large ? matchAnnotatedHeading(line.text) : null
  if (annotated) return annotated
  // "Software Testing Experience": set like the CV's other headings.
  const loose = line.heading || headingSizes.has(line.size) ? matchLooseHeading(line.text) : null
  if (loose) return loose
  // An unrecognised heading: a Word heading style, or (in a PDF) a short
  // all-caps line set larger than the body text. Size matters so a company
  // name written in capitals isn't mistaken for a heading.
  const caps = /^[A-Z][A-Z &/]{5,}$/.test(line.text.trim()) && large
  return line.heading || caps ? 'skip' : null
}

// "Jul 2020" / "07/2020" / "2020-07" → "2020-07"; a bare year stays "2020".
function toMonth(text) {
  const t = text.trim().toLowerCase()
  let m = t.match(new RegExp(`^(${MONTH})\\.?\\s+(\\d{4})$`))
  if (m) return `${m[2]}-${String(MONTHS[m[1].slice(0, 3)]).padStart(2, '0')}`
  if ((m = t.match(/^(\d{1,2})[/.](\d{4})$/))) return `${m[2]}-${m[1].padStart(2, '0')}`
  if (/^\d{4}-\d{2}$/.test(t)) return t
  if (/^\d{4}$/.test(t)) return t
  return ''
}

function parseRange(text) {
  const m = text.match(RANGE)
  if (!m) return null
  const end = new RegExp(`^${PRESENT}$`, 'i').test(m[2]) ? '' : toMonth(m[2])
  return { from: toMonth(m[1]), to: end, raw: m[0] }
}

function splitSections(lines) {
  const buckets = { header: [] }
  const appearance = []
  const skipped = []
  const headings = {} // non-standard headings, kept as written
  let current = 'header'
  const sizes = lines.map((l) => l.size).filter(Boolean).sort((a, b) => a - b)
  const bodySize = sizes[Math.floor(sizes.length / 2)] ?? Infinity
  const headingSizes = new Set(
    lines.filter((l) => l.size > bodySize * 1.05 && matchHeading(l.text)).map((l) => l.size),
  )
  for (const line of lines) {
    const key = headingKey(line, bodySize, headingSizes)
    // A name (or job title) styled as a heading isn't a section: until the
    // contact details turn up, unrecognised headings belong to the header.
    const inHeader = current === 'header' && !buckets.header.some((l) => EMAIL.test(l.text) || PHONE.test(l.text))
    if (key === 'skip' && inHeader && !matchHeading(line.text)) {
      buckets.header.push(line)
      continue
    }
    if (key) {
      current = key
      if (key === 'skip') skipped.push(fixCaps(line.text.trim()))
      else if (!appearance.includes(key)) {
        appearance.push(key)
        if (key !== 'summary' && !matchHeading(line.text)) headings[key] = line.text.trim()
      } else if (headings[key] !== line.text.trim()) {
        // Two sections merged into one ("Testing Experience", "Other
        // Experience"): neither wording fits both, so use the standard one.
        delete headings[key]
      }
      buckets[key] ??= []
      continue
    }
    buckets[current].push(line)
  }
  return { buckets, appearance, skipped, headings }
}

// ---------- Links ----------

// Words that only label a link, so they aren't part of a name or description.
const LINK_LABEL = /^(link|url|demo|live|live (demo|site)|site|web ?site|portfolio|linked ?in|git ?hub|repo|repository|code|source|source code|view|view (project|code|site|demo)|e-?mail|phone)$/i

// The web addresses behind hyperlinks, leaving out mailto:, tel: and the like.
const webLinks = (links) => links.filter((l) => /^https?:/i.test(l.url)).map((l) => bareUrl(l.url))

// A link in an entry's text, with emails ignored.
const findLink = (text) => text.replace(new RegExp(EMAIL.source, 'g'), ' ').match(URL)?.[0] ?? ''

const trimSeparators = (s) => s.replace(/^[\s|,·–—-]+|[\s|,·–—-]+$/g, '').trim()

// An entry's link, showing in its text or behind a hyperlink, and a function
// that removes it (or its label, "GitHub") from the text.
function entryLink(text, links) {
  const shown = findLink(text)
  const labels = links.map((l) => l.text).filter((t) => LINK_LABEL.test(t))
  const strip = (s) => {
    let out = shown ? s.replace(shown, '') : s
    for (const label of labels) {
      // Only as a separate piece: "Linework | GitHub", "Linework (GitHub)".
      const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      out = out.replace(new RegExp(`\\(${escaped}\\)|(^|[|,·–—.-]\\s*)${escaped}(?=\\s*($|[|,·–—]))`), (m) => (m.startsWith('.') ? '.' : ''))
    }
    return trimSeparators(out)
  }
  return { link: shown || webLinks(links)[0] || '', strip }
}

// ---------- Header (name and contact details) ----------

function parseHeader(headerLines, notes) {
  const lines = headerLines.filter((l) => !HEADER_LABEL.test(l.text.replace(/:$/, '').trim()))
  const row = { name: '', email: '', phone: '', country: '', linkedin: '', github: '', portfolio: '', summary: '' }
  const isContact = (l) => EMAIL.test(l.text) || PHONE.test(l.text) || /linkedin\.com|https?:\/\/|www\./i.test(l.text)

  // The largest short line. Up to 8 words, so long names fit
  // ("Muhammad Nur Syafaat Bin Mohamed Saat"); a sentence is longer and smaller.
  const nameLine =
    lines.find((l) => l.title) ??
    lines.find((l) => l.heading && !isContact(l)) ??
    [...lines]
      .filter((l) => !isContact(l) && words(l.text) <= 8)
      .sort((a, b) => (b.size ?? 0) - (a.size ?? 0))[0]
  row.name = fixCaps(nameLine?.text.trim() ?? '')

  // Linked words with no address showing ("LinkedIn | GitHub") are contact
  // details too, but not a paragraph that happens to contain a link.
  const contactLines = lines.filter((l) => isContact(l) || (l !== nameLine && l.links && words(l.text) < 8))
  const contact = contactLines.map((l) => l.text).join(' | ')
  const links = lines.flatMap((l) => l.links ?? [])
  const linked = (scheme) => links.find((l) => l.url.toLowerCase().startsWith(scheme))?.url.slice(scheme.length).split('?')[0] ?? ''
  row.email = contact.match(EMAIL)?.[0] ?? linked('mailto:')
  row.phone = contact.replace(EMAIL, ' ').match(PHONE)?.[0].trim() ?? linked('tel:')
  // Addresses showing in the text first, then the ones behind links.
  const urls = [...(contact.replace(new RegExp(EMAIL.source, 'g'), ' ').match(URL) ?? []), ...webLinks(links)]
  row.linkedin = urls.find((u) => /linkedin\.com/i.test(u)) ?? ''
  row.github = urls.find((u) => /github\.com/i.test(u)) ?? ''
  row.portfolio = urls.find((u) => !/linkedin\.com|github\.com/i.test(u)) ?? ''

  // Country: a short plain-word token on a contact line, e.g. "… | Singapore".
  for (const line of contactLines) {
    const linkTexts = (line.links ?? []).map((l) => l.text)
    for (const token of line.text.split(/\s*[|•·]\s*/)) {
      if (linkTexts.includes(token.trim()) || LINK_LABEL.test(token.trim())) continue
      if (!EMAIL.test(token) && !/\d|\.|\//.test(token) && /^[A-Za-z][A-Za-z ,'-]*$/.test(token) && words(token) <= 3) {
        row.country = token.trim()
        break
      }
    }
    if (row.country) break
  }

  // A paragraph under the name with no Summary heading is usually the summary.
  // It starts at the first long line; the lines after it are its wrapped rest.
  const rest = lines.filter((l) => l !== nameLine && !contactLines.includes(l))
  const start = rest.findIndex((l) => words(l.text) >= 8)
  if (start >= 0) row.summary = rest.slice(start).map((l) => l.text).join(' ')

  const missing = ['name', 'email', 'phone'].filter((k) => !row[k])
  if (missing.length) notes.add(`Couldn't find your ${missing.join(', ')}. Add ${missing.length > 1 ? 'them' : 'it'} in General.`)
  return row
}

function setSummary(row, lines, notes) {
  const text = lines.map((l) => l.text).join(' ').replace(/\s+/g, ' ').trim()
  if (!text) return
  if (text.length <= SUMMARY_MAX) {
    row.summary = text
    return
  }
  const cut = text.slice(0, SUMMARY_MAX)
  const sentenceEnd = cut.lastIndexOf('. ')
  row.summary = sentenceEnd > SUMMARY_MAX * 0.6 ? cut.slice(0, sentenceEnd + 1) : cut
  notes.add(`Your summary was longer than ${SUMMARY_MAX} characters, so it was shortened.`)
}

// ---------- Entries (experience, education, projects, certifications) ----------

// Groups a section's lines into entries: short header lines (title, company,
// school…), longer body text, bullets, and any dates found along the way.
function toEntries(lines) {
  const entries = []
  let cur = null
  const start = () => {
    cur = { head: [], body: [], bullets: [], links: [], range: null, date: '' }
    entries.push(cur)
  }

  for (const line of lines) {
    if (line.bullet) {
      if (!cur) start()
      cur.bullets.push(line.text)
      cur.links.push(...(line.links ?? []))
      continue
    }

    let text = line.text
    const range = parseRange(text)
    if (range) text = text.replace(range.raw, ' ')
    const datePart = !range && line.parts.find((p) => ONLY_DATE.test(p.trim()))
    if (datePart) text = text.replace(datePart, ' ')
    text = text.replace(/\s+/g, ' ').replace(/^[\s|,·–—-]+|[\s|,·–—-]+$/g, '').trim()

    const lastBody = cur?.body.at(-1)
    if (text && lastBody && (!/[.!?]$/.test(lastBody) || /^[a-z]/.test(text)) && !range && !datePart) {
      cur.body[cur.body.length - 1] += ' ' + text // wrapped paragraph line
      cur.links.push(...(line.links ?? []))
      continue
    }

    const isBody = words(text) > 12 || (/[.!?]$/.test(text) && words(text) > 6)
    const hasDate = range || datePart
    if (!cur || cur.bullets.length || (cur.body.length && !isBody) || (hasDate && (cur.range || cur.date))) start()
    cur.links.push(...(line.links ?? []))
    if (range) cur.range = range
    if (datePart) cur.date = toMonth(datePart)
    if (text) (isBody ? cur.body : cur.head).push(text)
  }
  return entries.filter((e) => e.head.length || e.body.length || e.bullets.length)
}

const allBullets = (lines) => lines.length > 0 && lines.every((l) => l.bullet)

// For sections often written as a plain bullet list (certifications, awards…):
// with no title lines, each bullet is an entry of its own.
const listEntries = (lines) =>
  allBullets(lines) ? lines.flatMap((l) => toEntries([{ ...l, bullet: false }])) : toEntries(lines)

// A project on one line: "Linework: a CV builder. github.com/ada/linework".
function projectFromLine(line) {
  const { link, strip } = entryLink(line.text, line.links ?? [])
  const text = strip(line.text)
  const splits = [...text.matchAll(/:\s+|\s+[|–—-]\s+/g)].map((m) => [text.slice(0, m.index), text.slice(m.index + m[0].length)])
  // A name can contain a colon itself ("Memory Legends: See See: a memory
  // game"), so prefer the split where the name matches the link's last part.
  const letters = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  const slug = letters(link.split('/').filter(Boolean).at(-1) ?? '')
  const linkText = line.links?.find((l) => l.text && text.startsWith(l.text))?.text
  const split = splits.find(([name]) => letters(name) === slug || name === linkText) ?? splits[0]
  if (split && words(split[0]) <= 8) return { name: split[0], link, description: split[1] }
  return words(text) <= 8 ? { name: text, link, description: '' } : { name: '', link, description: text }
}

// "Engineer at Acme" / "Engineer | Acme" / "Engineer, Acme" → ["Engineer", "Acme"]
function splitPair(text) {
  for (const sep of [/\s+at\s+/i, /\s+[|–—]\s+/, /\s+-\s+/, /,\s+/]) {
    const i = text.search(sep)
    if (i > 0) {
      const [first, ...rest] = text.split(sep)
      return [first.trim(), rest.join(', ').trim()]
    }
  }
  return [text, '']
}

function headPair(head) {
  if (head.length >= 2) return [head[0], head.slice(1).join(', ')]
  return head.length ? splitPair(head[0]) : ['', '']
}

// Jobs and volunteer roles: a title and an organisation, dates, and bullets.
// "Acme — Senior Developer" puts the organisation first, so swap when only
// the second part looks like a title.
function roles(lines, titleWords) {
  return toEntries(lines).map((e) => {
    let [title, org] = headPair(e.head)
    if (org && titleWords.test(org) && !titleWords.test(title)) [title, org] = [org, title]
    return {
      title,
      org,
      details: [...e.bullets, ...e.body].join('\n'),
      from: e.range?.from ?? e.date,
      until: e.range?.to ?? '',
    }
  })
}

const VOLUNTEER_ROLE = new RegExp(`${JOB_TITLE.source}|\\b(volunteer|mentor|coach|organi[sz]er|member|treasurer|secretary|chair(?:person)?|ambassador|helper|leader)s?\\b`, 'i')

const parsers = {
  exp(lines) {
    return roles(lines, JOB_TITLE).map(({ title, org, details, from, until }) => ({
      company: org,
      position: title,
      responsibilities: details,
      from,
      until,
    }))
  },

  volunteer(lines) {
    return roles(lines, VOLUNTEER_ROLE).map(({ title, org, details, from, until }) => ({
      organization: org,
      role: title,
      description: details,
      from,
      until,
    }))
  },

  awards(lines) {
    return listEntries(lines).map((e) => {
      // Name, then issuer; any further line, or one ending like a sentence,
      // is a description (often too short to be read as body text).
      const sentence = (h) => /[.!?]$/.test(h)
      const head = e.head.filter((h) => !sentence(h))
      const [name, issuer] = head.length > 2 ? head.slice(0, 2) : headPair(head)
      const extra = [...head.slice(2), ...e.head.filter(sentence)]
      return {
        name,
        issuer,
        date: e.date || e.range?.to || e.range?.from || '',
        description: [...extra, ...e.body, ...e.bullets].join(' '),
      }
    })
  },

  publications(lines) {
    return listEntries(lines).map((e) => {
      const { link, strip } = entryLink([...e.head, ...e.body, ...e.bullets].join(' '), e.links)
      const head = e.head.map(strip).filter(Boolean)
      const [title, publisher] = headPair(head)
      return { title, publisher, date: e.date || e.range?.to || e.range?.from || '', link }
    })
  },

  edu(lines, notes) {
    return listEntries(lines).map((e) => {
      let head = e.head
      if (head.length === 1) head = splitPair(head[0]).filter(Boolean)
      const title = head.find((h) => DEGREE.test(h)) ?? head[0] ?? ''
      if (e.body.length || e.bullets.length) notes.add('Extra education details (grades, modules) weren’t imported.')
      return {
        school: head.filter((h) => h !== title).join(', '),
        titleOfStudy: title,
        from: e.range?.from ?? '',
        to: e.range?.to ?? e.date,
      }
    })
  },

  projects(lines) {
    if (allBullets(lines)) return lines.map(projectFromLine)
    return toEntries(lines).map((e) => {
      const all = [...e.head, ...e.body, ...e.bullets]
      const { link, strip } = entryLink(all.join(' '), e.links)
      return {
        name: strip(e.head[0] ?? ''),
        link,
        description: [...e.head.slice(1), ...e.body, ...e.bullets].map(strip).filter(Boolean).join(' '),
      }
    })
  },

  certs(lines) {
    return listEntries(lines).map((e) => {
      const [name, issuer] = headPair(e.head)
      return { name, issuer, dateEarned: e.date || e.range?.to || e.range?.from || '' }
    })
  },

  skills(lines) {
    const rows = []
    const loose = []
    for (const line of lines) {
      const m = line.text.match(/^([^:]{1,40}):\s*(.+)$/)
      if (m) rows.push({ category: m[1].trim(), items: m[2].trim() })
      else if (line.parts.length === 2) rows.push({ category: line.parts[0], items: line.parts[1] })
      else loose.push(...line.text.split(/\s*[,;•|]\s*/).filter(Boolean))
    }
    if (loose.length) rows.push({ category: rows.length ? 'Other' : '', items: loose.join(', ') })
    return rows
  },

  // "English  Native" (two parts), or one line like
  // "English (native), Malay: conversational, Mandarin – basic".
  languages(lines) {
    const rows = []
    for (const line of lines) {
      const pairs =
        line.parts.length === 2
          ? [line.parts]
          : line.text.split(/\s*[,;]\s*(?![^()]*\))/).map((item) => {
              const m = item.match(/^(.+?)\s*(?:\((.+?)\)|[:|–—]\s*(.+)|\s-\s(.+))$/)
              return m ? [m[1], m[2] ?? m[3] ?? m[4]] : [item, '']
            })
      for (const [language, level = ''] of pairs) {
        if (language.trim()) rows.push({ language: language.trim(), proficiency: toLevel(level) })
      }
    }
    return rows
  },
}

function toLevel(text) {
  const t = text.toLowerCase()
  if (/native|mother|bilingual|first language/.test(t)) return 'Native'
  if (/fluent|advanced|\bc[12]\b/.test(t)) return 'Fluent'
  if (/professional|working|proficient|\bb2\b/.test(t)) return 'Professional'
  if (/conversational|intermediate|\bb1\b/.test(t)) return 'Conversational'
  if (/basic|elementary|beginner|\ba[12]\b/.test(t)) return 'Basic'
  return PROFICIENCY_LEVELS[1] // Fluent, the form's default
}

export function parseCv(lines) {
  const notes = new Set()
  const { buckets, appearance, skipped, headings } = splitSections(lines)
  const general = parseHeader(buckets.header, notes)
  if (buckets.summary) setSummary(general, buckets.summary, notes)
  else if (general.summary) setSummary(general, [{ text: general.summary }], notes)

  const committed = { general: [general] }
  const order = ['general']
  for (const key of appearance) {
    if (key === 'summary' || !parsers[key]) continue
    const rows = parsers[key](buckets[key], notes)
    if (rows.length) {
      committed[key] = rows
      order.push(key)
    }
  }
  // Required sections that weren't found still appear, empty.
  for (const key of Object.keys(SECTION_TYPES)) {
    if (!SECTION_TYPES[key].optional && !committed[key]) {
      committed[key] = []
      order.push(key)
    }
  }

  if (skipped.length) notes.add(`Skipped sections Linework doesn't have: ${skipped.join(', ')}.`)
  const review = order.filter((key) => committed[key].length > 0)
  const data = Object.keys(headings).length ? { order, committed, headings } : { order, committed }
  return { data, review, notes: [...notes] }
}
