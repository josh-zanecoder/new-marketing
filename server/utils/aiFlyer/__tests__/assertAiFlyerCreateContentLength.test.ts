import { describe, expect, it } from 'vitest'
import { AI_FLYER_CREATE_MAX_BODY_BYTES } from '~~/shared/constants/aiFlyerCreateSecurity'
import { assertAiFlyerCreateContentLength } from '../assertAiFlyerCreateContentLength'

function eventWithContentLength(value: string | undefined) {
  return {
    node: { req: { headers: value === undefined ? {} : { 'content-length': value } } },
    headers: value === undefined ? new Headers() : new Headers({ 'content-length': value })
  } as unknown as Parameters<typeof assertAiFlyerCreateContentLength>[0]
}

describe('assertAiFlyerCreateContentLength', () => {
  it('allows missing or small Content-Length', () => {
    expect(() => assertAiFlyerCreateContentLength(eventWithContentLength(undefined))).not.toThrow()
    expect(() =>
      assertAiFlyerCreateContentLength(eventWithContentLength(String(1024)))
    ).not.toThrow()
  })

  it('rejects oversized Content-Length with 413', () => {
    try {
      assertAiFlyerCreateContentLength(
        eventWithContentLength(String(AI_FLYER_CREATE_MAX_BODY_BYTES + 1))
      )
      expect.fail('expected throw')
    } catch (error) {
      expect(error).toMatchObject({ statusCode: 413 })
    }
  })
})
