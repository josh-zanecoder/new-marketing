import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_OPENAI_API_SIZE,
  AI_FLYER_STANDARD_ASPECT_RATIO,
  AI_FLYER_STANDARD_FORMAT_PROMPT_LINE,
  AI_FLYER_STANDARD_HEIGHT_PX,
  AI_FLYER_STANDARD_SIZE_LABEL,
  AI_FLYER_STANDARD_WIDTH_PX
} from '../aiFlyerFormat'

describe('aiFlyerFormat', () => {
  it('defines 1080x1350 portrait 4:5 as the product standard', () => {
    expect(AI_FLYER_STANDARD_WIDTH_PX).toBe(1080)
    expect(AI_FLYER_STANDARD_HEIGHT_PX).toBe(1350)
    expect(AI_FLYER_STANDARD_SIZE_LABEL).toBe('1080x1350')
    expect(AI_FLYER_STANDARD_ASPECT_RATIO).toBe('4:5')
    expect(AI_FLYER_STANDARD_WIDTH_PX / AI_FLYER_STANDARD_HEIGHT_PX).toBeCloseTo(0.8)
    expect(AI_FLYER_STANDARD_FORMAT_PROMPT_LINE).toContain('1080x1350')
  })

  it('uses an OpenAI-valid 4:5 size (multiples of 16)', () => {
    const [w, h] = AI_FLYER_OPENAI_API_SIZE.split('x').map(Number)
    expect(w % 16).toBe(0)
    expect(h % 16).toBe(0)
    expect(w / h).toBeCloseTo(0.8)
  })
})
