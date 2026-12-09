import {
  FLYER_CONTACT_AUDIENCE_RETAIL,
  FLYER_CONTACT_AUDIENCE_STATE_KEY,
  FLYER_CONTACT_AUDIENCE_WHOLESALE,
  type FlyerContactAudience
} from '~~/shared/constants/flyerContactAudience'
import type { FlyerAeField } from '~~/shared/constants/flyerAePlacement'
import {
  flyerContactAudienceFromFlag,
  flyerContactFieldsForAudience,
  localizeFlyerContactCopy
} from '~~/shared/utils/flyerContactAudience'

/**
 * Wholesale (AE) vs retail (LO) flyer contact wording, shared across the flyer page.
 * The flyers page sets it from the tenant flag; components read `contactCopy(...)`.
 */
export function useFlyerContactCopy() {
  const audience = useState<FlyerContactAudience>(
    FLYER_CONTACT_AUDIENCE_STATE_KEY,
    () => FLYER_CONTACT_AUDIENCE_WHOLESALE
  )

  const isRetail = computed(() => audience.value === FLYER_CONTACT_AUDIENCE_RETAIL)
  const contactFields = computed<ReadonlyArray<FlyerAeField>>(() =>
    flyerContactFieldsForAudience(audience.value)
  )

  function contactCopy(text: string): string {
    return localizeFlyerContactCopy(text, audience.value)
  }

  function setRetailFlag(retail: unknown) {
    audience.value = flyerContactAudienceFromFlag(retail)
  }

  return { audience, isRetail, contactFields, contactCopy, setRetailFlag }
}
