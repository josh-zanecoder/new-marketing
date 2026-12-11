import { describe, expect, it } from 'vitest'
import {
  isMarketingSidebarNavActive,
  resolveMarketingSidebarActiveTo
} from '../marketingSidebarNavActive'
import { marketingSidebarNavItems } from '../../../app/constants/marketingSidebarNav'

const tos = marketingSidebarNavItems.map((item) => item.to)

describe('marketingSidebarNavActive', () => {
  it('activates only Template categories on the categories page (not Email templates or Images)', () => {
    const path = '/tenant/email-templates/categories'
    expect(resolveMarketingSidebarActiveTo(path, tos)).toBe(
      '/tenant/email-templates/categories'
    )
    expect(isMarketingSidebarNavActive(path, '/tenant/email-templates/categories', tos)).toBe(
      true
    )
    expect(isMarketingSidebarNavActive(path, '/tenant/email-templates', tos)).toBe(false)
    expect(isMarketingSidebarNavActive(path, '/tenant/images', tos)).toBe(false)
    expect(isMarketingSidebarNavActive(path, '/tenant/grapes-builder', tos)).toBe(false)
  })

  it('activates only Flyer approvals under /tenant/flyers/approvals (not Marketing Flyers)', () => {
    const path = '/tenant/flyers/approvals'
    expect(resolveMarketingSidebarActiveTo(path, tos)).toBe('/tenant/flyers/approvals')
    expect(isMarketingSidebarNavActive(path, '/tenant/flyers', tos)).toBe(false)
    expect(isMarketingSidebarNavActive(path, '/tenant/flyers/approvals', tos)).toBe(true)
  })

  it('activates Email templates on the library index only', () => {
    const path = '/tenant/email-templates'
    expect(resolveMarketingSidebarActiveTo(path, tos)).toBe('/tenant/email-templates')
    expect(isMarketingSidebarNavActive(path, '/tenant/email-templates', tos)).toBe(true)
    expect(
      isMarketingSidebarNavActive(path, '/tenant/email-templates/categories', tos)
    ).toBe(false)
  })

  it('activates Images only on the images page', () => {
    const path = '/tenant/images'
    expect(resolveMarketingSidebarActiveTo(path, tos)).toBe('/tenant/images')
    expect(isMarketingSidebarNavActive(path, '/tenant/images', tos)).toBe(true)
    expect(isMarketingSidebarNavActive(path, '/tenant/email-templates/categories', tos)).toBe(
      false
    )
  })
})
