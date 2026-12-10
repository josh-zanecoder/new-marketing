import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

const page = read('app/pages/tenant/flyers/index.vue')
const pageSkeleton = read('app/components/tenant/FlyersPageSkeleton.vue')
const gridSkeleton = read('app/components/tenant/FlyersGridSkeleton.vue')
const cardSkeleton = read('app/components/tenant/FlyerCardSkeleton.vue')
const card = read('app/components/tenant/FlyerCard.vue')

describe('Marketing Flyers first paint', () => {
  it('shows the full-page skeleton while tenant flags load (no blank page)', () => {
    expect(page).toContain('<div v-if="canUseMarketingFlyers"')
    expect(page).toContain('<TenantFlyersPageSkeleton v-else-if="!flyersFlagLoaded" />')
  })

  it('uses the grid skeleton while flyers load', () => {
    expect(page).toContain('<TenantFlyersGridSkeleton v-if="pending" />')
    expect(page).not.toContain('h-40 animate-pulse')
  })
})

describe('Marketing Flyers skeletons mirror the live layout', () => {
  it('page skeleton has the header, filter row and grid', () => {
    expect(pageSkeleton).toContain('max-w-6xl space-y-6 sm:space-y-8')
    expect(pageSkeleton).toContain('xl:flex-row xl:items-end xl:justify-between')
    expect(pageSkeleton).toContain('<TenantFlyersGridSkeleton />')
  })

  it('grid skeleton uses the same category sections and card grid as the page', () => {
    expect(page).toContain('grid gap-4 sm:grid-cols-2 lg:grid-cols-3')
    expect(gridSkeleton).toContain('grid gap-4 sm:grid-cols-2 lg:grid-cols-3')
    expect(gridSkeleton).toContain('<TenantFlyerCardSkeleton />')
  })

  it('card skeleton matches the flyer card frame and thumbnail ratio', () => {
    for (const cls of ['rounded-2xl border border-zinc-200 bg-white shadow-sm', 'aspect-[4/3]', 'p-3.5']) {
      expect(card).toContain(cls)
      expect(cardSkeleton).toContain(cls)
    }
  })
})
