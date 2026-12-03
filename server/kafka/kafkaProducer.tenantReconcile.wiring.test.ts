import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('marketing.sync.requested handler gate', () => {
  const source = readFileSync(resolve(__dirname, 'kafkaProducer.ts'), 'utf8')
  const handlerStart = source.indexOf('async function handleMarketingSyncRequested')
  const handler = source.slice(handlerStart)

  it('checks the sync type gate before any sync work or health writes', () => {
    const gate = handler.indexOf('shouldProcessSyncType(syncType, evt.dBname)')
    const firstWork = handler.indexOf('inboundSyncActiveCount += 1')
    const firstHealth = handler.indexOf('recordMarketingSyncProgress')
    expect(gate).toBeGreaterThan(-1)
    expect(gate).toBeLessThan(firstWork)
    expect(gate).toBeLessThan(firstHealth)
  })

  it('returns without processing when the gate says no', () => {
    const gateBlock = handler.slice(
      handler.indexOf('shouldProcessSyncType(syncType, evt.dBname)'),
      handler.indexOf('inboundSyncActiveCount += 1')
    )
    expect(gateBlock).toContain('return')
  })

  it('imports the gate from the recipient utils', () => {
    expect(source).toContain("from '../utils/recipient/tenantReconcileGate'")
  })
})
