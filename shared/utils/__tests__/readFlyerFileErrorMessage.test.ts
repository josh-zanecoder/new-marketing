import { describe, expect, it } from 'vitest'
import { readFlyerFileErrorMessage } from '../readFlyerFileErrorMessage'

describe('readFlyerFileErrorMessage', () => {
  it('returns the h3 error message', async () => {
    const res = new Response(
      JSON.stringify({ statusCode: 502, statusMessage: 'Bad Gateway', message: 'Could not download file from GCS.' }),
      { status: 502 }
    )
    expect(await readFlyerFileErrorMessage(res)).toBe('Could not download file from GCS.')
  })

  it('falls back to statusMessage, then the status code', async () => {
    expect(await readFlyerFileErrorMessage(new Response(JSON.stringify({ statusMessage: 'Nope' }), { status: 404 }))).toBe('Nope')
    expect(await readFlyerFileErrorMessage(new Response('<html>', { status: 500 }))).toBe('Flyer file HTTP 500')
  })
})
