# Marketing Flyers

Tenant tab for flyer images grouped by **Template categories** (same categories as Email templates). Visibility and mutations are controlled by **CRM superadmin role permissions**.

## CRM permissions

| Code | Purpose |
| --- | --- |
| `marketing:flyers:read` | Show the **Marketing Flyers** tab and list |
| `marketing:flyers:add` | Upload/add flyers |
| `marketing:flyers:delete` | Delete flyers |

Handoff JWT filtering includes all three codes. Firebase / legacy sessions without a CRM permission snapshot keep full access.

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

Max size **15MB**. Gallery cards show image thumbnails; PDFs render **page 1** via `pdfjs-dist` at 1400 px / JPEG 0.95 (`shared/constants/flyerPdfThumbnail.ts`), and the View / AE editor pages render as **lossless PNG** at up to 3000 px, max 4 px per PDF point (`flyerPdfPreview.ts`), so text stays crisp on high-DPI screens and when zooming (same-origin `GET /api/v1/tenant/flyers/:id/file`). Category chip on the thumbnail (click to filter); distinct **Print** / **View** / **Delete**. `fileName` stores the original upload name when provided.

**View** opens an in-app preview modal (images as-is, or the stamped PDF when AE info is placed; PDFs rendered with `pdfjs-dist` pages — no browser PDF toolbar). **Print**: PDFs open the same-origin file URL in a new tab and trigger native print; **images** print via a blank HTML sheet with `@page { margin: 0 }` so Chrome does not stamp date/URL headers (raw image tabs would). Allow pop-ups if print does nothing.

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
| Flyer card | `app/components/tenant/FlyerCard.vue` |
| Preview modal | `app/components/tenant/FlyerPreviewModal.vue` + `FlyerPdfPreviewViewer.vue` |
| Delete confirm | Reuses `ClientConfirmationModal` (danger) |
| PDF thumbnail | `app/components/tenant/FlyerPdfThumbnail.vue` + `pdfjs-dist` page-1 raster |
| Page logic | `app/composables/useMarketingFlyersPage.ts` |
| API client | `app/composables/useFlyerApi.ts` |
| Group helper | `shared/utils/groupFlyersByCategory.ts` (only categories with ≥1 flyer) |
| Admin trash | `useAdminDeletedFlyers.ts`, `TenantAdminDeletedFlyersPanel`, `TenantTabsDeletedFlyersTab` |

Deep-link filter: `/tenant/flyers?category=<id>` or `?category=uncategorized`. Empty categories are hidden from the gallery sections (filter dropdown still lists all Template categories). Admin trash: `/admin/tenants/:dbName?tab=deletedFlyers`.

## AE info on PDF and image flyers (edited versions)

PDF flyers and **PNG / JPEG image flyers** can carry **AE info placements**: where to print an **AE name**, **contact number** and **email**. The uploaded file is **never modified**. Each save in the editor creates a new **edited version** (layout + whose info); the stamped copy is built at print time.

