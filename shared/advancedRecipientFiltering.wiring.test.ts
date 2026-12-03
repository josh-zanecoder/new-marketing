import { readdirSync, readFileSync } from 'node:fs'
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

describe('Advanced Recipient Filtering: State / City / ZIP never disappear', () => {
  it('the server keeps the address dropdowns even with no values yet', () => {
    const src = read('server/api/v1/tenant/recipient-list/builtin-filters.get.ts')
    expect(src).toContain('keepBuiltinFilter(')
    expect(src).not.toContain('.filter((f) => !f.valuesFromContacts || f.valueOptions.length > 0)')
  })

  it('the filter step always renders the address dropdowns, disabled with a reason when empty', () => {
    const src = read('app/components/tenant/CampaignAdvancedRecipientFilters.vue')
    expect(src).toContain('const addressFilterFields = ADDRESS_FILTER_FIELDS')
    expect(src).toContain(':disabled="!addressFilterHasValues(field.id)"')
    expect(src).toContain('addressDropdownPlaceholder(field.placeholder, field.label, hasValues)')
    expect(src).not.toContain('return addressFilterChoices(field.id).length > 0 || Boolean(addressFilterCurrent(field.id))')
  })
})

describe('Contacts page: State and ZIP dropdowns', () => {
  const page = read('app/pages/tenant/contacts/index.vue')

  it('has a State and a ZIP dropdown fed from the loaded contacts', () => {
    expect(page).toContain('id="contacts-state-filter"')
    expect(page).toContain('id="contacts-zip-filter"')
    expect(page).toContain("contactAddressFilterOptions(data.value?.contacts ?? [], 'state')")
    expect(page).toContain("contactAddressFilterOptions(data.value?.contacts ?? [], 'zip')")
  })

  it('the list is narrowed by both dropdowns and the page resets when they change', () => {
    expect(page).toContain("contactMatchesAddressFilter(row, 'state', stateFilter.value)")
    expect(page).toContain("contactMatchesAddressFilter(row, 'zip', zipFilter.value)")
    expect(page).toMatch(/loanStatusFilter, stateFilter, cityFilter, zipFilter, addressFilter\]/)
  })
})

describe('Contacts page: filter bar and the Advanced Recipient Filtering permission', () => {
  const page = read('app/pages/tenant/contacts/index.vue')

  it('State and ZIP only exist for tenants with the Advanced Recipient Filtering permission', () => {
    expect(page).toContain('useDefaultCampaignSender()')
    expect(page).toContain('<template v-if="allowTenantAdvancedRecipientFiltering">')
    // the dropdowns sit inside that permission block, not before it
    const gate = page.indexOf('<template v-if="allowTenantAdvancedRecipientFiltering">')
    expect(page.indexOf('id="contacts-state-filter"')).toBeGreaterThan(gate)
    expect(page.indexOf('id="contacts-zip-filter"')).toBeGreaterThan(gate)
  })

  it('a tenant without the permission is never filtered by a leftover State / ZIP value', () => {
    expect(page).toContain("allowTenantAdvancedRecipientFiltering.value && stateFilter.value !== 'all'")
    expect(page).toContain("allowTenantAdvancedRecipientFiltering.value && zipFilter.value !== 'all'")
    // City and Address are typed filters, gated the same way, in broad-to-narrow order.
    expect(page).toContain("contactAddressTextMatches(row, 'city', cityFilter.value)")
    expect(page).toContain("contactAddressTextMatches(row, 'street', addressFilter.value)")
    expect(page).toContain('id="contacts-city-filter"')
    expect(page).toContain('id="contacts-address-filter"')
    const order = ['contacts-state-filter', 'contacts-city-filter', 'contacts-zip-filter', 'contacts-address-filter']
      .map((id) => page.indexOf(`id="${id}"`))
    expect(order.every((at) => at >= 0)).toBe(true)
    expect(order.every((at, n) => n === 0 || at > order[n - 1]!)).toBe(true)
  })

  it('shows how many filters are active and can clear them all', () => {
    expect(page).toContain('data-testid="contacts-filter-bar"')
    expect(page).toContain('data-testid="contacts-clear-filters"')
    expect(page).toContain('activeContactFilterCount(')
    expect(page).toContain('function clearFilters()')
  })
})

