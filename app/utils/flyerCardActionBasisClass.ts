/** Up to this many secondary actions share one row on the flyer card. */
export const FLYER_CARD_ACTIONS_PER_ROW_MAX = 4 as const

const FLYER_CARD_ACTION_SINGLE_ROW_BASIS = 'basis-0' as const
/** Three per row; leftover items grow to fill the last row. */
const FLYER_CARD_ACTION_WRAP_BASIS = 'basis-[30%]' as const

/** Flex-basis for each card action button given how many actions are shown. */
export function flyerCardActionBasisClass(actionCount: number): string {
  return actionCount > FLYER_CARD_ACTIONS_PER_ROW_MAX
    ? FLYER_CARD_ACTION_WRAP_BASIS
    : FLYER_CARD_ACTION_SINGLE_ROW_BASIS
}
