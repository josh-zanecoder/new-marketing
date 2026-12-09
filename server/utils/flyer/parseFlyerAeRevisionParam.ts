import { createError } from 'h3'
import { FlyerAeRevisionError, parseFlyerAeRevision } from '~~/shared/utils/parseFlyerAeRevision'

const BAD_REQUEST = 400

/** `revision` from a query / body: `undefined` = version in use; malformed → 400. */
export function parseFlyerAeRevisionParam(raw: unknown): number | undefined {
  try {
    return parseFlyerAeRevision(raw)
  } catch (error) {
    if (error instanceof FlyerAeRevisionError) {
      throw createError({ statusCode: BAD_REQUEST, message: error.message })
    }
    throw error
  }
}
