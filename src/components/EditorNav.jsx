import { keepFocusInGroup } from '../lib/focus.js'
import { ArrowLeft, ArrowRight } from './Icons.jsx'

export default function EditorNav({ order, active, sections, onSelect }) {
  const index = order.indexOf(active)
  const submitted = order.filter((key) => !sections[key].editing).length

  return (
    <div className="editor-nav" data-focus-group>
      <button
        type="button"
        className="btn-outline btn-with-icon"
        aria-label="Prev section"
        disabled={index <= 0}
        onClick={(e) => {
          onSelect(order[index - 1])
          keepFocusInGroup(e.currentTarget)
        }}
      >
        <ArrowLeft /> Prev
      </button>
      <span className="hint on-grid">
        {submitted} / {order.length} submitted
      </span>
      <button
        type="button"
        className="btn-outline btn-with-icon"
        aria-label="Next section"
        disabled={index >= order.length - 1}
        onClick={(e) => {
          onSelect(order[index + 1])
          keepFocusInGroup(e.currentTarget)
        }}
      >
        Next <ArrowRight />
      </button>
    </div>
  )
}
