import { describe, expect, it } from 'vitest'
import {
  parseAiFlyerLogoPlacementFromPrompt,
  resolveAiFlyerLogoPosition
} from '../parseAiFlyerLogoPositionFromPrompt'

describe('resolveAiFlyerLogoPosition (create, default top-left)', () => {
  it.each([
    ['Spring promo flyer with a family photo', 'top-left'],
    ['Put the Sistar logo on the right', 'top-right'],
    ['logo top right please', 'top-right'],
    ['Place the logo in the middle of the flyer', 'middle-center'],
    ['logo in the middle', 'middle-center'],
    ['Center the logo', 'top-center'],
    ['Logo centered at the top', 'top-center'],
    ['Put the logo at the bottom', 'bottom-center'],
    ['logo bottom left', 'bottom-left'],
    ['Logo just above the footer on the right side', 'bottom-right'],
    ['Ilagay ang logo sa gitna', 'middle-center'],
    ['Logo sa kanan', 'top-right']
  ])('%s → %s', (prompt, expected) => {
    expect(resolveAiFlyerLogoPosition(prompt, null)).toBe(expected)
  })

  it('ignores position words in sentences that do not mention the logo', () => {
    expect(resolveAiFlyerLogoPosition('Photo on the right. Headline at the bottom.', null)).toBe('top-left')
  })

  it('does not treat "logo and footer" as a bottom request', () => {
    expect(parseAiFlyerLogoPlacementFromPrompt('Keep the logo and footer as they are')).toBeNull()
  })

  it('last logo instruction wins', () => {
    expect(resolveAiFlyerLogoPosition('Logo on the left. Actually, move the logo to the right.', null)).toBe(
      'top-right'
    )
  })
})

describe('resolveAiFlyerLogoPosition (revise keeps the previous position)', () => {
  it('keeps the previous position when the prompt does not mention the logo', () => {
    expect(resolveAiFlyerLogoPosition('Make the headline bigger', 'bottom-right')).toBe('bottom-right')
  })

  it('changes only the side that was asked for', () => {
    expect(resolveAiFlyerLogoPosition('Move the logo to the left', 'bottom-right')).toBe('bottom-left')
    expect(resolveAiFlyerLogoPosition('Move the logo to the top', 'bottom-center')).toBe('top-center')
  })
})
