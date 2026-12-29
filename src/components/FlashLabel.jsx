import { CheckIcon } from './Icons.jsx'

// A button label that briefly swaps to a confirmation ("Saved") after an
// action. Both labels share one grid cell (interaction.css), so the button
// keeps its width; the hidden one is out of the accessibility tree too.
// `check` adds a tick, for buttons without an icon of their own to swap.
export default function FlashLabel({ on, label, done = 'Saved', check = false }) {
  return (
    <span className="flash-label">
      <span data-hidden={on || undefined}>{label}</span>
      <span data-hidden={!on || undefined} className={on ? 'flash-in' : undefined}>
        {check && <CheckIcon size={13} strokeWidth={2.6} />}
        {done}
      </span>
    </span>
  )
}
