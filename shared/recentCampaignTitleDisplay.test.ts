import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  RECENT_CAMPAIGN_ROW_CLASS,
  RECENT_CAMPAIGN_STATUS_BADGE_CLASS,
  RECENT_CAMPAIGN_TITLE_CLASS,
  RECENT_CAMPAIGN_TITLE_WRAP_CLASS,
  recentCampaignTitleAttr
} from './recentCampaignTitleDisplay'

describe('recentCampaignTitleDisplay', () => {
  it('wraps on mobile and only truncates from sm breakpoint up (keeps desktop layout)', () => {
    expect(RECENT_CAMPAIGN_TITLE_CLASS).toContain('break-words')
    expect(RECENT_CAMPAIGN_TITLE_CLASS).toContain('line-clamp-2')
    expect(RECENT_CAMPAIGN_TITLE_CLASS).toContain('sm:truncate')
    expect(RECENT_CAMPAIGN_TITLE_CLASS).toContain('sm:line-clamp-none')
    expect(RECENT_CAMPAIGN_TITLE_CLASS).not.toMatch(/(?:^|\s)truncate(?:\s|$)/)
  })

  it('keeps the status badge shrink-0 so it stays aligned beside the title', () => {
    expect(RECENT_CAMPAIGN_STATUS_BADGE_CLASS).toContain('shrink-0')
    expect(RECENT_CAMPAIGN_STATUS_BADGE_CLASS).toContain('self-start')
    expect(RECENT_CAMPAIGN_TITLE_WRAP_CLASS).toContain('min-w-0')
    expect(RECENT_CAMPAIGN_TITLE_WRAP_CLASS).toContain('flex-1')
    expect(RECENT_CAMPAIGN_ROW_CLASS).toContain('items-start')
  })

  it('exposes the full campaign name for native title tooltip', () => {
    expect(recentCampaignTitleAttr('Custom Marketing — Arcane Vault')).toBe(
      'Custom Marketing — Arcane Vault'
    )
    expect(recentCampaignTitleAttr('  ')).toBe('Untitled')
    expect(recentCampaignTitleAttr(null)).toBe('Untitled')
  })
})

describe('tenant dashboard recent campaigns wiring', () => {
  it('uses wrap-friendly title classes and title attribute in the dashboard page', () => {
    const page = readFileSync(
      resolve(__dirname, '../app/pages/tenant/dashboard/index.vue'),
      'utf8'
    )
    expect(page).toContain('RECENT_CAMPAIGN_TITLE_CLASS')
    expect(page).toContain('recentCampaignTitleAttr')
    expect(page).toContain('RECENT_CAMPAIGN_STATUS_BADGE_CLASS')
    expect(page).not.toMatch(
      /<p class="truncate text-sm font-medium text-slate-900 sm:text-\[15px\]"/
    )
  })
})
