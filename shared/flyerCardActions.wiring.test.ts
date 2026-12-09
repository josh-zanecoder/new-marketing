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

  it('AE info and Version history sit in the same strip on the card and preview', () => {
    const card = readFileSync(
      resolve(root, 'app/components/tenant/FlyerCard.vue'),
      'utf8'
    )
    expect(card).toContain('FLYER_CARD_AE_INFO_SHORT_LABEL')
    expect(card).toContain('FLYER_CARD_HISTORY_SHORT_LABEL')
    expect(card).toContain("emit('edit-ae')")
    expect(card).toContain("emit('history')")
    expect(card).toContain('flyerCardActionBasisClass')

    const preview = readFileSync(
      resolve(root, 'app/components/tenant/FlyerPreviewModal.vue'),
      'utf8'
    )
    expect(preview).toContain("emit('edit-ae')")
    expect(preview).toContain("emit('history')")
    expect(preview).toContain('FLYER_VERSION_HISTORY_BUTTON')

    const page = readFileSync(resolve(root, 'app/pages/tenant/flyers/index.vue'), 'utf8')
    expect(page).toContain('@edit-ae="openAeEditor(flyer)"')
    expect(page).toContain('@edit-ae="editAePreviewFlyer"')
    expect(page).toContain('@history="historyPreviewFlyer"')
  })

  it('print stays approval-gated on top of the AE print launcher', () => {
    const composable = readFileSync(
      resolve(root, 'app/composables/useMarketingFlyersPage.ts'),
      'utf8'
    )
    expect(composable).toContain('useFlyerPrintLauncher()')
    expect(composable).toContain('FLYER_PRINT_BLOCKED_NOT_APPROVED_MESSAGE')
    expect(composable).toContain('launchFlyerPrint(row, revision)')
  })
})
