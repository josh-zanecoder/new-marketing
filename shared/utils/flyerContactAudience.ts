import {
  FLYER_AE_FIELDS,
  FLYER_AE_WHOLESALE_FIELDS,
  type FlyerAeField
} from '../constants/flyerAePlacement'
import {
  FLYER_CONTACT_AUDIENCE_RETAIL,
  FLYER_CONTACT_AUDIENCE_WHOLESALE,
  type FlyerContactAudience
} from '../constants/flyerContactAudience'

/** Registry `allowTenantRetailFlyerContact` → audience (anything but `true` = wholesale). */
export function flyerContactAudienceFromFlag(retail: unknown): FlyerContactAudience {
  return retail === true ? FLYER_CONTACT_AUDIENCE_RETAIL : FLYER_CONTACT_AUDIENCE_WHOLESALE
}

/** Copy is written for wholesale ("AE"); retail tenants read "LO" instead. */
export function localizeFlyerContactCopy(text: string, audience: FlyerContactAudience): string {
  if (audience !== FLYER_CONTACT_AUDIENCE_RETAIL) return text
  return text.replace(/\bAEs\b/g, 'LOs').replace(/\bAE\b/g, 'LO')
}

/** Contact fields offered in the editor and print form (NMLS is retail only). */
export function flyerContactFieldsForAudience(
  audience: FlyerContactAudience
): ReadonlyArray<FlyerAeField> {
  return audience === FLYER_CONTACT_AUDIENCE_RETAIL ? FLYER_AE_FIELDS : FLYER_AE_WHOLESALE_FIELDS
}
