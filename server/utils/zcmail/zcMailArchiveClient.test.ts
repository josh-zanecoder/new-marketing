import { describe, expect, it, vi } from 'vitest'
import {
  normalizeZcMailArchiveListItem,
  unwrapZcMailArchiveDetailBody,
  listZcMailArchive
} from './zcMailArchiveClient'

describe('zcMailArchiveClient', () => {
  it('normalizes list items including object tags', () => {
    const item = normalizeZcMailArchiveListItem({
      id: 'arc-1',
      sesMessageId: 'ses-1',
      recipient: 'a@example.com',
      status: 'sent',
      createdAt: '2026-08-31T00:00:00.000Z',
      tags: { db: 'acme_db', campaign: 'abc' }
    })
    expect(item).toMatchObject({
      id: 'arc-1',
      sesMessageId: 'ses-1',
      tags: { db: 'acme_db', campaign: 'abc' }
    })
  })

  it('unwraps { item } detail envelopes', () => {
    const detail = unwrapZcMailArchiveDetailBody({
      item: {
        id: 'arc-1',
        sesMessageId: 'ses-1',
        recipient: 'a@example.com',
        status: 'sent',
        createdAt: '2026-08-31T00:00:00.000Z',
        events: [{ eventType: 'Open', eventTimestamp: '2026-08-31T00:01:00.000Z' }]
      }
    })
    expect(detail.id).toBe('arc-1')
    expect(detail.events).toHaveLength(1)
    expect(detail.events?.[0]?.eventType).toBe('Open')
  })

  it('keeps the clicked address on click events, wherever it is nested', () => {
    const detail = unwrapZcMailArchiveDetailBody({
      item: {
        id: 'arc-1',
        recipient: 'a@example.com',
        status: 'delivered',
        events: [
          { eventType: 'Click', eventTimestamp: '2026-08-31T00:01:00.000Z', link: 'https://example.com/a?md_cta=c1' },
          { eventType: 'Click', eventTimestamp: '2026-08-31T00:02:00.000Z', click: { link: 'https://example.com/b?md_cta=c2' } },
          { eventType: 'Click', eventTimestamp: '2026-08-31T00:03:00.000Z', url: 'https://example.com/c?md_cta=c3' },
          { eventType: 'Open', eventTimestamp: '2026-08-31T00:04:00.000Z' }
        ]
      }
    })
    expect(detail.events?.map((ev) => ev.link)).toEqual([
      'https://example.com/a?md_cta=c1',
      'https://example.com/b?md_cta=c2',
      'https://example.com/c?md_cta=c3',
      undefined
    ])
  })

  it('lists archive with tenant query and API key', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          total: 1,
          items: [
            {
              id: 'arc-1',
              recipient: 'a@example.com',
              status: 'sent',
              createdAt: '2026-08-31T00:00:00.000Z'
            }
          ]
        })
    })
    const result = await listZcMailArchive(
      {
        baseUrl: 'https://apizcmail.zanecoder.com/',
        apiKey: 'zcm_test',
        tenantName: 'crm-test2',
        q: '6a6cc9c694cfdfdb1fb29cab',
        campaign: '6a6cc9c694cfdfdb1fb29cab'
      },
      fetchImpl as unknown as typeof fetch
    )
    expect(result.items).toHaveLength(1)
    const url = String(fetchImpl.mock.calls[0]?.[0])
    expect(url).toContain('/v1/mail/archive?')
    expect(url).toContain('tenant=crm-test2')
    expect(url).toContain('q=6a6cc9c694cfdfdb1fb29cab')
    expect(url).toContain('campaign=6a6cc9c694cfdfdb1fb29cab')
    expect(url).toContain('tag=campaign%3A6a6cc9c694cfdfdb1fb29cab')
  })

  it('retries archive list on 429 then succeeds', async () => {
    vi.useFakeTimers()
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        text: async () => JSON.stringify({ error: 'rate limited' })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            total: 1,
            items: [
              {
                id: 'arc-1',
                recipient: 'a@example.com',
                status: 'sent',
                createdAt: '2026-08-31T00:00:00.000Z'
              }
            ]
          })
      })
    try {
      const pending = listZcMailArchive(
        {
          baseUrl: 'https://apizcmail.zanecoder.com/',
          apiKey: 'zcm_test',
          tenantName: 'crm-test2'
        },
        fetchImpl as unknown as typeof fetch
      )
      await vi.runAllTimersAsync()
      const result = await pending
      expect(result.items).toHaveLength(1)
      expect(fetchImpl).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('parses campaign tags from string arrays', () => {
    const item = normalizeZcMailArchiveListItem({
      id: 'arc-1',
      recipient: 'a@example.com',
      status: 'sent',
      createdAt: '2026-08-31T00:00:00.000Z',
      tags: ['db:acme_db', 'campaign:abc']
    })
    expect(item?.tags).toEqual({ db: 'acme_db', campaign: 'abc' })
  })
})
