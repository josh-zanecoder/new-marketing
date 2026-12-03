import type { FlyerAePrintSource } from '../constants/flyerAePrintSource'
import type { FlyerAeValues } from './flyerAePlacement'

/**
 * Whose info a flyer version carries, chosen in the AE editor and saved with the version.
 * `self` = whoever prints it (filled from their session at print time); `ae` / `manual` keep
 * the values captured server-side when the version was saved.
 */
export type FlyerAeSource = {
  source: FlyerAePrintSource
  /** `ae` only: the AE picked from the directory. */
  aeEmail: string
  /** `ae` / `manual`: the exact values stamped on every print of this version. */
  values: FlyerAeValues
}
