import type { FlyerAePlacement } from './flyerAePlacement'
import type { FlyerAeSource } from './flyerAeSource'

/** One saved edit of a flyer's AE info, as listed in Version history (no placements). */
export type FlyerAeRevisionSummary = {
  revision: number
  savedAt: string | null
  savedBy: string
  fieldCount: number
  /** Whose info this version prints ("Whoever prints it", an AE name, typed name…). */
  aeFor: string
}

/** One version's layout + whose info, loaded when the editor starts from a saved version. */
export type FlyerAeVersionDetail = {
  revision: number
  aePlacements: FlyerAePlacement[]
  aeSource: FlyerAeSource
}

/** Version fields on a flyer row; returned by save + "use this version" so the list can merge. */
export type FlyerAeVersionState = {
  aePlacements: FlyerAePlacement[]
  /** Whose info the version in use prints (prefills the editor). */
  aeSource: FlyerAeSource
  /** 0 = Original (prints the upload as-is). */
  aeCurrentRevision: number
  /** Newest first. */
  aeRevisions: FlyerAeRevisionSummary[]
}
