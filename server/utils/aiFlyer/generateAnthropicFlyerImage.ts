import { Resvg } from '@resvg/resvg-js'
import {
  AI_FLYER_ANTHROPIC_MESSAGES_URL,
  AI_FLYER_ANTHROPIC_VERSION,
  defaultAiFlyerModelForProvider
} from '~~/shared/constants/aiFlyerGenerateModels'
import {
  AI_FLYER_STANDARD_HEIGHT_PX,
  AI_FLYER_STANDARD_SIZE_LABEL,
  AI_FLYER_STANDARD_WIDTH_PX
} from '~~/shared/constants/aiFlyerFormat'
import type {
  AiFlyerGeneratedImage,
  AiFlyerReferenceImage
} from './aiFlyerGenerateTypes'

type AnthropicContentBlock =
  | { type: 'text'; text: string }
  | {
      type: 'image'
      source: { type: 'base64'; media_type: string; data: string }
    }

type AnthropicMessagesResponse = {
  content?: Array<{ type?: string; text?: string }>
  error?: { message?: string }
}

function extractSvg(text: string): string | null {
  const raw = String(text || '')
  const fenced = /```(?:svg)?\s*([\s\S]*?)```/i.exec(raw)
  const candidate = (fenced?.[1] || raw).trim()
  const start = candidate.indexOf('<svg')
  const end = candidate.lastIndexOf('</svg>')
  if (start < 0 || end < 0 || end <= start) return null
  return candidate.slice(start, end + '</svg>'.length)
}

/**
 * Anthropic has no native image API. Claude designs a print SVG flyer (vision on refs),
 * then we rasterize to PNG with resvg.
 */
export async function generateAnthropicFlyerImage(input: {
  apiKey: string
  prompt: string
  referenceImages: AiFlyerReferenceImage[]
  model?: string
}): Promise<AiFlyerGeneratedImage> {
  const model = input.model?.trim() || defaultAiFlyerModelForProvider('anthropic')
  const content: AnthropicContentBlock[] = []
  for (const image of input.referenceImages.filter((r) => r.mime.startsWith('image/'))) {
    const mediaType =
      image.mime === 'image/png' ||
      image.mime === 'image/jpeg' ||
      image.mime === 'image/gif' ||
      image.mime === 'image/webp'
        ? image.mime
        : 'image/jpeg'
    content.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: mediaType,
        data: image.base64
      }
    })
  }
  content.push({
    type: 'text',
    text: [
      input.prompt,
      '',
      `Output a complete standalone SVG marketing flyer at exactly ${AI_FLYER_STANDARD_SIZE_LABEL} px (width="${AI_FLYER_STANDARD_WIDTH_PX}" height="${AI_FLYER_STANDARD_HEIGHT_PX}", viewBox="0 0 ${AI_FLYER_STANDARD_WIDTH_PX} ${AI_FLYER_STANDARD_HEIGHT_PX}").`,
      'Return ONLY the SVG markup (root <svg>...</svg>), no markdown explanation.',
      'Embed required compliance text as visible SVG text. Use only the brand fonts/colors from the prompt when listed.',
      'Do not reference external images except data URIs if needed.'
    ].join('\n')
  })

  const res = await fetch(AI_FLYER_ANTHROPIC_MESSAGES_URL, {
    method: 'POST',
    headers: {
      'x-api-key': input.apiKey,
      'anthropic-version': AI_FLYER_ANTHROPIC_VERSION,
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      model,
      max_tokens: 8192,
      messages: [{ role: 'user', content }]
    })
  })

  const json = (await res.json()) as AnthropicMessagesResponse
  if (!res.ok) {
    const message = json?.error?.message || `Anthropic HTTP ${res.status}`
    throw new Error(message)
  }

  const text = (json.content ?? [])
    .filter((block) => block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text || '')
    .join('\n')
  const svg = extractSvg(text)
  if (!svg) {
    throw new Error('Anthropic did not return SVG flyer markup')
  }

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: AI_FLYER_STANDARD_WIDTH_PX }
  })
  const png = resvg.render().asPng()
  return {
    mime: 'image/png',
    base64: Buffer.from(png).toString('base64'),
    provider: 'anthropic',
    model
  }
}
