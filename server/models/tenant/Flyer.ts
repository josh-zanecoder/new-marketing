import mongoose from 'mongoose'
import {
  FLYER_AE_ALIGNMENTS,
  FLYER_AE_ALIGN_LEFT,
  FLYER_AE_COLOR_DEFAULT,
  FLYER_AE_FIELDS,
  FLYER_AE_FONT_SIZE_DEFAULT
} from '~~/shared/constants/flyerAePlacement'
import { FLYER_AE_FONT_DEFAULT } from '~~/shared/constants/flyerAeFont'
import { AI_FLYER_LOGO_POSITIONS } from '~~/shared/constants/aiFlyerLogoPosition'
import {
  FLYER_AE_PRINT_SOURCE_SELF,
  FLYER_AE_PRINT_SOURCES
} from '~~/shared/constants/flyerAePrintSource'

/** AE contact field stamped onto the PDF at print time (fractions of the visual page). */
const flyerAePlacementSchema = new mongoose.Schema(
  {
    field: { type: String, enum: FLYER_AE_FIELDS, required: true },
    page: { type: Number, required: true, min: 0 },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    width: { type: Number, required: true },
    fontSize: { type: Number, default: FLYER_AE_FONT_SIZE_DEFAULT },
    color: { type: String, default: FLYER_AE_COLOR_DEFAULT },
    align: { type: String, enum: FLYER_AE_ALIGNMENTS, default: FLYER_AE_ALIGN_LEFT },
    bold: { type: Boolean, default: false },
    /** TipTap font label (normalized on save; legacy `sans`/`serif`/`mono` are mapped on read). */
    font: { type: String, default: FLYER_AE_FONT_DEFAULT }
  },
  { _id: false }
)

/** Whose info a version carries (`self` = whoever prints it; `ae`/`manual` keep values). */
const flyerAeSourceSchema = new mongoose.Schema(
  {
    source: { type: String, enum: FLYER_AE_PRINT_SOURCES, default: FLYER_AE_PRINT_SOURCE_SELF },
    aeEmail: { type: String, default: '', trim: true },
    values: {
      name: { type: String, default: '' },
      phone: { type: String, default: '' },
      email: { type: String, default: '' },
      nmls: { type: String, default: '' }
    }
  },
  { _id: false }
)

/** A saved edit of the AE info; the uploaded file (the Original) is never modified. */
const flyerAeRevisionSchema = new mongoose.Schema(
  {
    revision: { type: Number, required: true, min: 1 },
    placements: { type: [flyerAePlacementSchema], default: [] },
    source: { type: flyerAeSourceSchema, default: null },
    savedAt: { type: Date, default: null },
    savedByName: { type: String, default: '', trim: true },
    savedByEmail: { type: String, default: '', trim: true }
  },
  { _id: false }
)

export const flyerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmailTemplateCategory',
      default: null
    },
    imageUrl: { type: String, required: true, trim: true },
    objectPath: { type: String, required: true, trim: true },
    fileName: { type: String, default: '', trim: true },
    contentType: { type: String, default: '', trim: true },
    size: { type: Number, default: 0 },
    /** PDF only: placements of the version in use. Empty = Original (print as-is). */
    aePlacements: { type: [flyerAePlacementSchema], default: [] },
    /** Source of the version in use. null = whoever prints it. */
    aeSource: { type: flyerAeSourceSchema, default: null },
    /** Version history of AE edits, oldest first (capped). */
    aeRevisions: { type: [flyerAeRevisionSchema], default: [] },
    /** Version in use: 0 = Original. null = saved before version history (derived on read). */
    aeCurrentRevision: { type: Number, default: null },
    /** `upload` (default) or `ai` — AI flyers can be revised in place. */
    source: { type: String, enum: ['upload', 'ai'], default: 'upload', trim: true },
    /** Where the fixed brand logo was stamped (AI flyers with compliance assets). */
    aiLogoPosition: { type: String, enum: [...AI_FLYER_LOGO_POSITIONS, null], default: null },
    /** Soft-delete timestamp; null = active in the Custom Flyers library. */
    deletedAt: { type: Date, default: null },
    approvalStatus: {
      type: String,
      enum: ['pending_approval', 'approved', 'rejected'],
      required: false
    },
    approvalSubmittedAt: { type: Date, default: null },
    approvalReviewedAt: { type: Date, default: null },
    approvalReviewedBy: { type: String, default: '', trim: true },
    approvalRejectionReason: { type: String, default: '', trim: true },
    /** Approver notes (can be saved without reject / approve). */
    approvalNotes: { type: String, default: '', trim: true }
  },
  { timestamps: true, collection: 'flyers' }
)

flyerSchema.index({ categoryId: 1, createdAt: -1 })
flyerSchema.index({ createdAt: -1 })
flyerSchema.index({ deletedAt: 1 })
flyerSchema.index({ approvalStatus: 1, approvalSubmittedAt: -1 })

export type FlyerDoc = mongoose.InferSchemaType<typeof flyerSchema>
