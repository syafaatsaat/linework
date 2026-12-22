import CvSheet from './CvSheet.jsx'
import DimensionLine from './DimensionLine.jsx'
import PageNav from './PageNav.jsx'
import PageWarning from './PageWarning.jsx'
import CompactToggle from './CompactToggle.jsx'
import JobMatch from './JobMatch.jsx'
import ParserView from './ParserView.jsx'
import PreviewModes from './PreviewModes.jsx'

// Desktop preview column.
export default function PreviewStage({ blocks, pageBlocks, changed, scanning, page, pageCount, onPageChange, mode, onToggleMode, compact, onCompactChange }) {
  return (
    <main className="stage">
      <div className="stage-bar no-print">
        <span className="mono-meta">ATS-ready · single column · text-based</span>
        <PreviewModes mode={mode} onToggle={onToggleMode} />
      </div>
      <DimensionLine />
      <div className="stage-holder">
        {mode === 'parser' ? (
          <ParserView blocks={blocks} />
        ) : mode === 'match' ? (
          <JobMatch blocks={blocks} />
        ) : (
          <CvSheet blocks={pageBlocks} changed={changed} scanning={scanning} compact={compact} label={`CV preview, page ${page + 1} of ${pageCount}`} />
        )}
      </div>
      {mode === 'sheet' && (
        <>
          <PageNav page={page} count={pageCount} onChange={onPageChange} />
          <CompactToggle checked={compact} onChange={onCompactChange} />
          <PageWarning count={pageCount} compact={compact} />
        </>
      )}
      <p className="stage-note mono-meta no-print">Preview shows submitted sections only · prints on white in both themes</p>
    </main>
  )
}