describe('Contacts page: minimal filter pills with icons', () => {
  const page = read('app/pages/tenant/contacts/index.vue')
  const select = read('app/components/tenant/FilterSelect.vue')

  it('every Contacts filter is a compact pill with an icon beside it', () => {
    const bar = page.slice(page.indexOf('data-testid="contacts-filter-bar"'))
    for (const id of [
      'contacts-subscription-filter',
      'contacts-kind-filter',
      'contacts-loan-status-filter',
      'contacts-broker-role-filter',
      'contacts-owner-filter',
      'contacts-state-filter',
      'contacts-zip-filter'
    ]) {
      const from = bar.indexOf(`id="${id}"`)
      expect(from, id).toBeGreaterThan(-1)
      const block = bar.slice(from, bar.indexOf('</TenantFilterSelect>', from))
      expect(block, id).toContain('variant="minimal"')
      expect(block, id).toContain('<template #icon>')
    }
  })

  it('the pills sit in one wrapping row, not a stretched grid', () => {
    expect(page).toContain('class="flex min-w-0 flex-wrap items-center gap-2"')
    expect(page).not.toContain('grid-cols-[repeat(auto-fit')
  })

  it('the shared select supports the pill style and an icon slot without changing other variants', () => {
    expect(select).toContain("'minimal'")
    expect(select).toContain('<slot name="icon" />')
    // a pill lights up once a filter is picked
    expect(select).toContain('isFiltered')
    expect(select).toContain("variant: 'filter'")
  })
})

describe('Contacts page: search sits beside Add contact and Refresh', () => {
  const page = read('app/pages/tenant/contacts/index.vue')

  it('header order is search, Add contact, Refresh', () => {
    const search = page.indexOf('id="contacts-search"')
    const add = page.indexOf('Add contact\n')
    const refresh = page.indexOf('<TenantRefreshIconButton')
    expect(search).toBeGreaterThan(-1)
    expect(search).toBeLessThan(add)
    expect(add).toBeLessThan(refresh)
  })

  it('the search is a compact pill in the header, not part of the filter row or a full-width field', () => {
    const bar = page.indexOf('data-testid="contacts-filter-bar"')
    expect(page.indexOf('id="contacts-search"')).toBeLessThan(bar)
    expect(page).toContain('class="h-9 w-full rounded-full bg-slate-100/80')
    // the long classic field only exists in the classic (non-permitted) layout
    const classicAt = page.indexOf('data-testid="contacts-filter-classic"')
    expect(page.indexOf('sm:py-3.5 sm:text-[0.9375rem]')).toBeGreaterThan(classicAt)
  })

  it('the search keeps working: still bound to the same query', () => {
    expect(page).toContain('v-model="searchQuery"')
  })
})

describe('Contacts loan status filter: groups open to their specific statuses', () => {
  const page = read('app/pages/tenant/contacts/index.vue')
  const select = read('app/components/tenant/FilterSelect.vue')

  it('the Contacts page builds nested options and filters with the shared matcher', () => {
    expect(page).toContain('buildLoanStatusFilterOptions(data.value?.contacts ?? [], loanStatusFilterMode.value)')
    expect(page).toContain('contactMatchesLoanStatusFilter(row, target, loanStatusFilterMode.value)')
    // Loan application option is gated on Advanced Recipient Filtering
    expect(page).toContain('const loanStatusFilterMode = computed(() => ({ loanApplication: allowTenantAdvancedRecipientFiltering.value }))')
    // the old group-only comparison is gone
    expect(page).not.toContain('row.loanStatusCategory === target')
  })

  it('FilterSelect shows a chevron on groups that toggles their statuses without selecting the group', () => {
    expect(select).toContain('v-if="row.hasChildren"')
    expect(select).toContain('@click.stop="toggleGroup(row.option.value)"')
    expect(select).toContain(':aria-expanded="row.expanded"')
    expect(select).toContain('visibleTreeRows(')
  })

  it('FilterSelect re-opens on the group that holds the current pick', () => {
    expect(select).toContain('parentValueOf(props.options, model.value)')
  })

  it('options without children (every other filter) render exactly as before', () => {
    expect(select).toContain('v-for="row in visibleRows"')
    expect(select).toContain('role="option"')
  })
})

