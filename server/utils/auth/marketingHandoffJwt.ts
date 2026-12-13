import { createHmac, timingSafeEqual } from "node:crypto";
import { MAX_CONTACT_OWNER_EMAILS_IN_SESSION } from "@server/constants/contactOwnerScope.constants";
import {
  HANDOFF_AE_NMLS_MAX_LENGTH,
  HANDOFF_AE_PHONE_MAX_LENGTH,
  MAX_HANDOFF_LO_PHONES_IN_SESSION,
} from "@server/constants/handoffAes.constants";
import type { FlyerAeDirectoryEntry } from "~~/shared/types/flyerAePrint";
import { normalizeHandoffCrmAppUrl } from "./normalizeHandoffCrmAppUrl";
import { parseHandoffAes } from "./parseHandoffAes";

const DEFAULT_HANDOFF_ISS = "marketing-tenant";
const DEFAULT_HANDOFF_AUD = "new-marketing";

function resolveHandoffIssAud(): { iss: string; aud: string } {
  try {
    const c = useRuntimeConfig();
    const iss =
      String(c.marketingHandoffIss ?? "").trim() || DEFAULT_HANDOFF_ISS;
    const aud =
      String(c.marketingHandoffAud ?? "").trim() || DEFAULT_HANDOFF_AUD;
    return { iss, aud };
  } catch {
    return { iss: DEFAULT_HANDOFF_ISS, aud: DEFAULT_HANDOFF_AUD };
  }
}

function base64urlToBuffer(s: string): Buffer {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + pad;
  return Buffer.from(b64, "base64");
}

function verifyHs256Signature(
  h: string,
  p: string,
  sigB64url: string,
  hmacSecret: string,
): void {
  const expectedSig = createHmac("sha256", hmacSecret)
    .update(`${h}.${p}`)
    .digest();
  const gotSig = base64urlToBuffer(sigB64url);
  if (
    gotSig.length !== expectedSig.length ||
    !timingSafeEqual(gotSig, expectedSig)
  ) {
    throw new Error("Invalid signature");
  }
}

export type HandoffParseResult = {
  apiKey: string;
  marketingTenantId: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  /** Launcher's NMLS id (Retail LOs). */
  nmls?: string;
  role?: string;
  /** Launcher LO NMLS (Retail `licenseNumber`). */
  nmls?: string;
  /**
   * Other LOs from Retail AES handoff: email → NMLS.
   * Used when a selected campaign sender is not the session user.
   */
  loNmlsByEmail?: Record<string, string>;
  permissions?: string[];
  /** CRM / tenant app base URL from the handoff issuer (e.g. Retail origin). */
  crmAppUrl?: string;
  allowedOwnerEmails?: string[];
  tenantWideContacts?: true;
  /** AEs the CRM says this user may print flyers for (`aes` claim). */
  aes?: FlyerAeDirectoryEntry[];
};

const HANDOFF_NMLS_MAX = 20;
const HANDOFF_AES_NMLS_MAX = 30;

/** Build email→NMLS map from Retail AES tuples `[email, name, phone, nmls?]`. */
export function loNmlsByEmailFromHandoffAes(
  aes: unknown,
): Record<string, string> | undefined {
  if (!Array.isArray(aes)) return undefined;
  const out: Record<string, string> = {};
  for (const row of aes) {
    if (!Array.isArray(row) || row.length < 4) continue;
    const email = typeof row[0] === "string" ? row[0].trim().toLowerCase() : "";
    const nmls = typeof row[3] === "string" ? row[3].trim() : "";
    if (!email.includes("@") || !nmls || nmls.length > HANDOFF_NMLS_MAX) continue;
    if (!out[email]) out[email] = nmls;
    if (Object.keys(out).length >= HANDOFF_AES_NMLS_MAX) break;
  }
  return Object.keys(out).length ? out : undefined;
}

