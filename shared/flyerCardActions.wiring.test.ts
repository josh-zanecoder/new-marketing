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

  it('library card hides the Approved badge and keeps Pending / Rejected', () => {
    const card = readFileSync(
      resolve(root, 'app/components/tenant/FlyerCard.vue'),
      'utf8'
    )
    expect(card).toContain('v-if="showStatusBadge"')
    expect(card).toContain('props.flyer.approvalStatus !== AI_FLYER_APPROVAL_APPROVED')
  })

  it('cards in a row share one height with actions pinned to the bottom', () => {
    const card = readFileSync(
      resolve(root, 'app/components/tenant/FlyerCard.vue'),
      'utf8'
    )
    expect(card).toContain('flex h-full w-full flex-col')
    expect(card).toContain('flex flex-1 flex-col gap-2.5')
    expect(card).toContain('<div class="mt-auto h-px bg-zinc-100" aria-hidden="true" />')

    const page = readFileSync(resolve(root, 'app/pages/tenant/flyers/index.vue'), 'utf8')
    expect(page).toContain('<li v-for="flyer in group.items" :key="flyer.id" class="flex">')
  })

  it('page header groups utility actions apart from create actions', () => {
    const header = readFileSync(
      resolve(root, 'app/components/tenant/FlyersPageHeaderActions.vue'),
      'utf8'
    )
    expect(header).toContain('FLYERS_HEADER_MANAGE_CATEGORIES_LABEL')
    expect(header).toContain('FLYERS_HEADER_APPROVALS_LABEL')
    expect(header).toContain('approvalsBadgeLabel')
    expect(header).toContain('AI_FLYER_CREATE_BUTTON_LABEL')
    expect(header).toContain('FLYERS_HEADER_ADD_LABEL')
    expect(header.indexOf('FLYERS_HEADER_APPROVALS_LABEL }}')).toBeLessThan(
      header.indexOf('AI_FLYER_CREATE_BUTTON_LABEL }}')
    )

    const page = readFileSync(resolve(root, 'app/pages/tenant/flyers/index.vue'), 'utf8')
    expect(page).toContain('<TenantFlyersPageHeaderActions')
    expect(page).toContain(':approvals-badge-label="pendingApprovalsBadgeLabel"')
  })

  it('AE editor hides the CRM header/back bar and fills the viewport', () => {
    const modal = readFileSync(resolve(root, 'app/components/tenant/FlyerAeEditorModal.vue'), 'utf8')
    expect(modal).toContain('useFlyerAeEditorOverlay(')
    expect(modal).toContain('h-[calc(100dvh-1rem)]')
    expect(modal).not.toContain('border-t border-slate-100')
    expect(modal.indexOf("'Save'")).toBeLessThan(modal.indexOf('aria-label="Close editor"'))
    const overlay = readFileSync(resolve(root, 'app/composables/useFlyerAeEditorOverlay.ts'), 'utf8')
    expect(overlay).toContain('MARKETING_EMBED_OVERLAY_FLYER_AE_EDITOR')
  })

  it('pending flyers show an approval-first note in the preview and create toast', () => {
    const modal = readFileSync(resolve(root, 'app/components/tenant/FlyerPreviewModal.vue'), 'utf8')
    expect(modal).toContain('v-if="pendingApproval"')
    expect(modal).toContain('<TenantFlyerPendingApprovalNote')
    expect(modal).toContain('absolute bottom-3 left-3')
    const note = readFileSync(resolve(root, 'app/components/tenant/FlyerPendingApprovalNote.vue'), 'utf8')
    expect(note).toContain('FLYER_PENDING_APPROVAL_NOTE_BODY')
    const page = readFileSync(resolve(root, 'app/pages/tenant/flyers/index.vue'), 'utf8')
    expect(page).toContain(':pending-approval="previewFlyerPendingApproval"')
    const create = readFileSync(resolve(root, 'app/composables/useCreateAiFlyerModal.ts'), 'utf8')
    expect(create).toContain('AI_FLYER_CREATED_PENDING_APPROVAL_TOAST')
  })

  it('share, add, print, history and confirmation modals hide the CRM Back/header', () => {
    const modals = [
      ['app/components/tenant/ShareFlyerModal.vue', 'MARKETING_EMBED_OVERLAY_FLYER_SHARE'],
      ['app/components/tenant/AddFlyerModal.vue', 'MARKETING_EMBED_OVERLAY_FLYER_ADD'],
      ['app/components/tenant/FlyerPrintPreviewModal.vue', 'MARKETING_EMBED_OVERLAY_FLYER_PRINT_PREVIEW'],
      ['app/components/tenant/FlyerVersionHistoryModal.vue', 'MARKETING_EMBED_OVERLAY_FLYER_VERSION_HISTORY'],
      ['app/components/client/confirmationModal.vue', 'MARKETING_EMBED_OVERLAY_CONFIRMATION']
    ] as const
    for (const [path, source] of modals) {
      const src = readFileSync(resolve(root, path), 'utf8')
      expect(src).toContain('useMarketingModalEmbedOverlay(')
      expect(src).toContain(source)
    }
    const composable = readFileSync(resolve(root, 'app/composables/useMarketingModalEmbedOverlay.ts'), 'utf8')
    expect(composable).toContain('useId()')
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
