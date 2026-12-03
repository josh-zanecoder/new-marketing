import { buildFlyerAeFontFaceCss } from '~~/shared/utils/flyerAeFontCss'

const FONT_FACE_STYLE_KEY = 'flyer-ae-font-faces'

/**
 * Registers `@font-face` rules for the bundled AE fonts (the same files the PDF embeds).
 * Browsers only download a face once text actually uses it.
 */
export function useFlyerAeFontFaces() {
  useHead({
    style: [{ key: FONT_FACE_STYLE_KEY, innerHTML: buildFlyerAeFontFaceCss() }]
  })
}
