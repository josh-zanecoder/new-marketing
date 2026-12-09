import { describe, expect, it } from 'vitest'
import { formatFlyerNmls } from '../formatFlyerNmls'

describe('formatFlyerNmls', () => {
  it('prefixes a bare id and normalizes typed prefixes', () => {
    expect(formatFlyerNmls('123456')).toBe('NMLS #123456')
    expect(formatFlyerNmls(' NMLS 123456 ')).toBe('NMLS #123456')
    expect(formatFlyerNmls('nmls#123456')).toBe('NMLS #123456')
    expect(formatFlyerNmls('NMLS ID # 98-765')).toBe('NMLS #98-765')
  })

  it('keeps blank values blank', () => {
    expect(formatFlyerNmls('')).toBe('')
    expect(formatFlyerNmls('NMLS #')).toBe('')
    expect(formatFlyerNmls(undefined)).toBe('')
  })
})
