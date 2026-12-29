// The CV's one layout choice: Compact tightens type, spacing and margins on
// the preview, the PDF and the DOCX, so more fits on a page. The template
// itself (one column, fonts, headings) stays locked.
//
// A real checkbox, visually replaced by a drafted box (.check-box) so it
// matches the app; the input stays for keyboard, screen readers and forms.
export default function CompactToggle({ checked, onChange }) {
  return (
    <div className="compact-toggle no-print">
      <label className="compact-toggle-label on-grid">
        <input
          type="checkbox"
          className="check-input"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-describedby="compact-hint"
        />
        <span className="check-box" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
            <path d="M3 8.5 6.5 12 13 4.5" pathLength="1" />
          </svg>
        </span>
        Compact layout
      </label>
      <span id="compact-hint" className="compact-toggle-hint hint on-grid">
        Smaller text, spacing and margins to fit more on a page
      </span>
    </div>
  )
}
