import { describe, expect, it } from 'vitest'
import {
  groupTenantFeaturePermissions,
  tenantFeaturePermissionStateFrom
} from './tenantFeaturePermissions'

describe('tenant feature permissions', () => {
  it('groups each flag under its own resource', () => {
    const groups = groupTenantFeaturePermissions()
    expect(groups.map((group) => group.key)).toEqual([
      'campaigns',
      'recipient-lists',
      'contacts',
      'email-templates',
      'images',
      'email-builder',
      'integrations',
      'flyers',
      'tracking',
      'custom-marketing',
      'analytics',
      'template-categories'
    ])
    expect(
      groups.find((group) => group.key === 'tracking')?.permissions.map((permission) => permission.key)
    ).toEqual(['allowTenantTracking'])
    expect(
      groups.find((group) => group.key === 'custom-marketing')?.permissions.map(
        (permission) => permission.key
      )
    ).toEqual(['allowTenantCustomMarketing'])
    expect(
      groups.find((group) => group.key === 'analytics')?.permissions.map((permission) => permission.key)
    ).toEqual(['allowTenantAnalytics'])
    expect(
      groups.find((group) => group.key === 'template-categories')?.permissions.map(
        (permission) => permission.key
      )
    ).toEqual(['allowTenantTemplateCategories'])
    expect(
      groups.find((group) => group.key === 'recipient-lists')?.permissions.map(
        (permission) => permission.key
      )
    ).toEqual(['allowTenantLoRecipientLists', 'allowTenantRecipientList'])
    expect(
      groups.find((group) => group.key === 'flyers')?.permissions.map((permission) => permission.key)
    ).toEqual([
      'allowTenantMarketingFlyers',
      'allowTenantShareFlyers',
      'allowTenantAiFlyers',
      'allowTenantRequireAiFlyerApproval',
      'allowTenantAiFlyerBrandOverride',
      'allowTenantAiFlyerComplianceAssets',
      'allowTenantRetailFlyerContact'
    ])
    expect(
      groups.find((group) => group.key === 'contacts')?.permissions.map((permission) => permission.key)
    ).toEqual(['allowTenantAddContactType', 'allowTenantContacts'])
    expect(
      groups.find((group) => group.key === 'integrations')?.permissions.map((permission) => permission.key)
    ).toEqual(['allowTenantLendingQbStatus'])
    expect(
      groups.find((group) => group.key === 'campaigns')?.permissions.map((permission) => permission.key)
    ).toEqual([
      'allowTenantEditSender',
      'allowTenantLoEmailSignature',
      'allowTenantAdvancedRecipientFiltering',
      'allowTenantCtaClickTracking',
      'allowTenantCampaigns',
      'allowTenantStatusCampaignRules'
    ])
    expect(
      groups.find((group) => group.key === 'email-builder')?.permissions.map((permission) => permission.key)
    ).toEqual([
      'allowTenantGrapesBuilder',
      'allowTenantBeefreeBuilder',
      'allowTenantTemplateBuilder',
      'allowTenantEditText',
      'allowTenantEditTextGrapes',
      'allowTenantEditTextAdminOnly',
      'allowTenantResizeImage'
    ])
    expect(
      groups.find((group) => group.key === 'email-templates')?.permissions.map((permission) => permission.key)
    ).toEqual(['allowTenantTemplateApproval', 'allowTenantEmailTemplates'])
    expect(groups.find((group) => group.key === 'images')?.permissions.map((permission) => permission.key)).toEqual([
      'allowTenantImages',
      'allowTenantInsertImage',
      'allowTenantReplaceImage'
    ])
  })

  it('reads only exact true values from a tenant row', () => {
    expect(
      tenantFeaturePermissionStateFrom({
        allowTenantEditSender: true,
        allowTenantAdvancedRecipientFiltering: true,
        allowTenantImages: false
      })
    ).toEqual({
      allowTenantEditSender: true,
      allowTenantLoEmailSignature: false,
      allowTenantAdvancedRecipientFiltering: true,
      allowTenantLoRecipientLists: false,
      allowTenantAddContactType: false,
      allowTenantTemplateApproval: false,
      allowTenantImages: false,
      allowTenantInsertImage: false,
      allowTenantReplaceImage: false,
      allowTenantGrapesBuilder: false,
      allowTenantBeefreeBuilder: false,
      allowTenantTemplateBuilder: false,
      allowTenantEditText: false,
      allowTenantEditTextGrapes: false,
      allowTenantEditTextAdminOnly: false,
      allowTenantResizeImage: false,
      allowTenantLendingQbStatus: false,
      allowTenantCtaClickTracking: false,
      allowTenantMarketingFlyers: false,
      allowTenantShareFlyers: false,
      allowTenantAiFlyers: false,
      allowTenantRequireAiFlyerApproval: false,
      allowTenantAiFlyerBrandOverride: false,
      allowTenantAiFlyerComplianceAssets: false,
      allowTenantRetailFlyerContact: false,
      allowTenantStatusCampaignRules: false,
      allowTenantTracking: true,
      allowTenantCustomMarketing: true,
      allowTenantAnalytics: true,
      allowTenantTemplateCategories: true,
      allowTenantRecipientList: true,
      allowTenantEmailTemplates: true,
      allowTenantCampaigns: true,
      allowTenantContacts: true
    })
    expect(tenantFeaturePermissionStateFrom({ allowTenantLendingQbStatus: true }).allowTenantLendingQbStatus).toBe(true)
    expect(tenantFeaturePermissionStateFrom({ allowTenantTracking: false }).allowTenantTracking).toBe(false)
    expect(
      tenantFeaturePermissionStateFrom({ allowTenantCustomMarketing: false }).allowTenantCustomMarketing
    ).toBe(false)
    expect(tenantFeaturePermissionStateFrom({ allowTenantAnalytics: false }).allowTenantAnalytics).toBe(false)
    expect(
      tenantFeaturePermissionStateFrom({ allowTenantTemplateCategories: false })
        .allowTenantTemplateCategories
    ).toBe(false)
    expect(
      tenantFeaturePermissionStateFrom({ allowTenantRecipientList: false }).allowTenantRecipientList
    ).toBe(false)
    expect(
      tenantFeaturePermissionStateFrom({ allowTenantEmailTemplates: false }).allowTenantEmailTemplates
    ).toBe(false)
    expect(tenantFeaturePermissionStateFrom({ allowTenantCampaigns: false }).allowTenantCampaigns).toBe(false)
    expect(tenantFeaturePermissionStateFrom({ allowTenantContacts: false }).allowTenantContacts).toBe(false)
  })
})



