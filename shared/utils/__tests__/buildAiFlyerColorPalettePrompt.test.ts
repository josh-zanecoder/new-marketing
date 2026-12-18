import { describe, expect, it } from 'vitest'
import { buildAiFlyerGeneratePrompt } from '../buildAiFlyerGeneratePrompt'
import { buildAiFlyerRevisePrompt } from '../buildAiFlyerRevisePrompt'
import {
  aiFlyerOffPaletteHueFamilies,
  buildAiFlyerColorPalettePrompt,
  describeAiFlyerHexColor
} from '../buildAiFlyerColorPalettePrompt'
import { emptyAiFlyerBrandGuidelines } from '../parseAiFlyerBrandGuidelines'

/** Sistar palette as configured in superadmin → AI flyer brand settings. */
const sistar = {
  ...emptyAiFlyerBrandGuidelines(),
  brandName: 'Sistar Mortgage',
  colors: {
    primary: ['#BE1E2D', '#FBB040'],
    secondary: ['#231F1F', '#FFF6E9', '#FBE9CC']
  },
  colorNotes: 'The two lighter shades of yellow can be used for backgrounds and additional design details.'
}

describe('describeAiFlyerHexColor', () => {
  it('names the Sistar palette in plain language', () => {
    expect(describeAiFlyerHexColor('#BE1E2D').name).toBe('red')
    expect(describeAiFlyerHexColor('#FBB040').name).toBe('golden orange')
    expect(describeAiFlyerHexColor('#231F1F').name).toBe('charcoal')
    expect(describeAiFlyerHexColor('#FFF6E9').name).toBe('cream')
    expect(describeAiFlyerHexColor('#FBE9CC').name).toBe('cream')
    expect(describeAiFlyerHexColor('#1E4FA0').family).toBe('blue')
  })
})

describe('aiFlyerOffPaletteHueFamilies', () => {
  it('blocks blue/green/teal/purple for a red + orange brand', () => {
    expect(aiFlyerOffPaletteHueFamilies([...sistar.colors.primary, ...sistar.colors.secondary])).toEqual([
      'green',
      'teal',
      'blue',
      'purple'
    ])
  })

  it('blocks nothing when only neutrals are set', () => {
    expect(aiFlyerOffPaletteHueFamilies(['#000000', '#FFFFFF'])).toEqual([])
  })
})

describe('buildAiFlyerColorPalettePrompt', () => {
  it('is empty without brand colors', () => {
    expect(buildAiFlyerColorPalettePrompt(emptyAiFlyerBrandGuidelines())).toBe('')
  })

  it('lists roles, names, notes, and off-palette hues', () => {
    const block = buildAiFlyerColorPalettePrompt(sistar)
    expect(block).toContain('BRAND COLOR PALETTE (strict')
    expect(block).toContain('#BE1E2D (red), #FBB040 (golden orange)')
    expect(block).toContain('headlines, key words, buttons, banners')
    expect(block).toContain('#231F1F (charcoal), #FFF6E9 (cream), #FBE9CC (cream)')
    expect(block).toContain('backgrounds, panels, cards')
    expect(block).toContain('two lighter shades of yellow')
    expect(block).toContain('Do NOT use green, teal, blue, purple')
  })
})

describe('palette placement in create and revise prompts', () => {
  it('create: palette before the request, reminder after, references recolored', () => {
    const prompt = buildAiFlyerGeneratePrompt({
      userPrompt: 'Loan services flyer with a family photo',
      flyerName: 'Dreams possible',
      brandGuidelines: sistar,
      referenceFileNames: ['blue-reference.png']
    })
    const paletteAt = prompt.indexOf('BRAND COLOR PALETTE')
    const requestAt = prompt.indexOf('User request:')
    const reminderAt = prompt.indexOf('Final color check')
    expect(paletteAt).toBeGreaterThan(-1)
    expect(paletteAt).toBeLessThan(requestAt)
    expect(reminderAt).toBeGreaterThan(requestAt)
    expect(prompt).toContain('Use the brand color palette above instead of the reference colors.')
  })

  it('revise: palette plus recolor instruction and reminder', () => {
    const prompt = buildAiFlyerRevisePrompt({
      userPrompt: 'Tighten the headline',
      flyerName: 'Dreams possible',
      brandGuidelines: sistar
    })
    expect(prompt).toContain('BRAND COLOR PALETTE')
    expect(prompt).toContain('recolor those elements to the brand palette')
    expect(prompt.indexOf('Final color check')).toBeGreaterThan(prompt.indexOf('Revision request:'))
  })

  it('no palette lines when the tenant has no colors', () => {
    const prompt = buildAiFlyerGeneratePrompt({
      userPrompt: 'Promo',
      flyerName: 'x',
      brandGuidelines: emptyAiFlyerBrandGuidelines(),
      referenceFileNames: ['ref.png']
    })
    expect(prompt).not.toContain('BRAND COLOR PALETTE')
    expect(prompt).not.toContain('Final color check')
    expect(prompt).toContain('Match the style and layout of the attached reference flyer(s): ref.png.')
  })
})
