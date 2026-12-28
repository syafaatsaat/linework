import { BorderStyle, Document, HeadingLevel, Paragraph, TabStopType, TextRun } from 'docx'
import { toCustomProperties } from './embedded.js'

export { Packer } from 'docx'

// Builds the Word version of the CV from the same blocks as the preview.
// ATS rules: one column, real Word headings and bullet lists, no tables,
// text boxes or header/footer content.

// Word measures in twips (1/1440 in) and half-points. CSS px are 1/96 in.
const twips = (px) => Math.round(px * 15)
const halfPoints = (px) => Math.round(px * 1.5)
const mmToTwips = (mm) => Math.round((mm / 25.4) * 1440)

// Sizes in CSS px, matching CvSheet.css: the regular layout and the compact
// one (.cv--compact). Margins are in mm, as in the @page rules.
const LAYOUTS = {
  regular: {
    margin: { y: 16, x: 18 },
    body: 13, name: 30, contact: 12.5, heading: 14, title: 13.5, meta: 12,
    headingBefore: 18, headingAfter: 4, itemBefore: 8, firstItemBefore: 6, bulletBefore: 2, contactAfter: 2, nameAfter: 4,
  },
  compact: {
    margin: { y: 12, x: 14 },
    body: 12, name: 24, contact: 11.5, heading: 13, title: 12.5, meta: 11,
    headingBefore: 10, headingAfter: 2, itemBefore: 4, firstItemBefore: 3, bulletBefore: 1, contactAfter: 1, nameAfter: 2,
  },
}

const PAGE = { width: mmToTwips(210), height: mmToTwips(297) }

const COLOR = { text: '16181D', muted: '3A4250', heading: '0B2A5B', rule: '1E5BB8' }

// Hanken Grotesk isn't on most machines that open the file; Arial is the
// fallback the template already names, and renders the same everywhere.
const FONT = 'Arial'

function stylesFor(L) {
  return {
    default: {
      document: { run: { font: FONT, size: halfPoints(L.body), color: COLOR.text } },
      title: {
        run: { font: FONT, size: halfPoints(L.name), bold: true, color: COLOR.text },
        paragraph: { spacing: { after: twips(L.nameAfter) } },
      },
      heading1: {
        run: { font: FONT, size: halfPoints(L.heading), bold: true, color: COLOR.heading },
        paragraph: {
          spacing: { before: twips(L.headingBefore), after: twips(L.headingAfter) },
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR.rule, space: 2 } },
          keepNext: true,
        },
      },
    },
  }
}

// Paragraphs of one entry stay on one page: every paragraph but the last
// keeps with the next, and none splits across lines.
function keepTogether(paragraphs) {
  return paragraphs.map(
    (options, i) => new Paragraph({ ...options, keepLines: true, keepNext: i < paragraphs.length - 1 }),
  )
}

function headerParagraphs(block, L) {
  const contact = (text) => ({
    children: [new TextRun({ text, size: halfPoints(L.contact), color: COLOR.muted })],
    spacing: { after: twips(L.contactAfter) },
  })
  return keepTogether([
    { heading: HeadingLevel.TITLE, children: [new TextRun(block.name)] },
    ...(block.contact ? [contact(block.contact)] : []),
    ...(block.links ? [contact(block.links)] : []),
  ])
}

function itemParagraphs(block, isFirstInSection, L, contentWidth) {
  const { primary, meta, secondary, lead, body, bullets } = block
  const parts = []

  if (primary) {
    // Title left, dates (or a project's link) right-aligned with a tab stop:
    // still one line of text.
    parts.push({
      tabStops: [{ type: TabStopType.RIGHT, position: contentWidth }],
      children: [
        new TextRun({ text: primary, bold: true, size: halfPoints(L.title) }),
        ...(meta ? [new TextRun({ text: `\t${meta}`, size: halfPoints(L.meta), color: COLOR.muted })] : []),
      ],
    })
  }
  if (lead) {
    parts.push({ children: [new TextRun({ text: `${lead}:`, bold: true }), new TextRun(` ${secondary}`)] })
  } else if (secondary) {
    parts.push({ children: [new TextRun({ text: secondary, color: COLOR.muted })] })
  }
  if (body) parts.push({ children: [new TextRun(body)] })
  for (const bullet of bullets) {
    parts.push({ bullet: { level: 0 }, children: [new TextRun(bullet)], spacing: { before: twips(L.bulletBefore) } })
  }

  if (parts.length) {
    const before = isFirstInSection ? L.firstItemBefore : L.itemBefore
    parts[0] = { ...parts[0], spacing: { ...parts[0].spacing, before: twips(before) } }
  }
  return keepTogether(parts)
}

// `data` ({ order, committed, headings?, compact? }) is embedded as custom properties so
// Import CV can restore this file exactly; it's invisible in Word and to ATS
// parsers. `data.compact` also picks the compact layout.
export function buildDocument(blocks, name, data) {
  const L = data?.compact ? LAYOUTS.compact : LAYOUTS.regular
  const margin = { y: mmToTwips(L.margin.y), x: mmToTwips(L.margin.x) }
  const contentWidth = PAGE.width - 2 * margin.x
  const children = []
  let afterHeading = false

  for (const block of blocks) {
    if (block.kind === 'header') {
      children.push(...headerParagraphs(block, L))
    } else if (block.kind === 'heading') {
      children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(block.label)] }))
      afterHeading = true
      continue
    } else {
      children.push(...itemParagraphs(block, afterHeading, L, contentWidth))
    }
    afterHeading = false
  }

  return new Document({
    creator: name || 'Linework',
    title: name ? `${name} CV` : 'CV',
    customProperties: data ? toCustomProperties(data) : [],
    styles: stylesFor(L),
    sections: [
      {
        properties: {
          page: {
            size: PAGE,
            margin: { top: margin.y, bottom: margin.y, left: margin.x, right: margin.x },
          },
        },
        children,
      },
    ],
  })
}
