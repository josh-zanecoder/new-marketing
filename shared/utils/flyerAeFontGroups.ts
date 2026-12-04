import { CUSTOM_MARKETING_FONT_FAMILIES } from '../customMarketingEditorOptions'
import {
  FLYER_AE_FONT_GROUP_DISPLAY,
  FLYER_AE_FONT_GROUP_MONO,
  FLYER_AE_FONT_GROUP_SANS,
  FLYER_AE_FONT_GROUP_SERIF,
  FLYER_AE_FONT_GROUPS,
  type FlyerAeFont,
  type FlyerAeFontGroup
} from '../constants/flyerAeFont'

/** Group from the generic family that ends each TipTap CSS stack. */
export function flyerAeFontGroupForStack(cssStack: string): FlyerAeFontGroup {
  const generic = cssStack.split(',').at(-1)?.trim().toLowerCase() ?? ''
  if (generic === 'monospace') return FLYER_AE_FONT_GROUP_MONO
  if (generic === 'serif') return FLYER_AE_FONT_GROUP_SERIF
  if (generic === 'cursive' || generic === 'fantasy') return FLYER_AE_FONT_GROUP_DISPLAY
  return FLYER_AE_FONT_GROUP_SANS
}

/** TipTap fonts grouped for the picker, keeping the toolbar's order inside each group. */
export function groupFlyerAeFonts(): Array<{ group: FlyerAeFontGroup; fonts: FlyerAeFont[] }> {
  return FLYER_AE_FONT_GROUPS.map((group) => ({
    group,
    fonts: CUSTOM_MARKETING_FONT_FAMILIES.filter(
      (font) => flyerAeFontGroupForStack(font.value) === group
    ).map((font) => font.label)
  })).filter((entry) => entry.fonts.length > 0)
}
