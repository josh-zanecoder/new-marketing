/* eslint-disable import/first -- vi.mock must precede the imports it replaces */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const findOne = vi.fn()
const getRegistryConnection = vi.fn(async () => ({
  collection: () => ({ findOne })
}))

vi.mock('@server/lib/mongoose', () => ({
  getRegistryConnection: () => getRegistryConnection()
}))

import {
  invalidateAdvancedRecipientFilteringFeatureCache,
  isAdvancedRecipientFilteringEnabledForConnection,
  isAdvancedRecipientFilteringEnabledForDb
} from '../advancedRecipientFilteringFeature'

describe('isAdvancedRecipientFilteringEnabledForDb', () => {
  beforeEach(() => {
    findOne.mockReset()
    getRegistryConnection.mockClear()
    invalidateAdvancedRecipientFilteringFeatureCache()
  })

  it('is ON only for exact true on the tenant registry row', async () => {
    findOne.mockResolvedValueOnce({ allowTenantAdvancedRecipientFiltering: true })
    expect(await isAdvancedRecipientFilteringEnabledForDb('tenant_a')).toBe(true)
    findOne.mockResolvedValueOnce({ allowTenantAdvancedRecipientFiltering: 'true' })
    expect(await isAdvancedRecipientFilteringEnabledForDb('tenant_b')).toBe(false)
    findOne.mockResolvedValueOnce({})
    expect(await isAdvancedRecipientFilteringEnabledForDb('tenant_c')).toBe(false)
    findOne.mockResolvedValueOnce(null)
    expect(await isAdvancedRecipientFilteringEnabledForDb('tenant_d')).toBe(false)
  })

  it('is OFF for a blank tenant name without reading the registry', async () => {
    expect(await isAdvancedRecipientFilteringEnabledForDb('  ')).toBe(false)
    expect(getRegistryConnection).not.toHaveBeenCalled()
  })

  it('reads the registry once per tenant within the cache window', async () => {
    findOne.mockResolvedValue({ allowTenantAdvancedRecipientFiltering: true })
    await isAdvancedRecipientFilteringEnabledForDb('tenant_a')
    await isAdvancedRecipientFilteringEnabledForDb('tenant_a')
    expect(findOne).toHaveBeenCalledTimes(1)
  })

  it('picks up a toggle change after the cache is invalidated', async () => {
    findOne.mockResolvedValueOnce({ allowTenantAdvancedRecipientFiltering: false })
    expect(await isAdvancedRecipientFilteringEnabledForDb('tenant_a')).toBe(false)
    invalidateAdvancedRecipientFilteringFeatureCache('tenant_a')
    findOne.mockResolvedValueOnce({ allowTenantAdvancedRecipientFiltering: true })
    expect(await isAdvancedRecipientFilteringEnabledForDb('tenant_a')).toBe(true)
  })

  it('fails closed when the registry is unreachable and never caches the failure', async () => {
    findOne.mockRejectedValueOnce(new Error('down'))
    expect(await isAdvancedRecipientFilteringEnabledForDb('tenant_a')).toBe(false)
    findOne.mockResolvedValueOnce({ allowTenantAdvancedRecipientFiltering: true })
    expect(await isAdvancedRecipientFilteringEnabledForDb('tenant_a')).toBe(true)
  })

  it('uses the connection name as the tenant db name', async () => {
    findOne.mockResolvedValueOnce({ allowTenantAdvancedRecipientFiltering: true })
    expect(await isAdvancedRecipientFilteringEnabledForConnection({ name: 'tenant_z' })).toBe(true)
    expect(findOne).toHaveBeenCalledWith(
      { dbName: 'tenant_z' },
      { projection: { allowTenantAdvancedRecipientFiltering: 1 } }
    )
  })
})
