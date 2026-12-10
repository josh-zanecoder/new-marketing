import { describe, expect, it } from 'vitest'
import {
  addAiFlyerBrandListItem,
  canAddAiFlyerBrandListItem,
  compactAiFlyerBrandListItems,
  padAiFlyerBrandListForEdit,
  removeAiFlyerBrandListItem,
  updateAiFlyerBrandListItem
} from '../aiFlyerBrandListFields'

describe('aiFlyerBrandListFields', () => {
  it('pads empty lists with one editable row', () => {
    expect(padAiFlyerBrandListForEdit([])).toEqual([''])
    expect(padAiFlyerBrandListForEdit(['Lexend'])).toEqual(['Lexend'])
  })

  it('adds and removes rows up to max', () => {
    expect(canAddAiFlyerBrandListItem(['a'], 2)).toBe(true)
    expect(addAiFlyerBrandListItem(['a'], 2)).toEqual(['a', ''])
    expect(canAddAiFlyerBrandListItem(['a', 'b'], 2)).toBe(false)
    expect(removeAiFlyerBrandListItem(['a', 'b'], 0)).toEqual(['b'])
    expect(removeAiFlyerBrandListItem(['only'], 0)).toEqual([''])
  })

  it('updates and compacts values', () => {
    expect(updateAiFlyerBrandListItem([''], 0, 'Poppins')).toEqual(['Poppins'])
    expect(compactAiFlyerBrandListItems([' Lexend ', '', 'Poppins'])).toEqual([
      'Lexend',
      'Poppins'
    ])
  })
})
