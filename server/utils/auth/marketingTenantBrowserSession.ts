import { createHmac, timingSafeEqual } from "node:crypto";
import { MAX_CONTACT_OWNER_EMAILS_IN_SESSION } from "@server/constants/contactOwnerScope.constants";
import {
  MARKETING_TENANT_SESSION_COOKIE,
  MARKETING_TENANT_SESSION_COOKIE_MAX_BYTES,
} from "@server/constants/tenantAuth.constants";
import type { FlyerAeDirectoryEntry } from "~~/shared/types/flyerAePrint";
import { normalizeHandoffCrmAppUrl } from "./normalizeHandoffCrmAppUrl";
import { parseHandoffAes, serializeHandoffAes } from "./parseHandoffAes";

const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

export type MarketingTenantBrowserSessionClaims = {
  sessionId?: string;
  tenantId: string | null;
  tenantUserEmail?: string;
  tenantUserFirstName?: string;
  tenantUserLastName?: string;
  tenantUserPhone?: string;
  tenantUserNmls?: string;
  tenantUserRole?: string;
  handoffLoNmlsByEmail?: Record<string, string>;
  permissions?: string[];
  handoffCrmAppUrl?: string;
  tenantWideContacts?: true;
  contactOwnerEmails?: string[];
  handoffAes?: FlyerAeDirectoryEntry[];
};

export type StoredMarketingTenantSessionPayload = {
  handoffAes?: FlyerAeDirectoryEntry[];
  handoffLoNmlsByEmail?: Record<string, string>;
  permissions?: string[];
  permissionsPresent?: boolean;
  contactOwnerEmails?: string[];
  handoffCrmAppUrl?: string;
};

function base64urlEncode(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

function base64urlToBuffer(s: string): Buffer {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + pad;
  return Buffer.from(b64, "base64");
}

export function signMarketingTenantBrowserSession(params: {
  dbName: string;
  tenantId: string | null;
  clientKeyHash: string;
  maxAgeSec: number;
  handoffEmail?: string;
  handoffFirstName?: string;
  handoffLastName?: string;
  handoffPhone?: string;
  /** Launcher NMLS from Retail licenseNumber. */
  handoffNmls?: string;
  handoffRole?: string;
  /** Selected-LO NMLS directory from Retail AES handoff. */
  handoffLoNmlsByEmail?: Record<string, string>;
  permissions?: string[];
  /** From tenant handoff JWT — overrides registry `crmAppUrl` for “Back to CRM”. */
  handoffCrmAppUrl?: string;
  tenantWideContacts?: boolean;
  contactOwnerEmails?: string[];
  /** AEs from the handoff `aes` claim (flyers AE picker). */
  handoffAes?: ReadonlyArray<FlyerAeDirectoryEntry>;
  /**
   * When set, bulky handoff fields stay in the server session record.
   * The cookie keeps only identity plus this id.
   */
  sessionId?: string;
}): string {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "HS256", typ: "JWT" };
  const payload: Record<string, unknown> = {
    sub: params.dbName,
    iat: now,
    exp: now + params.maxAgeSec,
  };
  if (params.tenantId) payload.tid = params.tenantId;
  const sessionId = params.sessionId?.trim() || "";
  const storeOnServer = SESSION_ID_PATTERN.test(sessionId);
  if (storeOnServer) payload.sid = sessionId;
  const em = params.handoffEmail?.trim();
  if (em) payload.tenantEmail = em;
  const fn = params.handoffFirstName?.trim();
  if (fn) payload.tenantFn = fn;
  const ln = params.handoffLastName?.trim();
  if (ln) payload.tenantLn = ln;
  const ph = params.handoffPhone?.trim();
  if (ph) payload.tenantPh = ph;
  const rl = params.handoffRole?.trim();
  if (rl) payload.tenantRl = rl;
  const nmls = params.handoffNmls?.trim();
  if (nmls) payload.tenantNmls = nmls.slice(0, 20);
  if (
    !storeOnServer &&
    params.handoffLoNmlsByEmail &&
    typeof params.handoffLoNmlsByEmail === "object"
  ) {
    const entries = Object.entries(params.handoffLoNmlsByEmail)
      .map(([email, id]) => [String(email).trim().toLowerCase(), String(id).trim()] as const)
      .filter(([email, id]) => email.includes("@") && id.length > 0 && id.length <= 20)
      .slice(0, 30);
    if (entries.length) {
      payload.loNmls = Object.fromEntries(entries);
    }
  }
  if (!storeOnServer && Array.isArray(params.permissions)) {
    payload.perms = params.permissions.slice(0, 256);
  }
  const crm = params.handoffCrmAppUrl?.trim();
  if (!storeOnServer && crm) payload.hcrm = crm;
  if (params.tenantWideContacts === true) {
    payload.tw = true;
  }
  if (!storeOnServer && params.contactOwnerEmails?.length) {
    payload.owners = params.contactOwnerEmails.slice(
      0,
      MAX_CONTACT_OWNER_EMAILS_IN_SESSION,
    );
  }
  if (!storeOnServer && params.handoffAes?.length) {
    payload.aes = serializeHandoffAes(params.handoffAes);
  }

  const h = base64urlEncode(Buffer.from(JSON.stringify(header), "utf8"));
  const p = base64urlEncode(Buffer.from(JSON.stringify(payload), "utf8"));
  const sig = createHmac("sha256", params.clientKeyHash)
    .update(`${h}.${p}`)
    .digest();
  const s = base64urlEncode(sig);
  return `${h}.${p}.${s}`;
}

