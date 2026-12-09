import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { FLYER_AE_FONT_ASSET_DIR } from '~~/shared/constants/flyerAeFont'

const FONT_DIR = fileURLToPath(new URL(`../../../assets/${FLYER_AE_FONT_ASSET_DIR}/`, import.meta.url))

/** Test stand-in for the Nitro server-asset loader: reads the same bundled files from disk. */
export async function loadTestFlyerAeFont(file: string): Promise<Uint8Array> {
  return new Uint8Array(await readFile(`${FONT_DIR}${file}`))
}
