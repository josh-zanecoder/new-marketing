# Hosted image picker (Insert / Replace image)

Used from Email Templates via `TenantHostedImagePickerModal` (`library-source="email-templates"`) and from grapes-builder / Images flows (`library-source="tenant-images"`, default).

Library list/delete visibility (per-uploader + optional `visibility=shared`) is documented in `docs/hosted-image-access.md`.

## Upload vs gallery load

Opening the modal fetches the image gallery for browsing/selection. That list fetch can take several seconds.

| Control | Blocked when |
| --- | --- |
| **Upload** / file input / “Upload from device” | Only while an upload is in flight (`uploadPending`) |
| Gallery grid | Shows a skeleton during the first empty list fetch |
| Insert / Replace confirm | Until a library image is selected, or while uploading |

Upload must **not** wait for the gallery list fetch to finish. Users can upload immediately after the modal opens; list loading is a separate concern.

Gate helpers: `shared/utils/hostedImagePickerUploadGate.ts`.

## Library sources

| `library-source` | List | Upload | Permission |
| --- | --- | --- | --- |
| `email-templates` | `GET /api/v1/tenant/email-templates/images` | `POST` same | Insert/Replace image host |
| `tenant-images` (default) | `GET /api/v1/tenant/images` | `POST` same | Images library flag |

## Related files

| Area | Path |
| --- | --- |
| Modal | `app/components/tenant/HostedImagePickerModal.vue` |
| Email template Insert/Replace | `app/pages/tenant/email-templates/add.vue` |
| Grapes pick-image | `app/pages/tenant/grapes-builder/index.vue` |

## Tests

| Test | Command |
| --- | --- |
| Upload gate unit | `npm run test -- shared/utils/__tests__/hostedImagePickerUploadGate.test.ts` |
| Email template image wiring | `npm run test -- shared/emailTemplateHtmlImageReplace.wiring.test.ts` |
| Upload → template → send-test wiring | `npm run test -- shared/uploadTemplateSendTestImageFlow.wiring.test.ts` |
