import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('Advanced Recipient Filtering: permission wiring', () => {
  it('every filter-only API is behind the tenant permission', () => {
    for (const file of ['preview.post.ts', 'audience-options.get.ts', 'builtin-filters.get.ts', 'email-options.get.ts']) {
      const src = read(`server/api/v1/tenant/recipient-list/${file}`)
      expect(src, file).toContain('await requireTenantAdvancedRecipientFiltering(event')
    }
  })

  it('building a campaign from filters needs the permission (create and update)', () => {
    for (const file of ['server/api/v1/tenant/campaigns/index.post.ts', 'server/api/v1/tenant/campaigns/[id].put.ts']) {
      const src = read(file)
      expect(src, file).toContain('await requireTenantAdvancedRecipientFiltering(event')
      expect(src, file).toContain('allowAdvancedAudience: true')
    }
  })

  it('the generic recipient-list routes never switch the advanced audience on from the request', () => {
    for (const file of ['index.post.ts', '[id].patch.ts']) {
      expect(read(`server/api/v1/tenant/recipient-list/${file}`), file).not.toContain('allowAdvancedAudience')
    }
  })

  it('the permission reaches the UI through /me', () => {
    expect(read('server/tenant/tenant-me.ts')).toContain('allowTenantAdvancedRecipientFiltering')
    expect(read('app/composables/useDefaultCampaignSender.ts')).toContain('allowTenantAdvancedRecipientFiltering')
  })
})

describe('Advanced Recipient Filtering: recipient counts and scope', () => {
  it('the contact-type counts use the same sendable count as the preview', () => {
    expect(read('server/api/v1/tenant/recipient-list/index.get.ts')).toContain('countSendableContacts')
  })

  it('both save paths refuse a login that has no contacts assigned', () => {
    const src = read('server/utils/recipient/recipientListService.ts')
    expect(src.match(/assertRecipientListHasContactAccess\(/g)?.length).toBeGreaterThanOrEqual(2)
  })
})

describe('Advanced Recipient Filtering: form behaviour', () => {
  const component = read('app/components/tenant/CampaignAdvancedRecipientFilters.vue')

  it('uses the tested helpers for builtin fields, address rows and the Status label', () => {
    expect(component).toContain('withBuiltinFiltersForAudience')
    expect(component).toContain('addDedicatedFilterRow')
    expect(component).toContain('statusTriggerLabel')
  })

  it('tells the page when the count is still being fetched', () => {
    expect(component).toContain('counting: ready.value && countStale.value')
  })

  it('"All Status" clears the picked statuses and Reset clears the "More filters" groups', () => {
    expect(component).toContain('@click="clearStatuses"')
    expect(component).toContain('form.filterGroups.splice(0, form.filterGroups.length)')
    expect(component).toContain('form.groupJoins.splice(0, form.groupJoins.length)')
  })

  it.each(['app/pages/tenant/campaigns/add.vue', 'app/pages/tenant/campaigns/edit/[id].vue'])(
    '%s never sends or schedules from a stale count, and keeps the filters mounted',
    (file) => {
      const src = read(file)
      expect(src).toContain('isFilterAudienceSendable(advancedRecipientFilters.value)')
      expect(src).not.toContain('advancedRecipientFilters.value.ready && advancedRecipientFilters.value.total > 0')
      expect(src).toContain(`v-if="recipientsOpen || form.recipientsMode === 'filters'"`)
      expect(src).toContain('v-show="recipientsOpen"')
    }
  )
})

describe('Advanced Recipient Filtering: skeleton loaders (no loading words or spinners)', () => {
  const files = [
    'app/components/tenant/CampaignAdvancedRecipientFilters.vue',
    'app/components/tenant/CampaignRecipientPreviewModal.vue'
  ]

  it.each(files)('%s shows no loading text and no spinner', (file) => {
    const src = read(file)
    for (const text of ['Counting contacts', 'Searching…', 'Loading…', 'Loading recipients', 'animate-spin']) {
      expect(src, `${file}: "${text}"`).not.toContain(text)
    }
  })

  it('the filter step shows a skeleton of its own layout while it loads, counts and searches', () => {
    const src = read('app/components/tenant/CampaignAdvancedRecipientFilters.vue')
    expect(src).toContain('<TenantCampaignAdvancedRecipientFiltersSkeleton v-if="loadPending" />')
    expect(src).toContain('data-testid="recipient-count-skeleton"')
    expect(src.match(/<TenantRecipientRowsSkeleton/g)?.length).toBeGreaterThanOrEqual(2)
    // while counting, the old number and the Preview button are not available
    expect(src).toContain('countLoading || previewPending')
  })

  it('the Preview pop-up uses skeletons for the count and the rows', () => {
    const src = read('app/components/tenant/CampaignRecipientPreviewModal.vue')
    expect(src).toContain('data-testid="preview-count-skeleton"')
    expect(src).toContain('<TenantRecipientRowsSkeleton')
  })

  it('the skeleton components exist and are hidden from screen readers', () => {
    for (const file of [
      'app/components/tenant/RecipientRowsSkeleton.vue',
      'app/components/tenant/CampaignAdvancedRecipientFiltersSkeleton.vue'
    ]) {
      const src = read(file)
      expect(src, file).toContain('animate-pulse')
      expect(src, file).toContain('aria-hidden="true"')
    }
  })
})

describe('Advanced Recipient Filtering: picked emails', () => {
  const component = read('app/components/tenant/CampaignAdvancedRecipientFilters.vue')

  it('has no separate "N selected" box: the picked emails appear in the recipients card', () => {
    expect(component).not.toContain('} selected</span>')
    expect(component).not.toContain('removeEmail')
  })

  it('a picked email is toggled in the dropdown, so a single email can still be removed', () => {
    expect(component).toContain('toggleEmailSelection')
    expect(component).toContain(':aria-pressed="choice.picked"')
  })
})

describe('Advanced Recipient Filtering: dropdowns are not cut off by the form card', () => {
  const component = read('app/components/tenant/CampaignAdvancedRecipientFilters.vue')

  it('the email and loan officer menus are drawn on top of the page, not inside the clipping card', () => {
    expect(component).toContain('const emailMenuStyle = useFloatingMenu(emailOpen, emailAnchorRef)')
    expect(component).toContain('const loanOfficerMenuStyle = useFloatingMenu(loanOfficerOpen, loanOfficerAnchorRef)')
    expect(component).toContain(':style="emailMenuStyle"')
    expect(component).toContain(':style="loanOfficerMenuStyle"')
    expect(component).not.toContain('absolute left-0 right-0 top-full z-50 mt-1 max-h-60')
  })
})
