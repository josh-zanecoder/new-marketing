import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref, type Ref } from 'vue'
import { FLYER_AE_FIELD_NMLS } from '~~/shared/constants/flyerAePlacement'
import { useFlyerContactCopy } from '../useFlyerContactCopy'

const states = new Map<string, Ref<unknown>>()

beforeEach(() => {
  states.clear()
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('useState', (key: string, init: () => unknown) => {
    if (!states.has(key)) states.set(key, ref(init()))
    return states.get(key)
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useFlyerContactCopy', () => {
  it('defaults to wholesale AE wording without NMLS', () => {
    const { contactCopy, isRetail, contactFields } = useFlyerContactCopy()
    expect(isRetail.value).toBe(false)
    expect(contactCopy('Add AE info')).toBe('Add AE info')
    expect(contactFields.value).not.toContain(FLYER_AE_FIELD_NMLS)
  })

  it('shares the retail audience across callers', () => {
    useFlyerContactCopy().setRetailFlag(true)
    const other = useFlyerContactCopy()
    expect(other.isRetail.value).toBe(true)
    expect(other.contactCopy('Add AE info')).toBe('Add LO info')
    expect(other.contactFields.value).toContain(FLYER_AE_FIELD_NMLS)
  })
})
