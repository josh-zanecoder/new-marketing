import { getTenantClientModels } from "@server/models/tenant/tenantClientModels";
import type { FlyerModel } from "@server/types/tenant/flyer.model";
import { getTenantConnectionFromEvent } from "@server/tenant/connection";
import { flyerAeRevisionAuthorFromAuth } from "@server/utils/flyer/flyerAeRevisionAuthor";
import {
  requireMarketingFlyerAeSourcePermission,
  requireMarketingFlyersPermission,
} from "@server/utils/flyer/requireMarketingFlyersPermission";
import { resolveFlyerAeSourceForSave } from "@server/utils/flyer/resolveFlyerAeSourceForSave";
import { saveFlyerAePlacements } from "@server/utils/flyer/saveFlyerAePlacements";
import { requireTenantMarketingFlyers } from "@server/utils/requireTenantMarketingFlyers";
import { MARKETING_FLYERS_EDIT_PERMISSION } from "~~/shared/constants/marketingFlyersPermissions";
import type { FlyerAePrintRequest } from "~~/shared/types/flyerAePrint";
import {
  FlyerAePrintRequestError,
  normalizeFlyerAePrintRequest,
} from "~~/shared/utils/normalizeFlyerAePrintRequest";

/**
 * Save a new version of a PDF flyer's AE info. Body: `{ placements, source }` where `source`
 * is whose info it prints (`self` | `ae` + `aeEmail` | `manual` + `values`).
 */
export default defineEventHandler(async (event) => {
  await requireTenantMarketingFlyers(event);
  requireMarketingFlyersPermission(event, MARKETING_FLYERS_EDIT_PERMISSION);

  const body = (await readBody(event).catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body || typeof body !== "object") {
    throw createError({ statusCode: 400, message: "Request body is required" });
  }

  let request: FlyerAePrintRequest;
  try {
    request = normalizeFlyerAePrintRequest(body.source);
  } catch (error) {
    if (error instanceof FlyerAePrintRequestError) {
      throw createError({ statusCode: 400, message: error.message });
    }
    throw error;
  }
  requireMarketingFlyerAeSourcePermission(event, request.source);

  const auth = event.context.auth;
  const conn = await getTenantConnectionFromEvent(event);
  const { Flyer } = getTenantClientModels(conn);
  const source = resolveFlyerAeSourceForSave({ auth, request });
  const versionState = await saveFlyerAePlacements(
    Flyer as FlyerModel,
    getRouterParam(event, "id"),
    body.placements,
    source,
    flyerAeRevisionAuthorFromAuth(auth),
  );

  return { ok: true, ...versionState };
});
