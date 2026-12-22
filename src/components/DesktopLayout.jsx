import AppHeader from './AppHeader.jsx'
import Editor from './Editor.jsx'
import PreviewStage from './PreviewStage.jsx'

// Header, then editor and preview side by side (stacked when narrow).
export default function DesktopLayout({ cv, preview, theme, exports, reset, importCv }) {
  return (
    <div className="app">
      <AppHeader
        theme={theme.value}
        onToggleTheme={theme.toggle}
        onReset={reset}
        importCv={importCv}
        onExportPdf={exports.pdf}
        onExportDocx={exports.docx}
        onBackup={exports.backup}
      />
      <div className="workspace">
        <Editor state={cv.state} actions={cv.actions} />
        <PreviewStage
          blocks={preview.blocks}
          pageBlocks={preview.pageBlocks}
          changed={preview.changed}
          scanning={preview.scanning}
          page={preview.page}
          pageCount={preview.pageCount}
          onPageChange={preview.goToPage}
          mode={preview.mode}
          onToggleMode={preview.toggleMode}
          compact={preview.compact}
          onCompactChange={preview.setCompact}
        />
      </div>
    </div>
  )
}
