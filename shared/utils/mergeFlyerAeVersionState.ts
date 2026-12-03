import type { FlyerAeVersionState } from '../types/flyerAeRevision'

/** Rows with the version fields of one flyer replaced (after save / "use this version"). */
export function mergeFlyerAeVersionState<Row extends { id: string }>(
  rows: ReadonlyArray<Row>,
  flyerId: string,
  state: FlyerAeVersionState
): Row[] {
  return rows.map((row) =>
    row.id === flyerId
      ? {
          ...row,
          aePlacements: state.aePlacements,
          aeSource: state.aeSource,
          aeCurrentRevision: state.aeCurrentRevision,
          aeRevisions: state.aeRevisions
        }
      : row
  )
}
