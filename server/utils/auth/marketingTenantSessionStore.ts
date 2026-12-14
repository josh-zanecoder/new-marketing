import { randomBytes } from "node:crypto";
import type { Connection } from "mongoose";
import { getRegistryConnection } from "../../lib/mongoose";
import { MAX_CONTACT_OWNER_EMAILS_IN_SESSION } from "../../constants/contactOwnerScope.constants";
import { parseHandoffAes, serializeHandoffAes } from "./parseHandoffAes";
import type { StoredMarketingTenantSessionPayload } from "./marketingTenantBrowserSession";
import { normalizeHandoffCrmAppUrl } from "./normalizeHandoffCrmAppUrl";

const COLLECTION = "marketing_tenant_browser_sessions";
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

type SessionRecord = {
  _id: string;
  dbName: string;
  aes?: string[][];
  loNmls?: Record<string, string>;
  permissions?: string[];
  permissionsPresent?: boolean;
  owners?: string[];
  hcrm?: string;
  expiresAt: Date;
};

let indexReady: Promise<void> | null = null;

export function createMarketingTenantSessionId(): string {
  return randomBytes(24).toString("base64url");
}

async function sessionsCollection(conn?: Connection) {
  const registry = conn ?? (await getRegistryConnection());
  return registry.collection<SessionRecord>(COLLECTION);
}

async function ensureExpiryIndex(conn?: Connection): Promise<void> {
  if (!indexReady) {
    indexReady = sessionsCollection(conn)
      .then((collection) =>
        collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        indexReady = null;
        const message = error instanceof Error ? error.message : String(error);
        console.warn("[marketingTenantSessionStore] expiry index failed", message);
      });
  }
  await indexReady;
}

export async function saveMarketingTenantSessionPayload(
  sessionId: string,
  dbName: string,
  payload: StoredMarketingTenantSessionPayload,
  maxAgeSec: number,
): Promise<void> {
  if (!SESSION_ID_PATTERN.test(sessionId)) {
    throw new Error("Invalid marketing session id");
  }
  await ensureExpiryIndex();
  const collection = await sessionsCollection();
  const record: SessionRecord = {
    _id: sessionId,
    dbName,
    permissionsPresent: payload.permissionsPresent === true,
    expiresAt: new Date(Date.now() + maxAgeSec * 1000),
  };
  if (payload.handoffAes?.length) {
    record.aes = serializeHandoffAes(payload.handoffAes);
  }
  if (
    payload.handoffLoNmlsByEmail &&
    Object.keys(payload.handoffLoNmlsByEmail).length
  ) {
    record.loNmls = payload.handoffLoNmlsByEmail;
  }
  if (payload.permissionsPresent) {
    record.permissions = (payload.permissions ?? []).slice(0, 256);
  }
  if (payload.contactOwnerEmails?.length) {
    record.owners = payload.contactOwnerEmails.slice(
      0,
      MAX_CONTACT_OWNER_EMAILS_IN_SESSION,
    );
  }
  if (payload.handoffCrmAppUrl) {
    record.hcrm = payload.handoffCrmAppUrl;
  }
  await collection.replaceOne({ _id: sessionId }, record, { upsert: true });
}

function readLoNmls(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const next: Record<string, string> = {};
  for (const [email, id] of Object.entries(raw as Record<string, unknown>)) {
    const e = String(email ?? "")
      .trim()
      .toLowerCase();
    const n = typeof id === "string" ? id.trim() : "";
    if (!e.includes("@") || !n || n.length > 20) continue;
    next[e] = n;
    if (Object.keys(next).length >= 30) break;
  }
  return Object.keys(next).length ? next : undefined;
}

function readOwners(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const next: string[] = [];
  const seen = new Set<string>();
  for (const value of raw) {
    if (typeof value !== "string") continue;
    const email = value.trim().toLowerCase();
    if (!email || seen.has(email)) continue;
    seen.add(email);
    next.push(email);
  }
  return next.length ? next : undefined;
}

function readPermissions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const set = new Set<string>();
  for (const value of raw) {
    if (typeof value !== "string") continue;
    const permission = value.trim();
    if (!permission || permission.length > 160) continue;
    set.add(permission);
    if (set.size >= 256) break;
  }
  return [...set];
}

export async function loadMarketingTenantSessionPayload(
  sessionId: string,
  dbName: string,
): Promise<StoredMarketingTenantSessionPayload | null> {
  if (!SESSION_ID_PATTERN.test(sessionId) || !dbName) return null;
  const collection = await sessionsCollection();
  const row = await collection.findOne({
    _id: sessionId,
    dbName,
    expiresAt: { $gt: new Date() },
  });
  if (!row) return null;

  const handoffAes = parseHandoffAes(row.aes);
  const handoffLoNmlsByEmail = readLoNmls(row.loNmls);
  const contactOwnerEmails = readOwners(row.owners);
  const handoffCrmAppUrl = normalizeHandoffCrmAppUrl(row.hcrm);
  const permissionsPresent = row.permissionsPresent === true;

  return {
    ...(handoffAes.length ? { handoffAes } : {}),
    ...(handoffLoNmlsByEmail ? { handoffLoNmlsByEmail } : {}),
    ...(permissionsPresent
      ? { permissionsPresent: true, permissions: readPermissions(row.permissions) }
      : {}),
    ...(contactOwnerEmails ? { contactOwnerEmails } : {}),
    ...(handoffCrmAppUrl ? { handoffCrmAppUrl } : {}),
  };
}

export async function deleteMarketingTenantSessionPayload(
  sessionId: string,
): Promise<void> {
  if (!SESSION_ID_PATTERN.test(sessionId)) return;
  const collection = await sessionsCollection();
  await collection.deleteOne({ _id: sessionId });
}
