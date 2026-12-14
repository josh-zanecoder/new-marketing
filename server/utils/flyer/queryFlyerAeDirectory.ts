import {
  isTenantApiKeyAuthContext,
  tenantUserEmailFromAuth,
} from "@server/tenant/registry-auth";
import type { FlyerAeDirectoryEntry } from "~~/shared/types/flyerAePrint";
import {
  finalizeFlyerAeDirectoryEntries,
  findHandoffFlyerAeDirectoryEntry,
} from "./finalizeFlyerAeDirectoryEntries";

/** AEs the CRM handed off with the session (`aes` claim); empty on legacy sessions. */
function handoffAesFromAuth(auth: unknown): FlyerAeDirectoryEntry[] {
  return isTenantApiKeyAuthContext(auth) ? (auth.handoffAes ?? []) : [];
}

/**
 * AEs the session may print for — **only** the CRM handoff list (Account Executive
 * users in the launcher's scope). No contact-owner fallback: sessions without an `aes`
 * claim get an empty list until the user launches Marketing from the CRM again.
 */
export function listFlyerAeDirectory(auth: unknown): FlyerAeDirectoryEntry[] {
  return finalizeFlyerAeDirectoryEntries(
    handoffAesFromAuth(auth),
    tenantUserEmailFromAuth(auth),
  );
}

/** One AE by email from the handoff list, or null (the caller answers 404). */
export function findFlyerAeDirectoryEntry(
  auth: unknown,
  email: string,
): FlyerAeDirectoryEntry | null {
  return findHandoffFlyerAeDirectoryEntry(handoffAesFromAuth(auth), email);
}
