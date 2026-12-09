import { isTenantApiKeyAuthContext } from '@server/tenant/registry-auth'
import { tenantUserFieldsFromAuth } from '@server/utils/emailMerge/tenantUserFromAuth'
import {
  FLYER_AE_FIELD_EMAIL,
  FLYER_AE_FIELD_NAME,
  FLYER_AE_FIELD_NMLS,
  FLYER_AE_FIELD_PHONE
} from '~~/shared/constants/flyerAePlacement'
import type { FlyerAeValues } from '~~/shared/types/flyerAePlacement'
import { formatPersonDisplayName } from '~~/shared/formatPersonDisplayName'
import { formatFlyerNmls } from '~~/shared/utils/formatFlyerNmls'
import { formatUsPhoneNumber } from '~~/shared/utils/formatUsPhoneNumber'

/**
 * AE contact info for the signed-in tenant user (identity comes from the session,
 * never from client input). Missing values stay empty and are skipped when stamping.
 */
export function resolveFlyerAeValuesFromAuth(auth: unknown): FlyerAeValues {
  const user = tenantUserFieldsFromAuth(auth)
  return {
    [FLYER_AE_FIELD_NAME]: formatPersonDisplayName({
      firstName: user?.firstName,
      lastName: user?.lastName
    }),
    [FLYER_AE_FIELD_PHONE]: formatUsPhoneNumber(user?.phone?.trim() ?? ''),
    [FLYER_AE_FIELD_EMAIL]: user?.email?.trim() ?? '',
    [FLYER_AE_FIELD_NMLS]: formatFlyerNmls(
      isTenantApiKeyAuthContext(auth) ? auth.tenantUserNmls : ''
    )
  }
}
