import JSZip from 'jszip'
import { fromCustomProperties } from '../cv/embedded.js'

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const BULLET_GLYPH = /^[•●▪■◦‣∙·*–-]\s+/

// Reads a .docx: the Linework data embedded by our own export when present,
// otherwise its paragraphs as lines for parseCv (see pdfLines.js for the shape).
export async function readDocx(buffer) {
  const zip = await JSZip.loadAsync(buffer)
  const xml = await zip.file('word/document.xml')?.async('string')
  if (!xml) throw new Error('not-docx')

  return {
    embedded: await readEmbedded(zip),
    lines: paragraphsToLines(new DOMParser().parseFromString(xml, 'application/xml'), await readLinkTargets(zip)),
  }
}

// Hyperlinks name their address by id; the addresses are in a separate file.
async function readLinkTargets(zip) {
  const targets = new Map()
  const xml = await zip.file('word/_rels/document.xml.rels')?.async('string')
  if (!xml) return targets
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  for (const rel of doc.getElementsByTagName('Relationship')) {
    if (rel.getAttribute('TargetMode') === 'External') targets.set(rel.getAttribute('Id'), rel.getAttribute('Target'))
  }
  return targets
}

async function readEmbedded(zip) {
  const xml = await zip.file('docProps/custom.xml')?.async('string')
  if (!xml) return null
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  const properties = {}
  for (const property of doc.getElementsByTagName('property')) {
    properties[property.getAttribute('name')] = property.textContent
  }
  return fromCustomProperties(properties)
}

// Every paragraph in document order, including those inside table cells.
function paragraphsToLines(doc, targets) {
  const lines = []

  for (const p of doc.getElementsByTagNameNS(W, 'p')) {
    const style = p.getElementsByTagNameNS(W, 'pStyle')[0]?.getAttributeNS(W, 'val') ?? ''
    const listItem = p.getElementsByTagNameNS(W, 'numPr').length > 0

    // Text runs, tabs and line breaks, in order. A tab separates parts
    // (e.g. a title and its right-aligned dates); a break starts a new line.
    let text = ''
    const links = [] // { text, url, piece }: piece is the line it's on
    const addLink = (url, linkText) => {
      const link = { text: linkText, url, piece: text.split('\n').length - 1 }
      if (url) links.push(link)
      return link
    }
    // Links are either <w:hyperlink> elements or HYPERLINK fields, whose
    // address and visible text sit in runs between fldChar markers.
    let instruction = null
    let fieldLink = null
    for (const node of p.getElementsByTagNameNS(W, '*')) {
      if (node.localName === 'hyperlink') {
        const linkText = [...node.getElementsByTagNameNS(W, 't')].map((t) => t.textContent).join('')
        addLink(targets.get(node.getAttributeNS(R, 'id')), linkText.trim())
      } else if (node.localName === 'fldChar') {
        const type = node.getAttributeNS(W, 'fldCharType')
        if (type === 'begin') instruction = ''
        else if (type === 'separate') fieldLink = addLink(instruction?.match(/HYPERLINK\s+"([^"]+)"/i)?.[1], '')
        else fieldLink = null
      } else if (node.localName === 'instrText') instruction += node.textContent
      else if (node.localName === 't') {
        text += node.textContent
        if (fieldLink) fieldLink.text += node.textContent
      }
      else if (node.localName === 'tab' && node.parentNode.localName === 'r') text += '\t'
      else if (node.localName === 'br' || node.localName === 'cr') text += '\n'
    }

    for (const [index, piece] of text.split('\n').entries()) {
      const parts = piece
        .split(/\t+/)
        .map((s) => s.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
      if (!parts.length) continue
      let joined = parts.join(' ')
      const bullet = listItem || BULLET_GLYPH.test(joined)
      if (bullet) joined = joined.replace(BULLET_GLYPH, '')
      const pieceLinks = links.filter((l) => l.piece === index).map(({ text, url }) => ({ text: text.trim(), url }))
      lines.push({
        text: joined,
        parts: bullet ? [joined] : parts,
        bullet,
        heading: /^heading/i.test(style),
        title: /^title$/i.test(style),
        ...(pieceLinks.length && { links: pieceLinks }),
      })
    }
  }

  return lines
}
