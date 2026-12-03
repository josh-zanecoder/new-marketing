import type { FlyerAeField } from '~~/shared/constants/flyerAePlacement'
import type { FlyerAePlacement } from '~~/shared/types/flyerAePlacement'
import {
  resolveFlyerAePagePoint,
  type FlyerAePagePoint,
  type FlyerAePageRect
} from '~~/shared/utils/resolveFlyerAePagePoint'

type PlacementPatch = Partial<Omit<FlyerAePlacement, 'field'>>

type DragState =
  | { mode: 'move'; field: FlyerAeField; grabOffset: { x: number; y: number } }
  | {
      mode: 'resize'
      field: FlyerAeField
      startClientX: number
      originWidth: number
      pageWidthPx: number
    }

/**
 * Pointer drag for placed AE fields: move (across pages, like zc-sign) and width resize.
 * Positions are written back as page fractions through `onPatch`.
 */
export function useFlyerAeDrag(options: {
  getPageRects: () => FlyerAePageRect[]
  onPatch: (field: FlyerAeField, patch: PlacementPatch) => void
  onSelect: (field: FlyerAeField) => void
  /** Alignment snap for moves; skipped while Alt is held. */
  snapMove?: (field: FlyerAeField, point: FlyerAePagePoint) => FlyerAePagePoint
}) {
  let drag: DragState | null = null

  function onPointerMove(event: PointerEvent) {
    if (!drag) return
    if (drag.mode === 'move') {
      const point = resolveFlyerAePagePoint(
        { x: event.clientX, y: event.clientY },
        drag.grabOffset,
        options.getPageRects()
      )
      if (!point) return
      const snapped = options.snapMove && !event.altKey ? options.snapMove(drag.field, point) : point
      options.onPatch(drag.field, snapped)
      return
    }
    if (drag.pageWidthPx <= 0) return
    const dx = (event.clientX - drag.startClientX) / drag.pageWidthPx
    options.onPatch(drag.field, { width: drag.originWidth + dx })
  }

  function stop() {
    drag = null
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', stop)
    window.removeEventListener('pointercancel', stop)
  }

  function listen() {
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }

  function startMove(event: PointerEvent, placement: FlyerAePlacement) {
    const box = event.currentTarget as HTMLElement | null
    if (!box || !import.meta.client) return
    event.preventDefault()
    options.onSelect(placement.field)
    const rect = box.getBoundingClientRect()
    drag = {
      mode: 'move',
      field: placement.field,
      grabOffset: { x: event.clientX - rect.left, y: event.clientY - rect.top }
    }
    listen()
  }

  function startResize(event: PointerEvent, placement: FlyerAePlacement) {
    if (!import.meta.client) return
    event.preventDefault()
    event.stopPropagation()
    const page = options.getPageRects().find((rect) => rect.index === placement.page)
    drag = {
      mode: 'resize',
      field: placement.field,
      startClientX: event.clientX,
      originWidth: placement.width,
      pageWidthPx: page?.width ?? 0
    }
    listen()
  }

  onUnmounted(() => {
    if (import.meta.client) stop()
  })

  return { startMove, startResize }
}