export function parseMarketingHandoffToken(token: string): HandoffParseResult {
  const parts = token.trim().split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid token shape");
  }
  const [h, p, s] = parts;
  if (!h || !p || !s) throw new Error("Invalid token");

  const payload = JSON.parse(base64urlToBuffer(p).toString("utf8")) as Record<
    string,
    unknown
  >;
  const { iss, aud } = resolveHandoffIssAud();
  if (payload.iss !== iss || payload.aud !== aud) {
    throw new Error("Invalid issuer or audience");
  }
  const sub = typeof payload.sub === "string" ? payload.sub.trim() : "";
  const exp = typeof payload.exp === "number" ? payload.exp : 0;
  if (!sub || exp < Math.floor(Date.now() / 1000)) {
    throw new Error("Invalid subject or expired");
  }
  const apiKey = typeof payload.k === "string" ? payload.k.trim() : "";
  if (!apiKey.startsWith("nmk_")) {
    throw new Error("Invalid key material");
  }

  verifyHs256Signature(h, p, s, apiKey);

  const emailRaw =
    typeof payload.email === "string" ? payload.email.trim() : "";
  const firstNameRaw =
    typeof payload.firstName === "string" ? payload.firstName.trim() : "";
  const lastNameRaw =
    typeof payload.lastName === "string" ? payload.lastName.trim() : "";
  const phoneRaw =
    typeof payload.phone === "string" ? payload.phone.trim() : "";
  const roleRaw = typeof payload.role === "string" ? payload.role.trim() : "";
  const nmlsRaw =
    typeof payload.nmls === "string" ? payload.nmls.trim().slice(0, HANDOFF_NMLS_MAX) : "";
  const loNmlsByEmail = loNmlsByEmailFromHandoffAes(payload.aes);
  const crmFromJwt = normalizeHandoffCrmAppUrl(payload.crmAppUrl);

  const tenantWideContacts =
    payload.tenantWideContacts === true || payload.tenantWideContacts === "true"
      ? (true as const)
      : undefined;

  const profileExtras = {
    ...(emailRaw ? { email: emailRaw } : {}),
    ...(firstNameRaw ? { firstName: firstNameRaw } : {}),
    ...(lastNameRaw ? { lastName: lastNameRaw } : {}),
    ...(phoneRaw ? { phone: phoneRaw } : {}),
    ...(nmlsRaw ? { nmls: nmlsRaw } : {}),
    ...(roleRaw ? { role: roleRaw } : {}),
    ...(loNmlsByEmail ? { loNmlsByEmail } : {}),
    ...(crmFromJwt ? { crmAppUrl: crmFromJwt } : {}),
  };

  let allowedOwnerEmails: string[] | undefined;
  const rawOwners = payload.ownerEmails;
  if (Array.isArray(rawOwners)) {
    const set = new Set<string>();
    for (const x of rawOwners) {
      if (typeof x !== "string") continue;
      const e = x.trim().toLowerCase();
      if (e) set.add(e);
      if (set.size >= MAX_CONTACT_OWNER_EMAILS_IN_SESSION) break;
    }
    if (set.size > 0) allowedOwnerEmails = [...set];
  }

  let permissions: string[] | undefined;
  if (Array.isArray(payload.permissions)) {
    const set = new Set<string>();
    for (const value of payload.permissions) {
      if (typeof value !== "string") continue;
      const permission = value.trim();
      if (!permission || permission.length > 160) continue;
      set.add(permission);
      if (set.size >= 256) break;
    }
    permissions = [...set];
  }

  const aes = parseHandoffAes(payload.aes);

  return {
    apiKey,
    marketingTenantId: sub,
    ...profileExtras,
    ...(permissions ? { permissions } : {}),
    ...(tenantWideContacts ? { tenantWideContacts } : {}),
    ...(allowedOwnerEmails ? { allowedOwnerEmails } : {}),
    ...(aes.length ? { aes } : {}),
  };
}

/** Current expected issuer (from runtime config / defaults). */
export function getMarketingHandoffIss(): string {
  return resolveHandoffIssAud().iss;
}

/** Current expected audience (from runtime config / defaults). */
export function getMarketingHandoffAud(): string {
  return resolveHandoffIssAud().aud;
}
