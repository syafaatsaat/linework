import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { SECTION_TYPES } from '../sections/types.js'

// Same marks as the mobile chips. Submitted is the usual state, so it shows
// as a check alone (screen readers get the word); the others are spelled out.
const MARKS = { submitted: '✓', editing: '●', check: '!' }

// One tab. The tile itself starts a pointer drag (after a few px, so a click
// still selects), while keyboard dragging lives on the ⠿ handle so Enter and
// Space on the tab keep selecting it. General is pinned and never sortable.
export default function SectionTab({ sectionKey, position, status, active, onSelect }) {
  const type = SECTION_TYPES[sectionKey]
  const pinned = !!type.pinned
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: sectionKey,
    disabled: pinned,
  })

  // The view-transition-name lets Earlier/Later moves glide (lib/motion.js).
  const style = { transform: CSS.Translate.toString(transform), transition, viewTransitionName: `tab-${sectionKey}` }
  const className = ['tab', active && 'tab--active', isDragging && 'tab--dragging', pinned && 'tab--pinned']
    .filter(Boolean)
    .join(' ')

  return (
    <div ref={setNodeRef} className={className} style={style} onPointerDown={pinned ? undefined : listeners?.onPointerDown}>
      <button type="button" className="tab-select" aria-pressed={active} onClick={() => onSelect(sectionKey)}>
        <span className="tab-meta">
          {String(position).padStart(2, '0')}{' '}
          <span className="tab-mark" aria-hidden="true">
            {MARKS[status]}
          </span>{' '}
          <span className={status === 'submitted' ? 'sr-only' : undefined}>{status}</span>
        </span>
        <span className="tab-label">{type.short}</span>
      </button>
      {!pinned && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          className="tab-handle"
          {...attributes}
          aria-label={`Reorder ${type.short}`}
          onKeyDown={listeners?.onKeyDown}
        >
          <span aria-hidden="true">⠿</span>
        </button>
      )}
    </div>
  )
}
