import CvBlock from './CvBlock.jsx'

// The hidden copies of the CV, always mounted and invisible on screen:
//
// - .cv-flow: every block at A4 print width. usePagination measures block
//   heights here (and the page height from the probe).
// - .cv-print: the same blocks split into the pages usePagination worked out,
//   one A4 page each. This is the copy that prints. The page margins are
//   padding on each page rather than @page margins: @page margins are 0, which
//   leaves the browser no room for its own header and footer (date, title,
//   URL, page numbers), so they never appear on the PDF. It also means the
//   PDF breaks pages exactly where the preview does.
//
// No aria-hidden here: visibility:hidden already keeps it out of the
// accessibility tree on screen, and Chrome builds the PDF's tag structure
// from that tree, so aria-hidden would print an untagged PDF.
export default function CvFlow({ blocks, pages, flowRef, compact = false }) {
  const cv = compact ? 'cv cv--compact' : 'cv'
  const byId = new Map(blocks.map((block) => [block.id, block]))
  return (
    <div ref={flowRef} className="cv-flow-clip">
      <div className={`${cv} cv-page-probe`} />
      <div className={`${cv} cv-flow`}>
        {blocks.map((block) => (
          <CvBlock key={block.id} block={block} />
        ))}
      </div>
      <div className="cv-print">
        {pages.map((ids, i) => (
          <div key={i} className={`${cv} cv-print-page`}>
            {ids.map((id) => byId.has(id) && <CvBlock key={id} block={byId.get(id)} />)}
          </div>
        ))}
      </div>
    </div>
  )
}
