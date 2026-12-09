import { createError, getHeader, type H3Event } from 'h3'
import {
  AI_FLYER_CREATE_BODY_TOO_LARGE_MESSAGE,
  AI_FLYER_CREATE_MAX_BODY_BYTES
} from '~~/shared/constants/aiFlyerCreateSecurity'

/**
 * Rejects an honest oversized Content-Length before buffering the body.
 * Chunked / missing length still rely on per-reference byte checks after parse.
 */
export function assertAiFlyerCreateContentLength(event: H3Event): void {
  const raw = getHeader(event, 'content-length')
  if (!raw) return
  const length = Number(raw)
  if (!Number.isFinite(length) || length < 0) {
    throw createError({ statusCode: 400, message: 'Invalid Content-Length' })
  }
  if (length > AI_FLYER_CREATE_MAX_BODY_BYTES) {
    throw createError({
      statusCode: 413,
      message: AI_FLYER_CREATE_BODY_TOO_LARGE_MESSAGE
    })
  }
}
