import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const page = readFileSync(
  resolve(__dirname, '..', 'app/pages/tenant/status-rules/index.vue'),
  'utf8'
)

describe('Status Automation: people already in the status are enrolled by default', () => {
  it('has one switch for the default and it is on', () => {
    expect(page).toMatch(/const INCLUDE_EXISTING_BY_DEFAULT = true/)
  })

  it('the rule form starts with "include existing" on (first open and every new rule)', () => {
    const uses = page.match(/includeExisting: INCLUDE_EXISTING_BY_DEFAULT/g) ?? []
    // reactive form default + openCreate reset
    expect(uses.length).toBeGreaterThanOrEqual(2)
  })

  it('connecting nodes in the Workflow view creates an enroll rule that includes existing people', () => {
    expect(page).toMatch(
      /includeExisting: payload\.kind === 'enroll' && INCLUDE_EXISTING_BY_DEFAULT/
    )
  })

  it('shows how many people are already in the picked status before saving', () => {
    expect(page).toContain('existingPeopleCount')
    expect(page).toMatch(/already in this status\. They are added to the campaign's recipients as soon as the rule is on/)
  })

  it('still offers the safe choice of only reacting to changes from now on', () => {
    expect(page).toContain('Only people whose status changes from now on')
  })
})
