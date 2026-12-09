import {
  FLYER_AE_CLICK_ADD_CENTER,
  FLYER_AE_DRAG_MIME,
  FLYER_AE_FONT_SIZE_DEFAULT,
  type FlyerAeField
} from '~~/shared/constants/flyerAePlacement'
import {
  buildFlyerAeEditorSavedMessage,
  FLYER_AE_EDITOR_CLEARED,
  FLYER_AE_EDITOR_LOAD_FAILED,
  FLYER_AE_EDITOR_LOADING_LABEL,
  FLYER_AE_EDITOR_SAVE_FAILED
} from '~~/shared/constants/flyerAeEditorCopy'
import type { FlyerAePlacement } from '~~/shared/types/flyerAePlacement'
import type { FlyerAePrintRequest } from '~~/shared/types/flyerAePrint'
import type { FlyerAeVersionDetail, FlyerAeVersionState } from '~~/shared/types/flyerAeRevision'
import { flyerAeVersionLabel } from '~~/shared/utils/flyerAeVersionLabel'
import {
  patchFlyerAePlacement,
  placeFlyerAeField,
  removeFlyerAeField
} from '~~/shared/utils/editFlyerAePlacements'
import {
  buildFlyerAeDragPayload,
  parseFlyerAeDragPayload
} from '~~/shared/utils/flyerAeDragPayload'
import type { FlyerGroupItem } from '~~/shared/utils/groupFlyersByCategory'
import type { FlyerAePageRect } from '~~/shared/utils/resolveFlyerAePagePoint'
import { loadFlyerAeEditorPages } from '~/utils/loadFlyerAeEditorPages'
import type { FlyerPdfPageSnapshot } from '~/utils/renderFlyerPdfPages'
import { resolveFlyerErrorMessage } from '~/utils/resolveFlyerErrorMessage'

/**
 * AE placement editor state (zc-sign style): every page stacked in one scroll view (an image
 * flyer is one page), fields dragged from a palette onto a page, then moved / resized / removed
 * in place. Starts from the version in use, or from `base` (another saved version).
 */
