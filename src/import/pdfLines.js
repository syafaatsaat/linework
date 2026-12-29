// Turns PDF.js text items into reading-order lines for parseCv.
//
// Line shape (shared with readDocx):
//   { text, parts, bullet, heading?, title?, size?, links? }
// `parts` are the line's visually separate runs, e.g. a job title on the left
// and its dates pushed to the right, so parsers can tell them apart.
// `links` are its hyperlinks, [{ text, url }]: the address behind the text.

const BULLET_GLYPH = /^[•●▪■◦‣∙·*–-]\s+/
const LONE_GLYPH = /^[•●▪■◦‣∙·*–-]$/

// pages: [{ items: [{ str, transform, width, height }], links?: [{ url, rect }] }]
export function pdfItemsToLines(pages) {
  const raw = []

  for (const page of pages) {
    const items = page.items
      .filter((item) => item.str && item.str.trim())
      .map((item) => ({
        str: item.str,
        x: item.transform[4],
        y: item.transform[5],
        width: item.width,
        size: Math.hypot(item.transform[2], item.transform[3]) || item.height || 10,
      }))
      .sort((a, b) => b.y - a.y || a.x - b.x)

    // Group into rows by baseline, then split each row where there's a wide gap.
    const rows = []
    for (const item of items) {
      const row = rows.at(-1)
      if (row && Math.abs(row.y - item.y) <= Math.max(2, item.size * 0.3)) row.items.push(item)
      else rows.push({ y: item.y, items: [item] })
    }

    for (const row of rows) {
      row.items.sort((a, b) => a.x - b.x)
      const parts = []
      let prev = null
      for (const item of row.items) {
        const gap = prev ? item.x - (prev.x + prev.width) : 0
        if (!prev || gap > prev.size * 1.5) parts.push(item.str.trim())
        else parts[parts.length - 1] += (gap > prev.size * 0.15 && !/\s$/.test(prev.str) ? ' ' : '') + item.str.trim()
        prev = item
      }
      const text = parts.join(' ').replace(/\s+/g, ' ').trim()
      if (!text || /^(page\s*)?\d+(\s*(of|\/)\s*\d+)?$/i.test(text)) continue // page numbers
      // A list marker can be set larger than its text, so it doesn't count
      // toward the line's size, and the text's own left edge is kept.
      const words = row.items.filter((i) => !LONE_GLYPH.test(i.str.trim()))
      const size = Math.max(...(words.length ? words : row.items).map((i) => i.size))
      const textX = words.length && words[0] !== row.items[0] ? words[0].x : null
      const links = rowLinks(row, size, page.links ?? [])
      raw.push({ text, parts, x: row.items[0].x, textX, size, ...(links.length && { links }) })
    }
  }

  return markBullets(raw)
}

// The links drawn over a row: their area ([left, bottom, right, top]) covers
// the middle of its text. The link's text is the items inside the area.
function rowLinks(row, size, links) {
  const middle = row.y + size * 0.3
  return links
    .filter(({ rect }) => middle >= rect[1] && middle <= rect[3])
    .map(({ url, rect }) => {
      const inside = row.items.filter((i) => i.x + i.width / 2 >= rect[0] && i.x + i.width / 2 <= rect[2])
      return { text: inside.map((i) => i.str).join('').trim(), url }
    })
}

// List markers usually aren't in the text layer, so a line indented past the
// body's left edge counts as a bullet. Wrapped bullet lines (starting in
// lowercase, or lined up with the text of a bullet that has a marker) are
// joined back onto the bullet they continue.
function markBullets(lines) {
  const counts = new Map()
  for (const line of lines) {
    const x = Math.round(line.x)
    counts.set(x, (counts.get(x) ?? 0) + 1)
  }
  const baseX = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0

  const out = []
  let markedX = null // left edge of the current marked bullet's text
  for (const line of lines) {
    let { text } = line
    const marked = BULLET_GLYPH.test(text)
    const aligned = !marked && markedX !== null && Math.abs(line.x - markedX) < 2
    if (!aligned) markedX = marked ? line.textX : null
    let bullet = false
    if (marked) {
      text = text.replace(BULLET_GLYPH, '')
      bullet = true
    } else if (line.x > baseX + line.size * 0.8 && line.parts.length === 1) {
      bullet = true
    }

    const prev = out.at(-1)
    if (aligned || (bullet && prev?.bullet && /^[a-z]/.test(text) && !marked)) {
      prev.text += ' ' + text
      prev.parts = [prev.text]
      if (line.links) prev.links = [...(prev.links ?? []), ...line.links]
      continue
    }
    const parts = bullet ? [text] : line.parts
    out.push({ text, parts, bullet, size: line.size, ...(line.links && { links: line.links }) })
  }
  return out
}
