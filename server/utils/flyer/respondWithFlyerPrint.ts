import type { Model } from 'mongoose'
import { createError, getRouterParam, setHeader, type H3Event } from 'h3'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import { FLYER_AE_REVISION_NOT_FOUND_MESSAGE } from '~~/shared/constants/flyerAeRevision'
import { buildInlineContentDisposition } from '~~/shared/utils/buildInlineContentDisposition'
import { emptyFlyerAeValues } from '~~/shared/utils/flyerAePrintSelection'
import { renameFlyerFileForMime } from '~~/shared/utils/renameFlyerFileForMime'
import { buildFlyerPrintBinary } from './buildFlyerPrintBinary'
import { flyerAeVersionFor } from './flyerAeRevisionHistory'
import { loadActiveFlyerBinary } from './loadActiveFlyerBinary'
import { loadFlyerAeFontFile } from './loadFlyerAeFontFile'
import { resolveFlyerAeVersionValues } from './resolveFlyerAeVersionValues'

const NOT_FOUND = 404

/**
 * Load the flyer in `:id` and stamp the requested version (default: the one in use;
 * 0 = Original, printed as-is) onto a copy, with whose info that version carries.
 * PNG / JPEG flyers with fields are served as a stamped PDF. The stored original is never modified.
 */
export async function respondWithFlyerPrint(
  event: H3Event,
  input: {
    Flyer: Model<unknown>
    revision?: number
    auth: unknown
  }
): Promise<Buffer> {
  const { flyer, buffer, contentType, fileName } = await loadActiveFlyerBinary(
    input.Flyer as FlyerModel,
    getRouterParam(event, 'id')
  )

  const version = flyerAeVersionFor(flyer, input.revision)
  if (!version) {
    throw createError({ statusCode: NOT_FOUND, message: FLYER_AE_REVISION_NOT_FOUND_MESSAGE })
  }

  const output = await buildFlyerPrintBinary({
    buffer,
    contentType,
    placements: version.placements,
    values: version.placements.length
      ? resolveFlyerAeVersionValues(version.source, input.auth)
      : emptyFlyerAeValues(),
    loadFont: loadFlyerAeFontFile
  })

  const outputFileName =
    output.contentType === contentType
      ? fileName
      : renameFlyerFileForMime(fileName, output.contentType)
  setHeader(event, 'Content-Type', output.contentType)
  setHeader(event, 'Content-Disposition', buildInlineContentDisposition(outputFileName))
  // Output can depend on who is printing, so it must never be shared or cached.
  setHeader(event, 'Cache-Control', 'private, no-store')
  return Buffer.from(output.bytes)
}
