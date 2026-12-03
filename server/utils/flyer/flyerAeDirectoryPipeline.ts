import type { PipelineStage } from 'mongoose'

/** Contacts that have a CRM account owner (the AE) synced on them. */
export const FLYER_AE_DIRECTORY_BASE_FILTER: Record<string, unknown> = {
  'metadata.ownerEmail': { $exists: true, $nin: [null, ''] }
}

/**
 * Distinct contact owners (one row per lowercased email) with their synced name / phone.
 * `scopeFilter` must already include the session's owner scope; `email` narrows to one AE.
 */
export function buildFlyerAeDirectoryPipeline(
  scopeFilter: Record<string, unknown>,
  options: { limit: number; email?: string }
): PipelineStage[] {
  return [
    { $match: scopeFilter },
    {
      $project: {
        email: {
          $toLower: { $trim: { input: { $toString: { $ifNull: ['$metadata.ownerEmail', ''] } } } }
        },
        firstName: '$metadata.ownerFirstName',
        lastName: '$metadata.ownerLastName',
        phone: '$metadata.ownerPhone'
      }
    },
    { $match: options.email ? { email: options.email } : { email: { $ne: '' } } },
    {
      // `$max` prefers a filled-in value over empty / missing ones across that AE's contacts.
      $group: {
        _id: '$email',
        firstName: { $max: '$firstName' },
        lastName: { $max: '$lastName' },
        phone: { $max: '$phone' }
      }
    },
    { $sort: { _id: 1 } },
    { $limit: options.limit }
  ]
}
