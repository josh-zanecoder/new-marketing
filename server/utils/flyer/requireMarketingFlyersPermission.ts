import { createError, type H3Event } from "h3";
import { isTenantApiKeyAuthContext } from "@server/tenant/registry-auth";
import {
  MARKETING_FLYERS_AE_MANUAL_PERMISSION,
  MARKETING_FLYERS_AE_SELF_PERMISSION,
  MARKETING_FLYERS_AE_SPECIFIC_PERMISSION,
} from "~~/shared/constants/marketingFlyersPermissions";
import type {
  MARKETING_FLYERS_ADD_PERMISSION,
  MARKETING_FLYERS_AI_CONFIG_PERMISSION,
  MARKETING_FLYERS_AI_CREATE_PERMISSION,
  MARKETING_FLYERS_AI_REVISE_PERMISSION,
  MARKETING_FLYERS_APPROVE_PERMISSION,
  MARKETING_FLYERS_DELETE_PERMISSION,
  MARKETING_FLYERS_EDIT_PERMISSION,
  MARKETING_FLYERS_READ_PERMISSION,
  MARKETING_FLYERS_SHARE_PERMISSION,
} from "~~/shared/constants/marketingFlyersPermissions";
import {
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL,
  FLYER_AE_PRINT_SOURCE_SELF,
  type FlyerAePrintSource,
} from "~~/shared/constants/flyerAePrintSource";

type FlyersPermission =
  | typeof MARKETING_FLYERS_READ_PERMISSION
  | typeof MARKETING_FLYERS_ADD_PERMISSION
  | typeof MARKETING_FLYERS_EDIT_PERMISSION
  | typeof MARKETING_FLYERS_DELETE_PERMISSION
  | typeof MARKETING_FLYERS_APPROVE_PERMISSION
  | typeof MARKETING_FLYERS_SHARE_PERMISSION
  | typeof MARKETING_FLYERS_AI_CREATE_PERMISSION
  | typeof MARKETING_FLYERS_AI_REVISE_PERMISSION
  | typeof MARKETING_FLYERS_AI_CONFIG_PERMISSION
  | typeof MARKETING_FLYERS_AE_SELF_PERMISSION
  | typeof MARKETING_FLYERS_AE_SPECIFIC_PERMISSION
  | typeof MARKETING_FLYERS_AE_MANUAL_PERMISSION;

const AE_SOURCE_PERMISSION: Record<FlyerAePrintSource, FlyersPermission> = {
  [FLYER_AE_PRINT_SOURCE_SELF]: MARKETING_FLYERS_AE_SELF_PERMISSION,
  [FLYER_AE_PRINT_SOURCE_AE]: MARKETING_FLYERS_AE_SPECIFIC_PERMISSION,
  [FLYER_AE_PRINT_SOURCE_MANUAL]: MARKETING_FLYERS_AE_MANUAL_PERMISSION,
};

/**
 * Enforce CRM handoff flyers permissions when the session carries a permission snapshot.
 * Firebase / legacy API-key sessions without `permissions` stay unrestricted (same as FE).
 */
export function requireMarketingFlyersPermission(
  event: H3Event,
  permission: FlyersPermission,
): void {
  const auth = event.context.auth;
  if (!isTenantApiKeyAuthContext(auth)) return;
  if (auth.permissions === undefined) return;

  const granted = new Set(auth.permissions);
  if (granted.has(permission)) return;

  throw createError({
    statusCode: 403,
    message: `Missing permission: ${permission}`,
  });
}

/** Enforce the selected flyer contact-information source. */
export function requireMarketingFlyerAeSourcePermission(
  event: H3Event,
  source: FlyerAePrintSource,
): void {
  const auth = event.context.auth;
  if (!isTenantApiKeyAuthContext(auth) || auth.permissions === undefined)
    return;

  requireMarketingFlyersPermission(event, AE_SOURCE_PERMISSION[source]);
}
