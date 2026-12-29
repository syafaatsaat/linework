import { useId } from 'react'

// Inline stroke icons. All decorative: the button around them carries the label.

function Icon({ size = 16, strokeWidth = 2, className, children }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

// The app mark, drawn like public/favicon.svg (keep the two in step): an A4
// sheet (210:297) with a folded corner under a "210 mm" dimension line. The
// text lines are cut out of the sheet, so the header shows through them. The
// sheet is in the text colour (--ink via currentColor), the dimension line
// and fold in --accent, so it follows the theme.
export function LogoIcon({ size = 28 }) {
  // useId can contain ':' and other characters that break url(#…).
  const mask = `logo-lines-${useId().replace(/[^\w-]/g, '')}`
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32" className="logo-icon">
      <defs>
        <mask id={mask}>
          <rect width="32" height="32" fill="#fff" />
          <g fill="#000">
            <rect x="11" y="15" width="7" height="2.6" rx="0.6" />
            <rect x="11" y="20" width="10" height="1.8" rx="0.6" />
            <rect x="11" y="23.8" width="10" height="1.8" rx="0.6" />
            <rect x="11" y="27.6" width="6.5" height="1.8" rx="0.6" />
          </g>
        </mask>
      </defs>
      <g stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round">
        <path d="M8.5 1.5v5.5M23.5 1.5v5.5" />
        <path d="M12 4.25h8" />
      </g>
      <path fill="var(--accent)" d="M8.5 4.25 12.5 2v4.5zM23.5 4.25 19.5 2v4.5z" />
      <path fill="currentColor" mask={`url(#${mask})`} d="M8.5 10.3h10l5 5v16.2h-15z" />
      <path fill="var(--accent)" d="M18.5 10.3v5h5z" />
    </svg>
  )
}

export const SunIcon = (props) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Icon>
)

export const MoonIcon = (props) => (
  <Icon {...props}>
    <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
  </Icon>
)

export const PdfIcon = (props) => (
  <Icon {...props}>
    <path d="M14 3H6v18h12V7z" />
    <path d="M14 3v4h4" />
    <path d="M12 11v6M9 14l3 3 3-3" />
  </Icon>
)

export const DocxIcon = (props) => (
  <Icon {...props}>
    <path d="M14 3H6v18h12V7z" />
    <path d="M14 3v4h4" />
    <path d="M9 12l1 5 2-4 2 4 1-5" />
  </Icon>
)

export const DownloadIcon = (props) => (
  <Icon {...props}>
    <path d="M12 3v12" />
    <path d="M7 10l5 5 5-5" />
    <path d="M4 20h16" />
  </Icon>
)

export const ReorderIcon = (props) => (
  <Icon strokeWidth={2.2} {...props}>
    <path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" />
  </Icon>
)

export const ChevronLeft = (props) => (
  <Icon size={18} {...props}>
    <path d="M15 6l-6 6 6 6" />
  </Icon>
)

export const ChevronRight = (props) => (
  <Icon size={18} {...props}>
    <path d="M9 6l6 6-6 6" />
  </Icon>
)

export const ChevronUp = (props) => (
  <Icon size={18} {...props}>
    <path d="M6 15l6-6 6 6" />
  </Icon>
)

export const ChevronDown = (props) => (
  <Icon size={18} {...props}>
    <path d="M6 9l6 6 6-6" />
  </Icon>
)

// The arrow classes nudge it on hover (interaction.css).
const Arrow = ({ dir, d }) => (
  <Icon size={14} className={`arrow arrow--${dir}`}>
    <path d={d} />
  </Icon>
)

export const ArrowLeft = () => <Arrow dir="left" d="M20 12H4M10 6l-6 6 6 6" />
export const ArrowRight = () => <Arrow dir="right" d="M4 12h16M14 6l6 6-6 6" />
export const ArrowUp = () => <Arrow dir="up" d="M12 20V4M6 10l6-6 6 6" />
export const ArrowDown = () => <Arrow dir="down" d="M12 4v16M6 14l6 6 6-6" />

export const CloseIcon = (props) => (
  <Icon {...props}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
)

export const CheckIcon = (props) => (
  <Icon {...props}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
)

export const DotIcon = (props) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="6" fill="currentColor" stroke="none" />
  </Icon>
)

export const AlertIcon = (props) => (
  <Icon {...props}>
    <path d="M12 4v10M12 20v.01" />
  </Icon>
)

// Drag handle: two columns of three dots.
export const GripIcon = (props) => (
  <Icon strokeWidth={3.6} {...props}>
    <path d="M8.5 5v.01M8.5 12v.01M8.5 19v.01M15.5 5v.01M15.5 12v.01M15.5 19v.01" />
  </Icon>
)
