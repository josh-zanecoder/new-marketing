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
  getStatusCampaignRulesFeatureState,
  invalidateStatusCampaignRulesFeatureCache,
  isStatusCampaignRulesActiveForConnection,
  isStatusCampaignRulesActiveForDb
} from '../statusCampaignRulesFeature'

describe('status campaign rules feature flag', () => {
  beforeEach(() => {
    findOne.mockReset()
    getRegistryConnection.mockClear()
    invalidateStatusCampaignRulesFeatureCache()
  })

  it('is active only when BOTH the feature and LendingQB status are exactly true', async () => {
    findOne.mockResolvedValueOnce({
      allowTenantStatusCampaignRules: true,
      allowTenantLendingQbStatus: true
    })
    expect(await isStatusCampaignRulesActiveForDb('a')).toBe(true)

    findOne.mockResolvedValueOnce({ allowTenantStatusCampaignRules: true })
    expect(await isStatusCampaignRulesActiveForDb('b')).toBe(false)

    findOne.mockResolvedValueOnce({ allowTenantLendingQbStatus: true })
    expect(await isStatusCampaignRulesActiveForDb('c')).toBe(false)

    findOne.mockResolvedValueOnce({
      allowTenantStatusCampaignRules: 'true',
      allowTenantLendingQbStatus: true
    })
    expect(await isStatusCampaignRulesActiveForDb('d')).toBe(false)

    findOne.mockResolvedValueOnce(null)
    expect(await isStatusCampaignRulesActiveForDb('e')).toBe(false)
  })

  it('reports each toggle separately so the page can explain what is missing', async () => {
    findOne.mockResolvedValueOnce({ allowTenantStatusCampaignRules: true })
    expect(await getStatusCampaignRulesFeatureState('a')).toEqual({
      rulesOn: true,
      lendingQbStatusOn: false,
      active: false
    })
  })

  it('reads the registry once per tenant within the cache window', async () => {
    findOne.mockResolvedValue({
      allowTenantStatusCampaignRules: true,
      allowTenantLendingQbStatus: true
    })
    await isStatusCampaignRulesActiveForDb('a')
    await isStatusCampaignRulesActiveForDb('a')
    expect(findOne).toHaveBeenCalledTimes(1)
  })

  it('picks up a toggle change after the cache is invalidated', async () => {
    findOne.mockResolvedValueOnce({
      allowTenantStatusCampaignRules: true,
      allowTenantLendingQbStatus: true
    })
    expect(await isStatusCampaignRulesActiveForDb('a')).toBe(true)
    invalidateStatusCampaignRulesFeatureCache('a')
    findOne.mockResolvedValueOnce({
      allowTenantStatusCampaignRules: false,
      allowTenantLendingQbStatus: true
    })
    expect(await isStatusCampaignRulesActiveForDb('a')).toBe(false)
  })

  it('fails closed when the registry is unreachable and never caches the failure', async () => {
    findOne.mockRejectedValueOnce(new Error('down'))
    expect(await isStatusCampaignRulesActiveForDb('a')).toBe(false)
    findOne.mockResolvedValueOnce({
      allowTenantStatusCampaignRules: true,
      allowTenantLendingQbStatus: true
    })
    expect(await isStatusCampaignRulesActiveForDb('a')).toBe(true)
  })

  it('uses the connection name as the tenant db name', async () => {
    findOne.mockResolvedValueOnce({
      allowTenantStatusCampaignRules: true,
      allowTenantLendingQbStatus: true
    })
    expect(await isStatusCampaignRulesActiveForConnection({ name: 'tenant_z' })).toBe(true)
    expect(await isStatusCampaignRulesActiveForDb('')).toBe(false)
  })
})
