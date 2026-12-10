import {
  aiFlyerLibraryReferenceOptions,
  filterAiFlyerLibraryReferences,
  type AiFlyerLibraryReference
} from '~/utils/aiFlyerLibraryReferenceOptions'

type LibraryFlyerSource = Parameters<typeof aiFlyerLibraryReferenceOptions>[0]

/**
 * Create / Revise with AI — pick reference flyers from the tenant's Marketing Flyers library.
 * The picker edits a draft; "Use selected" commits it to `selected`.
 */
export function useAiFlyerLibraryReferences(options: {
  flyers: Ref<LibraryFlyerSource> | ComputedRef<LibraryFlyerSource>
  /** Slots left for library picks (max − uploaded files). */
  slotsForLibrary: Ref<number> | ComputedRef<number>
  excludeId: Ref<string | null> | ComputedRef<string | null>
}) {
  const selected = ref<AiFlyerLibraryReference[]>([])
  const pickerOpen = ref(false)
  const searchQuery = ref('')
  const draftIds = ref<string[]>([])

  const available = computed(() =>
    aiFlyerLibraryReferenceOptions(options.flyers.value, options.excludeId.value)
  )
  const filtered = computed(() => filterAiFlyerLibraryReferences(available.value, searchQuery.value))
  const selectedIds = computed(() => selected.value.map((ref) => ref.id))
  const draftRemaining = computed(() =>
    Math.max(0, options.slotsForLibrary.value - draftIds.value.length)
  )

  function openPicker() {
    draftIds.value = [...selectedIds.value]
    searchQuery.value = ''
    pickerOpen.value = true
  }

  function closePicker() {
    pickerOpen.value = false
  }

  function isDrafted(id: string): boolean {
    return draftIds.value.includes(id)
  }

  function toggleDraft(id: string) {
    if (isDrafted(id)) {
      draftIds.value = draftIds.value.filter((draftId) => draftId !== id)
      return
    }
    if (draftRemaining.value <= 0) return
    draftIds.value = [...draftIds.value, id]
  }

  function confirmPicker() {
    const byId = new Map(available.value.map((option) => [option.id, option]))
    selected.value = draftIds.value
      .map((id) => byId.get(id))
      .filter((option): option is AiFlyerLibraryReference => Boolean(option))
    pickerOpen.value = false
  }

  function remove(id: string) {
    selected.value = selected.value.filter((ref) => ref.id !== id)
  }

  function clear() {
    selected.value = []
    draftIds.value = []
    pickerOpen.value = false
  }

  return {
    selected,
    selectedIds,
    pickerOpen,
    searchQuery,
    available,
    filtered,
    draftIds,
    draftRemaining,
    openPicker,
    closePicker,
    isDrafted,
    toggleDraft,
    confirmPicker,
    remove,
    clear
  }
}
