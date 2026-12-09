import { loadFlyerAeFontFile } from '@server/utils/flyer/loadFlyerAeFontFile'
import {
  FLYER_AE_FONT_CACHE_CONTROL,
  FLYER_AE_FONT_MIME
} from '~~/shared/constants/flyerAeFont'
import { isFlyerAeFontFile } from '~~/shared/utils/flyerAeFontFace'

/** Public, immutable font files so the AE editor previews with the exact faces the PDF embeds. */
export default defineEventHandler(async (event) => {
  const file = getRouterParam(event, 'file')
  if (!isFlyerAeFontFile(file)) {
    throw createError({ statusCode: 404, message: 'Font not found' })
  }

  const bytes = await loadFlyerAeFontFile(file)
  setHeader(event, 'Content-Type', FLYER_AE_FONT_MIME)
  setHeader(event, 'Cache-Control', FLYER_AE_FONT_CACHE_CONTROL)
  return Buffer.from(bytes)
})
