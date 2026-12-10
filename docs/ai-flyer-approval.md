# AI flyer approval before print

When Superadmin enables **Require AI flyer approval before print** (`allowTenantRequireAiFlyerApproval`), every **AI create** and **AI revise** stamps the flyer as `pending_approval`. **Uploads** are unchanged. Missing `approvalStatus` on older rows is treated as **approved** (legacy).

## Tenant flag

| Field | UI (Permissions → Marketing Flyers) | PATCH |
| --- | --- | --- |
| `allowTenantRequireAiFlyerApproval` | Nested under **Create flyers with AI** when AI is on | `PATCH /api/v1/admin/tenants/db/:dbName/allow-tenant-require-ai-flyer-approval` `{ "allowTenantRequireAiFlyerApproval": boolean }` |

Exposed on `GET /api/v1/tenant/me` as `allowTenantRequireAiFlyerApproval`, on registry handoff/API-key auth context, and on admin tenant rows (same pattern as `allowTenantAiFlyers`).

## Approvers (permission-based)

| Host | Role matrix / catalog code | Handoff to new-marketing |
| --- | --- | --- |
| Mortdash CRM | `marketing:flyers:approve` (nested under flyers read) | Same code in JWT `permissions` |
| Retail Origination | `marketing-flyers:approve` (RBAC `resource:action`) | Mapped to `marketing:flyers:approve` on launch |

| Session in new-marketing | Rule |
| --- | --- |
| Permission codes present | Must have `marketing:flyers:approve` (drives Flyer approvals UI + APIs) |
| Codes omitted (legacy handoff) | OM / Marketing role (`isFullAccessMarketingRole`) |

Shared helper: `resolveMarketingFlyersAccess()` → `canApproveFlyers`.

## Workflow

1. Flag **ON** → `flyerApprovalFieldsOnAiMutation` sets `approvalStatus: pending_approval` on AI create/revise.
2. Approvers use **Flyer approvals** (`/tenant/flyers/approvals`) or approve/reject/notes APIs.
3. **Print** and **Share to contacts** are blocked in the UI/API until status is approved (uploads and legacy flyers without status stay printable/shareable).
4. Approvers’ main library list hides pending rows (queue only on Flyer approvals); creators still see pending in their library. Approve/reject clears the Marketing Flyers list cache so approved flyers show under **All flyers** after navigation.
5. **Notes** can be saved without rejecting (or approving): optional notes on approve, **Save note** while pending, and reject reason.
6. Share requires `marketing:flyers:share` (CRM) / `marketing-flyers:share` (retail) in addition to approval when the flag is on.

## APIs

| Method | Path | Role |
| --- | --- | --- |
| `GET` | `/api/v1/tenant/flyers/approvals` | Approver + flag |
| `POST` | `/api/v1/tenant/flyers/:id/approve` | Approver + flag (optional `notes`) |
| `POST` | `/api/v1/tenant/flyers/:id/reject` | Approver + flag (optional `reason`) |
| `POST` | `/api/v1/tenant/flyers/:id/approval-notes` | Approver + flag (save `notes` without status change) |

List/get flyer responses include approval fields when the flag is on: `approvalStatus`, `approvalSubmittedAt`, `approvalReviewedAt`, `approvalReviewedBy`, `approvalRejectionReason`, `approvalNotes`, `canApprove`.

## UI

- `TenantFlyerApprovalBadge.vue` on library flyer cards when the flag is on — **Pending** / **Rejected** only; approved flyers show no badge. The Flyer approvals page still shows every status.
- Sidebar **Flyer approvals** (`/tenant/flyers/approvals`, after Marketing Flyers) with pending count badge — requires tenant AI-flyer-approval flag + `marketing:flyers:approve` (and flyers read).
- First load: the page keeps the skeletons until access is known — `useFlyerApprovalsAccess` waits for both the tenant flags and `/me` (approver permission). Only then does it fetch the queue, so **Queue is clear** (empty) and the no-access notice never flash before the real result. The page passes its own `useDefaultCampaignSender()` instance (the one that calls `loadDefaultCampaignSender()`) into `useFlyerApprovalsAccess(tenantSender)` — each `useDefaultCampaignSender()` call creates fresh refs, so a private instance inside the composable would never load and the skeleton would hang forever.
- Approvals queue: each row is `FlyerApprovalCard.vue` (first load: `FlyerApprovalCardSkeleton.vue`, same layout). Portrait thumbnail — hover shows **Full view**, click opens the view-only preview lightbox (`FlyerPreviewModal` with `viewOnly`). Meta line shows category + submitted time; status badge top-right.
- Notes: textarea with an inline **Save note** link under it — enabled only when the note changed, shows **Saving…** then **Saved**.
- Actions (right-aligned): **Reject** (outline, opens reason dialog) and primary **Approve** (shows **Approving…** with a spinner). Spinners are per action (`shared/constants/flyerApprovalAction.ts`); while one card is busy, the others lock.
- `TenantPermissionsPanel` nests the require-approval toggle under AI flyers.

## Tests

```bash
npm run test -- \
  shared/__tests__/aiFlyerApproval.test.ts \
  shared/allowTenantRequireAiFlyerApproval.test.ts \
  shared/utils/__tests__/marketingFlyersAccess.test.ts \
  shared/utils/__tests__/normalizeFlyerApprovalNotes.test.ts \
  shared/utils/__tests__/assertFlyerShareAllowed.test.ts \
  shared/utils/__tests__/buildFlyerShareEmailHtml.test.ts \
  shared/constants/__tests__/marketingFlyersPermissions.test.ts \
  shared/aiFlyerApproval.wiring.test.ts \
  app/composables/__tests__/useFlyerApprovalsAccess.test.ts \
  shared/__tests__/asyncDataStatus.test.ts \
  shared/constants/__tests__/flyerApprovalCopy.test.ts \
  server/utils/flyer/__tests__/flyerApproval.test.ts
```


See also: [AI flyers](./ai-flyers.md).

## Approval-first note

When approval is required, a newly generated AI flyer is **Pending**. After **Create with AI**:

- Toast: **"Flyer generated and sent for approval first"** (instead of "Flyer generated").
- The preview opens automatically and shows a compact amber **Waiting for approval** notice pinned to the **bottom-left** corner (`FlyerPendingApprovalNote.vue`), away from the top action toolbar and over the dark margin so it never covers the flyer: *"This flyer needs approval first. An approver will review it before it can be printed."* Print stays disabled until approved.
- The note shows for any pending flyer opened in the gallery preview (`FlyerPreviewModal` prop `pendingApproval`, copy in `flyerApprovalCopy.ts`). It is not shown on the approver review page.
