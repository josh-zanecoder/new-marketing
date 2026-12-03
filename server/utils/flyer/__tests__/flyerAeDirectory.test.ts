import { describe, expect, it } from 'vitest'
import {
  buildFlyerAeDirectoryEntries,
  toFlyerAeDirectoryEntry
} from '../buildFlyerAeDirectoryEntries'
import { flyerAeDisplayNameFromEmail } from '../flyerAeDirectoryDisplayName'
import {
  buildFlyerAeDirectoryPipeline,
  FLYER_AE_DIRECTORY_BASE_FILTER
} from '../flyerAeDirectoryPipeline'

describe('buildFlyerAeDirectoryPipeline', () => {
  it('scopes first, groups by owner email and limits', () => {
    const scope = { $and: [FLYER_AE_DIRECTORY_BASE_FILTER, { owner: 'scoped' }] }
    const pipeline = buildFlyerAeDirectoryPipeline(scope, { limit: 25 })
    expect(pipeline[0]).toEqual({ $match: scope })
    expect(pipeline[2]).toEqual({ $match: { email: { $ne: '' } } })
    expect(pipeline.at(-1)).toEqual({ $limit: 25 })
  })

  it('narrows to one AE email when looking up a print request', () => {
    const pipeline = buildFlyerAeDirectoryPipeline({}, { limit: 1, email: 'dana@acme.com' })
    expect(pipeline[2]).toEqual({ $match: { email: 'dana@acme.com' } })
  })
})

describe('buildFlyerAeDirectoryEntries', () => {
  it('formats names, derives a name from the email when owner name is missing, drops self and sorts by name', () => {
    expect(
      buildFlyerAeDirectoryEntries(
        [
          { _id: 'sam@acme.com', firstName: 'Sam', lastName: 'Ortiz', phone: ' 555-0102 ' },
          { _id: 'zed@acme.com' },
          { _id: 'me@acme.com', firstName: 'Me' },
          { _id: 'dana@acme.com', firstName: 'Dana', lastName: 'Lee', phone: 5550101 }
        ],
        'ME@acme.com'
      )
    ).toEqual([
      { email: 'dana@acme.com', name: 'Dana Lee', phone: '' },
      { email: 'sam@acme.com', name: 'Sam Ortiz', phone: '555-0102' },
      { email: 'zed@acme.com', name: 'Zed', phone: '' }
    ])
  })

  it('derives a name from the email local part when owner name is missing', () => {
    expect(flyerAeDisplayNameFromEmail('hans.archer@mortdash.com')).toBe('Hans Archer')
    expect(flyerAeDisplayNameFromEmail('hans@mortdash.com')).toBe('Hans')
    expect(flyerAeDisplayNameFromEmail('hans_archer+work@mortdash.com')).toBe('Hans Archer')
    expect(flyerAeDisplayNameFromEmail('12345@mortdash.com')).toBe('')
    expect(flyerAeDisplayNameFromEmail('')).toBe('')
  })

  it('ignores rows without an email', () => {
    expect(toFlyerAeDirectoryEntry({ _id: '' })).toBeNull()
    expect(toFlyerAeDirectoryEntry({ _id: null })).toBeNull()
  })
})
