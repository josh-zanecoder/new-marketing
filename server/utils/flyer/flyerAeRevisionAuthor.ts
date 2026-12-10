import { tenantUserFieldsFromAuth } from '@server/utils/emailMerge/tenantUserFromAuth'
import { formatPersonDisplayName } from '~~/shared/formatPersonDisplayName'
import type { FlyerAeRevisionAuthor } from './buildFlyerAeVersionUpdate'

/** Who saved a version — always the signed-in session user, never client input. */
export function flyerAeRevisionAuthorFromAuth(auth: unknown): FlyerAeRevisionAuthor {
  const user = tenantUserFieldsFromAuth(auth)
  return {
    savedByName: formatPersonDisplayName({ firstName: user?.firstName, lastName: user?.lastName }),
    savedByEmail: user?.email?.trim() ?? ''
  }
}
