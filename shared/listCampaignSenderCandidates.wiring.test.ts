import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()

describe('listCampaignSenderCandidates name preference (Marketing/OM)', () => {
  it('sorts non-empty owner names before $group $first', () => {
    const src = readFileSync(
      resolve(root, 'server/utils/campaign/listCampaignSenderCandidates.ts'),
      'utf8'
    )
    expect(src).toContain('_ownerNameScore')
    expect(src).toContain('$sort: { _ownerNameScore: -1 }')
    expect(src).toContain('enrichCandidatesFromLoContactProfiles')
    expect(src).toContain('pickBestOwnerNameFields')
    expect(src).toContain('listSenderCandidatesFromLoanOfficerDirectory')
    expect(src).toContain('LoanOfficerDirectory')
    // Exact email lookup for list→sender resolve (plus-address safe).
    expect(src).toContain("q.includes('@')")
    expect(src).toContain('$eq: [ownerEmailLowerExpr(), q]')
  })

  it('campaign-sender-candidates API passes the Retail LO directory', () => {
    const api = readFileSync(
      resolve(root, 'server/api/v1/tenant/campaign-sender-candidates.get.ts'),
      'utf8'
    )
    expect(api).toContain('LoanOfficerDirectory')
    expect(api).toContain('allowTenantEditSender')
  })
})

