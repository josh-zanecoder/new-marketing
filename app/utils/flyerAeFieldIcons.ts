import { AtSign, BadgeCheck, Phone, UserRound } from 'lucide-vue-next'
import {
  FLYER_AE_FIELD_EMAIL,
  FLYER_AE_FIELD_NAME,
  FLYER_AE_FIELD_NMLS,
  FLYER_AE_FIELD_PHONE,
  type FlyerAeField
} from '~~/shared/constants/flyerAePlacement'

/** Icon per AE field, shared by the editor palette and the print step. */
export const FLYER_AE_FIELD_ICONS: Record<FlyerAeField, typeof UserRound> = {
  [FLYER_AE_FIELD_NAME]: UserRound,
  [FLYER_AE_FIELD_PHONE]: Phone,
  [FLYER_AE_FIELD_EMAIL]: AtSign,
  [FLYER_AE_FIELD_NMLS]: BadgeCheck
}
