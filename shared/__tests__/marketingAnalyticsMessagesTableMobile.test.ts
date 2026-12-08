import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

describe('MarketingAnalyticsMessagesTable mobile layout', () => {
  const source = readFileSync(
    resolve(__dirname, '../../app/components/tenant/MarketingAnalyticsMessagesTable.vue'),
    'utf8'
  )

  it('stacks Event, Date, and Subject as cards on small screens', () => {
    expect(source).toContain('lg:hidden')
    expect(source).toContain('aria-label="Messages"')
    expect(source).toContain('break-words')
    expect(source).toContain('formatBrevoSmtpEventLabel')
    expect(source).toContain('formatBrevoSmtpEventTableDate')
  })

  it('keeps the desktop table behind lg and does not force a 40rem min-width on mobile', () => {
    expect(source).toContain('hidden min-w-0 overflow-x-auto')
    expect(source).toContain('lg:block')
    // Mobile path must not rely on the wide min-width table alone
    expect(source).toContain('divide-y divide-zinc-100 lg:hidden')
  })

  it('keeps pagination fully reachable on narrow viewports', () => {
    expect(source).toContain('flex-col gap-3')
    expect(source).toContain('sm:flex-row sm:items-center sm:justify-between')
    expect(source).toContain('Prev')
    expect(source).toContain('Next')
  })
})
