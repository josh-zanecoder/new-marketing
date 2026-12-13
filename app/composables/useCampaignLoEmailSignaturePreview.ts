import {
  applyLoEmailSignatureToCampaignPreviewHtml,
  type CampaignPreviewLoSender
} from '~~/shared/campaignEmailPreviewLoSignature'

/**
 * Campaign email previews (full preview, design preview, send confirm):
 * append LO signature only while admin Marketing `allowTenantLoEmailSignature` is on.
 * Re-fetches the live flag so turning the permission off hides the signature even if /me is stale.
 */
export function useCampaignLoEmailSignaturePreview() {
  const marketingApi = useTenantMarketingApi()
  const {
    allowTenantLoEmailSignature,
    loadDefaultCampaignSender
  } = useDefaultCampaignSender()

  const templateHtml = useState<string | null>(
    'nmk-campaign-lo-sig-preview-template',
    () => null
  )
  /** Live allow from lo-email-signature GET; null = not fetched yet. */
  const liveAllow = useState<boolean | null>('nmk-campaign-lo-sig-preview-live-allow', () => null)
  const loadError = useState('nmk-campaign-lo-sig-preview-load-error', () => false)
  let inFlight: Promise<void> | null = null

  const enabled = computed(
    () => allowTenantLoEmailSignature.value === true && liveAllow.value !== false
  )

  function clearSignatureConfig() {
    templateHtml.value = null
    liveAllow.value = false
    loadError.value = false
  }

  async function ensureLoEmailSignatureConfig(options?: { force?: boolean }): Promise<void> {
    await loadDefaultCampaignSender()
    if (allowTenantLoEmailSignature.value !== true) {
      clearSignatureConfig()
      return
    }

    if (!options?.force && liveAllow.value === true && templateHtml.value != null) {
      return
    }
    if (inFlight) {
      await inFlight
      return
    }

    inFlight = (async () => {
      try {
        const res = await marketingApi.fetchLoEmailSignatureConfig()
        liveAllow.value = res.allowTenantLoEmailSignature === true
        if (liveAllow.value !== true) {
          templateHtml.value = null
          return
        }
        const effective = String(res.effectiveHtml ?? '').trim()
        templateHtml.value = effective || null
        loadError.value = false
      } catch {
        // Keep preview usable without signature if the config call fails.
        liveAllow.value = allowTenantLoEmailSignature.value === true ? true : false
        loadError.value = true
      } finally {
        inFlight = null
      }
    })()
    await inFlight
  }

  function decoratePreviewHtml(
    html: string,
    mergeRoot: Record<string, unknown> = {},
    sender?: CampaignPreviewLoSender | null
  ): string {
    return applyLoEmailSignatureToCampaignPreviewHtml({
      html,
      enabled: enabled.value,
      templateHtml: templateHtml.value,
      mergeRoot,
      sender
    })
  }

  watch(
    allowTenantLoEmailSignature,
    (on) => {
      if (on !== true) clearSignatureConfig()
    },
    { immediate: true }
  )

  return {
    enabled,
    templateHtml,
    liveAllow,
    loadError,
    ensureLoEmailSignatureConfig,
    decoratePreviewHtml
  }
}
