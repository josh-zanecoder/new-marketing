import { isAiFlyerLibraryReferenceMime } from '~~/shared/utils/isAiFlyerLibraryReferenceMime'

/** A library flyer offered (or picked) as an AI reference. */
export type AiFlyerLibraryReference = {
  id: string
  name: string
  imageUrl: string
  contentType: string
  categoryName: string
}

type LibraryFlyerLike = {
  id: string
  name: string
  imageUrl: string
  contentType?: string
  categoryName?: string | null
}

/** Library flyers usable as references, minus `excludeId` (the flyer being revised). */
export function aiFlyerLibraryReferenceOptions(
  flyers: ReadonlyArray<LibraryFlyerLike>,
  excludeId?: string | null
): AiFlyerLibraryReference[] {
  return flyers
    .filter((flyer) => flyer.id !== excludeId && flyer.imageUrl && isAiFlyerLibraryReferenceMime(flyer.contentType))
    .map((flyer) => ({
      id: flyer.id,
      name: flyer.name,
      imageUrl: flyer.imageUrl,
      contentType: flyer.contentType?.trim() || '',
      categoryName: flyer.categoryName?.trim() || ''
    }))
}

/** Case-insensitive match on flyer name or category. */
export function filterAiFlyerLibraryReferences(
  options: ReadonlyArray<AiFlyerLibraryReference>,
  query: string
): AiFlyerLibraryReference[] {
  const q = query.trim().toLowerCase()
  if (!q) return [...options]
  return options.filter(
    (option) => option.name.toLowerCase().includes(q) || option.categoryName.toLowerCase().includes(q)
  )
}
