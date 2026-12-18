# AI Marketing Flyers (control plane)

Superadmin can allow a tenant to **create Marketing Flyers with AI**, pick a provider (**OpenAI**, **Anthropic**, or **Gemini**), choose an **allowlisted generation model**, store a provider API key **encrypted with GCP KMS**, and set **per-tenant brand guidelines** (**brand name**, logo, fonts, colors, compliance wording).

Brand values are **never hardcoded** in the app — each tenant stores its own guidelines. The brand **logo** is a first-class image asset (PNG/JPEG/GIF/WebP, ≤2MB): **upload** a file or paste a public **https image link**. On create/revise the server attaches it as the first reference image (URL logos are fetched server-side at generate time). **SVG** logo links are rasterized to PNG before OpenAI (and other providers that need a raster) so CDN SVG logos work.

## Tenant UI

When `allowTenantAiFlyers` is on (and the user has `marketing:flyers:add`), Marketing Flyers shows a **Create with AI** button next to **Add flyer**. It opens a focused prompt modal (`CreateAiFlyerModal.vue`): header with a plain-language format chip (“Portrait · social & print ready”; exact px in the tooltip) and provider chip, name + category row, large prompt field, and a drag-and-drop reference dropzone (PDF/image) plus **Choose from my flyers** (library picks; up to 5 references total). Open/close uses `ai-flyer-create-modal.css`. In a CRM iframe, the modal (and generate loader) posts `marketing:overlay` via `useMarketingEmbedOverlay` so the host hides **Back**/header. While generating, the create form hides and an animated overlay (`AiFlyerGenerateLoader.vue`) shows rotating status hints (form returns on error). On success, the new flyer **auto-opens** in the full-view preview lightbox.

Create also has a **Save as** choice: **Image** keeps the provider-generated image, while **PDF** stores the same generated design as a single-page, print-ready PDF.

### Reference flyers from the library

Next to **Browse files**, **Choose from my flyers** opens `AiFlyerLibraryReferencePicker.vue`: a searchable grid (name or category) of the tenant's own Marketing Flyers. Pick, then **Use selected**; picks show in the reference grid with a **From library** badge (`AiFlyerReferenceAttachmentGrid.vue`). Works in create and revise (the flyer being revised is excluded).

- **All supported flyer formats** — PDF, PNG, JPEG, GIF, and WebP (`isAiFlyerLibraryReferenceMime`). PDFs are shown as document tiles; image flyers retain their preview.
- **Shared cap** — uploads + library picks ≤ `AI_FLYER_CREATE_REFERENCES_MAX` (5), enforced in the picker and on the server.
- **Ids only on the wire** — the body adds `referenceFlyerIds: string[]`; the server resolves each against the **current tenant DB** and the same visibility as the library list (active, not soft-deleted, approver pending filter). Unknown / hidden ids → **404**; unsupported format → **400**.
- **Server flow** — `resolveAiFlyerRequestReferences.ts` (cap + merge) → `parseAiFlyerUploadReferences.ts` (uploaded data URLs) + `resolveAiFlyerLibraryReferences.ts`. Library images are loaded from tenant storage for the provider; PDFs are retained as named document references, matching direct PDF attachments. Library picks are sent before uploads.

| Concern | File |
| --- | --- |
| Copy / body key | `shared/constants/aiFlyerLibraryReference.ts` |
| Options + search | `app/utils/aiFlyerLibraryReferenceOptions.ts` |
| Picker state (draft → confirm) | `app/composables/useAiFlyerLibraryReferences.ts` |

Tests: `shared/utils/__tests__/isAiFlyerLibraryReferenceMime.test.ts`, `shared/constants/__tests__/aiFlyerLibraryReference.test.ts`, `app/utils/__tests__/aiFlyerLibraryReferenceOptions.test.ts`, `app/composables/__tests__/useAiFlyerLibraryReferences.test.ts`, `server/utils/aiFlyer/__tests__/resolveAiFlyerLibraryReferences.test.ts`, `server/utils/aiFlyer/__tests__/resolveAiFlyerRequestReferences.test.ts`, `shared/aiFlyerLibraryReference.wiring.test.ts`.

