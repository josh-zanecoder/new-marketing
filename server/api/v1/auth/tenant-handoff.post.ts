import { getRegistryConnection } from "../../../lib/mongoose";
import { hashTenantApiKey } from "../../../tenant/api-key";
import { findRegistryTenantByApiKey } from "../../../tenant/registry-auth";
import { parseMarketingHandoffToken } from "../../../utils/auth/marketingHandoffJwt";
import {
  marketingTenantSessionCookieFits,
  signMarketingTenantBrowserSession,
} from "../../../utils/auth/marketingTenantBrowserSession";
import {
  createMarketingTenantSessionId,
  deleteMarketingTenantSessionPayload,
  saveMarketingTenantSessionPayload,
} from "../../../utils/auth/marketingTenantSessionStore";
import {
  MARKETING_CRM_EMBED_COOKIE,
  MARKETING_TENANT_BRIDGE_COOKIE,
  MARKETING_TENANT_SESSION_COOKIE,
  TENANT_AUTH_COOKIE_MAX_AGE,
} from "../../../constants/tenantAuth.constants";
import { marketingTenantHandoffCookieBase } from "~~/shared/marketingTenantHandoffCookies";

interface Body {
  token?: string;
}

export default defineEventHandler(async (event) => {
  const body = await readBody<Body>(event);
  const token = body?.token?.trim();
  if (!token) {
    throw createError({ statusCode: 400, message: "Missing token" });
  }

  let parsed: ReturnType<typeof parseMarketingHandoffToken>;
  try {
    parsed = parseMarketingHandoffToken(token);
  } catch {
    throw createError({
      statusCode: 401,
      message: "Invalid or expired handoff token",
    });
  }

  const {
    apiKey,
    marketingTenantId,
    email: handoffEmail,
    firstName: handoffFirstName,
    lastName: handoffLastName,
    phone: handoffPhone,
    nmls: handoffNmls,
    role: handoffRole,
    loNmlsByEmail: handoffLoNmlsByEmail,
    permissions,
    crmAppUrl: handoffCrmAppUrl,
    allowedOwnerEmails,
    tenantWideContacts,
    aes: handoffAes,
  } = parsed;
  if (!apiKey.startsWith("nmk_")) {
    throw createError({
      statusCode: 400,
      message: "Invalid tenant key material",
    });
  }

  const registryConn = await getRegistryConnection();
  const row = await findRegistryTenantByApiKey(registryConn, apiKey);
  if (!row) {
    throw createError({ statusCode: 401, message: "Unknown API key" });
  }

  if (marketingTenantId && row.tenantId && row.tenantId !== marketingTenantId) {
    throw createError({ statusCode: 401, message: "Handoff tenant mismatch" });
  }

  const clientKeyHash = hashTenantApiKey(apiKey);
  const sessionId = createMarketingTenantSessionId();
  await saveMarketingTenantSessionPayload(
    sessionId,
    row.dbName,
    {
      permissionsPresent: permissions !== undefined,
      ...(permissions !== undefined ? { permissions } : {}),
      ...(handoffLoNmlsByEmail ? { handoffLoNmlsByEmail } : {}),
      ...(handoffCrmAppUrl ? { handoffCrmAppUrl } : {}),
      ...(allowedOwnerEmails?.length
        ? { contactOwnerEmails: allowedOwnerEmails }
        : {}),
      ...(handoffAes?.length ? { handoffAes } : {}),
    },
    TENANT_AUTH_COOKIE_MAX_AGE,
  );
  const sessionJwt = signMarketingTenantBrowserSession({
    dbName: row.dbName,
    tenantId: row.tenantId ?? null,
    clientKeyHash,
    maxAgeSec: TENANT_AUTH_COOKIE_MAX_AGE,
    sessionId,
    ...(handoffEmail ? { handoffEmail } : {}),
    ...(handoffFirstName ? { handoffFirstName } : {}),
    ...(handoffLastName ? { handoffLastName } : {}),
    ...(handoffPhone ? { handoffPhone } : {}),
    ...(handoffNmls ? { handoffNmls } : {}),
    ...(handoffRole ? { handoffRole } : {}),
    ...(tenantWideContacts === true ? { tenantWideContacts: true } : {}),
  });

  if (!marketingTenantSessionCookieFits(sessionJwt)) {
    await deleteMarketingTenantSessionPayload(sessionId);
    throw createError({
      statusCode: 500,
      message: "Marketing session cookie is too large",
    });
  }

  const base = marketingTenantHandoffCookieBase();

  deleteCookie(event, "marketing_token", { path: "/" });
  deleteCookie(event, MARKETING_TENANT_SESSION_COOKIE, base);
  deleteCookie(event, MARKETING_TENANT_BRIDGE_COOKIE, base);
  deleteCookie(event, MARKETING_CRM_EMBED_COOKIE, base);

  setCookie(event, MARKETING_TENANT_SESSION_COOKIE, sessionJwt, {
    ...base,
    httpOnly: true,
  });
  setCookie(event, MARKETING_TENANT_BRIDGE_COOKIE, "1", {
    ...base,
    httpOnly: false,
  });
  setCookie(event, MARKETING_CRM_EMBED_COOKIE, "1", {
    ...base,
    httpOnly: false,
  });

  return { ok: true as const, tenantName: row.tenantName };
});
