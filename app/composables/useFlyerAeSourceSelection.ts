import type { FlyerAeField } from '~~/shared/constants/flyerAePlacement'
import {
  FLYER_AE_PRINT_MANUAL_EMPTY_HINT,
  FLYER_AE_PRINT_PICK_AE_HINT
} from '~~/shared/constants/flyerAePrintCopy'
import {
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL,
  type FlyerAePrintSource
} from '~~/shared/constants/flyerAePrintSource'
import type { FlyerAeValues } from '~~/shared/types/flyerAePlacement'
import type { FlyerAeSource } from '~~/shared/types/flyerAeSource'
import {
  buildFlyerAePrintRequest,
  editFlyerAeSelectionValue,
  emptyFlyerAeValues,
  filterFlyerAeDirectory,
  flyerAePrintPreviewValues,
  hasAnyFlyerAeValue
} from '~~/shared/utils/flyerAePrintSelection'
import { defaultFlyerAeSource } from '~~/shared/utils/flyerAeSource'

/**
 * "Whose info goes on this flyer?" inside the AE editor: whoever prints it, a specific AE,
 * or typed values. Saved with the version, so printing never asks again.
 */
export function useFlyerAeSourceSelection(options: {
  open: Ref<boolean>
  /** Source of the version being edited (prefills the choice). */
  initial: () => FlyerAeSource | undefined
}) {
  const directory = useFlyerAeDirectory()

  const source = ref<FlyerAePrintSource>(defaultFlyerAeSource().source)
  const search = ref('')
  const selectedAeEmail = ref('')
  const manual = ref<FlyerAeValues>(emptyFlyerAeValues())

  const selectedAe = computed(
    () => directory.aes.value.find((entry) => entry.email === selectedAeEmail.value) ?? null
  )
  const filteredAes = computed(() => filterFlyerAeDirectory(directory.aes.value, search.value))
  const selection = computed(() => ({
    source: source.value,
    self: directory.self.value,
    ae: selectedAe.value,
    manual: manual.value
  }))
  /** What the field boxes show while editing (real values instead of samples). */
  const previewValues = computed(() => flyerAePrintPreviewValues(selection.value))
  /** Values in the editable form: typed values, or the AE/self values currently showing. */
  const editableValues = computed(() =>
    source.value === FLYER_AE_PRINT_SOURCE_MANUAL ? manual.value : previewValues.value
  )
  /** Save body `source`, or null while incomplete (Save stays disabled). */
  const request = computed(() => buildFlyerAePrintRequest(selection.value))
  const blockedHint = computed(() => {
    if (request.value) return ''
    return source.value === FLYER_AE_PRINT_SOURCE_AE
      ? FLYER_AE_PRINT_PICK_AE_HINT
      : FLYER_AE_PRINT_MANUAL_EMPTY_HINT
  })

  function reset() {
    const initial = options.initial() ?? defaultFlyerAeSource()
    source.value = initial.source
    search.value = ''
    selectedAeEmail.value = initial.source === FLYER_AE_PRINT_SOURCE_AE ? initial.aeEmail : ''
    manual.value =
      initial.source === FLYER_AE_PRINT_SOURCE_MANUAL ? { ...initial.values } : emptyFlyerAeValues()
  }

  /** Typing starts from whatever was showing, so users only change what they need. */
  function selectSource(next: FlyerAePrintSource) {
    if (next === FLYER_AE_PRINT_SOURCE_MANUAL && !hasAnyFlyerAeValue(manual.value)) {
      manual.value = { ...previewValues.value }
    }
    source.value = next
  }

  function selectAe(email: string) {
    selectedAeEmail.value = email
  }

  /** Edit one detail; on self/AE this switches to typed-in values (see editFlyerAeSelectionValue). */
  function setValue(field: FlyerAeField, value: string) {
    const next = editFlyerAeSelectionValue(selection.value, field, value)
    source.value = next.source
    manual.value = next.manual
  }

  watch(
    options.open,
    (isOpen) => {
      if (!isOpen) return
      reset()
      void directory.ensureLoaded()
    },
    { immediate: true }
  )

  return {
    source,
    search,
    selectedAeEmail,
    manual,
    directoryPending: directory.pending,
    directoryError: directory.error,
    hasAes: computed(() => directory.aes.value.length > 0),
    filteredAes,
    previewValues,
    editableValues,
    request,
    blockedHint,
    selectSource,
    selectAe,
    setValue
  }
}
