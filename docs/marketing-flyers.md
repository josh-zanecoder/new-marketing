# Marketing Flyers

Tenant tab for flyer images grouped by **Template categories** (same categories as Email templates). Visibility and mutations are controlled by **CRM superadmin role permissions**.

AI create (provider + KMS-encrypted API key + **Create with AI** button) is documented in [ai-flyers.md](./ai-flyers.md).

## CRM permissions

| Code | Purpose |
| --- | --- |
| `marketing:flyers:read` | Show the **Marketing Flyers** tab and list |
| `marketing:flyers:add` | Upload/add flyers |
| `marketing:flyers:edit` | Edit AE info on a flyer and view / edit / switch its revision history |
| `marketing:flyers:delete` | Delete flyers |
| `marketing:flyers:approve` | Approve/reject AI flyers when require-approval is on (see [AI flyer approval](./ai-flyer-approval.md)) |
| `marketing:flyers:share` | Email flyers to contacts when the tenant share flag is on |
| `marketing:flyers:ai-config` | Edit the tenant AI flyer **brand** settings (gear icon in Create with AI) when the brand override flag is on — never provider / model / API key (see [AI flyers](./ai-flyers.md#tenant-brand-override-settings-icon-in-create-with-ai)) |

`edit` gates the card / preview **AE info** (Add or Edit AE info) and **History** buttons, every history-row action (View, Print, Edit, Use this version), the AE directory used by the editor, and `GET …/print?revision=n` (`resolveFlyerPrintPermission`). Printing the version in use stays on `read`. Server enforcement is in `requireMarketingFlyersPermission`; FE flag is `canEditFlyers` (`resolveMarketingFlyersAccess`). Existing CRM roles do **not** get `edit` automatically: a superadmin must tick it in the role editor (see CRM `docs/marketing-flyers-permissions.md`).

Handoff JWT filtering includes these codes. Firebase / legacy sessions without a CRM permission snapshot keep full access.

### Superadmin tenant flag (Permissions → Marketing Flyers)

| Field | UI code | Purpose |
| --- | --- | --- |
| `allowTenantShareFlyers` | `flyers:share-contacts` | Enables **Share flyers with contacts** (email) for the tenant. Off by default. Users still need `marketing:flyers:share`. |
| `allowTenantAiFlyerBrandOverride` | `flyers:ai-brand-override` | Lets tenant users edit AI flyer brand guidelines from Create with AI. Off by default. Users still need `marketing:flyers:ai-config`. Provider / model / API key stay superadmin-only. |
| `allowTenantRetailFlyerContact` | `flyers:retail-lo-contact` | **Retail lender** (e.g. retail-origination): flyer contact info is for **Loan Officers** instead of AEs. Off by default (wholesale / AE). See *Wholesale (AE) vs Retail (LO)* below. `PATCH …/allow-tenant-retail-flyer-contact` `{ "allowTenantRetailFlyerContact": boolean }`. |

`PATCH /api/v1/admin/tenants/db/:dbName/allow-tenant-share-flyers` `{ "allowTenantShareFlyers": boolean }`.

### Seed / rollout (CRM backend)

No migration script. Permissions are seeded in `TenantRegistry` and rolled onto existing Admin/template roles via additive sync (`additiveRolloutPermissionCodes`). Superadmin assigns/adjusts them in the role matrix.

## Categories

Custom Flyers **does not** create its own categories. It reuses `email_template_categories` managed on **Template categories** (`/tenant/email-templates/categories`).

| Collection | Purpose |
| --- | --- |
| `email_template_categories` | Shared groups for templates + flyers |
| `flyers` | Flyer docs: `name`, `categoryId` → EmailTemplateCategory, `imageUrl`, `objectPath`, `deletedAt` |

Deleting a Template category clears `categoryId` on templates **and** flyers.

### Soft delete

Tenant `DELETE /api/v1/tenant/flyers/:id` is a **soft delete** (same pattern as email templates):

| Behavior | Detail |
| --- | --- |
| Persist | Sets `deletedAt` to now; does **not** `deleteOne` the Mongo doc |
| GCS | Hosted object under `custom-marketing/{tenant}/flyers/…` is **kept** |
| List / file | `GET` list and `GET …/file` only return docs with `deletedAt: null` |
| Idempotent | Deleting an already soft-deleted flyer returns `{ ok: true, alreadyDeleted: true }` |

### Superadmin restore

Admin → tenant detail → **Deleted flyers** tab (same pattern as Deleted templates):

| Action | Behavior |
| --- | --- |
| Recover | Clears `deletedAt` so the flyer returns to the tenant Custom Flyers library |
| Delete forever | Hard-deletes the Mongo doc and best-effort deletes the GCS object (soft-deleted only) |

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/v1/admin/tenants/:tenantId/flyers/deleted` | Soft-deleted list |
| `POST` | `/api/v1/admin/tenants/:tenantId/flyers/:id/recover` | Restore |
| `DELETE` | `/api/v1/admin/tenants/:tenantId/flyers/:id` | Delete forever |
| `GET` | `/api/v1/admin/tenants/:tenantId/flyers/:id/file` | Binary for trash PDF preview |

Files are stored in GCS under `custom-marketing/{tenant}/flyers/…` with `Content-Disposition: inline` so PDF/images open in-browser for print. File responses (`/file`, `/print`, admin `/file`) build `Content-Disposition` with `buildInlineContentDisposition` (ASCII fallback `filename` + UTF-8 `filename*`), so flyer names with em dashes, accents or quotes no longer crash with `Invalid character in header content` (test: `shared/utils/__tests__/buildInlineContentDisposition.test.ts`).

### Allowed uploads

| Type | MIME |
| --- | --- |
| Images | `image/png`, `image/jpeg`, `image/gif`, `image/webp` |
| PDF | `application/pdf` |

**Page header** (`FlyersPageHeaderActions.vue`, copy in `flyersPageHeaderCopy.ts`): utility actions on the left — Refresh, **Manage categories**, **Flyer approvals** (with an amber pending-count pill for approvers) — then a divider and the create actions on the right: **Create with AI** (soft accent) and **Add flyer** (solid primary). All buttons share one 40px height with leading icons. Below `xl` the header stacks (title, then a full-width action row with the utility group left and the create group right, no divider); at `xl` the actions sit on one line beside the title.

Max size **15MB**. Gallery cards show image thumbnails; PDFs render **page 1** via `pdfjs-dist` at 1400 px / JPEG 0.95 (`shared/constants/flyerPdfThumbnail.ts`), and the View / AE editor pages render as **lossless PNG** at up to 3000 px, max 4 px per PDF point (`flyerPdfPreview.ts`), so text stays crisp on high-DPI screens and when zooming (same-origin `GET /api/v1/tenant/flyers/:id/file`). Category chip on the thumbnail (click to filter); version badge top-right on PDF/PNG/JPEG flyers. Card footer: primary **Print**, then an always-visible secondary strip: **View** / **AE info** (Add or Edit AE info, needs `edit`) / **History** (when versions exist, needs `edit`) / **Share** / **Revise** / **Delete**. Up to 4 actions share one row; 5–6 wrap three per row (`app/utils/flyerCardActionBasisClass.ts`). Cards in the same row share one height (the optional AE source badge no longer makes neighbours shorter); Print and the action strip are pinned to the bottom. Thumbnail click also opens **View**. `fileName` stores the original upload name when provided.

**View** opens a full-viewport lightbox (`flyer-preview-lightbox.css`; respects `prefers-reduced-motion`): images as-is, or the stamped PDF when AE info is placed; PDFs rendered with `pdfjs-dist` pages — no browser PDF toolbar. The lightbox toolbar mirrors the card: **Print** / **Add|Edit AE info** / **Version history** / **Share** / **Revise with AI** / **Delete** (AE info and history close the lightbox and open the editor / history modal). Esc / **Close** dismisses it. In a CRM iframe, open also posts `marketing:overlay` so the host hides its **Back** header until close.

**Print** (primary button): PDFs open a Doc-Request-style **print preview modal** (`FlyerPrintPreviewModal`, state in `useFlyerPrintPreview.ts`) that embeds the PDF in an `<iframe>`, so the browser's viewer controls (page numbers, zoom, print) work in-page with a **Download** action in the header. Opening it **auto-prints** the PDF inside the viewer (triggered by the Print button on the card / history / preview); the viewer's own toolbar still offers manual print, zoom and pages. **PNG / JPEG** flyers (including AI flyers) open in the **same modal**: `GET …/print` always serves them as a one-page PDF (`buildFlyerPrintBinary`, stamped when AE info is placed), so they never open a new tab. An image pdf-lib cannot read (e.g. rotated JPEG) is served as-is. Other image types (GIF / WebP) still print via a blank HTML sheet in a new tab with `@page { margin: 0 }` — allow pop-ups if print does nothing. Tests: `app/composables/__tests__/useFlyerPrintPreview.test.ts`, `server/utils/flyer/__tests__/buildFlyerPrintBinary.test.ts`, `shared/utils/__tests__/flyerPrint.test.ts`. When AI approval is required, pending / rejected AI flyers cannot be printed (card, preview and history).

### HTTP API

| Method | Path | Permission |
| --- | --- | --- |
| `GET` | `/api/v1/tenant/flyers` | read |
| `GET` | `/api/v1/tenant/flyers/:id/file` | read (binary for PDF thumbnail / open) |
| `POST` | `/api/v1/tenant/flyers` (`name`, `dataUrl` for PDF/image, optional `categoryId`, `originalFileName`) | add |
| `DELETE` | `/api/v1/tenant/flyers/:id` | delete (soft: sets `deletedAt`) |
| `GET` | `/api/v1/tenant/email-template-categories` | used for assign/filter dropdowns |

### UI

| Piece | Path |
| --- | --- |
| Sidebar | `app/constants/marketingSidebarNav.ts` → `/tenant/flyers` |
| Page | `app/pages/tenant/flyers/index.vue` |
| Add modal | `app/components/tenant/AddFlyerModal.vue` + `FlyerPendingFileCard.vue` (preview/chips when file selected; submit disabled until name + file; category via `TenantFilterSelect` field variant, `min-w-0` grid so fields stay inset) |
| Category filter | Page toolbar uses `TenantFilterSelect` (field) beside Filter label |
| Upload loader | `app/components/tenant/FlyerUploadLoader.vue` + `app/assets/css/flyer-upload-loader.css` (animated stack + rotating friendly hints) |
| Empty state | `app/components/tenant/FlyerEmptyState.vue` |
| Flyer card | `app/components/tenant/FlyerCard.vue` — Print + secondary action strip (View/Share/Revise/Delete) |
| Preview lightbox | `app/components/tenant/FlyerPreviewModal.vue` — Print / Share / Revise / Delete toolbar + `FlyerPdfPreviewViewer.vue` + `useFlyerPreviewOverlay` + `flyer-preview-lightbox.css` |
| Lightbox motion | `shared/constants/flyerPreviewLightboxMotion.ts` |
| Overlay payload | `shared/utils/marketingOverlayMessage.ts` → `useMarketingEmbedOverlay` / `notifyParentMarketingOverlay` |
| Delete confirm | Reuses `ClientConfirmationModal` (danger) |
| PDF thumbnail | `app/components/tenant/FlyerPdfThumbnail.vue` + `pdfjs-dist` page-1 raster |
| Page logic | `app/composables/useMarketingFlyersPage.ts` |
| API client | `app/composables/useFlyerApi.ts` |
| Group helper | `shared/utils/groupFlyersByCategory.ts` (only categories with ≥1 flyer) |
| Share to contacts / recipient lists | Tenant `allowTenantShareFlyers` + CRM `marketing:flyers:share` + `POST /api/v1/tenant/flyers/:id/share` body `{ contactIds, recipientListIds }`. The Share modal is a fixed-height `max-w-3xl` panel (no height jump while contacts load; 1:1 `ShareFlyerRecipientRowsSkeleton.vue` instead of a spinner) that opens with the same backdrop fade + panel rise as Create with AI (`FLYER_SHARE_MODAL_TRANSITION` → `ai-flyer-create-modal.css`, reduced-motion aware). It has a **Contacts** / **Recipient lists** switch (`ShareFlyerRecipientModeTabs.vue`, modes in `shared/constants/flyerShareRecipientMode.ts`); both selections are kept and sent together (up to **25 contacts** + **5 lists**, footer shows both counts). Lists come from the same `GET /api/v1/tenant/recipient-list` call as contacts (owner-scoped; lists with 0 contacts are hidden; `useShareFlyerRecipientLists.ts` + `ShareFlyerRecipientListRows.vue`). Each list row has a chevron (**Show recipients**) that expands a **Recipients (N)** panel under it (initials avatar, name over email, divided rows), loaded 50 at a time from `GET /api/v1/tenant/recipient-list/:id` with **Load more** (`useShareFlyerListMembers.ts`, `ShareFlyerListMembers.vue`, 1:1 `ShareFlyerListMembersSkeleton.vue` on first load, **Try again** on error). Server: `resolveFlyerShareRecipientEmails` checks each list is visible to the session (`assertRecipientListVisible`), expands members (`resolveRecipientListEmails`, marketable contacts only), merges with picked contacts and dedupes by email; more than **200** unique recipients is rejected (`FLYER_SHARE_MAX_RECIPIENTS` — send a campaign instead). Tests: `server/utils/flyer/__tests__/resolveFlyerShareRecipientEmails.test.ts`, `app/composables/__tests__/useShareFlyerRecipientLists.test.ts`, `app/composables/__tests__/useShareFlyerListMembers.test.ts`, `shared/__tests__/flyerShareRecipientMode.test.ts`, `shared/constants/__tests__/flyerShareModalMotion.test.ts`, `shared/flyerShare.wiring.test.ts`. Emails the flyer via default campaign sender; subject is the flyer name with no prefix; body is only the flyer image (or PDF link) with no name text; the image is centered and capped at **600px** wide (`FLYER_SHARE_EMAIL_IMAGE_WIDTH_PX`) — without a cap, Gmail stretched the ~1088px AI image across the whole pane and Retina screens upscaled it, so it looked blurry; gated by AI approval when required) **Send feedback:** while sending, `FlyerShareSendingLoader.vue` covers the modal (flyer name + "3 contacts · 1 recipient list"); then `FlyerShareResultModal.vue` shows **Flyer sent** (success), **Flyer sent with some issues** (partial — lists up to 5 undelivered addresses) or **Flyer not sent** (server message, **Try again** resends with the selection still open underneath). Result content: `shared/utils/flyerShareResult.ts`; copy: `shared/constants/flyerShareFeedbackCopy.ts`; overlay source `flyer-share-result`. Test: `shared/utils/__tests__/flyerShareResult.test.ts`. |
| Admin trash | `useAdminDeletedFlyers.ts`, `TenantAdminDeletedFlyersPanel`, `TenantTabsDeletedFlyersTab` |

Deep-link filter: `/tenant/flyers?category=<id>` or `?category=uncategorized`. Empty categories are hidden from the gallery sections (filter dropdown still lists all Template categories). Admin trash: `/admin/tenants/:dbName?tab=deletedFlyers`.

## Wholesale (AE) vs Retail (LO)

Copy is written for wholesale lenders (Mortdash CRM, "AE"). When the superadmin flag `allowTenantRetailFlyerContact` is on, the same feature reads **LO** everywhere: card / preview buttons (**Add LO info**), editor title and palette (**LO name**), **A specific LO** source, the picker badge / empty / search copy, version history, badge guide, toasts and errors.

| Piece | Path |
| --- | --- |
| Audience constants | `shared/constants/flyerContactAudience.ts` |
| Flag → audience, `AE`→`LO` copy, offered fields | `shared/utils/flyerContactAudience.ts` |
| Shared state (`useState`) | `app/composables/useFlyerContactCopy.ts` (`contactCopy(text)`, `contactFields`, `isRetail`, `setRetailFlag`); synced from `/me` on `tenant/flyers/index.vue` and `approvals.vue` |
| Flag | registry `allowTenantRetailFlyerContact` → `tenant-me.ts` → `useDefaultCampaignSender` |

**NMLS #** is a fourth contact field (`FLYER_AE_FIELD_NMLS`). Retail tenants see it in the palette and the type-it-in form; wholesale tenants keep name / phone / email (`FLYER_AE_WHOLESALE_FIELDS`), and the server accepts NMLS for both so wholesale can opt in later. Values:

- **Whoever prints it**: handoff `nmls` claim → session `tenantNmls` → `auth.tenantUserNmls` → `resolveFlyerAeValuesFromAuth`.
- **A specific LO**: optional 4th slot of each handoff `aes` tuple (`FlyerAeDirectoryEntry.nmls`); also searchable in the picker.
- **Type it in**: typed value.

Every source prints as `NMLS #123456` (`shared/utils/formatFlyerNmls.ts`). Versions saved before NMLS existed read back with an empty NMLS (`normalizeStoredFlyerAeSource`), so they do not create a new version on an unchanged save. Each field is placed at most once, so `FLYER_AE_MAX_PLACEMENTS` is now 4.

## AE info on PDF and image flyers (edited versions)

PDF flyers and **PNG / JPEG image flyers** can carry **AE info placements**: where to print an **AE name**, **contact number** and **email**. The uploaded file is **never modified**. Each save in the editor creates a new **edited version** (layout + whose info); the stamped copy is built at print time.

| Piece | Detail |
| --- | --- |
| Whose info | Chosen **in the editor** per version (not at print): **Whoever prints it** (default), **A specific AE**, or **Type it in**. Print never asks. The name/number/email fields are **editable for every option**: switching to **Type it in** itself always starts with empty fields (`selectFlyerAePrintSource`), while editing a shown value on the other options starts from the values showing (your own, or the picked AE's) and saves as **Type it in** with exactly those values (`editFlyerAeSelectionValue`) — the directory/session values are never overwritten. Contact numbers always show and print in **US format `(123) 123-1234`** (`shared/utils/formatUsPhoneNumber.ts`, progressive while typing; **US numbers only — capped at 10 digits**, extra digits are dropped as you type, a leading `1` / `+1` is removed; also enforced server-side for typed values in `normalizeFlyerAePrintRequest`) |
| Missing values | A field with no value (e.g. no phone on file) is skipped; no placeholder is printed |
| Storage | `flyers.aePlacements[]` + `flyers.aeSource` = version in use; `aeRevisions[]` = history (max 50, oldest first); `aeCurrentRevision` (`0` = Original, `null` = legacy → derived). Placement: `field`, `page` (0-based), `x`/`y`/`width` (fractions, top-left origin), `fontSize` (pt), `color`, `align`, `bold`, `font` (TipTap label id; legacy `sans`/`serif`/`mono` normalized) |
| Editor | Gallery card **Edit AE info** (PDF, PNG, JPEG; `marketing:flyers:edit`) → `FlyerAeEditorModal`. Top of the side panel: **Whose info goes on this flyer?** (`FlyerAeSourcePanel`). The flyer shows the real values that will print (your own for "Whoever prints it"; sample text at 50% for empty fields). Drag chips onto pages, move, resize width, remove, style. **Save** is disabled until the source is complete (AE picked / one value typed). The editor fills almost the whole viewport, and inside the CRM/retail iframe it hides the host header + Back bar while open (`useFlyerAeEditorOverlay` → `useMarketingEmbedOverlay`, source `flyer-ae-editor`), same as the preview lightbox and Create with AI (the Share, Add flyer, Print preview, Version history and every confirmation modal such as Delete do the same via `useMarketingModalEmbedOverlay`, which scopes the source id per instance). **Cancel** / **Save** live in the top bar beside the close button (no footer), so the flyer canvas gets the full height; the "why Save is disabled" hint shows next to them and as the Save tooltip |
| Alignment guides | While dragging, a field snaps (within 6 px) to the **page center / middle** and to other fields' edges or centers on the same page. The selected field shows labeled lines: **pink dashed** = lined up with the page ("Page center" = centered left-to-right, "Page middle" = centered top-to-bottom), **blue** = "Lined up with <field>". Same-size fields in a row show one middle line. Hold **Alt** to place freely. Pure logic in `shared/utils/flyerAeAlignment.ts`; `useFlyerAeAlignment.ts` + `FlyerAeAlignmentGuides.vue` |
| View errors | The preview only keeps the newest load (no blank panel when the URL changes mid-render) and shows the server reason + **Try again** on failure (`readFlyerFileErrorMessage.ts`). A 502 "Could not download file from GCS." locally means expired Google credentials: run `gcloud auth application-default login`. The Original's `/file` response is browser-cached for 5 min, so it can keep working while edited views (`/print`, `no-store`) fail |
| Fonts | Same 40 labels as the custom marketing TipTap editor. Each maps to a bundled **OFL look-alike** (`server/assets/flyer-fonts/*.woff`, latin 400/700, `OFL.txt` + `NOTICE.txt`) so the editor preview (`@font-face` from `/flyer-fonts/:file`) matches the printed PDF |
| Stamping | `pdf-lib` + `@pdf-lib/fontkit` (`stampFlyerAeOnPdf.ts`): subset-embeds only fonts in use (`flyerAeFontEmbedder.ts`), metric-based baseline (`flyerAeFontMetrics.ts`), shrinks to fit, honors rotation + crop box. Saves with **`useObjectStreams: false`** — the default object-stream save writes an incrementally updated Catalog (e.g. `5 1 obj` from a ReportLab + C2PA embedded-file update) as generation 0 while the trailer still points at generation 1, and pdf.js then renders Edited v1/v2 **blank white** while the Original (`/file`, untouched) still shows. Regression test: `stampFlyerAeOnPdf.test.ts` "keeps incrementally updated PDFs readable" |
| Source badge | When the version in use has AE fields, the card shows a second badge on the same row as the flyer name (right-aligned, truncated) with the **Whose info goes on this flyer?** option saved with it: **Whoever prints it**, **A specific AE: {name}** or **Type it in: {name}** (`flyerAeSourceBadgeLabel`, `FlyerAeSourceBadge.vue`). It follows the version in use, so switching versions updates it |
| Badge guide | A collapsed **What do the badges on my flyers mean?** accordion (`FlyerBadgeGuide.vue`, state in `useFlyerBadgeGuide.ts`, copy in `shared/constants/flyerBadgeGuideCopy.ts`) sits above the gallery when there are flyers. It is a real button (`aria-expanded` / `aria-controls`) that animates open and closed (height via a `grid-template-rows` 0fr/1fr transition, fading content, rotating chevron; no animation under `prefers-reduced-motion`), with the two groups side by side on wide screens. The app has no component test setup (vitest covers `server/` and `shared/` only), so only the copy is unit-tested It explains Original vs Edited vN, the three "whose info" badges, and what no second badge means. The source badge also has a hover hint with the same plain-language meaning |
| Versions | Card badge **Original** / **Edited vN**; **History** button opens `FlyerVersionHistoryModal`: every row has the same buttons — View, Print, **Edit** and **Use this version** (the History button and all its actions need `marketing:flyers:edit`) (with confirm) or a disabled **In use** button on the current version. Saving with no fields switches back to the Original (history kept). Legacy placements show as v1 |
| Edit any version | **Edit** on a history row (Original included, which starts empty) closes the history, loads that version's placements **and** whose info (`GET …/ae-version?revision=n`, `loadFlyerAeVersion.ts`) and opens the editor on it (`FlyerAeEditorModal` prop `base`, note "Starting from Edited vN…"). **Save** always adds a **new** version and puts it in use — the edited one stays in the history. If the saved layout + whose info is identical to an existing version (e.g. nothing changed), that version is put in use instead of adding a duplicate (`buildFlyerAeSaveUpdate`) |
| Image flyers | PNG / JPEG use the same editor, save, history, View and Print. The image is **one page** on a fixed **612 pt wide** page with the image's aspect ratio (`FLYER_AE_IMAGE_PAGE_WIDTH_PT`, `flyerAeImagePageSize`), so field sizes (pt) mean the same in the editor and in print. `GET …/print` embeds the image in a one-page PDF (`flyerImageToPdf.ts`, `pdf-lib` `embedPng` / `embedJpg`), stamps it with `stampFlyerAeOnPdf`, and responds **`application/pdf`** (file name `.pdf`) — so View uses the PDF viewer and Print opens the native PDF print (`FlyerPreviewModal` prop `fileUrlIsPdf`). The Original of an image is still shown / printed as the image itself. JPEGs rotated by EXIF orientation are rejected on save (422, "Re-save it as a normal JPG or PNG") because PDF embedding ignores EXIF and they would print sideways |
| Limits | PDF, PNG and JPEG only (**GIF / WebP flyers have no AE editor** — pdf-lib cannot decode them); one placement per field; encrypted/damaged PDFs and unreadable images rejected on save (422) |

| Source | Where values come from | Trust |
| --- | --- | --- |
| `self` | Session of **whoever prints** (`resolveFlyerAeValuesFromAuth`), resolved at print time | Server-side only |
| `ae` | The saver's CRM handoff **`aes` claim** (CRM tenant users in the saver's scope — self + downline, or all active users when tenant-wide; `auth.handoffAes`). Client sends only `aeEmail`; server re-resolves in the handoff list (404 if not in it) and snapshots the values on the version. **No contact fallback**: a session without the claim has no AE list until the user launches Marketing from the CRM again | Server-side lookup |
| `manual` | Typed by the saver; control chars stripped, single line, max 120 chars, at least one value; snapshotted on the version | User text |

| Method | Path | Permission |
| --- | --- | --- |
| `PUT` | `/api/v1/tenant/flyers/:id/ae-placements` body `{ placements, source }` (`source`: `{ source: 'self' }` / `{ source: 'ae', aeEmail }` / `{ source: 'manual', values }`) → version state; 400 bad body, 404 AE out of scope | edit |
| `PUT` | `/api/v1/tenant/flyers/:id/ae-current-revision` body `{ revision }` (`0` = Original) → version state; 404 unknown version | edit |
| `GET` | `/api/v1/tenant/flyers/:id/ae-version[?revision=n]` → `{ revision, aePlacements, aeSource }` of version `n` (`0` = Original, empty; omitted = in use), to start the editor from it; 400 bad revision, 404 unknown | edit |
| `GET` | `/api/v1/tenant/flyers/:id/print[?revision=n]` → stamped copy of the version in use (or `n`), `private, no-store`; PNG / JPEG with fields come back as a stamped **PDF**; 400 bad revision, 404 unknown | read (version in use) / edit (`?revision=n`) |
| `GET` | `/api/v1/tenant/flyers/ae-directory` → `{ self, aes: [{ email, name, phone }] }` (handoff list only, excludes self, `private, no-store`) | edit | Each picker row shows an **AE** badge pinned to the right of the row so the badges align (every entry in the directory is an Account Executive by definition). The editor modal is `max-w-7xl` with a 23rem side panel so the flyer page has more room. AEs come **only from the CRM handoff `aes` claim** (CRM tenant users in the launcher's scope, with real name / phone — see `docs/tenant-handoff-authentication.md`; `auth.handoffAes`, shaped by `finalizeFlyerAeDirectoryEntries`). There is **no contact fallback**: sessions without the claim (older CRM builds, API-key sessions) get an empty list. A picked AE is re-resolved server-side on save from the same handoff list, never trusted from the client. When the handoff entry has no name it is derived from the email local part (`hans.archer@…` → **Hans Archer**, `flyerAeDirectoryDisplayName.ts`) instead of printing the raw email as the AE name. Handoff AEs are capped at 30 and only refresh when the user launches Marketing from the CRM again. The picked AE's values (name, phone, email) prefill the editor form and can be edited — editing switches the saved version to **Type it in**. No synced owner phone means the phone field starts empty and the flyer box only shows a faded sample, which never prints
| `GET` | `/flyer-fonts/:file` (allowlisted bundled WOFF files, long cache) | public |

Version state on flyer rows / responses: `aePlacements`, `aeSource`, `aeCurrentRevision`, `aeRevisions: [{ revision, savedAt, savedBy, fieldCount, aeFor }]`.

Data lives in the **tenant** DB (`flyers`, `contacts`); no main-DB sync. Printing is read-only.

| Piece | Path |
| --- | --- |
| Constants / copy | `shared/constants/{flyerAeAlignment,flyerAePlacement,flyerAeFont,flyerAeEditorCopy,flyerAeImagePage,flyerAePrintSource,flyerAePrintCopy,flyerAeRevision,flyerVersionHistoryCopy}.ts` |
| Types | `shared/types/{flyerAePlacement,flyerAePrint,flyerAeSource,flyerAeRevision}.ts` |
| Shared utils | `normalizeFlyerAePlacements`, `normalizeFlyerAePrintRequest`, `flyerAePrintSelection`, `flyerAeSource`, `editFlyerAePlacements`, `buildDefaultFlyerAePlacement`, `flyerAeFont{Face,Css,Groups}`, `parseFlyerAeRevision`, `flyerAeVersionLabel`, `flyerAePlacementsEqual`, `mergeFlyerAeVersionState`, `buildFlyerVersionHistoryRows`, `flyerAePrintNeeds`, `flyerAeImagePage`, `renameFlyerFileForMime`, `flyerUpload` (`isFlyerAeEditableMime`), `flyerFileUrl`, `flyerPrint` |
| Server | `server/utils/flyer/{stampFlyerAeOnPdf,flyerAeFontEmbedder,flyerAeFontMetrics,loadFlyerAeFontFile,buildFlyerPrintBinary,flyerImageToPdf,readJpegExifOrientation,getFlyerAePageCount,loadFlyerAeVersion,respondWithFlyerPrint,saveFlyerAePlacements,resolveFlyerAeValues,resolveFlyerAeSourceForSave,resolveFlyerAeVersionValues,flyerAeRevisionHistory,buildFlyerAeVersionUpdate,serializeFlyerAeVersionState,flyerAeRevisionAuthor,parseFlyerAeRevisionParam,setFlyerAeCurrentRevision,loadActiveFlyerDoc,queryFlyerAeDirectory,finalizeFlyerAeDirectoryEntries,flyerAeDirectoryDisplayName}.ts`, `server/utils/auth/parseHandoffAes.ts`; routes `flyers/[id]/{print.get,ae-placements.put,ae-current-revision.put,ae-version.get}.ts`, `flyers/ae-directory.get.ts`, `server/routes/flyer-fonts/[file].get.ts` |
| Editor UI | `FlyerAeEditorModal.vue`, `FlyerAeSourcePanel.vue`, `FlyerAePrintSourceOptions.vue`, `FlyerAeDirectoryPicker.vue` (+ skeleton), `FlyerAeManualValuesForm.vue`, `FlyerAeEditorDocument.vue`, `FlyerAeFieldBox.vue`, `FlyerAeFieldPalette.vue`, `FlyerAeFieldStylePanel.vue`, `FlyerAeFontPicker.vue`, `FlyerAeFontSizeControl.vue`; logic in `useFlyerAeEditor.ts`, `useFlyerAeSourceSelection.ts`, `useFlyerAeDirectory.ts`, `useFlyerAeDrag.ts`, `useFlyerAeFontPicker.ts`, `useFlyerAeFontFaces.ts`, `useFlyerAeEditorLauncher.ts`; page loading (PDF pages or the single image page) in `app/utils/loadFlyerAeEditorPages.ts` |
| Version UI | `FlyerVersionBadge.vue`, `FlyerVersionHistoryModal.vue`, `FlyerVersionHistoryRow.vue`; logic in `useFlyerVersionHistory.ts`, `useFlyerPrintLauncher.ts` |
| Drag helpers | `shared/utils/flyerAeDragPayload.ts`, `shared/utils/resolveFlyerAePagePoint.ts` |

## Loading

- While tenant flags load, the page shows `FlyersPageSkeleton.vue` (header, filter row, grid) instead of a blank content area.
- While the flyer list loads, the grid area shows `FlyersGridSkeleton.vue` — category sections of `FlyerCardSkeleton.vue`, same grid and card frame as `FlyerCard.vue`.
- Test: `shared/flyersPageSkeleton.wiring.test.ts`.

## Tests

```bash
cd new-marketing
npm run test -- \
  shared/flyersPageSkeleton.wiring.test.ts \
  shared/constants/__tests__/flyerAePlacement.test.ts \
  shared/utils/__tests__/flyerContactAudience.test.ts \
  shared/utils/__tests__/formatFlyerNmls.test.ts \
  shared/__tests__/allowTenantRetailFlyerContact.test.ts \
  shared/tenantFeaturePermissions.test.ts \
  app/composables/__tests__/useFlyerContactCopy.test.ts \
  server/utils/auth/__tests__/parseHandoffAes.test.ts \
  server/utils/auth/__tests__/marketingHandoffAesClaim.test.ts \
  server/utils/flyer/__tests__/finalizeFlyerAeDirectoryEntries.test.ts \
  shared/constants/__tests__/flyerAeFont.test.ts \
  shared/constants/__tests__/flyerAePrintSource.test.ts \
  shared/utils/__tests__/normalizeFlyerAePlacements.test.ts \
  shared/utils/__tests__/normalizeFlyerAePrintRequest.test.ts \
  shared/utils/__tests__/flyerAePrintSelection.test.ts \
  shared/utils/__tests__/formatUsPhoneNumber.test.ts \
  shared/utils/__tests__/editFlyerAePlacements.test.ts \
  shared/utils/__tests__/flyerAeDragPayload.test.ts \
  shared/utils/__tests__/resolveFlyerAePagePoint.test.ts \
  shared/utils/__tests__/flyerPdfPageCoordinates.test.ts \
  shared/utils/__tests__/flyerAeEditorStyle.test.ts \
  server/utils/flyer/__tests__/stampFlyerAeOnPdf.test.ts \
  server/utils/flyer/__tests__/buildFlyerPrintBinary.test.ts \
  server/utils/flyer/__tests__/resolveFlyerAeValues.test.ts \
  server/utils/flyer/__tests__/resolveFlyerAeSourceForSave.test.ts \
  server/utils/flyer/__tests__/buildFlyerAeVersionUpdate.test.ts \
  server/utils/flyer/__tests__/loadFlyerAeVersion.test.ts \
  server/utils/flyer/__tests__/flyerImageToPdf.test.ts \
  server/utils/flyer/__tests__/readJpegExifOrientation.test.ts \
  shared/utils/__tests__/flyerAeImagePage.test.ts \
  shared/utils/__tests__/buildInlineContentDisposition.test.ts \
  shared/utils/__tests__/renameFlyerFileForMime.test.ts \
  server/utils/flyer/__tests__/flyerAeFontMetrics.test.ts \
  shared/utils/__tests__/flyerAeSource.test.ts \
  shared/utils/__tests__/flyerVersionHistory.test.ts \
  shared/utils/__tests__/flyerAeAlignment.test.ts \
  shared/constants/__tests__/flyerAeAlignment.test.ts \
  shared/utils/__tests__/readFlyerFileErrorMessage.test.ts \
  shared/utils/__tests__/flyerAeFontFace.test.ts \
  shared/utils/__tests__/flyerAeFontCss.test.ts \
  shared/utils/__tests__/flyerAeFontGroups.test.ts \
  server/utils/flyer/__tests__/flyerAeDirectory.test.ts \
  shared/allowTenantShareFlyers.test.ts \
  shared/flyerShare.wiring.test.ts \
  shared/tenantFeaturePermissions.test.ts \
  shared/constants/__tests__/flyerCardActionsCopy.test.ts \
  shared/flyerCardActions.wiring.test.ts \
  app/utils/__tests__/flyerCardActionBasisClass.test.ts \
  shared/constants/__tests__/flyersPageHeaderCopy.test.ts \
  shared/constants/__tests__/marketingFlyersPermissions.test.ts \
  shared/utils/__tests__/marketingFlyersAccess.test.ts \
  shared/utils/__tests__/resolveFlyerPrintPermission.test.ts \
  shared/utils/__tests__/flyerAeSourceBadgeLabel.test.ts \
  server/utils/auth/__tests__/parseHandoffAes.test.ts \
  server/utils/auth/__tests__/marketingHandoffAesClaim.test.ts \
  server/utils/flyer/__tests__/finalizeFlyerAeDirectoryEntries.test.ts \
  server/utils/flyer/__tests__/flyerAeDirectoryDisplayName.test.ts \
  shared/constants/__tests__/flyerBadgeGuideCopy.test.ts \
  shared/utils/__tests__/normalizeFlyerName.test.ts \
  shared/utils/__tests__/formatFlyerFileSize.test.ts \
  shared/utils/__tests__/sanitizeFlyerOriginalFileName.test.ts \
  shared/utils/__tests__/isGeneratedFlyerObjectFileName.test.ts \
  shared/constants/__tests__/flyerPdfThumbnail.test.ts \
  shared/constants/__tests__/flyerPdfPreview.test.ts \
  shared/constants/__tests__/flyerPreviewCopy.test.ts \
  shared/constants/__tests__/flyerPreviewLightboxMotion.test.ts \
  shared/utils/__tests__/marketingOverlayMessage.test.ts \
  shared/utils/__tests__/flyerUpload.test.ts \
  shared/utils/__tests__/flyerPrint.test.ts \
  shared/constants/__tests__/flyerPrintPreviewCopy.test.ts \
  shared/utils/__tests__/buildFlyerImagePrintHtml.test.ts \
  shared/utils/__tests__/flyerFileUrl.test.ts \
  shared/constants/__tests__/flyerUploadCopy.test.ts \
  shared/utils/__tests__/groupFlyersByCategory.test.ts \
  shared/utils/__tests__/flyerActive.test.ts \
  shared/constants/__tests__/adminDeletedFlyersCopy.test.ts \
  server/utils/__tests__/marketingSidebarNav.test.ts \
  server/utils/flyer/__tests__/requireMarketingFlyersPermission.test.ts \
  server/utils/flyer/__tests__/softDeleteFlyer.test.ts \
  server/utils/flyer/__tests__/recoverFlyer.test.ts \
  server/utils/flyer/__tests__/hardDeleteFlyer.test.ts
```
