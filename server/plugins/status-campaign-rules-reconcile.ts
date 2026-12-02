import { acquireRunLock } from '../utils/backgroundRunLock'

/**
 * Status automation safety net (Mongo only). Every few minutes, re-checks the rules of each tenant
 * that has the feature (and LendingQB status) turned on, so a missed or batched status change is
 * still applied. Idempotent: a person is queued once per campaign.
 */
const DEFAULT_INTERVAL_MS = 5 * 60 * 1000
const MIN_INTERVAL_MS = 60 * 1000
const LOCK_ID = 'status-rules-reconcile'

export default defineNitroPlugin(() => {
  if (process.env.STATUS_RULES_RECONCILE_DISABLED === 'true') return

  const raw = Number(process.env.STATUS_RULES_RECONCILE_INTERVAL_MS)
  const intervalMs = Number.isFinite(raw) && raw >= MIN_INTERVAL_MS ? raw : DEFAULT_INTERVAL_MS

  let busy = false
  function tick() {
    if (busy) return
    busy = true
    Promise.all([
      import('../lib/mongoose'),
      import('../tenant/connection'),
      import('../services/campaignStatusRules.service')
    ])
      .then(async ([{ getRegistryConnection }, { getTenantConnectionByDbName }, svc]) => {
        const registry = await getRegistryConnection()
        // Another instance already ran this interval's pass.
        if (!(await acquireRunLock(registry, LOCK_ID, Math.floor(intervalMs * 0.8)))) return
        const rows = await registry
          .collection('clients')
          .find({ allowTenantStatusCampaignRules: true, allowTenantLendingQbStatus: true })
          .project({ dbName: 1 })
          .toArray()
        for (const row of rows) {
          const dbName = typeof row.dbName === 'string' ? row.dbName.trim() : ''
          if (!dbName) continue
          try {
            const conn = await getTenantConnectionByDbName(dbName, { verifyWithPing: false })
            await svc.reconcileStatusRulesForConnection(conn)
          } catch (err) {
            console.error('[StatusRulesReconcile] tenant failed', { dbName, err })
          }
        }
      })
      .catch((e) => console.error('[StatusRulesReconcile] tick failed', e))
      .finally(() => {
        busy = false
      })
  }

  void import('../lib/mongoose')
    .then(({ getRegistryConnection }) => getRegistryConnection())
    .then(() => {
      setTimeout(tick, 40_000)
      setInterval(tick, intervalMs)
    })
    .catch((e) => console.error('[StatusRulesReconcile] startup failed', e))
})
