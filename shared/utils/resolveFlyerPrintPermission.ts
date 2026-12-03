import {
  MARKETING_FLYERS_EDIT_PERMISSION,
  MARKETING_FLYERS_READ_PERMISSION,
} from '../constants/marketingFlyersPermissions'

/**
 * Permission needed to print a flyer: the version in use needs read; an explicit
 * `?revision=n` (revision history, including the Original) needs edit.
 */
export function resolveFlyerPrintPermission(revision: number | undefined) {
  return revision === undefined
    ? MARKETING_FLYERS_READ_PERMISSION
    : MARKETING_FLYERS_EDIT_PERMISSION
}
