import { useEffect } from 'react'

const GAP = 16 // kept above and below the preview, in px
const SIDE_BY_SIDE = '(min-width: 1096px)' // as in PreviewStage.css

// Keeps the preview in view beside a form longer than the screen. A preview
// taller than the screen moves with the page until its bottom (scrolling
// down) or top (scrolling up) shows, then stays there, so all of it can be
// reached without a scroll area of its own.
//
// CSS sticky does the holding. Only a change of direction alters any styles:
// it switches the held edge and sets the spacer above the preview to where
// the preview was, which is where it moves on from.
export function useStickyPreview(columnRef) {
  useEffect(() => {
    const column = columnRef.current
    const [spacer, stage] = column.children
    const editor = column.previousElementSibling
    const media = window.matchMedia(SIDE_BY_SIDE)
    let lastY = window.scrollY
    let down = true

    const offsetNow = () => stage.getBoundingClientRect().top - column.getBoundingClientRect().top
    // As of the last scroll event: by the time a turn is noticed, the old
    // edge has already held the preview for one step (a whole Page Up).
    let lastOffset = 0

    const place = (offset) => {
      const height = stage.offsetHeight
      const spare = window.innerHeight - height - GAP
      const tall = media.matches && spare < GAP
      const room = Math.max(0, (editor?.offsetHeight ?? 0) - height)
      spacer.style.height = tall ? `${Math.min(Math.max(offset, 0), room)}px` : '0px'
      stage.style.top = !tall ? `${GAP}px` : down ? `${spare}px` : 'auto'
      stage.style.bottom = tall && !down ? `${spare}px` : 'auto'
    }

    const onScroll = () => {
      const y = window.scrollY
      if (y === lastY) return
      const nowDown = y > lastY
      lastY = y
      if (nowDown !== down) {
        down = nowDown
        place(lastOffset)
      }
      lastOffset = offsetNow()
    }
    const onResize = () => {
      place(offsetNow())
      lastOffset = offsetNow()
    }

    // The form, the preview or the window changed size.
    const observer = new ResizeObserver(onResize)
    observer.observe(stage)
    if (editor) observer.observe(editor)
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll)
    }
  }, [columnRef])
}
