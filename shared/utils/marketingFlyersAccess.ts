import {
  MARKETING_FLYERS_ADD_PERMISSION,
  MARKETING_FLYERS_AI_CONFIG_PERMISSION,
  MARKETING_FLYERS_AI_CREATE_PERMISSION,
  MARKETING_FLYERS_AI_REVISE_PERMISSION,
  MARKETING_FLYERS_AE_MANUAL_PERMISSION,
  MARKETING_FLYERS_AE_SELF_PERMISSION,
  MARKETING_FLYERS_AE_SPECIFIC_PERMISSION,
  MARKETING_FLYERS_APPROVE_PERMISSION,
  MARKETING_FLYERS_DELETE_PERMISSION,
  MARKETING_FLYERS_EDIT_PERMISSION,
  MARKETING_FLYERS_READ_PERMISSION,
  MARKETING_FLYERS_SHARE_PERMISSION,
} from "../constants/marketingFlyersPermissions";
import {
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL,
  FLYER_AE_PRINT_SOURCE_SELF,
  type FlyerAePrintSource,
} from "../constants/flyerAePrintSource";
import { isFullAccessMarketingRole } from "../marketingAudienceAccess";

export type MarketingFlyersAccessInput = {
  /** When null/undefined, session has no CRM snapshot (Firebase/legacy) — allow all. */
  permissions: readonly string[] | null | undefined;
  /** When false, treat as no CRM snapshot. */
  hasCrmPermissionSnapshot: boolean;
  /** Used when CRM permission codes are omitted (legacy / Firebase). */
  tenantUserRole?: string | null;
};

export type MarketingFlyersAccess = {
  canReadFlyers: boolean;
  canAddFlyers: boolean;
  /** Edit AE info and view / edit / switch revision history. */
  canEditFlyers: boolean;
  canDeleteFlyers: boolean;
  canApproveFlyers: boolean;
  canShareFlyers: boolean;
  canCreateAiFlyers: boolean;
  canReviseAiFlyers: boolean;
  /** Edit AI flyer brand settings (not provider / model / key). */
  canConfigureAiFlyers: boolean;
  allowedFlyerAeSources: FlyerAePrintSource[];
};

const FLYER_AE_SOURCE_PERMISSIONS: Record<FlyerAePrintSource, string> = {
  [FLYER_AE_PRINT_SOURCE_SELF]: MARKETING_FLYERS_AE_SELF_PERMISSION,
  [FLYER_AE_PRINT_SOURCE_AE]: MARKETING_FLYERS_AE_SPECIFIC_PERMISSION,
  [FLYER_AE_PRINT_SOURCE_MANUAL]: MARKETING_FLYERS_AE_MANUAL_PERMISSION,
};

function hasCode(granted: ReadonlySet<string> | null, code: string): boolean {
  if (granted === null) return true;
  return granted.has(code);
}

function crmPermissionCodesPresent(input: MarketingFlyersAccessInput): boolean {
  return input.hasCrmPermissionSnapshot && input.permissions !== undefined;
}

/** Pure CRM handoff gates for the Marketing Flyers tab. */
export function resolveMarketingFlyersAccess(
  input: MarketingFlyersAccessInput,
): MarketingFlyersAccess {
  const granted = input.hasCrmPermissionSnapshot
    ? new Set(input.permissions ?? [])
    : null;

  const codesPresent = crmPermissionCodesPresent(input);
  const legacyApprover = isFullAccessMarketingRole(input.tenantUserRole);
  const allowedFlyerAeSources = (
    Object.keys(FLYER_AE_SOURCE_PERMISSIONS) as FlyerAePrintSource[]
  ).filter((source) => hasCode(granted, FLYER_AE_SOURCE_PERMISSIONS[source]));

  return {
    canReadFlyers: hasCode(granted, MARKETING_FLYERS_READ_PERMISSION),
    canAddFlyers: hasCode(granted, MARKETING_FLYERS_ADD_PERMISSION),
    canEditFlyers: hasCode(granted, MARKETING_FLYERS_EDIT_PERMISSION),
    canDeleteFlyers: hasCode(granted, MARKETING_FLYERS_DELETE_PERMISSION),
    canApproveFlyers: codesPresent
      ? hasCode(granted, MARKETING_FLYERS_APPROVE_PERMISSION)
      : legacyApprover,
    canShareFlyers: hasCode(granted, MARKETING_FLYERS_SHARE_PERMISSION),
    canCreateAiFlyers: hasCode(granted, MARKETING_FLYERS_AI_CREATE_PERMISSION),
    canReviseAiFlyers: hasCode(granted, MARKETING_FLYERS_AI_REVISE_PERMISSION),
    canConfigureAiFlyers: hasCode(
      granted,
      MARKETING_FLYERS_AI_CONFIG_PERMISSION,
    ),
    allowedFlyerAeSources,
  };
}