export function verifyMarketingTenantBrowserSession(
  token: string,
  clientKeyHash: string,
  expectedDbName: string,
): MarketingTenantBrowserSessionClaims {
  const parts = token.trim().split(".");
  if (parts.length !== 3) throw new Error("Invalid session");
  const [h, p, sigB64] = parts;
  if (!h || !p || !sigB64) throw new Error("Invalid session");

  const expectedSig = createHmac("sha256", clientKeyHash)
    .update(`${h}.${p}`)
    .digest();
  const gotSig = base64urlToBuffer(sigB64);
  if (
    gotSig.length !== expectedSig.length ||
    !timingSafeEqual(gotSig, expectedSig)
  ) {
    throw new Error("Invalid signature");
  }

  const payload = JSON.parse(base64urlToBuffer(p).toString("utf8")) as Record<
    string,
    unknown
  >;
  const sub = typeof payload.sub === "string" ? payload.sub.trim() : "";
  const exp = typeof payload.exp === "number" ? payload.exp : 0;
  if (!sub || sub !== expectedDbName) throw new Error("Invalid subject");
  if (exp < Math.floor(Date.now() / 1000)) throw new Error("Expired");

  const tid = typeof payload.tid === "string" ? payload.tid.trim() : "";
  const sessionIdRaw = typeof payload.sid === "string" ? payload.sid.trim() : "";
  const sessionId = SESSION_ID_PATTERN.test(sessionIdRaw) ? sessionIdRaw : "";
  const tenantUserEmail =
    (typeof payload.tenantEmail === "string"
      ? payload.tenantEmail.trim()
      : "") ||
    (typeof payload.crmEmail === "string" ? payload.crmEmail.trim() : "");
  const tenantUserFirstName =
    (typeof payload.tenantFn === "string" ? payload.tenantFn.trim() : "") ||
    (typeof payload.crmFn === "string" ? payload.crmFn.trim() : "");
  const tenantUserLastName =
    (typeof payload.tenantLn === "string" ? payload.tenantLn.trim() : "") ||
    (typeof payload.crmLn === "string" ? payload.crmLn.trim() : "");
  const tenantUserPhone =
    (typeof payload.tenantPh === "string" ? payload.tenantPh.trim() : "") ||
    (typeof payload.crmPh === "string" ? payload.crmPh.trim() : "");
  const tenantUserRole =
    (typeof payload.tenantRl === "string" ? payload.tenantRl.trim() : "") ||
    (typeof payload.crmRl === "string" ? payload.crmRl.trim() : "");
  const tenantUserNmls =
    typeof payload.tenantNmls === "string" ? payload.tenantNmls.trim().slice(0, 20) : "";
  let handoffLoNmlsByEmail: Record<string, string> | undefined;
  const rawLoNmls = payload.loNmls;
  if (rawLoNmls && typeof rawLoNmls === "object" && !Array.isArray(rawLoNmls)) {
    const next: Record<string, string> = {};
    for (const [email, id] of Object.entries(rawLoNmls as Record<string, unknown>)) {
      const e = String(email ?? "")
        .trim()
        .toLowerCase();
      const n = typeof id === "string" ? id.trim() : "";
      if (!e.includes("@") || !n || n.length > 20) continue;
      next[e] = n;
      if (Object.keys(next).length >= 30) break;
    }
    if (Object.keys(next).length) handoffLoNmlsByEmail = next;
  }
  let permissions: string[] | undefined;
  if (Array.isArray(payload.perms)) {
    const set = new Set<string>();
    for (const value of payload.perms) {
      if (typeof value !== "string") continue;
      const permission = value.trim();
      if (!permission || permission.length > 160) continue;
      set.add(permission);
      if (set.size >= 256) break;
    }
    permissions = [...set];
  }
  const handoffCrmRaw =
    typeof payload.hcrm === "string" ? payload.hcrm.trim() : "";
  const handoffCrmAppUrl = normalizeHandoffCrmAppUrl(handoffCrmRaw);
  const tenantWideContacts =
    payload.tw === true || payload.tw === "true" ? (true as const) : undefined;

  let contactOwnerEmails: string[] | undefined;
  const rawOwners = payload.owners;
  if (Array.isArray(rawOwners)) {
    const next: string[] = [];
    const seen = new Set<string>();
    for (const x of rawOwners) {
      if (typeof x !== "string") continue;
      const e = x.trim().toLowerCase();
      if (!e || seen.has(e)) continue;
      seen.add(e);
      next.push(e);
      if (next.length >= MAX_CONTACT_OWNER_EMAILS_IN_SESSION) break;
    }
    if (next.length > 0) contactOwnerEmails = next;
  }

  const handoffAes = parseHandoffAes(payload.aes);

  return {
    ...(sessionId ? { sessionId } : {}),
    tenantId: tid || null,
    ...(tenantUserEmail ? { tenantUserEmail } : {}),
    ...(tenantUserFirstName ? { tenantUserFirstName } : {}),
    ...(tenantUserLastName ? { tenantUserLastName } : {}),
    ...(tenantUserPhone ? { tenantUserPhone } : {}),
    ...(tenantUserNmls ? { tenantUserNmls } : {}),
    ...(tenantUserRole ? { tenantUserRole } : {}),
    ...(handoffLoNmlsByEmail ? { handoffLoNmlsByEmail } : {}),
    ...(permissions ? { permissions } : {}),
    ...(handoffCrmAppUrl ? { handoffCrmAppUrl } : {}),
    ...(tenantWideContacts ? { tenantWideContacts } : {}),
    ...(contactOwnerEmails ? { contactOwnerEmails } : {}),
    ...(handoffAes.length ? { handoffAes } : {}),
  };
}

