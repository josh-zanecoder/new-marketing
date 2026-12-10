import type { AiFlyerBrandFontGroup } from '~~/shared/constants/aiFlyerBrandFontSuggestions'
import { AI_FLYER_BRAND_FONT_PICKER_RESULT_LIMIT } from '~~/shared/constants/aiFlyerBrandFontPickerCopy'
import { filterAiFlyerBrandFontGroups } from '~~/shared/utils/filterAiFlyerBrandFontGroups'

/** Searchable font dropdown state + keyboard handling for one brand font row. */
export function useAiFlyerBrandFontCombobox(options: {
  idPrefix: string
  groups: () => readonly AiFlyerBrandFontGroup[]
  exclude: () => readonly string[]
  onChange: (value: string) => void
}) {
  const open = ref(false)
  const query = ref('')
  const activeIndex = ref(-1)

  const visibleGroups = computed(() =>
    filterAiFlyerBrandFontGroups(options.groups(), query.value, {
      exclude: options.exclude(),
      limit: AI_FLYER_BRAND_FONT_PICKER_RESULT_LIMIT
    })
  )
  const flatFonts = computed(() => visibleGroups.value.flatMap((group) => group.fonts))
  const isCapped = computed(
    () => flatFonts.value.length >= AI_FLYER_BRAND_FONT_PICKER_RESULT_LIMIT
  )

  function optionId(font: string): string {
    return `${options.idPrefix}-option-${flatFonts.value.indexOf(font)}`
  }

  function show() {
    open.value = true
    activeIndex.value = -1
  }

  function close() {
    open.value = false
    query.value = ''
    activeIndex.value = -1
  }

  function toggle() {
    if (open.value) close()
    else show()
  }

  function onType(value: string) {
    options.onChange(value)
    query.value = value
    open.value = true
    activeIndex.value = flatFonts.value.length ? 0 : -1
  }

  function select(font: string) {
    options.onChange(font)
    close()
  }

  function moveActive(step: number) {
    const count = flatFonts.value.length
    if (!count) return
    activeIndex.value = (activeIndex.value + step + count) % count
    const font = flatFonts.value[activeIndex.value]
    if (font && import.meta.client) {
      nextTick(() => document.getElementById(optionId(font))?.scrollIntoView({ block: 'nearest' }))
    }
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open.value) show()
      moveActive(event.key === 'ArrowDown' ? 1 : -1)
    } else if (event.key === 'Enter' && open.value) {
      event.preventDefault()
      const font = flatFonts.value[activeIndex.value]
      if (font) select(font)
      else close()
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      close()
    }
  }

  return {
    open,
    activeIndex,
    visibleGroups,
    flatFonts,
    isCapped,
    optionId,
    show,
    close,
    toggle,
    onType,
    select,
    onKeydown
  }
}
