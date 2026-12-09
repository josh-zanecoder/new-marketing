import { notifyParentMarketingOverlay } from '~/composables/useMarketingEmbed'

/** Active Marketing overlay sources (preview, Create with AI, …) for CRM Back/header hide. */
const activeOverlaySources = ref<ReadonlySet<string>>(new Set())

function publishOverlaySources(next: ReadonlySet<string>) {
  activeOverlaySources.value = next
  notifyParentMarketingOverlay(next.size > 0)
}

/**
 * Keep CRM embed Back/header hidden while this source is open.
 * Multiple sources can be open at once (e.g. Create with AI → preview).
 */
export function useMarketingEmbedOverlay(
  sourceId: string,
  open: Ref<boolean> | ComputedRef<boolean>
) {
  function apply(isOpen: boolean) {
    const next = new Set(activeOverlaySources.value)
    if (isOpen) next.add(sourceId)
    else next.delete(sourceId)
    publishOverlaySources(next)
  }

  watch(open, apply, { immediate: true })

  onUnmounted(() => {
    apply(false)
  })
}
