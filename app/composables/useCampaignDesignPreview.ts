import type { Ref } from 'vue'
import type { CampaignPreviewLoSender } from '~~/shared/campaignEmailPreviewLoSignature'
import { mergeMustacheTemplate } from '~~/shared/utils/emailTemplateMerge'
import { useCampaignLoEmailSignaturePreview } from '~/composables/useCampaignLoEmailSignaturePreview'

/** Merge-tag preview for campaign design iframe (upload + editor templates). */
export function useCampaignDesignPreview(
  marketingApi: ReturnType<typeof useTenantMarketingApi>,
  savedTemplateHtml: Ref<string | null>,
  form: Ref<{
    recipientsMode: 'list' | 'manual' | 'filters'
    recipientsListId: string
    recipientsManual: string[]
  }>,
  campaignIdRef: Ref<string | null>,
  senderRef?: Ref<CampaignPreviewLoSender | null | undefined>
) {
  const designPreviewMergeRoot = ref<Record<string, unknown>>({})
  const loSignaturePreview = useCampaignLoEmailSignaturePreview()
  let mergePreviewTimer: ReturnType<typeof setTimeout> | null = null

  function isManualContactIdString(raw: string): boolean {
    return /^[a-f0-9]{24}$/i.test(String(raw ?? '').trim())
  }

  async function refreshDesignPreviewMerge() {
    if (!savedTemplateHtml.value || !import.meta.client) return
    const manualIds = form.value.recipientsManual
      .map((id) => id.trim())
      .filter(isManualContactIdString)
    const campaignId = campaignIdRef.value?.trim()
    try {
      void loSignaturePreview.ensureLoEmailSignatureConfig()
      if (campaignId && /^[a-f0-9]{24}$/i.test(campaignId)) {
        const res = await marketingApi.fetchEmailMergeContext({ campaignId })
        designPreviewMergeRoot.value = res.mergeRoot ?? {}
        return
      }
      const res = await marketingApi.fetchEmailMergeContext({
        // Filter-built audiences are previewed with no list/manual ids (merge tags use sample data).
        recipientsType: form.value.recipientsMode === 'list' ? 'list' : 'manual',
        recipientsListId: form.value.recipientsMode === 'list' ? form.value.recipientsListId || undefined : undefined,
        recipientsManual:
          form.value.recipientsMode === 'list'
            ? manualIds
            : manualIds.length
              ? manualIds
              : undefined
      })
      designPreviewMergeRoot.value = res.mergeRoot ?? {}
    } catch {
      designPreviewMergeRoot.value = {}
    }
  }

  function scheduleDesignPreviewMerge() {
    if (!import.meta.client) return
    if (mergePreviewTimer) clearTimeout(mergePreviewTimer)
    mergePreviewTimer = setTimeout(() => {
      mergePreviewTimer = null
      void refreshDesignPreviewMerge()
    }, 350)
  }

  const designPreviewHtml = computed(() => {
    const raw = savedTemplateHtml.value
    if (!raw) return ''
    const merged = mergeMustacheTemplate(raw, designPreviewMergeRoot.value)
    return loSignaturePreview.decoratePreviewHtml(
      merged,
      designPreviewMergeRoot.value,
      senderRef?.value ?? null
    )
  })

  watch(
    () =>
      [
        savedTemplateHtml.value,
        form.value.recipientsMode,
        form.value.recipientsListId,
        form.value.recipientsManual.join('\n'),
        campaignIdRef.value
      ] as const,
    () => scheduleDesignPreviewMerge(),
    { immediate: true }
  )

  // Permission off → signature drops from design preview immediately.
  watch(
    () => loSignaturePreview.enabled.value,
    (on) => {
      if (on === true) void loSignaturePreview.ensureLoEmailSignatureConfig({ force: true })
    }
  )

  onBeforeUnmount(() => {
    if (mergePreviewTimer) clearTimeout(mergePreviewTimer)
  })

  return { designPreviewHtml, refreshDesignPreviewMerge }
}
