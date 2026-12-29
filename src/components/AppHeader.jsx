import { useAsyncAction } from '../lib/useAsyncAction.js'
import ExportButtons from './ExportButtons.jsx'
import FlashLabel from './FlashLabel.jsx'
import ImportButton from './ImportButton.jsx'
import { LogoIcon } from './Icons.jsx'
import ResetButton from './ResetButton.jsx'
import ThemeToggle from './ThemeToggle.jsx'

export default function AppHeader({ theme, onToggleTheme, onReset, importCv, onExportPdf, onExportDocx, onBackup }) {
  const backup = useAsyncAction(onBackup)

  return (
    <header className="app-header no-print">
      <h1 className="sr-only">Linework CV builder</h1>
      <div className="app-header-inner">
        <div className="logo">
          <LogoIcon size={32} />
          <span className="logo-text">linework<span className="logo-accent">/cv</span></span>
        </div>
        <div className="header-actions">
          {/* First and unboxed, away from the everyday buttons: it clears the CV. */}
          <ResetButton onReset={onReset} className="btn-danger-link header-reset" />
          <ImportButton
            onImport={importCv.run}
            onReadingChange={importCv.setReading}
            hasData={importCv.hasData}
            className="btn-ghost"
          />
          {/* Restoring goes through Import, which reads backup files too. */}
          <button type="button" className="btn-ghost" onClick={backup.run}>
            <FlashLabel on={backup.done} label="Back up" done="✓ Saved" />
          </button>
          <p className="sr-only" role="status">
            {backup.done ? 'Backup saved to your downloads.' : ''}
          </p>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <ExportButtons onPdf={onExportPdf} onDocx={onExportDocx} />
        </div>
      </div>
    </header>
  )
}
