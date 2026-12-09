import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')

describe('flyer card actions wiring', () => {
  it('card shows Print primary plus always-visible secondary action strip', () => {
    const card = readFileSync(
      resolve(root, 'app/components/tenant/FlyerCard.vue'),
      'utf8'
    )
    expect(card).toContain('FLYER_CARD_PRINT_LABEL')
    expect(card).toContain('data-flyer-card-actions')
    expect(card).toContain('FLYER_CARD_VIEW_LABEL')
    expect(card).toContain('FLYER_SHARE_BUTTON_LABEL')
    expect(card).toContain('FLYER_CARD_REVISE_SHORT_LABEL')
    expect(card).toContain('FLYER_CARD_DELETE_LABEL')
    expect(card).toContain("emit('print')")
    expect(card).toContain("emit('view')")
    expect(card).toContain("emit('share')")
    expect(card).toContain("emit('revise')")
    expect(card).toContain("emit('delete')")
    expect(card).not.toContain('EllipsisVertical')
    expect(card).not.toContain('group-hover:opacity-100')
  })
})
