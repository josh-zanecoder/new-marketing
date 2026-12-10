import type {
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL,
  FLYER_AE_PRINT_SOURCE_SELF
} from '../constants/flyerAePrintSource'
import type { FlyerAeValues } from './flyerAePlacement'

/** One AE the signed-in user may print a flyer for (from CRM contact owners in scope). */
export type FlyerAeDirectoryEntry = {
  email: string
  name: string
  phone: string
  /** Raw NMLS id (retail LOs); empty when the CRM does not send it. */
  nmls: string
}

export type FlyerAeDirectoryResponse = {
  /** The signed-in user's own values (what "My info" prints). */
  self: FlyerAeValues
  aes: FlyerAeDirectoryEntry[]
}

/** Body of `POST /api/v1/tenant/flyers/:id/print`. */
export type FlyerAePrintRequest =
  | { source: typeof FLYER_AE_PRINT_SOURCE_SELF }
  | { source: typeof FLYER_AE_PRINT_SOURCE_AE; aeEmail: string }
  | { source: typeof FLYER_AE_PRINT_SOURCE_MANUAL; values: FlyerAeValues }