| Piece | Detail |
| --- | --- |
| Whose info | Chosen **in the editor** per version (not at print): **Whoever prints it** (default), **A specific AE**, or **Type it in**. Print never asks. The name/number/email fields are **editable for every option**: they start from the values showing (your own, or the picked AE's) and editing any of them saves the version as **Type it in** with exactly those values (`editFlyerAeSelectionValue` in `flyerAePrintSelection.ts`) — the directory/session values are never overwritten. Contact numbers always show and print in **US format `(123) 123-1234`** (`shared/utils/formatUsPhoneNumber.ts`, progressive while typing; **US numbers only — capped at 10 digits**, extra digits are dropped as you type, a leading `1` / `+1` is removed; also enforced server-side for typed values in `normalizeFlyerAePrintRequest`) |
| Missing values | A field with no value (e.g. no phone on file) is skipped; no placeholder is printed |
| Storage | `flyers.aePlacements[]` + `flyers.aeSource` = version in use; `aeRevisions[]` = history (max 50, oldest first); `aeCurrentRevision` (`0` = Original, `null` = legacy → derived). Placement: `field`, `page` (0-based), `x`/`y`/`width` (fractions, top-left origin), `fontSize` (pt), `color`, `align`, `bold`, `font` (TipTap label id; legacy `sans`/`serif`/`mono` normalized) |
| Editor | Gallery card **Edit AE info** (PDF, PNG, JPEG; `marketing:flyers:add`) → `FlyerAeEditorModal`. Top of the side panel: **Whose info goes on this flyer?** (`FlyerAeSourcePanel`). The flyer shows the real values that will print (your own for "Whoever prints it"; sample text at 50% for empty fields). Drag chips onto pages, move, resize width, remove, style. **Save** is disabled until the source is complete (AE picked / one value typed) |
| Alignment guides | While dragging, a field snaps (within 6 px) to the **page center / middle** and to other fields' edges or centers on the same page. The selected field shows labeled lines: **pink dashed** = lined up with the page ("Page center" = centered left-to-right, "Page middle" = centered top-to-bottom), **blue** = "Lined up with <field>". Same-size fields in a row show one middle line. Hold **Alt** to place freely. Pure logic in `shared/utils/flyerAeAlignment.ts`; `useFlyerAeAlignment.ts` + `FlyerAeAlignmentGuides.vue` |
| View errors | The preview only keeps the newest load (no blank panel when the URL changes mid-render) and shows the server reason + **Try again** on failure (`readFlyerFileErrorMessage.ts`). A 502 "Could not download file from GCS." locally means expired Google credentials: run `gcloud auth application-default login`. The Original's `/file` response is browser-cached for 5 min, so it can keep working while edited views (`/print`, `no-store`) fail |
| Fonts | Same 40 labels as the custom marketing TipTap editor. Each maps to a bundled **OFL look-alike** (`server/assets/flyer-fonts/*.woff`, latin 400/700, `OFL.txt` + `NOTICE.txt`) so the editor preview (`@font-face` from `/flyer-fonts/:file`) matches the printed PDF |
| Stamping | `pdf-lib` + `@pdf-lib/fontkit` (`stampFlyerAeOnPdf.ts`): subset-embeds only fonts in use (`flyerAeFontEmbedder.ts`), metric-based baseline (`flyerAeFontMetrics.ts`), shrinks to fit, honors rotation + crop box. Saves with **`useObjectStreams: false`** — the default object-stream save writes an incrementally updated Catalog (e.g. `5 1 obj` from a ReportLab + C2PA embedded-file update) as generation 0 while the trailer still points at generation 1, and pdf.js then renders Edited v1/v2 **blank white** while the Original (`/file`, untouched) still shows. Regression test: `stampFlyerAeOnPdf.test.ts` "keeps incrementally updated PDFs readable" |
| Versions | Card badge **Original** / **Edited vN**; **History** button opens `FlyerVersionHistoryModal`: every row has the same buttons — View, Print, **Edit** (needs `marketing:flyers:add`) and **Use this version** (with confirm) or a disabled **In use** button on the current version. Saving with no fields switches back to the Original (history kept). Legacy placements show as v1 |
| Edit any version | **Edit** on a history row (Original included, which starts empty) closes the history, loads that version's placements **and** whose info (`GET …/ae-version?revision=n`, `loadFlyerAeVersion.ts`) and opens the editor on it (`FlyerAeEditorModal` prop `base`, note "Starting from Edited vN…"). **Save** always adds a **new** version and puts it in use — the edited one stays in the history. If the saved layout + whose info is identical to an existing version (e.g. nothing changed), that version is put in use instead of adding a duplicate (`buildFlyerAeSaveUpdate`) |
| Image flyers | PNG / JPEG use the same editor, save, history, View and Print. The image is **one page** on a fixed **612 pt wide** page with the image's aspect ratio (`FLYER_AE_IMAGE_PAGE_WIDTH_PT`, `flyerAeImagePageSize`), so field sizes (pt) mean the same in the editor and in print. `GET …/print` embeds the image in a one-page PDF (`flyerImageToPdf.ts`, `pdf-lib` `embedPng` / `embedJpg`), stamps it with `stampFlyerAeOnPdf`, and responds **`application/pdf`** (file name `.pdf`) — so View uses the PDF viewer and Print opens the native PDF print (`FlyerPreviewModal` prop `fileUrlIsPdf`). The Original of an image is still shown / printed as the image itself. JPEGs rotated by EXIF orientation are rejected on save (422, "Re-save it as a normal JPG or PNG") because PDF embedding ignores EXIF and they would print sideways |
| Limits | PDF, PNG and JPEG only (**GIF / WebP flyers have no AE editor** — pdf-lib cannot decode them); one placement per field; encrypted/damaged PDFs and unreadable images rejected on save (422) |

| Source | Where values come from | Trust |
| --- | --- | --- |
| `self` | Session of **whoever prints** (`resolveFlyerAeValuesFromAuth`), resolved at print time | Server-side only |
| `ae` | Distinct CRM **contact owners** in tenant `contacts`, filtered by the **same owner scope as Contacts** (`mergeTenantOwnerEmailScopeFilter`) of the **saver**. Client sends only `aeEmail`; server re-resolves in scope (404 if out of scope) and snapshots the values on the version | Server-side lookup |
| `manual` | Typed by the saver; control chars stripped, single line, max 120 chars, at least one value; snapshotted on the version | User text |

| Method | Path | Permission |
| --- | --- | --- |
| `PUT` | `/api/v1/tenant/flyers/:id/ae-placements` body `{ placements, source }` (`source`: `{ source: 'self' }` / `{ source: 'ae', aeEmail }` / `{ source: 'manual', values }`) → version state; 400 bad body, 404 AE out of scope | add |
| `PUT` | `/api/v1/tenant/flyers/:id/ae-current-revision` body `{ revision }` (`0` = Original) → version state; 404 unknown version | add |
| `GET` | `/api/v1/tenant/flyers/:id/ae-version[?revision=n]` → `{ revision, aePlacements, aeSource }` of version `n` (`0` = Original, empty; omitted = in use), to start the editor from it; 400 bad revision, 404 unknown | add |
| `GET` | `/api/v1/tenant/flyers/:id/print[?revision=n]` → stamped copy of the version in use (or `n`), `private, no-store`; PNG / JPEG with fields come back as a stamped **PDF**; 400 bad revision, 404 unknown | read |
| `GET` | `/api/v1/tenant/flyers/ae-directory` → `{ self, aes: [{ email, name, phone }] }` (max 500, excludes self, `private, no-store`) | read |
| `GET` | `/flyer-fonts/:file` (allowlisted bundled WOFF files, long cache) | public |

Version state on flyer rows / responses: `aePlacements`, `aeSource`, `aeCurrentRevision`, `aeRevisions: [{ revision, savedAt, savedBy, fieldCount, aeFor }]`.

Data lives in the **tenant** DB (`flyers`, `contacts`); no main-DB sync. Printing is read-only.

| Piece | Path |
| --- | --- |
| Constants / copy | `shared/constants/{flyerAeAlignment,flyerAePlacement,flyerAeFont,flyerAeEditorCopy,flyerAeImagePage,flyerAePrintSource,flyerAePrintCopy,flyerAeRevision,flyerVersionHistoryCopy}.ts` |
| Types | `shared/types/{flyerAePlacement,flyerAePrint,flyerAeSource,flyerAeRevision}.ts` |
| Shared utils | `normalizeFlyerAePlacements`, `normalizeFlyerAePrintRequest`, `flyerAePrintSelection`, `flyerAeSource`, `editFlyerAePlacements`, `buildDefaultFlyerAePlacement`, `flyerAeFont{Face,Css,Groups}`, `parseFlyerAeRevision`, `flyerAeVersionLabel`, `flyerAePlacementsEqual`, `mergeFlyerAeVersionState`, `buildFlyerVersionHistoryRows`, `flyerAePrintNeeds`, `flyerAeImagePage`, `renameFlyerFileForMime`, `flyerUpload` (`isFlyerAeEditableMime`), `flyerFileUrl`, `flyerPrint` |
| Server | `server/utils/flyer/{stampFlyerAeOnPdf,flyerAeFontEmbedder,flyerAeFontMetrics,loadFlyerAeFontFile,buildFlyerPrintBinary,flyerImageToPdf,readJpegExifOrientation,getFlyerAePageCount,loadFlyerAeVersion,respondWithFlyerPrint,saveFlyerAePlacements,resolveFlyerAeValues,resolveFlyerAeSourceForSave,resolveFlyerAeVersionValues,flyerAeRevisionHistory,buildFlyerAeVersionUpdate,serializeFlyerAeVersionState,flyerAeRevisionAuthor,parseFlyerAeRevisionParam,setFlyerAeCurrentRevision,loadActiveFlyerDoc,flyerAeDirectoryPipeline,queryFlyerAeDirectory}.ts`; routes `flyers/[id]/{print.get,ae-placements.put,ae-current-revision.put,ae-version.get}.ts`, `flyers/ae-directory.get.ts`, `server/routes/flyer-fonts/[file].get.ts` |
| Editor UI | `FlyerAeEditorModal.vue`, `FlyerAeSourcePanel.vue`, `FlyerAePrintSourceOptions.vue`, `FlyerAeDirectoryPicker.vue` (+ skeleton), `FlyerAeManualValuesForm.vue`, `FlyerAeEditorDocument.vue`, `FlyerAeFieldBox.vue`, `FlyerAeFieldPalette.vue`, `FlyerAeFieldStylePanel.vue`, `FlyerAeFontPicker.vue`, `FlyerAeFontSizeControl.vue`; logic in `useFlyerAeEditor.ts`, `useFlyerAeSourceSelection.ts`, `useFlyerAeDirectory.ts`, `useFlyerAeDrag.ts`, `useFlyerAeFontPicker.ts`, `useFlyerAeFontFaces.ts`, `useFlyerAeEditorLauncher.ts`; page loading (PDF pages or the single image page) in `app/utils/loadFlyerAeEditorPages.ts` |
| Version UI | `FlyerVersionBadge.vue`, `FlyerVersionHistoryModal.vue`, `FlyerVersionHistoryRow.vue`; logic in `useFlyerVersionHistory.ts`, `useFlyerPrintLauncher.ts` |
| Drag helpers | `shared/utils/flyerAeDragPayload.ts`, `shared/utils/resolveFlyerAePagePoint.ts` |

## Tests

```bash
cd new-marketing
npm run test -- \
  shared/constants/__tests__/flyerAePlacement.test.ts \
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
  shared/constants/__tests__/marketingFlyersPermissions.test.ts \
  shared/utils/__tests__/marketingFlyersAccess.test.ts \
  shared/utils/__tests__/normalizeFlyerName.test.ts \
  shared/utils/__tests__/formatFlyerFileSize.test.ts \
  shared/utils/__tests__/sanitizeFlyerOriginalFileName.test.ts \
  shared/utils/__tests__/isGeneratedFlyerObjectFileName.test.ts \
  shared/constants/__tests__/flyerPdfThumbnail.test.ts \
  shared/constants/__tests__/flyerPdfPreview.test.ts \
  shared/utils/__tests__/flyerUpload.test.ts \
  shared/utils/__tests__/flyerPrint.test.ts \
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
