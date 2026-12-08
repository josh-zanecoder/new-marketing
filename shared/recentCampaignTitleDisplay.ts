/**
 * Recent campaigns list title classes — mobile wraps; desktop keeps single-line truncate.
 * Full name is also exposed via the native `title` attribute for hover/long-press.
 */
export const RECENT_CAMPAIGN_TITLE_CLASS =
  'break-words text-sm font-medium leading-snug text-slate-900 line-clamp-2 sm:line-clamp-none sm:truncate sm:text-[15px]'

export const RECENT_CAMPAIGN_ROW_CLASS =
  'flex items-start justify-between gap-3'

export const RECENT_CAMPAIGN_TITLE_WRAP_CLASS = 'min-w-0 flex-1'

export const RECENT_CAMPAIGN_STATUS_BADGE_CLASS =
  'inline-flex shrink-0 items-center self-start rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset sm:text-xs'

export function recentCampaignTitleAttr(name: string | null | undefined): string {
  const trimmed = String(name ?? '').trim()
  return trimmed || 'Untitled'
}