describe('Contacts table: every column is reachable by scrolling sideways', () => {
  const page = read('app/pages/tenant/contacts/index.vue')
  const table = page.slice(page.indexOf('<table\n          class="w-full'), page.indexOf('</table>'))

  it('no column is dropped at a screen width (that left Address unreachable with nothing to scroll)', () => {
    expect(table).not.toContain('2xl:table-cell')
    expect(table).not.toContain('min-[1900px]:table-cell')
    expect(table).not.toMatch(/<t[dh][^>]*class="hidden /)
  })

  it('the table is wider than a normal screen inside a horizontally scrolling wrapper', () => {
    expect(page).toContain('overflow-x-auto')
    expect(page).toMatch(/<table\s+class="w-full /)
    expect(page).toMatch(/'min-w-\[9\drem\]' : 'min-w-\[8\drem\]'/)
  })

  it('Name stays pinned left and Actions pinned right while scrolling', () => {
    expect(table).toContain('sticky left-0')
    expect(table).toContain('sticky right-0')
  })

  it('Address, Company, Priority and Broker role columns are all in the table', () => {
    for (const heading of ['Address', 'Company', 'Priority', 'Broker role']) {
      expect(table).toContain(heading)
    }
  })
})

describe('Contacts table: loan status badge stays on one line', () => {
  const page = read('app/pages/tenant/contacts/index.vue')
  const cell = page.slice(
    page.indexOf('data-testid="contacts-loan-status-cell"'),
    page.indexOf('contactAddressLine(row) || undefined')
  )

  it('the cell and the badge never wrap, and long names are cut with an ellipsis instead', () => {
    expect(cell).toContain('whitespace-nowrap')
    expect(cell).not.toContain('break-words')
    expect(cell).toContain('min-w-0 truncate')
  })

  it('the badge is a pill and its column is wide enough for the longest group name', () => {
    expect(cell).toContain('rounded-full')
    expect(page).toContain('class="min-w-[11rem] whitespace-nowrap')
  })
})

describe('Contacts filter redesign is only for Advanced Recipient Filtering tenants', () => {
  const page = read('app/pages/tenant/contacts/index.vue')

  it('the pill bar and the header search are gated by the permission', () => {
    const bar = page.indexOf('data-testid="contacts-filter-bar"')
    expect(page.slice(bar - 220, bar)).toContain('v-if="allowTenantAdvancedRecipientFiltering"')
    expect(page).toContain(
      '<div v-if="allowTenantAdvancedRecipientFiltering" class="relative w-full min-w-0 sm:w-72">'
    )
  })

  it('every other tenant keeps the classic full-width search and plain filter grid', () => {
    const classic = page.slice(page.indexOf('data-testid="contacts-filter-classic"'))
    expect(page).toContain('<div v-else class="flex min-w-0 flex-col gap-3 xl:flex-row xl:items-center"')
    expect(classic).toContain('id="contacts-search"')
    for (const id of [
      'contacts-subscription-filter',
      'contacts-kind-filter',
      'contacts-loan-status-filter',
      'contacts-broker-role-filter',
      'contacts-owner-filter'
    ]) {
      expect(classic).toContain(`id="${id}"`)
    }
    const end = classic.indexOf('v-if="pending"')
    const classicOnly = classic.slice(0, end > 0 ? end : undefined)
    expect(classicOnly).not.toContain('variant="minimal"')
    expect(classicOnly).not.toContain('<template #icon>')
    expect(classicOnly).not.toContain('contacts-state-filter')
    expect(classicOnly).not.toContain('contacts-zip-filter')
    expect(classicOnly).not.toContain('contacts-clear-filters')
  })

  it('classic tenants get the plain loan status list without the nested statuses', () => {
    const classic = page.slice(page.indexOf('data-testid="contacts-filter-classic"'))
    expect(classic).toContain(':options="loanStatusFilterClassicOptions"')
    expect(page).toContain('const loanStatusFilterClassicOptions = computed(() => flatLoanStatusFilterOptions(loanStatusFilterMode.value))')
  })

  it('the pill bar keeps the nested statuses', () => {
    const bar = page.slice(
      page.indexOf('data-testid="contacts-filter-bar"'),
      page.indexOf('data-testid="contacts-filter-classic"')
    )
    expect(bar).toContain(':options="loanStatusFilterOptions"')
  })
})

describe('Contacts header actions keep their original classes for classic tenants', () => {
  it('only the permitted layout adds wrapping for the header search pill', () => {
    const page = read('app/pages/tenant/contacts/index.vue')
    expect(page).toContain('class="flex items-center gap-2 sm:shrink-0"')
    expect(page).toContain(
      ":class=\"allowTenantAdvancedRecipientFiltering ? 'flex-wrap sm:flex-nowrap' : ''\""
    )
  })
})

describe('Contacts classic layout: search and filters sit in one straight row', () => {
  const page = read('app/pages/tenant/contacts/index.vue')
  const classic = page.slice(
    page.indexOf('data-testid="contacts-filter-classic"'),
    page.indexOf('v-if="pending"')
  )

  it('the search grows and the filters sit beside it from the xl breakpoint (not only 2xl)', () => {
    expect(classic).toContain('<div class="min-w-0 flex-1 xl:min-w-[16rem]">')
    expect(classic).toContain('<div class="flex min-w-0 flex-wrap items-center gap-3 xl:justify-end">')
    expect(page).not.toContain('2xl:flex-row')
    expect(page).not.toContain('2xl:w-[46rem]')
  })

  it('each filter keeps a fixed, compact width so they line up next to the search', () => {
    expect(classic.match(/class="w-full min-w-0 sm:w-44"/g)).toHaveLength(5)
  })
})

describe('Campaign filters: State lists every US state', () => {
  const component = read('app/components/tenant/CampaignAdvancedRecipientFilters.vue')

  it('builds the State dropdown from the US state list, not only from contact values', () => {
    expect(component).toContain("import { usStateCode, usStateFilterOptions } from '~~/shared/utils/usStates'")
    expect(component).toContain('usStateFilterOptions(addressFilterChoices(field.id)')
  })

  it('the State dropdown is never disabled for lack of contact values', () => {
    expect(component).toContain("if (id === STATE_FILTER_ID) return true")
  })

  it('shows the selected state as its code', () => {
    expect(component).toContain(':model-value="addressFilterSelected(field.id)"')
  })
})

describe('Campaign filters: ZIP code is typed, not picked', () => {
  const component = read('app/components/tenant/CampaignAdvancedRecipientFilters.vue')

  it('ZIP is a text field like Street address', () => {
    expect(component).toContain("{ id: 'builtin:zip', label: 'ZIP code', placeholder: 'Type a 5-digit ZIP code...', icon: 'pin', text: true }")
  })

  it('only applies a complete ZIP and limits the input to 5 digits', () => {
    expect(component).toContain(':maxlength="field.id === ZIP_FILTER_ID ? 5 : 200"')
    expect(component).toContain('zipFilterValue(value)')
    expect(component).toContain('sanitizeZipInput(textDrafts[field.id])')
    expect(component).toContain(":inputmode=\"field.id === ZIP_FILTER_ID ? 'numeric' : undefined\"")
  })
})

describe('Campaign filters: only State is a dropdown', () => {
  const component = read('app/components/tenant/CampaignAdvancedRecipientFilters.vue')

  it.each([
    ["{ id: 'builtin:city', label: 'City', placeholder: 'Type a city...', icon: 'pin', text: true }"],
    ["{ id: 'builtin:county', label: 'County', placeholder: 'Type a county...', icon: 'pin', text: true }"]
  ])('%s is typed text', (line) => {
    expect(component).toContain(line)
  })

  it('State is still a dropdown of the US states', () => {
    expect(component).toContain("{ id: 'builtin:state', label: 'State', placeholder: 'All states', icon: 'pin' }")
  })
})

describe('Contacts page: loan number column with the "+N" hover list', () => {
  const page = read('app/pages/tenant/contacts/index.vue')
  const component = read('app/components/tenant/ContactLoanNumber.vue')

  it('shows a Loan number column right after Loan status, only when loan status is shown', () => {
    const header = page.indexOf('data-testid="contacts-loan-number-header"')
    const cell = page.indexOf('data-testid="contacts-loan-number-cell"')
    expect(header).toBeGreaterThan(page.indexOf('data-testid="contacts-loan-status-header"'))
    expect(cell).toBeGreaterThan(page.indexOf('data-testid="contacts-loan-status-cell"'))
    expect(cell).toBeLessThan(page.indexOf('contactAddressLine(row) || undefined'))
    expect(page.slice(page.lastIndexOf('<th', header), header)).toContain('v-if="showLoanNumberColumn"')
    expect(page.slice(page.lastIndexOf('<td', cell), cell)).toContain('v-if="showLoanNumberColumn"')
    expect(page).toContain('<TenantContactLoanNumber v-if="row.loanNumber || row.loanFiles?.length" :loan-number="row.loanNumber" :loan-files="row.loanFiles" />')
  })

  it('loan number and address columns are wired to Advanced Recipient Filtering', () => {
    expect(page).toContain('const showLoanNumberColumn = computed(')
    expect(page).toMatch(/showLoanStatusColumn\.value && allowTenantAdvancedRecipientFiltering\.value/)
    expect(page).toContain('const showAddressColumn = computed(() => allowTenantAdvancedRecipientFiltering.value)')
    const th = page.indexOf('data-testid="contacts-address-header"')
    const td = page.indexOf('data-testid="contacts-address-cell"')
    expect(page.slice(page.lastIndexOf('<th', th), th)).toContain('v-if="showAddressColumn"')
    expect(page.slice(page.lastIndexOf('<td', td), td)).toContain('v-if="showAddressColumn"')
    expect(page).toContain('v-if="showLoanNumberColumn && (row.loanNumber || row.loanFiles?.length || row.applicationNumber)"')
    expect(page).toContain('v-if="showAddressColumn && contactAddressLine(row)"')
    expect(page).toContain("allowTenantAdvancedRecipientFiltering ? 'min-w-[94rem]' : 'min-w-[86rem]'")
  })

  it('also shows it on the small-screen card and in the contact details', () => {
    expect(page).toContain(':loan-number="row.loanNumber" :loan-files="row.loanFiles" />')
    expect(page).toContain(':loan-number="viewContactDetail.loanNumber" :loan-files="viewContactDetail.loanFiles"')
  })

  it('shows a Loan application column gated only by Advanced Recipient Filtering', () => {
    expect(page).toContain('const showApplicationColumn = computed(() => allowTenantAdvancedRecipientFiltering.value)')
    const header = page.indexOf('data-testid="contacts-application-header"')
    const cell = page.indexOf('data-testid="contacts-application-cell"')
    expect(page.slice(page.lastIndexOf('<th', header), header)).toContain('v-if="showApplicationColumn"')
    expect(page.slice(page.lastIndexOf('<td', cell), cell)).toContain('v-if="showApplicationColumn"')
    expect(page).toContain('allowTenantAdvancedRecipientFiltering && row.applicationNumber')
    expect(page).toContain('allowTenantAdvancedRecipientFiltering.value && showLoanStatusColumn.value')
    expect(page).toContain('sortContactsByLoanStatus(matched)')
  })

  it('the search matches the loan number and every other loan file number', () => {
    expect(page).toContain('row.loanNumber, ...(row.loanFiles ?? []).map((file) => file.loanNumber)')
  })

  it('the component lists the other loan files in a hover / focus tooltip', () => {
    expect(component).toContain('@mouseenter="show"')
    expect(component).toContain('@focus="show"')
    expect(component).toContain('role="tooltip"')
    expect(component).toContain('data-testid="contact-loan-more"')
  })
})

describe('Campaign Send / Schedule confirmation (Advanced Recipient Filtering only)', () => {
  const modal = read('app/components/tenant/CampaignSendConfirmModal.vue')
  const pages = {
    add: read('app/pages/tenant/campaigns/add.vue'),
    edit: read('app/pages/tenant/campaigns/edit/[id].vue'),
    detail: read('app/pages/tenant/campaigns/[id].vue')
  }

  it('the confirmation shows recipients, the sender, and the email (subject, inbox line, design)', () => {
    expect(modal).toContain('data-testid="confirm-recipients"')
    expect(modal).toContain('data-testid="confirm-total"')
    expect(modal).toContain('View all recipients')
    expect(modal).toContain('data-testid="confirm-sender"')
    expect(modal).toContain('data-testid="confirm-email"')
    expect(modal).toContain('Inbox preview line')
    expect(modal).toContain(':srcdoc="srcdoc"')
    expect(modal).toContain('data-testid="confirm-when"')
    expect(modal).toContain('lg:grid-cols-2')
    expect(modal.indexOf('data-testid="confirm-email"')).toBeLessThan(modal.indexOf('data-testid="confirm-sender"'))
    expect(modal.indexOf('data-testid="confirm-sender"')).toBeLessThan(modal.indexOf('data-testid="confirm-recipients"'))
  })

  it('only the Confirm button emits confirm, and it is blocked with no recipients, design, or sender', () => {
    expect(modal.match(/emit\('confirm'\)/g)).toHaveLength(1)
    expect(modal).toContain('data-testid="confirm-submit"')
    expect(modal).toContain('!hasRecipients.value || !hasHtml.value || !props.senderEmail?.trim()')
    expect(modal).toContain('Nothing is sent until you confirm.')
  })

  for (const [name, page] of Object.entries(pages)) {
    it(`${name}: Send and Schedule open the confirmation instead of acting immediately`, () => {
      expect(page, name).toMatch(/@click(\.prevent)?="handleSendClick"/)
      expect(page, name).toContain('@click="handleScheduleClick"')
      expect(page, name).not.toMatch(/@click(\.prevent)?="(handleSendFromWizard|handleSend)"/)
      expect(page, name).not.toContain('@click="confirmSchedule"')
      expect(page, name).not.toContain('@click="confirmScheduleFromWizard"')
      expect(page, name).toContain('<TenantCampaignSendConfirmModal')
      expect(page, name).toContain('@confirm="onSendConfirmed"')
    })

    it(`${name}: other tenants keep the old direct Send / Schedule`, () => {
      expect(page, name).toMatch(/if \(!allowTenantAdvancedRecipientFiltering\.value\) return void handleSend/)
      expect(page, name).toMatch(/if \(!allowTenantAdvancedRecipientFiltering\.value\) return void confirmSchedule/)
      const tag = page.slice(page.indexOf('<TenantCampaignSendConfirmModal'))
      expect(tag.slice(0, 200), name).toContain('v-if="allowTenantAdvancedRecipientFiltering')
    })

    it(`${name}: the real send / schedule only runs from the confirmation`, () => {
      const confirmed = page.slice(page.indexOf('async function onSendConfirmed()'))
      expect(confirmed.slice(0, 400), name).toContain('sendConfirmOpen.value = false')
      expect(confirmed.slice(0, 400), name).toMatch(/confirmSchedule(FromWizard)?\(\)/)
    })
  }

  it('create and edit show the live filter result in the confirmation', () => {
    for (const page of [pages.add, pages.edit]) {
      const loader = page.slice(page.indexOf('async function loadConfirmRecipientsPage'))
      expect(loader.slice(0, 500)).toContain('marketingApi.previewRecipientFilters')
      expect(loader.slice(0, 500)).toContain('advancedRecipientFilters.value.body')
    }
  })

  it('is declared after the schedule dialog so it opens on top of it', () => {
    for (const page of Object.values(pages)) {
      expect(page.indexOf('<TenantCampaignSendConfirmModal')).toBeGreaterThan(page.indexOf('aria-labelledby="'
        + (page === pages.detail ? 'schedule-send-title' : 'wizard-schedule-title') + '"'))
    }
  })
})

describe('Campaign filters: "All types" is the default contact type (Advanced Recipient Filtering only)', () => {
  const composable = read('app/composables/useRecipientListForm.ts')
  const component = read('app/components/tenant/CampaignAdvancedRecipientFilters.vue')

  it('only the campaign filter component turns "All types" on', () => {
    expect(component).toContain("useRecipientListForm({ mode: 'create', allowAllTypes: true })")
    // The classic recipient list pages must not opt in.
    for (const file of readdirSync(resolve(root, 'app/pages/tenant/recipient-list'), { recursive: true })) {
      const rel = `app/pages/tenant/recipient-list/${String(file)}`
      if (!rel.endsWith('.vue')) continue
      expect(read(rel)).not.toContain('allowAllTypes')
    }
  })

  it('puts "All types" first, so it is the default, and never lists it twice', () => {
    expect(composable).toContain("options.mode === 'create' && options.allowAllTypes === true")
    expect(composable).toContain('[withCount(AUDIENCE_ALL_TYPES, AUDIENCE_ALL_TYPES_LABEL), ...typeOptions]')
    expect(composable).toContain('seen.delete(AUDIENCE_ALL_TYPES)')
    expect(composable).toContain('form.audience = opts[0]?.value')
  })

  it('the server accepts it only on Advanced Recipient Filtering routes and adds no type limit', () => {
    const audience = read('server/utils/recipient/recipientListAudience.ts')
    expect(audience).toContain('opts?.allowAllTypes === true && isAllTypesAudience(key)')
    expect(read('server/utils/recipient/recipientListService.ts')).toContain(
      'allowAllTypes: opts?.allowAdvancedAudience === true'
    )
    expect(read('server/utils/contact/contactTypeWrite.ts')).toContain(
      'if (isAllTypesAudience(audience)) return { ...MARKETABLE_CONTACT_BASE }'
    )
  })

  it('the "All types" count is only added for Advanced Recipient Filtering tenants', () => {
    const route = read('server/api/v1/tenant/recipient-list/index.get.ts')
    const gate = route.indexOf('isAdvancedRecipientFilteringEnabledForConnection(params.tenantConn)')
    expect(gate).toBeGreaterThan(-1)
    expect(route.indexOf('contactCounts[AUDIENCE_ALL_TYPES]')).toBeGreaterThan(gate)
  })
})

describe('Add contact types permission (superadmin gate, tenant create)', () => {
  it('is a superadmin permission with its own PATCH route, off by default', () => {
    const perms = read('shared/tenantFeaturePermissions.ts')
    expect(perms).toContain("key: 'allowTenantAddContactType'")
    expect(perms).toContain("patchPath: 'allow-tenant-add-contact-type'")
    expect(perms).toContain('allowTenantAddContactType: false')
    const patch = read('server/api/v1/admin/tenants/db/[dbName]/allow-tenant-add-contact-type.patch.ts')
    expect(patch).toContain('isAdminAuthContext(auth)')
    expect(patch).toContain("typeof body?.allowTenantAddContactType !== 'boolean'")
  })

  it('is reported to the tenant and to the superadmin tenant row', () => {
    expect(read('server/tenant/tenant-me.ts')).toContain('allowTenantAddContactType: parseAllowTenantAddContactType(')
    expect(read('server/utils/registry/tenantAdminRow.ts')).toContain('allowTenantAddContactType,')
    expect(read('app/composables/useDefaultCampaignSender.ts')).toContain(
      'allowTenantAddContactType.value = me?.allowTenantAddContactType === true'
    )
  })

  it('the tenant create route is blocked unless the permission is on, and never edits existing types', () => {
    const route = read('server/api/v1/tenant/contact-types/index.post.ts')
    expect(route.indexOf('await requireTenantAddContactType(event)')).toBeGreaterThan(-1)
    expect(route.indexOf('await requireTenantAddContactType(event)')).toBeLessThan(route.indexOf('ContactType.create'))
    expect(route).toContain('status' + 'Code: 409')
    expect(route).not.toContain('updateOne')
    expect(route).not.toContain('deleteOne')
    expect(read('server/utils/requireTenantAddContactType.ts')).toContain('status' + 'Code: 403')
  })

  it('"Add new type" shows only with the permission, and Enter does not submit the contact form', () => {
    const page = read('app/pages/tenant/contacts/index.vue')
    expect(page).toContain('v-if="allowTenantAddContactType" class="mt-2" data-testid="add-contact-type-new"')
    expect(page).toContain('@keydown.enter.prevent="submitNewContactType"')
    expect(page).toContain('if (!allowTenantAddContactType.value || newContactTypeSaving.value) return')
    expect(page).toContain('marketingApi.createContactType(name)')
  })
})

describe('Contacts page: auto-refresh every minute and when the tab comes back', () => {
  const page = read('app/pages/tenant/contacts/index.vue')
  it('re-reads the list on a 60 second timer and on visibility change, and cleans both up', () => {
    expect(page).toContain('const CONTACTS_AUTO_REFRESH_MS = 60_000')
    expect(page).toContain('setInterval(() => void autoRefreshContacts(), CONTACTS_AUTO_REFRESH_MS)')
    expect(page).toContain("document.addEventListener('visibilitychange', onContactsVisibilityChange)")
    expect(page).toContain('clearInterval(contactsAutoRefreshTimer)')
    expect(page).toContain("document.removeEventListener('visibilitychange', onContactsVisibilityChange)")
  })
  it('never refreshes while a form, detail, save or first load is in progress', () => {
    const guard = page.slice(page.indexOf('function canAutoRefreshContactsNow'), page.indexOf('async function autoRefreshContacts'))
    expect(guard).toContain("document.visibilityState !== 'visible'")
    expect(guard).toContain('pending.value')
    expect(guard).toContain('addContactOpen.value || viewContactOpen.value || contactFormLoading.value')
    expect(guard).toContain('addContactSubmitting.value || newContactTypeSaving.value')
  })
})
