import { createError } from 'h3'
import { parseAllowTenantAiFlyerComplianceAssets } from '~~/shared/allowTenantAiFlyerComplianceAssets'
import {
  AI_FLYER_COMPLIANCE_ASSETS_FORMAT_MESSAGE,
  AI_FLYER_COMPLIANCE_ASSETS_MISSING_MESSAGE,
  AI_FLYER_COMPLIANCE_STAMP_FAILED_MESSAGE
} from '~~/shared/constants/aiFlyerComplianceAssetsCopy'
import {
  AI_FLYER_STANDARD_HEIGHT_PX,
  AI_FLYER_STANDARD_WIDTH_PX
} from '~~/shared/constants/aiFlyerFormat'
import type { AiFlyerLogoPosition } from '~~/shared/constants/aiFlyerLogoPosition'
import {
  aiFlyerComplianceReservedZones,
  buildAiFlyerComplianceStampLayout,
  type AiFlyerComplianceReservedZones
} from '~~/shared/utils/aiFlyerComplianceStampLayout'
import { hasAiFlyerComplianceFooterContent } from '~~/shared/utils/aiFlyerComplianceFooterRow'
import type { AiFlyerBrandGuidelines } from '~~/shared/utils/parseAiFlyerBrandGuidelines'
import { resolveAiFlyerLogoPosition } from '~~/shared/utils/parseAiFlyerLogoPositionFromPrompt'
import { ensureAiFlyerFooterFontFiles } from './aiFlyerFooterFont'
import type { AiFlyerGeneratedImage, AiFlyerReferenceImage } from './aiFlyerGenerateTypes'
import { resolveAiFlyerBrandLogoReferenceForGenerate } from './resolveAiFlyerBrandLogoReference'
import {
  coverAiFlyerStampedLogo,
  layoutAiFlyerComplianceStampFooterRow,
  prepareAiFlyerComplianceStampAssets,
  stampAiFlyerComplianceAssets,
  type AiFlyerComplianceStampAssets
} from './stampAiFlyerComplianceAssets'

export type AiFlyerComplianceStampPlan = {
  /** Brand images sent to the AI provider (empty when stamping). */
  brandAssetRefs: AiFlyerReferenceImage[]
  /** Zones the prompt tells the AI to leave empty; null when not stamping. */
  reservedZones: AiFlyerComplianceReservedZones | null
  /** Where the logo is stamped (save on the flyer); null when not stamping. */
  logoPosition: AiFlyerLogoPosition | null
  /** Revise: hide the previously stamped logo in the current flyer before the AI sees it. */
  prepareCurrentFlyerReference: (ref: AiFlyerReferenceImage) => AiFlyerReferenceImage
  /** Apply after the provider returns; identity when not stamping. */
  finalize: (generated: AiFlyerGeneratedImage) => AiFlyerGeneratedImage
}

/**
 * Flag off: attach the logo as an AI reference, unchanged from before the flag existed.
 * Flag on: require the logo and a footer (image, label, or NMLS), keep them away
 * from the AI, and stamp the exact logo and footer row onto the generated image. The logo goes where the prompt asks
 * (e.g. "logo on the right"), else where this flyer had it, else top-left.
 */
export async function resolveAiFlyerComplianceStampPlan(input: {
  guidelines: AiFlyerBrandGuidelines
  allowComplianceAssets: unknown
  prompt?: string
  previousLogoPosition?: AiFlyerLogoPosition | null
}): Promise<AiFlyerComplianceStampPlan> {
  if (!parseAllowTenantAiFlyerComplianceAssets(input.allowComplianceAssets)) {
    const logoRef = await resolveAiFlyerBrandLogoReferenceForGenerate(input.guidelines.logo)
    return {
      brandAssetRefs: logoRef ? [logoRef] : [],
      reservedZones: null,
      logoPosition: null,
      prepareCurrentFlyerReference: (ref) => ref,
      finalize: (generated) => generated
    }
  }

  const footer = input.guidelines.footer
  if (!input.guidelines.logo || !hasAiFlyerComplianceFooterContent(footer)) {
    throw createError({ statusCode: 400, message: AI_FLYER_COMPLIANCE_ASSETS_MISSING_MESSAGE })
  }
  const [logoRef, footerImageRef, fontFiles] = await Promise.all([
    resolveAiFlyerBrandLogoReferenceForGenerate(input.guidelines.logo),
    footer.image ? resolveAiFlyerBrandLogoReferenceForGenerate(footer.image) : null,
    ensureAiFlyerFooterFontFiles()
  ])
  if (!logoRef || (footer.image && !footerImageRef)) {
    throw createError({ statusCode: 400, message: AI_FLYER_COMPLIANCE_ASSETS_MISSING_MESSAGE })
  }
  const assets: AiFlyerComplianceStampAssets | null = prepareAiFlyerComplianceStampAssets({
    logo: logoRef,
    footer: { image: footerImageRef, label: footer.label, nmls: footer.nmls },
    fontFiles
  })
  if (!assets) {
    throw createError({ statusCode: 400, message: AI_FLYER_COMPLIANCE_ASSETS_FORMAT_MESSAGE })
  }

  const logoPosition = resolveAiFlyerLogoPosition(input.prompt ?? '', input.previousLogoPosition)
  const row = layoutAiFlyerComplianceStampFooterRow(assets, AI_FLYER_STANDARD_WIDTH_PX)
  const reservedZones = aiFlyerComplianceReservedZones(
    buildAiFlyerComplianceStampLayout({
      canvas: { width: AI_FLYER_STANDARD_WIDTH_PX, height: AI_FLYER_STANDARD_HEIGHT_PX },
      logo: assets.logo,
      footer: { width: row.width, height: row.height },
      logoPosition
    })
  )

  return {
    brandAssetRefs: [],
    reservedZones,
    logoPosition,
    prepareCurrentFlyerReference: (ref) => {
      const previous = input.previousLogoPosition
      if (!previous) return ref
      try {
        const covered = coverAiFlyerStampedLogo(ref, assets, previous)
        return {
          ...ref,
          mime: covered.mime,
          base64: covered.base64,
          dataUrl: `data:${covered.mime};base64,${covered.base64}`
        }
      } catch (error) {
        console.error('[aiFlyerComplianceStamp] cover previous logo failed', {
          error: error instanceof Error ? error.message : String(error)
        })
        return ref
      }
    },
    finalize: (generated) => {
      try {
        return stampAiFlyerComplianceAssets(generated, assets, { logoPosition }).image
      } catch (error) {
        console.error('[aiFlyerComplianceStamp] stamp failed', {
          mime: generated.mime,
          error: error instanceof Error ? error.message : String(error)
        })
        throw createError({ statusCode: 502, message: AI_FLYER_COMPLIANCE_STAMP_FAILED_MESSAGE })
      }
    }
  }
}
