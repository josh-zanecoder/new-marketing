import { FLYER_AE_FONT_ASSET_DIR } from '~~/shared/constants/flyerAeFont'

/** Bytes of a bundled AE font (`server/assets/flyer-fonts/<file>`, shipped as a Nitro server asset). */
export async function loadFlyerAeFontFile(file: string): Promise<Uint8Array> {
  const raw = await useStorage('assets:server').getItemRaw<ArrayBuffer | Uint8Array>(
    `${FLYER_AE_FONT_ASSET_DIR}:${file}`
  )
  if (!raw) {
    console.error('[flyerAeFont] bundled font missing', { file })
    throw new Error(`Bundled flyer font missing: ${file}`)
  }
  return raw instanceof Uint8Array ? raw : new Uint8Array(raw)
}
