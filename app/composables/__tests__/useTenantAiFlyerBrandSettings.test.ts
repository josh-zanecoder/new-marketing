import { computed, nextTick, ref, watch } from 'vue'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AI_FLYER_BRAND_OVERRIDE_LOAD_ERROR,
  AI_FLYER_BRAND_OVERRIDE_SAVED_TOAST
} from '../../../shared/constants/aiFlyerBrandOverrideCopy'

vi.stubGlobal('ref', ref)
vi.stubGlobal('computed', computed)
vi.stubGlobal('nextTick', nextTick)
vi.stubGlobal('watch', watch)

const toastSuccess = vi.fn()
vi.stubGlobal('useAppToast', () => ({ success: toastSuccess, error: vi.fn() }))

const fetchAiFlyerBrand = vi.fn()
const saveAiFlyerBrand = vi.fn()
vi.mock('~/composables/useAiFlyerBrandApi', () => ({
  useAiFlyerBrandApi: () => ({ fetchAiFlyerBrand, saveAiFlyerBrand })
}))

const savedBrand = {
  brandName: 'Acme Lending',
  fonts: ['Lexend'],
  colors: { primary: ['#112233'], secondary: [] },
  colorNotes: '',
  complianceWording: '',
  referenceFlyerIds: []
}

let useTenantAiFlyerBrandSettings: typeof import('../useTenantAiFlyerBrandSettings').useTenantAiFlyerBrandSettings

beforeAll(async () => {
  ;({ useTenantAiFlyerBrandSettings } = await import('../useTenantAiFlyerBrandSettings'))
})

beforeEach(() => {
  fetchAiFlyerBrand.mockReset()
  saveAiFlyerBrand.mockReset()
  toastSuccess.mockReset()
})

async function flush() {
  await Promise.resolve()
  await Promise.resolve()
  await nextTick()
}

describe('useTenantAiFlyerBrandSettings', () => {
  it('opens, loads saved brand, and only allows save once dirty', async () => {
    fetchAiFlyerBrand.mockResolvedValue({ ok: true, aiFlyerBrandGuidelines: savedBrand })
    const settings = useTenantAiFlyerBrandSettings()

    settings.openSettings()
    expect(settings.open.value).toBe(true)
    await flush()

    expect(settings.hasLoadedOnce.value).toBe(true)
    expect(settings.form.brandName.value).toBe('Acme Lending')
    expect(settings.canSave.value).toBe(false)

    settings.form.brandName.value = 'Acme Home Loans'
    expect(settings.canSave.value).toBe(true)
  })

  it('saves only brand guidelines, toasts, and closes', async () => {
    fetchAiFlyerBrand.mockResolvedValue({ ok: true, aiFlyerBrandGuidelines: savedBrand })
    saveAiFlyerBrand.mockImplementation(async (g) => ({ ok: true, aiFlyerBrandGuidelines: g }))
    const settings = useTenantAiFlyerBrandSettings()
    settings.openSettings()
    await flush()

    settings.form.brandName.value = 'Acme Home Loans'
    await settings.save()

    expect(saveAiFlyerBrand).toHaveBeenCalledTimes(1)
    expect(saveAiFlyerBrand.mock.calls[0]![0]).toMatchObject({ brandName: 'Acme Home Loans' })
    expect(toastSuccess).toHaveBeenCalledWith(AI_FLYER_BRAND_OVERRIDE_SAVED_TOAST)
    expect(settings.open.value).toBe(false)
  })

  it('surfaces a load error instead of swallowing it', async () => {
    fetchAiFlyerBrand.mockRejectedValue(new Error('network'))
    const settings = useTenantAiFlyerBrandSettings()
    settings.openSettings()
    await flush()

    expect(settings.error.value).toBe(AI_FLYER_BRAND_OVERRIDE_LOAD_ERROR)
    expect(settings.hasLoadedOnce.value).toBe(false)
  })
})