export function useFlyerAeEditor(options: {
  flyer: Ref<FlyerGroupItem | null>
  open: Ref<boolean>
  /** Saved version to start from; null = the version in use. */
  base: () => FlyerAeVersionDetail | null | undefined
  onSaved: (flyerId: string, versionState: FlyerAeVersionState) => void
}) {
  const toast = useAppToast()
  const { contactCopy } = useFlyerContactCopy()
  const flyerApi = useFlyerApi()

  const pages = ref<FlyerPdfPageSnapshot[]>([])
  const pending = ref(false)
  const failed = ref(false)
  const saving = ref(false)
  const progressLabel = ref('')
  const selectedField = ref<FlyerAeField | null>(null)
  const placements = ref<FlyerAePlacement[]>([])
  let pageEls: (HTMLElement | null)[] = []

  const selectedPlacement = computed(
    () => placements.value.find((placement) => placement.field === selectedField.value) ?? null
  )
  const placedFields = computed(() => new Set(placements.value.map((placement) => placement.field)))

  function placementsForPage(index: number): FlyerAePlacement[] {
    return placements.value.filter((placement) => placement.page === index)
  }

  function registerPage(el: Element | null, index: number) {
    pageEls[index] = el instanceof HTMLElement ? el : null
  }

  function getPageRects(): FlyerAePageRect[] {
    return pageEls.flatMap((el, index) => {
      if (!el) return []
      const rect = el.getBoundingClientRect()
      return [{ index, left: rect.left, top: rect.top, width: rect.width, height: rect.height }]
    })
  }

  function resetFromFlyer() {
    const start = options.base()?.aePlacements ?? options.flyer.value?.aePlacements ?? []
    placements.value = start.map((placement) => ({ ...placement }))
    selectedField.value = null
    pageEls = []
  }

  async function loadPages() {
    const id = options.flyer.value?.id?.trim() ?? ''
    pages.value = []
    failed.value = false
    if (!options.open.value || !id || !import.meta.client) return

    pending.value = true
    progressLabel.value = FLYER_AE_EDITOR_LOADING_LABEL
    try {
      const snapshots = await loadFlyerAeEditorPages(
        { id, contentType: options.flyer.value?.contentType },
        (label) => {
          progressLabel.value = label
        }
      )
      if (options.flyer.value?.id === id) pages.value = snapshots
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('[flyerAeEditor] load failed', { flyerId: id, error: message })
      if (options.flyer.value?.id === id) failed.value = true
    } finally {
      pending.value = false
      progressLabel.value = ''
    }
  }

  /** Box height as a page fraction, so drops center the text on the cursor. */
  function boxHeightFor(field: FlyerAeField, pageIndex: number): number {
    const heightPt = pages.value[pageIndex]?.heightPt ?? 0
    const fontSize =
      placements.value.find((placement) => placement.field === field)?.fontSize
      ?? FLYER_AE_FONT_SIZE_DEFAULT
    return heightPt > 0 ? fontSize / heightPt : 0
  }

  function placeAt(field: FlyerAeField, pageIndex: number, x: number, y: number) {
    placements.value = placeFlyerAeField(placements.value, field, pageIndex, {
      x,
      y,
      boxHeight: boxHeightFor(field, pageIndex)
    })
    selectedField.value = field
  }

  function startPaletteDrag(event: DragEvent, field: FlyerAeField) {
    event.dataTransfer?.setData(FLYER_AE_DRAG_MIME, buildFlyerAeDragPayload(field))
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copyMove'
  }

  function dropField(event: DragEvent, pageIndex: number) {
    event.preventDefault()
    const field = parseFlyerAeDragPayload(event.dataTransfer?.getData(FLYER_AE_DRAG_MIME))
    const target = event.currentTarget as HTMLElement | null
    if (!field || !target) return
    const rect = target.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    placeAt(
      field,
      pageIndex,
      (event.clientX - rect.left) / rect.width,
      (event.clientY - rect.top) / rect.height
    )
  }

  /** Click on a palette chip: drop in the middle of the selected field's page (or page 1). */
  function addFieldToCenter(field: FlyerAeField) {
    if (!pages.value.length) return
    const pageIndex = selectedPlacement.value?.page ?? 0
    placeAt(field, pageIndex, FLYER_AE_CLICK_ADD_CENTER, FLYER_AE_CLICK_ADD_CENTER)
  }

  function selectField(field: FlyerAeField | null) {
    selectedField.value = field
  }

  function removeField(field: FlyerAeField) {
    placements.value = removeFlyerAeField(placements.value, field)
    if (selectedField.value === field) selectedField.value = null
  }

  function patchField(field: FlyerAeField, patch: Partial<Omit<FlyerAePlacement, 'field'>>) {
    placements.value = patchFlyerAePlacement(placements.value, field, patch)
  }

  /** Saves layout + whose info (`source`) as a new version. */
  async function save(source: FlyerAePrintRequest): Promise<boolean> {
    const flyerId = options.flyer.value?.id
    if (!flyerId || saving.value) return false
    saving.value = true
    try {
      const { ok: _ok, ...versionState } = await flyerApi.saveAePlacements(
        flyerId,
        placements.value,
        source
      )
      options.onSaved(flyerId, versionState)
      toast.success(
        versionState.aePlacements.length
          ? buildFlyerAeEditorSavedMessage(flyerAeVersionLabel(versionState.aeCurrentRevision))
          : contactCopy(FLYER_AE_EDITOR_CLEARED)
      )
      return true
    } catch (e: unknown) {
      toast.error(contactCopy(resolveFlyerErrorMessage(e, FLYER_AE_EDITOR_SAVE_FAILED)))
      return false
    } finally {
      saving.value = false
    }
  }

  watch(
    () => [options.open.value, options.flyer.value?.id] as const,
    ([isOpen]) => {
      if (!isOpen) return
      resetFromFlyer()
      void loadPages()
    },
    { immediate: true }
  )

  return {
    pages,
    pending,
    failed,
    saving,
    progressLabel,
    loadFailedMessage: FLYER_AE_EDITOR_LOAD_FAILED,
    placements,
    placedFields,
    selectedField,
    selectedPlacement,
    placementsForPage,
    registerPage,
    getPageRects,
    startPaletteDrag,
    dropField,
    addFieldToCenter,
    selectField,
    removeField,
    patchField,
    save
  }
}
