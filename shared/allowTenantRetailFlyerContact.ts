/**
 * Registry `clients.allowTenantRetailFlyerContact`.
 * True = retail lender: flyer contact info is the **LO** (labels "LO info", NMLS field).
 * Missing/false = wholesale: flyer contact info is the **AE** (default).
 */
export function parseAllowTenantRetailFlyerContact(raw: unknown): boolean {
  return raw === true
}