### Revise with AI

AI-created image flyers (`source: 'ai'`) can be revised in place. From the preview lightbox, **Revise with AI** opens the same modal in revise mode: current flyer thumbnail, revision notes prompt, optional extra references. `POST /api/v1/tenant/flyers/:id/ai-revise` loads the existing GCS image as the base reference, regenerates with brand guidelines, replaces the stored file, and keeps the same flyer id. Upload-only flyers and PDFs are not revisable this way. Admin tenant proxy blocks `ai-revise` the same as `ai-create`.

**Standard format:** `1080×1350` px (portrait **4:5**) — `shared/constants/aiFlyerFormat.ts`. Injected into every generate prompt. User-facing copy (modal chip, loader hints) avoids pixel jargon. OpenAI API uses `1088×1360` (same 4:5; edges must be multiples of 16). Gemini uses `aspectRatio: 4:5`. Anthropic SVG is authored and rasterized at 1080×1350.

`POST /api/v1/tenant/flyers/ai-create` generates with the tenant’s configured provider **and model**:

| Provider | How image is produced |
| --- | --- |
| OpenAI | Images API (`{aiFlyerOpenAiBaseUrl}/images/generations` or `/edits`) — model from admin picker; size `1088x1360`; multiple refs use multipart `image[]` |
| Gemini | `generateContent` with `responseModalities: IMAGE` + `aspectRatio: 4:5` |
| Anthropic | No native image API — Claude Messages designs SVG at 1080×1350, rasterized to PNG via `@resvg/resvg-js` |

Brand guidelines are injected via `buildAiFlyerGeneratePrompt` / `buildAiFlyerBrandPromptSection`. The PNG is uploaded to GCS and saved in the flyers library.

Optional **approval before print** (AI create/revise only): see [AI flyer approval](./ai-flyer-approval.md).

## Selectable models (from provider docs)

Allowlists live in `shared/constants/aiFlyerGenerateModels.ts`. Unknown / wrong-provider ids fall back to that provider’s default.

