import type { AiFlyerBrandGuidelines } from '~~/shared/utils/parseAiFlyerBrandGuidelines'

const AI_FLYER_BRAND_ENDPOINT = '/api/v1/tenant/flyers/ai-brand'

type AiFlyerBrandResponse = { ok: boolean; aiFlyerBrandGuidelines: AiFlyerBrandGuidelines }

/** Tenant AI flyer brand override HTTP (brand guidelines only — never provider / model / key). */
export function useAiFlyerBrandApi() {
  const { tenantFetchInit } = useTenantMarketingApi()

  async function fetchAiFlyerBrand() {
    return $fetch<AiFlyerBrandResponse>(AI_FLYER_BRAND_ENDPOINT, tenantFetchInit())
  }

  async function saveAiFlyerBrand(aiFlyerBrandGuidelines: AiFlyerBrandGuidelines) {
    return $fetch<AiFlyerBrandResponse>(
      AI_FLYER_BRAND_ENDPOINT,
      tenantFetchInit({ method: 'PATCH', body: { aiFlyerBrandGuidelines } })
    )
  }

  return { fetchAiFlyerBrand, saveAiFlyerBrand }
}
