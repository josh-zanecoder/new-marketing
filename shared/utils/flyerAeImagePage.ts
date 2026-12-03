import { FLYER_AE_IMAGE_PAGE_WIDTH_PT } from '../constants/flyerAeImagePage'

export type FlyerAeImagePageSize = { widthPt: number; heightPt: number }

/** Page size (pt) an image of the given pixel size is laid out on: fixed width, same aspect ratio. */
export function flyerAeImagePageSize(imageWidth: number, imageHeight: number): FlyerAeImagePageSize {
  if (!(imageWidth > 0) || !(imageHeight > 0)) {
    return { widthPt: FLYER_AE_IMAGE_PAGE_WIDTH_PT, heightPt: FLYER_AE_IMAGE_PAGE_WIDTH_PT }
  }
  return {
    widthPt: FLYER_AE_IMAGE_PAGE_WIDTH_PT,
    heightPt: (FLYER_AE_IMAGE_PAGE_WIDTH_PT * imageHeight) / imageWidth
  }
}
