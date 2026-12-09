import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_OPENAI_EDIT_IMAGE_ARRAY_FIELD,
  AI_FLYER_OPENAI_EDIT_IMAGE_FIELD,
  aiFlyerOpenAiEditImageFieldName
} from '../aiFlyerOpenAiEditImages'

describe('aiFlyerOpenAiEditImageFieldName', () => {
  it('uses image for one file and image[] for multiple', () => {
    expect(aiFlyerOpenAiEditImageFieldName(1)).toBe(AI_FLYER_OPENAI_EDIT_IMAGE_FIELD)
    expect(aiFlyerOpenAiEditImageFieldName(2)).toBe(
      AI_FLYER_OPENAI_EDIT_IMAGE_ARRAY_FIELD
    )
    expect(aiFlyerOpenAiEditImageFieldName(8)).toBe(
      AI_FLYER_OPENAI_EDIT_IMAGE_ARRAY_FIELD
    )
  })
})
