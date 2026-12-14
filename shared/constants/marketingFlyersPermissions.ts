/** CRM / retail handoff codes for the Marketing Flyers tab (passed via handoff JWT). */
export const MARKETING_FLYERS_READ_PERMISSION =
  "marketing:flyers:read" as const;
export const MARKETING_FLYERS_ADD_PERMISSION = "marketing:flyers:add" as const;
/** Edit AE info on a flyer and view / edit / switch its revision history. */
export const MARKETING_FLYERS_EDIT_PERMISSION =
  "marketing:flyers:edit" as const;
export const MARKETING_FLYERS_DELETE_PERMISSION =
  "marketing:flyers:delete" as const;
/** Approve / reject AI flyers when require-approval is on (UI + API). */
export const MARKETING_FLYERS_APPROVE_PERMISSION =
  "marketing:flyers:approve" as const;
/** Email / share flyers to Marketing contacts. */
export const MARKETING_FLYERS_SHARE_PERMISSION =
  "marketing:flyers:share" as const;
/** Create Marketing Flyers with AI (tenant AI flag must also be on). */
export const MARKETING_FLYERS_AI_CREATE_PERMISSION =
  "marketing:flyers:ai-create" as const;
/** Revise existing image flyers with AI (tenant AI flag must also be on). */
export const MARKETING_FLYERS_AI_REVISE_PERMISSION =
  "marketing:flyers:ai-revise" as const;
/** Edit AI flyer brand settings from Create with AI (tenant brand-override flag must also be on). Never provider / model / API key. */
export const MARKETING_FLYERS_AI_CONFIG_PERMISSION =
  "marketing:flyers:ai-config" as const;
export const MARKETING_FLYERS_AE_SELF_PERMISSION =
  "marketing:flyers:ae-self" as const;
export const MARKETING_FLYERS_AE_SPECIFIC_PERMISSION =
  "marketing:flyers:ae-specific" as const;
export const MARKETING_FLYERS_AE_MANUAL_PERMISSION =
  "marketing:flyers:ae-manual" as const;

export const MARKETING_FLYERS_ACTION_PERMISSIONS = [
  MARKETING_FLYERS_ADD_PERMISSION,
  MARKETING_FLYERS_EDIT_PERMISSION,
  MARKETING_FLYERS_DELETE_PERMISSION,
  MARKETING_FLYERS_APPROVE_PERMISSION,
  MARKETING_FLYERS_SHARE_PERMISSION,
  MARKETING_FLYERS_AI_CREATE_PERMISSION,
  MARKETING_FLYERS_AI_REVISE_PERMISSION,
  MARKETING_FLYERS_AI_CONFIG_PERMISSION,
  MARKETING_FLYERS_AE_SELF_PERMISSION,
  MARKETING_FLYERS_AE_SPECIFIC_PERMISSION,
  MARKETING_FLYERS_AE_MANUAL_PERMISSION,
] as const;

export const MARKETING_FLYERS_PERMISSIONS = [
  MARKETING_FLYERS_READ_PERMISSION,
  ...MARKETING_FLYERS_ACTION_PERMISSIONS,
] as const;
