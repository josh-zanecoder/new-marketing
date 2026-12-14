import { getRegistryConnection } from '@server/lib/mongoose'
import { parseAllowTenantEditTextAdminOnly } from '~~/shared/allowTenantEditTextAdminOnly'

/** True when this tenant limits email template Edit to the Admin role. */
export async function emailTemplateEditIsAdminOnly(auth: unknown): Promise<boolean> {
  if (!auth || typeof auth !== 'object') return false
  const dbName =
    typeof (auth as { dbName?: unknown }).dbName === 'string'
      ? (auth as { dbName: string }).dbName.trim()
      : ''
  if (!dbName) return false
  const registryConn = await getRegistryConnection()
  const doc = await registryConn.collection('clients').findOne(
    { dbName },
    { projection: { allowTenantEditTextAdminOnly: 1 } }
  )
  return parseAllowTenantEditTextAdminOnly(doc?.allowTenantEditTextAdminOnly)
}
