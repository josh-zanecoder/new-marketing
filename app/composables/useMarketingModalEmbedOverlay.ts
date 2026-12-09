import { useMarketingEmbedOverlay } from '~/composables/useMarketingEmbedOverlay'

/**
 * Hide CRM embed Back/header while this modal instance is open.
 * The source id is scoped per component instance so several mounted copies
 * (e.g. two confirmation modals on one page) do not clear each other.
 */
export function useMarketingModalEmbedOverlay(
  sourcePrefix: string,
  open: Ref<boolean> | ComputedRef<boolean>
) {
  useMarketingEmbedOverlay(`${sourcePrefix}:${useId()}`, open)
}
