import { describe, expect, it } from 'vitest'
import {
  buildFlyerAeSaveUpdate,
  buildFlyerAeUseRevisionUpdate
} from '../buildFlyerAeVersionUpdate'
import { flyerAeVersionFor } from '../flyerAeRevisionHistory'
import { buildDefaultFlyerAePlacement } from '~~/shared/utils/buildDefaultFlyerAePlacement'
import { defaultFlyerAeSource } from '~~/shared/utils/flyerAeSource'
import type { FlyerAeSource } from '~~/shared/types/flyerAeSource'

const author = { savedByName: 'Jane Doe', savedByEmail: 'jane@acme.com' }
const now = new Date('2026-12-03T10:00:00Z')
const name = buildDefaultFlyerAePlacement('name', 0)
const phone = buildDefaultFlyerAePlacement('phone', 0)
const self = defaultFlyerAeSource()
const dana: FlyerAeSource = {
  source: 'ae',
  aeEmail: 'dana@acme.com',
  values: { name: 'Dana Lee', phone: '555-0101', email: 'dana@acme.com', nmls: '' }
}

describe('buildFlyerAeSaveUpdate', () => {
  it('adds version 1 and puts it in use on a fresh flyer', () => {
    const update = buildFlyerAeSaveUpdate({}, [name], dana, author, now)
    expect(update.aeCurrentRevision).toBe(1)
    expect(update.aeSource).toEqual(dana)
    expect(update.aeRevisions).toEqual([
      { revision: 1, placements: [name], source: dana, savedAt: now, ...author }
    ])
  })

  it('keeps legacy placements as version 1 and adds the edit as version 2', () => {
    const update = buildFlyerAeSaveUpdate({ aePlacements: [name] }, [name, phone], self, author, now)
    expect(update.aeRevisions.map((entry) => entry.revision)).toEqual([1, 2])
    expect(update.aeCurrentRevision).toBe(2)
  })

  it('adds nothing when layout and whose info match the version in use', () => {
    const first = buildFlyerAeSaveUpdate({}, [name], dana, author, now)
    const again = buildFlyerAeSaveUpdate(first, [{ ...name }], { ...dana }, author, now)
    expect(again.aeRevisions).toHaveLength(1)
    expect(again.aeCurrentRevision).toBe(1)
  })

  it('puts an older version in use when an edit of it is saved unchanged', () => {
    const first = buildFlyerAeSaveUpdate({}, [name], dana, author, now)
    const second = buildFlyerAeSaveUpdate(first, [name, phone], dana, author, now)
    expect(second.aeCurrentRevision).toBe(2)

    const back = buildFlyerAeSaveUpdate(second, [{ ...name }], { ...dana }, author, now)
    expect(back.aeRevisions).toHaveLength(2)
    expect(back).toMatchObject({ aeCurrentRevision: 1, aePlacements: [name] })
  })

  it('saves an edit of an older version as a new version', () => {
    const first = buildFlyerAeSaveUpdate({}, [name], dana, author, now)
    const second = buildFlyerAeSaveUpdate(first, [name, phone], dana, author, now)
    const edited = buildFlyerAeSaveUpdate(second, [phone], dana, author, now)
    expect(edited.aeRevisions.map((entry) => entry.revision)).toEqual([1, 2, 3])
    expect(edited.aeCurrentRevision).toBe(3)
  })

  it('adds a version when only whose info changed', () => {
    const first = buildFlyerAeSaveUpdate({}, [name], self, author, now)
    const next = buildFlyerAeSaveUpdate(first, [name], dana, author, now)
    expect(next.aeCurrentRevision).toBe(2)
    expect(next.aeSource).toEqual(dana)
  })

  it('switches back to the Original when no fields are saved, keeping history', () => {
    const first = buildFlyerAeSaveUpdate({}, [name], dana, author, now)
    const cleared = buildFlyerAeSaveUpdate(first, [], self, author, now)
    expect(cleared).toMatchObject({ aePlacements: [], aeCurrentRevision: 0, aeSource: self })
    expect(cleared.aeRevisions).toHaveLength(1)
  })
})

describe('buildFlyerAeUseRevisionUpdate', () => {
  const saved = buildFlyerAeSaveUpdate(
    buildFlyerAeSaveUpdate({}, [name], dana, author, now),
    [phone],
    self,
    author,
    now
  )

  it('puts an older version (layout + whose info) back in use', () => {
    expect(buildFlyerAeUseRevisionUpdate(saved, 1)).toMatchObject({
      aePlacements: [name],
      aeSource: dana,
      aeCurrentRevision: 1
    })
  })

  it('switches to the Original and returns null for missing versions', () => {
    expect(buildFlyerAeUseRevisionUpdate(saved, 0)).toMatchObject({ aePlacements: [], aeCurrentRevision: 0 })
    expect(buildFlyerAeUseRevisionUpdate(saved, 9)).toBeNull()
  })
})

describe('flyerAeVersionFor', () => {
  const saved = buildFlyerAeSaveUpdate({}, [name], dana, author, now)

  it('resolves the version in use, a saved version, the Original, or null', () => {
    expect(flyerAeVersionFor(saved, undefined)).toEqual({ placements: [name], source: dana })
    expect(flyerAeVersionFor(saved, 1)).toEqual({ placements: [name], source: dana })
    expect(flyerAeVersionFor(saved, 0)).toEqual({ placements: [], source: self })
    expect(flyerAeVersionFor(saved, 4)).toBeNull()
  })

  it('treats flyers without a saved source as "whoever prints it"', () => {
    expect(flyerAeVersionFor({ aePlacements: [name] }, 1)?.source).toEqual(self)
  })
})