| Provider | Default | Docs source |
| --- | --- | --- |
| OpenAI | `gpt-image-2.6-flare` | [Image generation](https://developers.openai.com/api/docs/guides/image-generation) — also `gpt-image-2.6-sunburst`, `gpt-image-2.5-*`, `gpt-image-2`, `chatgpt-image-latest` |
| Gemini | `gemini-3.1-flash-image` | Google Cloud Gemini image-generation — also `gemini-3.1-flash-lite-image`, `gemini-3-pro-image`, `gemini-2.5-flash-image`, `gemini-nano-banana-2.1` |
| Anthropic | `claude-sonnet-5-5` | [Models overview](https://platform.claude.com/docs/en/models/overview) — Messages API ids (SVG path); also Sonnet/Opus/Haiku 5.x and legacy 4.6 |

Admin model picker shows pill badges (**Cheap** emerald / **Expensive** amber). Map + badge classes: `shared/constants/aiFlyerModelCostTier.ts`; UI: `AiFlyerModelCostBadge.vue`.

## Registry fields (`clients`)

| Field | Purpose |
| --- | --- |
| `allowTenantAiFlyers` | Feature flag (Permissions → Marketing Flyers) |
| `aiFlyerProvider` | `openai` \| `anthropic` \| `gemini` |
| `aiFlyerModel` | Allowlisted model id for the provider (default if missing) |
| `aiFlyerOpenAiBaseUrl` | OpenAI only. API base URL; missing → `https://api.openai.com/v1`. Set `https://us.api.openai.com/v1` (or `eu.`) when the key belongs to a **data-residency** project — those keys are rejected on the global host |
| `aiFlyerApiKeyCiphertext` | KMS/local envelope (`__NMAIFLYER1__:…`) — never returned to clients |
| `aiFlyerApiKeyPrefix` | Masked prefix for admin display only |
| `aiFlyerBrandGuidelines` | `{ brandName?, logo?, fonts, colors.primary, colors.secondary, colorNotes, complianceWording }` (per-tenant; no hardcoded brand) |

Admin list/detail rows expose flags, provider, model, key configured/prefix, brand guidelines object, and `aiFlyerBrandGuidelinesConfigured`.

## Admin APIs

| Method | Path | Body |
| --- | --- | --- |
| `PATCH` | `/api/v1/admin/tenants/db/:dbName/allow-tenant-ai-flyers` | `{ allowTenantAiFlyers: boolean }` |
| `PATCH` | `/api/v1/admin/tenants/db/:dbName/ai-flyer-config` | `{ aiFlyerProvider?, aiFlyerModel?, aiFlyerOpenAiBaseUrl?, aiFlyerApiKey?, clearAiFlyerApiKey?, aiFlyerBrandGuidelines? }` |

## Security (not public)

AI flyer routes are **not** on the auth middleware public allowlist. Unauthenticated callers get `401`.

| Surface | Protection |
| --- | --- |
| Admin config / allow | Firebase **admin** role only (`isAdminAuthContext`) |
| Tenant `POST …/flyers/ai-create` | Tenant session or API key → Marketing Flyers flag → AI flyers flag → `marketing:flyers:add` when permissions are present |
| Tenant `POST …/flyers/:id/ai-revise` | Same gates as create + flyer must be `source: ai` image; updates the same document in place |
| Secrets | Provider keys stored as KMS/local envelope; responses expose masked prefix only — never ciphertext or plaintext |
| Provider / model | Allowlisted server-side; client cannot pick an arbitrary model or bring its own key |
| Body / refs | `Content-Length` cap; prompt max 2000 chars; ≤5 refs; ≤4MB each; sanitized file names |
| Rate limit | Soft per-tenant generate limit (10 / 10 min in-process); use CDN/proxy for edge DoS |
| Errors | Upstream provider messages sanitized for clients (logged server-side only) |
| Admin proxy | `POST …/flyers/ai-create` and `POST …/flyers/:id/ai-revise` blocked for superadmin tenant proxy (cannot burn tenant provider quota via proxy) |

Limits live in `shared/constants/aiFlyerCreateSecurity.ts`.

## Admin UI

- **Permissions** tab: toggle **Create flyers with AI** (`flyers:ai-create`); when enabled, a **Configure provider & brand** button opens the **AI Flyers** tab
- **AI Flyers** tab (`?tab=aiFlyers`): **AI flyer provider & brand** panel (provider, **model**, API key, **brand name**, logo, fonts, hex colors, notes, compliance)
- Tenant **Create with AI**: attach sample/reference flyers in the prompt (upload), not Mongo IDs
- **Overview** tab: status summary (on/off, provider, model, key, brand guidelines)

## Brand guidelines (dynamic)

| Field | Example input style |
| --- | --- |
| Brand name | Company / brand title (also accepts stored aliases `companyName` / `title`); injected into AI prompts |
| Logo | PNG/JPEG/GIF/WebP upload (≤2MB) **or** public https image URL; attached on every AI create/revise |
| Compliance footer | Same image rules as logo; shown in brand settings when **Fixed AI flyer logo and footer** (`allowTenantAiFlyerComplianceAssets`) is on. With that flag on, logo + footer are required, are **not** sent to the AI, and are stamped pixel-exact after generate/revise (`stampAiFlyerComplianceAssets`): logo top-left by default (the prompt can move it, e.g. "logo on the right", "logo in the middle", "logo at the bottom"; parsed by `parseAiFlyerLogoPositionFromPrompt`, saved on the flyer as `aiLogoPosition`, kept on revise unless the revise prompt moves it, and the old stamped logo is covered before the AI sees the current flyer), footer full-width at the bottom. Both blend into the flyer: the card/band color is sampled from the flyer around each zone (soft edges, faded footer top), and a solid upload background (e.g. white) is removed by an edge flood-fill so enclosed areas stay intact. If removing it would hurt legibility (e.g. white-background logo on a dark flyer), the upload keeps its own background as the card color (`shared/utils/aiFlyerStampBlend.ts`). The prompt reserves both zones as plain light backgrounds and forbids AI-drawn logos, NMLS, licenses, and disclaimers. Output is PNG (or PDF wrapping the stamped PNG) |
| Fonts | One row per font + **Add more fonts** (max **30**, counter shown). Each row is a searchable dropdown that opens **directly under the input** (`AiFlyerBrandFontCombobox.vue` + `useAiFlyerBrandFontCombobox.ts`): groups **Microsoft Office & system** (Word fonts like Calibri, Aptos, Century Gothic + macOS fonts — `officeSystemFonts.ts`) then **every Google Fonts family** by category (~1,900 — `googleFontFamilies.json`). Type to filter (prefix matches first, max 150 shown — `filterAiFlyerBrandFontGroups.ts`), arrow keys + Enter to pick, or type any other font name and press Enter. Fonts used in other rows are hidden; names render in their own font when installed |
| Primary / secondary colors | One row per color + **Add more … colors**. Each row has a **color swatch** (native picker) synced with the hex text input — pick a color or type the hex (`#RGB` / `#RRGGBB`); picks are saved uppercase (`toAiFlyerBrandColorInputValue.ts`). On create/revise the colors become a strict **BRAND COLOR PALETTE** block near the top of the prompt (`buildAiFlyerColorPalettePrompt.ts`): each hex gets a plain name (e.g. `#FBB040 (golden orange)`), primary = headlines/buttons/banners/icons/accents, secondary = backgrounds/panels/body text, hue families far from the palette are forbidden (e.g. blue for a red + orange brand), reference images are used for layout only, and a final color check follows the user request. Applies to every tenant with colors set |
| Color notes | Free text |
| Compliance wording | Required disclaimer text |

Sample / reference flyers: tenants **upload attachments** in Create with AI (not admin IDs).

Empty guidelines → field unset. Invalid hex colors are dropped on parse. Prompt helper: `shared/utils/buildAiFlyerBrandPromptSection.ts`.

## Tenant brand override (settings icon in Create with AI)

Tenants can edit **their own brand guidelines** (brand name, logo, fonts, colors, color notes, compliance wording) without superadmin help. **Provider, model, and OpenAI API key stay superadmin-only** — tenant endpoints never read, return, or write them.

| Gate | Where |
| --- | --- |
| Superadmin flag | `clients.allowTenantAiFlyerBrandOverride` — **Tenant permissions → "Tenant can edit AI flyer brand"** (`flyers:ai-brand-override`, PATCH `/api/v1/admin/tenants/db/:dbName/allow-tenant-ai-flyer-brand-override`). Default `false` |
| Fixed logo / footer | `clients.allowTenantAiFlyerComplianceAssets` — **Tenant permissions → "Fixed AI flyer logo and footer"** (`flyers:ai-compliance-assets`, PATCH `/api/v1/admin/tenants/db/:dbName/allow-tenant-ai-flyer-compliance-assets`). Default `false` |
| AI flyers on | `allowTenantAiFlyers` must also be `true` |
| Role permission | `marketing:flyers:ai-config` from the CRM handoff (mortdash-crm role, or retail `marketing-flyers:ai-config` mapped on handoff). No permission snapshot (direct tenant login) → allowed |

UI: a **Settings (gear) icon** in the **Create with AI** header (next to close) + a "You can override your brand name, logo, fonts, colors and compliance wording." link on the left of the modal footer (beside Cancel / Generate) (`CreateAiFlyerModal.vue`, `canConfigureBrand`). Opens `AiFlyerBrandSettingsModal.vue` (1:1 `AiFlyerBrandSettingsSkeleton.vue` on first load; hides CRM Back/header via `MARKETING_EMBED_OVERLAY_AI_FLYER_BRAND_SETTINGS`). Logic: `useTenantAiFlyerBrandSettings.ts` → `useAiFlyerBrandApi.ts`.

The brand form is shared with the superadmin AI Flyers tab: `useAiFlyerBrandGuidelinesForm.ts` + `AiFlyerBrandGuidelinesFields.vue`.

| Endpoint | Behavior |
| --- | --- |
| `GET /api/v1/tenant/flyers/ai-brand` | `{ ok, aiFlyerBrandGuidelines }` |
| `PATCH /api/v1/tenant/flyers/ai-brand` | Body `{ aiFlyerBrandGuidelines }` only; `$set` / `$unset` of `aiFlyerBrandGuidelines` (`saveTenantAiFlyerBrandGuidelines.ts`). Other keys ignored |

Both use `requireTenantAiFlyerBrandOverride` (AI flyers on → brand override flag → `marketing:flyers:ai-config`); 403 otherwise.

## KMS / encryption

Envelope-encrypts a random DEK with GCP KMS (or AES-GCM with `AI_FLYER_MASTER_KEY_HEX` when KMS is disabled).

### Env

| Variable | Purpose |
| --- | --- |
| `GCP_KMS_AI_FLYER_CRYPTO_KEY_RESOURCE` | Full CryptoKey resource (preferred) |
| `GCP_PROJECT_ID` / `GCS_PROJECT_ID` | Project when composing resource |
| `GCP_KMS_LOCATION` | Default `us-west1` |
| `GCP_KMS_AI_FLYER_KEY_RING` | Default `new-marketing-kms` |
| `GCP_KMS_AI_FLYER_KEY_NAME` | Default `ai-flyer-secrets` |
| `ENABLE_AI_FLYER_CONFIG_KMS` | Set `false` to force local master key only |
| `AI_FLYER_MASTER_KEY_HEX` | 64-hex local/dev key (32 bytes) |

Credentials reuse the existing GCS/GCP service account (`GCS_CLIENT_EMAIL` + `GCS_PRIVATE_KEY` / `GCS_PRIVATE_KEY_BASE64`, or ADC).

### One-time GCP setup

Created in project **`crm-convere`** (same as `GCS_PROJECT_ID`):

| Resource | Value |
| --- | --- |
| Key ring | `new-marketing-kms` (`us-west1`) |
| Crypto key | `ai-flyer-secrets` |
| Full resource | `projects/crm-convere/locations/us-west1/keyRings/new-marketing-kms/cryptoKeys/ai-flyer-secrets` |
| IAM | `401745812644-compute@developer.gserviceaccount.com` → `roles/cloudkms.cryptoKeyEncrypterDecrypter` |

Local `.env` / `.env.production` include `GCP_KMS_AI_FLYER_*`. Mirror the same vars on Cloud Run.

## Server helper

`server/utils/aiFlyer/resolveTenantAiFlyerApiKey.ts` decrypts the key when `allowTenantAiFlyers` is on and ciphertext is present, and resolves `model` via `parseAiFlyerModel`. Use only on server generate paths — never send plaintext to the browser.

## Tenant `/me`

Exposes `allowTenantAiFlyers`, `allowTenantAiFlyerBrandOverride`, `allowTenantAiFlyerComplianceAssets`, `aiFlyerProvider`, `aiFlyerApiKeyConfigured` (no secret, no need to ship full brand text to every page load until generate UI needs it).

## Tests

```bash
npm run test -- \
  shared/allowTenantAiFlyers.test.ts \
  shared/constants/__tests__/aiFlyerProvider.test.ts \
  shared/constants/__tests__/aiFlyerGenerateModels.test.ts \
  shared/constants/__tests__/aiFlyerModelCostTier.test.ts \
  shared/constants/__tests__/aiFlyerFormat.test.ts \
  shared/constants/__tests__/aiFlyerGenerateLoaderCopy.test.ts \
  shared/constants/__tests__/aiFlyerCreateCopy.test.ts \
  shared/constants/__tests__/aiFlyerCreateModalMotion.test.ts \
  shared/constants/__tests__/aiFlyerReviseCopy.test.ts \
  shared/constants/__tests__/flyerSource.test.ts \
  shared/constants/__tests__/marketingEmbedOverlaySources.test.ts \
  shared/constants/__tests__/aiFlyerBrandGuidelines.test.ts \
  shared/constants/__tests__/adminTenantAiFlyersTab.test.ts \
  shared/utils/__tests__/canReviseAiFlyer.test.ts \
  shared/utils/__tests__/validateAiFlyerCreateInput.test.ts \
  shared/utils/__tests__/parseAiFlyerBrandGuidelines.test.ts \
  shared/utils/__tests__/parseAiFlyerBrandLogo.test.ts \
  shared/utils/__tests__/isAllowedAiFlyerBrandLogoHttpUrl.test.ts \
  shared/constants/__tests__/aiFlyerReferenceMime.test.ts \
  shared/constants/__tests__/aiFlyerOpenAiEditImages.test.ts \
  server/utils/aiFlyer/__tests__/normalizeAiFlyerOpenAiReferenceImages.test.ts \
  shared/utils/__tests__/validateAiFlyerBrandLogoFile.test.ts \
  shared/utils/__tests__/aiFlyerBrandListFields.test.ts \
  shared/utils/__tests__/buildAiFlyerBrandPromptSection.test.ts \
  shared/utils/__tests__/buildAiFlyerRevisePrompt.test.ts \
  server/utils/aiFlyer/__tests__/resolveAiFlyerBrandLogoReference.test.ts \
  shared/utils/__tests__/validateAiFlyerReferenceFiles.test.ts \
  shared/utils/__tests__/buildAiFlyerGeneratePrompt.test.ts \
  server/utils/aiFlyer/__tests__/generateAiFlyerImage.test.ts \
  shared/tenantFeaturePermissions.test.ts \
  shared/tenantMarketingFlyers.wiring.test.ts \
  server/utils/aiFlyer/__tests__/aiFlyerSecretCipher.test.ts \
  server/utils/aiFlyer/__tests__/resolveAiFlyerKmsKeyResourceName.test.ts \
  server/utils/aiFlyer/__tests__/maskAiFlyerApiKeyPrefix.test.ts \
  server/utils/aiFlyer/__tests__/parseRegistryAiFlyerConfig.test.ts \
  server/utils/aiFlyer/__tests__/resolveTenantAiFlyerApiKey.test.ts \
  server/utils/aiFlyer/__tests__/assertAiFlyerCreateContentLength.test.ts \
  server/utils/aiFlyer/__tests__/consumeAiFlyerCreateRateLimit.test.ts \
  server/utils/aiFlyer/__tests__/parseAiFlyerReferenceDataUrl.test.ts \
  server/utils/aiFlyer/__tests__/sanitizeAiFlyerProviderError.test.ts \
  server/utils/aiFlyer/__tests__/isAiFlyerProviderSafetyRejection.test.ts \
  server/utils/aiFlyer/__tests__/resolveAiFlyerLibraryReferences.test.ts \
  server/utils/aiFlyer/__tests__/resolveAiFlyerRequestReferences.test.ts \
  app/utils/__tests__/aiFlyerLibraryReferenceOptions.test.ts \
  app/composables/__tests__/useAiFlyerLibraryReferences.test.ts \
  shared/aiFlyerLibraryReference.wiring.test.ts \
  server/utils/aiFlyer/__tests__/sanitizeAiFlyerReferenceFileName.test.ts \
  server/utils/admin/__tests__/adminTenantProxyRestrictions.test.ts \
  shared/__tests__/allowTenantAiFlyerBrandOverride.test.ts \
  shared/__tests__/allowTenantAiFlyerComplianceAssets.test.ts \
  shared/constants/__tests__/aiFlyerBrandOverrideCopy.test.ts \
  shared/constants/__tests__/marketingFlyersPermissions.test.ts \
  shared/utils/__tests__/marketingFlyersAccess.test.ts \
  server/utils/aiFlyer/__tests__/saveTenantAiFlyerBrandGuidelines.test.ts \
  server/utils/aiFlyer/__tests__/tenantAiFlyerBrandOverride.wiring.test.ts \
  app/composables/__tests__/useTenantAiFlyerBrandSettings.test.ts
```

### Provider errors and safety rejections

Provider failures never forward upstream text (it can carry request ids or URLs). `sanitizeAiFlyerProviderError.ts` maps them to two client messages:

| Case | Status | Message |
| --- | --- | --- |
| Content-safety rejection (OpenAI "rejected by the safety system" / `moderation_blocked`; Gemini `blockReason` or `finishReason=SAFETY` / `IMAGE_SAFETY` / …) | **422** | `AI_FLYER_PROVIDER_SAFETY_MESSAGE` — rephrase prompt or remove reference images |
| Anything else | **502** | `AI_FLYER_CREATE_PROVIDER_FAILED_MESSAGE` |

Detection: `isAiFlyerProviderSafetyRejection.ts` with markers in `shared/constants/aiFlyerProviderSafety.ts`. The full upstream message (including OpenAI's request id) stays in the `[aiFlyerGenerate]` / `[aiFlyerRevise]` server log for support.

### Regenerating the Google Fonts list

`shared/constants/googleFontFamilies.json` (family names grouped by category) is generated from the `google-font-metadata` **dev** dependency so the app does not ship the 57MB package:

```bash
npm run fonts:google:generate
```

Font picker tests: `shared/constants/__tests__/aiFlyerBrandFontSuggestions.test.ts`, `shared/constants/__tests__/aiFlyerBrandFontPickerCopy.test.ts`, `shared/utils/__tests__/filterAiFlyerBrandFontGroups.test.ts`, `shared/utils/__tests__/toAiFlyerBrandColorInputValue.test.ts`, `app/composables/admin/__tests__/useAiFlyerBrandFontCombobox.test.ts`.

## OpenAI API base URL (data residency)

Superadmin → tenant → **AI Flyers** shows an **API endpoint** row when the provider is **OpenAI**: a **region dropdown** plus the **typed URL** field (prefilled with `https://api.openai.com/v1`). Picking a region fills the URL; typing a URL selects the matching region, or **Custom URL…** when none matches (`useAiFlyerOpenAiEndpointPicker.ts`, `AiFlyerOpenAiEndpointField.vue`). Regions come from OpenAI's [data residency guide](https://developers.openai.com/api/docs/guides/data-residency) (`shared/constants/aiFlyerOpenAiEndpointPresets.ts`):

| Region | Host | Regional processing |
| --- | --- | --- |
| Global | `api.openai.com` | — |
| United States | `us.api.openai.com` | Yes |
| Europe (EEA + Switzerland) | `eu.api.openai.com` | Yes |
| Australia | `au.api.openai.com` | Yes |
| Japan | `jp.api.openai.com` | Yes |
| India | `in.api.openai.com` | Yes |
| United Arab Emirates | `ae.api.openai.com` | Yes (contact OpenAI sales) |
| Canada / Singapore / South Korea / United Kingdom | `ca.` / `sg.` / `kr.` / `gb.api.openai.com` | Storage only (amber note in the UI) |
 Projects created with data residency (e.g. *US [Storage & Processing]*) must call their regional host, so set `https://us.api.openai.com/v1` for those keys. Create and Revise both use it (`resolveTenantAiFlyerApiKey` → `generateAiFlyerImage` → `generateOpenAiFlyerImage`).

The stored API key is sent to this URL, so the server only accepts **https** URLs on **openai.com** or a subdomain (no credentials, query or hash); anything else is a 400 (`aiFlyerOpenAiBaseUrlUpdate`). Saving blank or the default clears the field. Superadmin-only — tenant brand override cannot change it.

| Concern | File |
| --- | --- |
| Default, validation, URL builder | `shared/constants/aiFlyerOpenAiBaseUrl.ts` |
| PATCH validation | `server/utils/aiFlyer/aiFlyerOpenAiBaseUrlUpdate.ts` |
| Admin field helpers | `app/utils/aiFlyerOpenAiBaseUrlInput.ts` |
| Region presets | `shared/constants/aiFlyerOpenAiEndpointPresets.ts` |
| Region ↔ URL picker | `app/composables/admin/tenants/useAiFlyerOpenAiEndpointPicker.ts` + `app/components/admin/AiFlyerOpenAiEndpointField.vue` |

Tests: `shared/constants/__tests__/aiFlyerOpenAiBaseUrl.test.ts`, `server/utils/aiFlyer/__tests__/aiFlyerOpenAiBaseUrlUpdate.test.ts`, `app/utils/__tests__/aiFlyerOpenAiBaseUrlInput.test.ts`, `shared/constants/__tests__/aiFlyerOpenAiEndpointPresets.test.ts`, `app/composables/admin/tenants/__tests__/useAiFlyerOpenAiEndpointPicker.test.ts`, `parseRegistryAiFlyerConfig.test.ts`, `resolveTenantAiFlyerApiKey.test.ts`.
