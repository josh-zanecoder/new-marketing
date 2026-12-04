import { createError } from 'h3'
import { downloadCustomMarketingObjectBuffer } from '@server/services/customMarketingImageUpload.service'
import type { FlyerDoc, FlyerModel } from '@server/types/tenant/flyer.model'
import { loadActiveFlyerDoc } from './loadActiveFlyerDoc'

const DEFAULT_FLYER_FILE_NAME = 'flyer'

export type ActiveFlyerBinary = {
  flyer: FlyerDoc
  buffer: Buffer
  contentType: string
  fileName: string
}

/** Load an active (not soft-deleted) flyer doc and its stored file from GCS. */
export async function loadActiveFlyerBinary(
  Flyer: FlyerModel,
  rawId: string | undefined
): Promise<ActiveFlyerBinary> {
  const flyer = await loadActiveFlyerDoc(Flyer, rawId)

  const objectPath = typeof flyer.objectPath === 'string' ? flyer.objectPath.trim() : ''
  if (!objectPath) {
    throw createError({ statusCode: 404, message: 'Flyer file is missing' })
  }

  const downloaded = await downloadCustomMarketingObjectBuffer(objectPath)
  const contentType =
    typeof flyer.contentType === 'string' && flyer.contentType.trim()
      ? flyer.contentType.trim()
      : downloaded.contentType
  const fileName =
    typeof flyer.fileName === 'string' && flyer.fileName.trim()
      ? flyer.fileName.trim()
      : DEFAULT_FLYER_FILE_NAME

  return { flyer, buffer: downloaded.buffer, contentType, fileName }
}