/** Restore fields kept out of the cookie so the browser can store the session. */
export function mergeStoredMarketingTenantSession(
  session: MarketingTenantBrowserSessionClaims,
  stored: StoredMarketingTenantSessionPayload,
): MarketingTenantBrowserSessionClaims {
  const next: MarketingTenantBrowserSessionClaims = { ...session };
  if (stored.handoffAes?.length) next.handoffAes = stored.handoffAes;
  if (
    stored.handoffLoNmlsByEmail &&
    Object.keys(stored.handoffLoNmlsByEmail).length
  ) {
    next.handoffLoNmlsByEmail = stored.handoffLoNmlsByEmail;
  }
  if (stored.permissionsPresent) next.permissions = stored.permissions ?? [];
  if (stored.contactOwnerEmails?.length) {
    next.contactOwnerEmails = stored.contactOwnerEmails;
  }
  if (stored.handoffCrmAppUrl) next.handoffCrmAppUrl = stored.handoffCrmAppUrl;
  return next;
}

export function readMarketingTenantBrowserSessionId(token: string): string {
  try {
    const parts = token.trim().split(".");
    if (parts.length !== 3 || !parts[1]) return "";
    const payload = JSON.parse(
      base64urlToBuffer(parts[1]).toString("utf8"),
    ) as { sid?: unknown };
    const sid = typeof payload.sid === "string" ? payload.sid.trim() : "";
    return SESSION_ID_PATTERN.test(sid) ? sid : "";
  } catch {
    return "";
  }
}

export function marketingTenantSessionCookieFits(cookieValue: string): boolean {
  return (
    Buffer.byteLength(MARKETING_TENANT_SESSION_COOKIE, "utf8") +
      Buffer.byteLength(cookieValue, "utf8") <=
    MARKETING_TENANT_SESSION_COOKIE_MAX_BYTES
  );
}
