import { createError } from 'h3'
import mongoose from 'mongoose'
import type { FlyerDoc, FlyerModel } from '@server/types/tenant/flyer.model'
import { ACTIVE_FLYER_FILTER } from '~~/shared/utils/flyerActive'

/** Active (not soft-deleted) flyer by route id: 400 for bad ids, 404 when missing. */
export async function loadActiveFlyerDoc(
  Flyer: FlyerModel,
  rawId: string | undefined
): Promise<FlyerDoc> {
  if (!rawId || !mongoose.isValidObjectId(rawId)) {
    throw createError({ statusCode: 400, message: 'Invalid flyer id' })
  }

  const flyer = await Flyer.findOne({ _id: rawId, ...ACTIVE_FLYER_FILTER }).lean<FlyerDoc>()
  if (!flyer) {
    throw createError({ statusCode: 404, message: 'Flyer not found' })
  }
  return flyer
}
