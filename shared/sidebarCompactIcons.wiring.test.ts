import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const layout = readFileSync(resolve(__dirname, '..', 'app/layouts/default.vue'), 'utf8')

describe('Sidebar active state: only one item looks selected', () => {
  it('uses longest-prefix active helper instead of NuxtLink inclusive active-class', () => {
    expect(layout).toContain('isMarketingSidebarNavActive')
    expect(layout).toContain('sidebarNavItemIsActive(item.to)')
    expect(layout).toContain('active-class="marketing-sidebar-link-match"')
    expect(layout).toContain('exact-active-class="marketing-sidebar-link-exact"')
    expect(layout).not.toContain(':active-class="navLinkActiveClass"')
  })
})

describe('Sidebar collapsed (icons only): every item keeps its icon', () => {
  it('hides only the text label, not every direct <span> of the link', () => {
    // `[&>span]:sr-only` also hid the span that wraps the Template approvals icon + badge.
    expect(layout).not.toContain('[&>span]:sr-only')
    expect(layout).toContain('[&>.nav-item-label]:sr-only')
  })

  it('the label span carries the class the collapsed rule targets', () => {
    expect(layout).toMatch(/<span class="nav-item-label[^"]*">\{\{ item\.label \}\}<\/span>/)
  })

  it('the icon wrapper used for the approvals badge is not the label', () => {
    const wrapper = layout.match(/v-if="sidebarCompact && sidebarNavShowsBadge\(item\.to\)"\s+class="([^"]*)"/)
    expect(wrapper).not.toBeNull()
    expect(wrapper![1]).not.toContain('nav-item-label')
  })
})
