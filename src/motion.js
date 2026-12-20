// Motion helpers shared by the app. Pure maths first (tested), then small gesture wrappers.
import { computed, ref } from 'vue'

// Follows the finger closely at first, then resists; never passes `limit`.
export const rubberBand = (distance, limit, give = 0.9) =>
  Math.sign(distance) * limit * (1 - 1 / ((Math.abs(distance) * give) / limit + 1)) || 0

// Where would the finger have ended up? Returns 1, -1 or 0 (stay). velocity is px/ms.
export const flingTarget = (distance, velocity, threshold) => {
  const projected = distance + velocity * 160
  if (Math.abs(projected) < threshold || Math.sign(projected) !== Math.sign(distance)) return 0
  return Math.sign(projected)
}

export const changedIds = (before, after) => {
  const known = new Set(before.map(r => String(r.id)))
  return new Set(after.map(r => String(r.id)).filter(id => !known.has(id)))
}

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Last tapped point, so a screen or dialog can grow out of the button that opened it.
const tap = { x: 0, y: 0 }
export const trackTap = (event) => {
  // Keyboard "clicks" carry no position: use the middle of the focused control instead.
  if (event.detail === 0 && event.target?.getBoundingClientRect) {
    const box = event.target.getBoundingClientRect()
    tap.x = box.left + box.width / 2; tap.y = box.top + box.height / 2
  } else { tap.x = event.clientX; tap.y = event.clientY }
}
export const tapPoint = () => (tap.x || tap.y ? { ...tap } : { x: window.innerWidth / 2, y: window.innerHeight })
export const growFromTap = (el) => {
  const panel = el.querySelector('.pop-panel')
  if (!panel || (!tap.x && !tap.y)) return
  const box = panel.getBoundingClientRect()
  panel.style.transformOrigin = `${tap.x - box.left}px ${tap.y - box.top}px`
}

const currentOffset = (el, axis) => {
  const matrix = new DOMMatrixReadOnly(getComputedStyle(el).transform)
  return axis === 'x' ? matrix.m41 : matrix.m42
}

// One-axis drag. It picks up from wherever the element is, so a moving element can be caught.
function useDrag({ axis, target, map, onRelease, onLock }) {
  const offset = ref(0)
  const dragging = ref(false)
  let start = null
  const reset = () => { start = null; dragging.value = false; offset.value = 0 }
  const down = (event) => {
    if (!event.isPrimary || event.button > 0 || event.target.closest('input')) return
    start = { x: event.clientX, y: event.clientY, base: currentOffset(target(event), axis), raw: 0, v: 0, at: event.timeStamp, last: axis === 'x' ? event.clientX : event.clientY }
  }
  const move = (event) => {
    if (!start || !event.isPrimary) return
    const dx = event.clientX - start.x, dy = event.clientY - start.y
    const main = axis === 'x' ? dx : dy, cross = axis === 'x' ? dy : dx
    if (!dragging.value) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return
      if (Math.abs(cross) > Math.abs(main)) { start = null; return }
      dragging.value = true
      event.currentTarget.setPointerCapture?.(event.pointerId)
      onLock?.()
    }
    const now = axis === 'x' ? event.clientX : event.clientY
    const elapsed = event.timeStamp - start.at
    if (elapsed > 0) {
      start.v = 0.6 * ((now - start.last) / elapsed) + 0.4 * start.v
      start.at = event.timeStamp; start.last = now
    }
    start.raw = main + start.base
    offset.value = map(start.raw)
  }
  const up = (event) => {
    if (!start || !dragging.value) { start = null; return }
    // Holding still before letting go is not a fling.
    const velocity = event.timeStamp - start.at > 80 ? 0 : start.v
    const raw = start.raw
    start = null; dragging.value = false
    if (!onRelease(raw, velocity)) offset.value = 0
  }
  return { offset, dragging, reset, handlers: { pointerdown: down, pointermove: move, pointerup: up, pointercancel: reset } }
}

// Bottom sheet: follows the finger down, resists upwards, flick or drag far enough to close.
export function useSheetDrag(close) {
  const panel = ref(null)
  const drag = useDrag({
    axis: 'y',
    target: () => panel.value,
    map: raw => (raw > 0 ? raw : rubberBand(raw, 60)),
    // Keep the offset when closing, so the leave animation continues from the finger.
    onRelease: (raw, velocity) => {
      if (flingTarget(raw, velocity, Math.min(180, panel.value.offsetHeight * 0.35)) !== 1) return false
      close()
      return true
    },
  })
  const style = computed(() => ({
    transform: drag.offset.value ? `translateY(${drag.offset.value}px)` : undefined,
    transition: drag.dragging.value ? 'none' : undefined,
  }))
  return { panel, style, handlers: drag.handlers, reset: drag.reset }
}

// Swipe a card sideways: left = next (1), right = previous (-1).
export function useSwipe(onSwipe, onLock) {
  const drag = useDrag({
    axis: 'x',
    target: event => event.currentTarget,
    map: raw => rubberBand(raw, 120),
    onLock,
    onRelease: (raw, velocity) => {
      const direction = flingTarget(raw, velocity, 90)
      if (direction) onSwipe(-direction)
      return false
    },
  })
  const style = computed(() => ({
    transform: drag.offset.value ? `translateX(${drag.offset.value}px)` : undefined,
    transition: drag.dragging.value ? 'none' : undefined,
  }))
  return { style, handlers: drag.handlers }
}
