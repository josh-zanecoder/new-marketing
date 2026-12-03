import type { FlyerAePlacement } from '../types/flyerAePlacement'

const COMPARED_KEYS = [
  'field',
  'page',
  'x',
  'y',
  'width',
  'fontSize',
  'color',
  'align',
  'bold',
  'font'
] as const satisfies ReadonlyArray<keyof FlyerAePlacement>

function placementKey(placement: FlyerAePlacement): string {
  return JSON.stringify(COMPARED_KEYS.map((key) => placement[key]))
}

/** Same fields, positions and styles (key order / extra Mongo props ignored). */
export function flyerAePlacementsEqual(
  a: ReadonlyArray<FlyerAePlacement>,
  b: ReadonlyArray<FlyerAePlacement>
): boolean {
  if (a.length !== b.length) return false
  const left = a.map(placementKey).sort()
  const right = b.map(placementKey).sort()
  return left.every((key, index) => key === right[index])
}
