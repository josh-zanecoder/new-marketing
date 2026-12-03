import type { FlyerAeFont } from '~~/shared/constants/flyerAeFont'
import { groupFlyerAeFonts } from '~~/shared/utils/flyerAeFontGroups'

const FONT_GROUPS = groupFlyerAeFonts()

/** Open/close + search state for the AE field font list (same fonts as the TipTap toolbar). */
export function useFlyerAeFontPicker(onSelect: (font: FlyerAeFont) => void) {
  const open = ref(false)
  const query = ref('')

  const groups = computed(() => {
    const needle = query.value.trim().toLowerCase()
    if (!needle) return FONT_GROUPS
    return FONT_GROUPS.map((entry) => ({
      group: entry.group,
      fonts: entry.fonts.filter((font) => font.toLowerCase().includes(needle))
    })).filter((entry) => entry.fonts.length > 0)
  })

  function toggle() {
    open.value = !open.value
    if (!open.value) query.value = ''
  }

  function select(font: FlyerAeFont) {
    onSelect(font)
    open.value = false
    query.value = ''
  }

  return { open, query, groups, toggle, select }
}
