import { AlertIcon, CheckIcon, DotIcon } from './Icons.jsx'

const MARKS = { submitted: CheckIcon, editing: DotIcon, check: AlertIcon }

// A section's status as an icon, on the desktop tabs and mobile chips.
// Decorative: the word goes beside it, visibly or for screen readers.
export default function StatusMark({ status }) {
  const Mark = MARKS[status]
  return <Mark size={12} strokeWidth={3} className="status-mark" />
}
