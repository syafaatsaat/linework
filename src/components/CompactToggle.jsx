// The CV's one layout choice: Compact tightens type, spacing and margins on
// the preview, the PDF and the DOCX, so more fits on a page. The template
// itself (one column, fonts, headings) stays locked.
export default function CompactToggle({ checked, onChange }) {
  return (
    <div className="compact-toggle no-print">
      <label className="compact-toggle-label">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-describedby="compact-hint" />
        Compact layout
      </label>
      <span id="compact-hint" className="compact-toggle-hint mono-meta">
        Smaller text, spacing and margins to fit more on a page
      </span>
    </div>
  )
}
