import { describe, expect, it, vi } from 'vitest'

vi.mock('../generateOpenAiFlyerImage', () => ({
  generateOpenAiFlyerImage: vi.fn(async () => ({
    mime: 'image/png',
    base64: 'aaa',
    provider: 'openai',
    model: 'gpt-image-2.5-flare'
  }))
}))
vi.mock('../generateGeminiFlyerImage', () => ({
  generateGeminiFlyerImage: vi.fn(async () => ({
    mime: 'image/png',
    base64: 'bbb',
    provider: 'gemini',
    model: 'gemini-2.5-flash-image'
  }))
}))
vi.mock('../generateAnthropicFlyerImage', () => ({
  generateAnthropicFlyerImage: vi.fn(async () => ({
    mime: 'image/png',
    base64: 'ccc',
    provider: 'anthropic',
    model: 'claude-sonnet-5-5'
  }))
}))

import { generateAiFlyerImage } from '../generateAiFlyerImage'
import { generateOpenAiFlyerImage } from '../generateOpenAiFlyerImage'
import { generateGeminiFlyerImage } from '../generateGeminiFlyerImage'
import { generateAnthropicFlyerImage } from '../generateAnthropicFlyerImage'

describe('generateAiFlyerImage', () => {
  it('routes openai / anthropic / gemini to their generators', async () => {
    const base = { apiKey: 'k', prompt: 'p', referenceImages: [] as const }
    await expect(
      generateAiFlyerImage({ ...base, provider: 'openai' })
    ).resolves.toMatchObject({ provider: 'openai' })
    await expect(
      generateAiFlyerImage({ ...base, provider: 'gemini' })
    ).resolves.toMatchObject({ provider: 'gemini' })
    await expect(
      generateAiFlyerImage({ ...base, provider: 'anthropic' })
    ).resolves.toMatchObject({ provider: 'anthropic' })

    expect(generateOpenAiFlyerImage).toHaveBeenCalled()
    expect(generateGeminiFlyerImage).toHaveBeenCalled()
    expect(generateAnthropicFlyerImage).toHaveBeenCalled()
  })
})
