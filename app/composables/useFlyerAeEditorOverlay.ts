import { MARKETING_EMBED_OVERLAY_FLYER_AE_EDITOR } from '~~/shared/constants/marketingEmbedOverlaySources'
import { useMarketingEmbedOverlay } from '~/composables/useMarketingEmbedOverlay'

/** Sync CRM Back/header hide while the AE info editor is open. */
export function useFlyerAeEditorOverlay(open: Ref<boolean> | ComputedRef<boolean>) {
  useMarketingEmbedOverlay(MARKETING_EMBED_OVERLAY_FLYER_AE_EDITOR, open)
}
