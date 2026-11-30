import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  campaignSaveMissingFieldsMessage,
  campaignSaveRecipientsSatisfied
} from './campaignSaveRequiredFields'

const root = resolve(__dirname, '..')

describe('campaignSaveRecipientsSatisfied', () => {
  it('does not need recipients to save when Status Automation is allowed', () => {
    expect(
      campaignSaveRecipientsSatisfied({ hasRecipients: false, statusAutomationEnabled: true })
    ).toBe(true)
  })

  it('still needs recipients to save when Status Automation is not allowed (classic)', () => {
    expect(
      campaignSaveRecipientsSatisfied({ hasRecipients: false, statusAutomationEnabled: false })
    ).toBe(false)
    expect(
      campaignSaveRecipientsSatisfied({ hasRecipients: true, statusAutomationEnabled: false })
    ).toBe(true)
  })

  it('a draft with only a name, design and subject has nothing missing', () => {
    const message = campaignSaveMissingFieldsMessage({
      hasName: true,
      hasRecipients: campaignSaveRecipientsSatisfied({
        hasRecipients: false,
        statusAutomationEnabled: true
      }),
      hasDesign: true,
      hasSubject: true
    })
    expect(message).toBeNull()
  })

  it('without the permission, recipients are still reported as missing', () => {
    const message = campaignSaveMissingFieldsMessage({
      hasName: true,
      hasRecipients: campaignSaveRecipientsSatisfied({
        hasRecipients: false,
        statusAutomationEnabled: false
      }),
      hasDesign: true,
      hasSubject: true
    })
    expect(message).toBe('Recipients is required before saving.')
  })
})

describe('Save campaign is wired to the Status Automation permission', () => {
  for (const rel of [
    'app/pages/tenant/campaigns/add.vue',
    'app/pages/tenant/campaigns/edit/[id].vue'
  ] as const) {
    it(`${rel}: save ignores recipients only through the permission; send and schedule still need them`, () => {
      const page = readFileSync(resolve(root, rel), 'utf8')
      expect(page).toContain('allowTenantStatusCampaignRules')
      expect(page).toContain('campaignSaveRecipientsSatisfied')
      // Save uses the permission-aware value, never the raw recipient check.
      expect(page).toMatch(/readyToSaveCampaign = computed\([\s\S]*?recipientsSatisfiedForSave\.value/)
      expect(page).toMatch(/hasRecipients: recipientsSatisfiedForSave\.value/)
      // Send and schedule keep requiring recipients.
      expect(page).toMatch(/campaignFormComplete = computed\([\s\S]*?recipientsComplete\.value/)
    })
  }
})
