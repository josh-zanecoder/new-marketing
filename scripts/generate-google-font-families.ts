/**
 * Regenerate `shared/constants/googleFontFamilies.json` from the `google-font-metadata` dev package.
 * Run: npm run fonts:google:generate
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

type GoogleFontMeta = { family: string; category: string }

const root = resolve(import.meta.dirname, '..')
const source = resolve(root, 'node_modules/google-font-metadata/data/google-fonts-v2.json')
const target = resolve(root, 'shared/constants/googleFontFamilies.json')

const metadata = JSON.parse(readFileSync(source, 'utf8')) as Record<string, GoogleFontMeta>

const byCategory: Record<string, string[]> = {}
for (const { family, category } of Object.values(metadata)) {
  if (!family || !category) continue
  ;(byCategory[category] ??= []).push(family)
}

const sorted = Object.fromEntries(
  Object.keys(byCategory)
    .sort()
    .map((category) => [
      category,
      [...new Set(byCategory[category])].sort((a, b) => a.localeCompare(b))
    ])
)

writeFileSync(target, `${JSON.stringify(sorted)}\n`)
const total = Object.values(sorted).reduce((sum, list) => sum + list.length, 0)
console.log('[generateGoogleFontFamilies] wrote', { target, total })
