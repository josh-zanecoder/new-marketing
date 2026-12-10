import { MARKETING_EMBED_OVERLAY_FLYER_PREVIEW } from '~~/shared/constants/marketingEmbedOverlaySources'
import { useMarketingEmbedOverlay } from '~/composables/useMarketingEmbedOverlay'

/** Sync CRM Back/header hide while the flyer preview lightbox is open. */
export function useFlyerPreviewOverlay(open: Ref<boolean> | ComputedRef<boolean>) {
  useMarketingEmbedOverlay(MARKETING_EMBED_OVERLAY_FLYER_PREVIEW, open)
}
