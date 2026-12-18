<script setup lang="ts">
import {
  FLYER_VERSION_USE_CONFIRM_TEXT,
  FLYER_VERSION_USE_CONFIRM_TITLE
} from '~~/shared/constants/flyerVersionHistoryCopy'
import { flyerShareSendingSummary } from '~~/shared/constants/flyerShareFeedbackCopy'
import { AI_FLYER_APPROVAL_PENDING } from '~~/shared/aiFlyerApproval'
import { canReviseAiFlyer } from '~~/shared/utils/canReviseAiFlyer'
import { isFlyerAeEditableMime } from '~~/shared/utils/flyerUpload'
import type { FlyerGroupItem } from '~~/shared/utils/groupFlyersByCategory'

definePageMeta({ layout: 'default' })

const {
  canReadFlyers,
  canAddFlyers,
  canEditFlyers,
  canDeleteFlyers,
  pending,
  uploadPending,
  uploadingFlyerName,
  addModalOpen,
  loadError,
  flyers,
  categories,
  flyerName,
  selectedCategoryId,
  pendingFlyerFileName,
  pendingFlyerContentType,
  pendingFlyerSizeLabel,
  pendingFlyerPreviewUrl,
  canSubmitFlyer,
  categoryFilter,
  categoryFilterOptions,
  categoryAssignOptions,
  categoryGroups,
  filteredFlyers,
  categoriesManagePath,
  setCategoryFilter,
  loadAll,
  openAddModal,
  closeAddModal,
  clearPendingFlyerFile,
  onFlyerFileChange,
  submitFlyerUpload,
  previewOpen,
  previewFlyer,
  previewFileUrl,
  previewFileIsPdf,
  aeEditorOpen,
  aeEditorFlyer,
  aeEditorBase,
  openAeEditor,
  closeAeEditor,
  onAeVersionChanged,
  openFlyerPreview,
  closeFlyerPreview,
  printFlyer,
  printPreview,
  flyerToDelete,
  deleteModalMessage,
  deleteConfirmLoading,
  flyerDeleteConfirmTitle,
  flyerDeleteConfirmText,
  requestDeleteFlyer,
  cancelDeleteFlyer,
  confirmDeleteFlyer,
  approvalUiEnabled,
  canPrintFlyer,
  canApproveFlyers
} = useMarketingFlyersPage()

const {
  historyFlyer,
  historyRows,
  openHistory,
  closeHistory,
  versionPreviewFlyer,
  versionPreviewUrl,
  versionPreviewIsPdf,
  viewRevision,
  closeVersionPreview,
  editRevision,
  printRevision,
  printPreviewedRevision,
  pendingUseRevision,
  useConfirmMessage,
  switching,
  requestUse,
  cancelUse,
  confirmUse
} = useFlyerVersionHistory({
  flyers,
  canUse: canEditFlyers,
  printFlyer,
  editFlyer: openAeEditor,
  onVersionChanged: onAeVersionChanged
})

const router = useRouter()
const {
  allowTenantRetailFlyerContact,
  allowTenantMarketingFlyers,
  allowTenantAiFlyers,
  allowTenantAiFlyerBrandOverride,
  allowTenantAiFlyerComplianceAssets,
  aiFlyerProvider,
  aiFlyerApiKeyConfigured,
  loadDefaultCampaignSender,
  loaded: flyersFlagLoaded,
  loadSucceeded: flyersMeLoadSucceeded
} = useDefaultCampaignSender()
const { setRetailFlag } = useFlyerContactCopy()
watch(allowTenantRetailFlyerContact, setRetailFlag, { immediate: true })
void loadDefaultCampaignSender()

const canUseMarketingFlyers = computed(
  () =>
    flyersFlagLoaded.value &&
    flyersMeLoadSucceeded.value &&
    allowTenantMarketingFlyers.value === true
)

const { canCreateAiFlyers, canReviseAiFlyers, canConfigureAiFlyers } =
  useMarketingFlyersPermissions()

const { badgeLabel: pendingApprovalsBadgeLabel, refreshPendingCount } =
  usePendingFlyerApprovalsCount()
void refreshPendingCount()

const {
  open: shareOpen,
  flyer: shareFlyer,
  contacts: shareContacts,
  filteredContacts: shareFilteredContacts,
  selectedCount: shareSelectedCount,
  hasSelection: shareHasSelection,
  mode: shareMode,
  setMode: setShareMode,
  filteredLists: shareFilteredLists,
  selectedListCount: shareSelectedListCount,
  toggleList: toggleShareList,
  isListSelected: isShareListSelected,
  searchQuery: shareSearchQuery,
  messageBody: shareMessageBody,
  messageModalOpen: shareMessageModalOpen,
  pendingLoad: sharePendingLoad,
  pendingSend: sharePendingSend,
  loadError: shareLoadError,
  shareResult,
  dismissShareResult,
  retryShare,
  canShareFlyerRow,
  openShare,
  closeShare,
  openMessageComposer: openShareMessageComposer,
  closeMessageComposer: closeShareMessageComposer,
  toggleContact: toggleShareContact,
  isSelected: isShareContactSelected,
  sendShare,
  sendShareWithoutMessage,
  loadContacts: refreshShareContacts
} = useShareFlyerToContacts()

const canShowAiFlyerCreate = computed(
  () =>
    canUseMarketingFlyers.value &&
    allowTenantAiFlyers.value === true &&
    canCreateAiFlyers.value
)

const canConfigureAiFlyerBrand = computed(
  () =>
    canUseMarketingFlyers.value &&
    allowTenantAiFlyers.value === true &&
    allowTenantAiFlyerBrandOverride.value === true &&
    canConfigureAiFlyers.value
)

const aiBrandSettings = useTenantAiFlyerBrandSettings()

const canShowAiFlyerRevise = computed(
  () =>
    canUseMarketingFlyers.value &&
    allowTenantAiFlyers.value === true &&
    canReviseAiFlyers.value
)

const {
  open: aiCreateOpen,
  pending: aiCreatePending,
  formError: aiCreateFormError,
  isReviseMode: aiIsReviseMode,
  revisePreviewUrl: aiRevisePreviewUrl,
  flyerName: aiFlyerName,
  selectedCategoryId: aiSelectedCategoryId,
  prompt: aiPrompt,
  outputFormat: aiOutputFormat,
  referenceAttachments: aiReferenceAttachments,
  referenceCount: aiReferenceCount,
  library: aiReferenceLibrary,
  providerLabel: aiProviderLabel,
  canSubmit: canSubmitAiFlyer,
  canAttachMore: canAttachAiReferences,
  openModal: openAiCreateModal,
  openReviseModal: openAiReviseModal,
  closeModal: closeAiCreateModal,
  submitCreate: submitAiFlyerCreate,
  addReferenceFiles: addAiReferenceFiles,
  removeReferenceAttachment: removeAiReferenceAttachment
} = useCreateAiFlyerModal({
  aiFlyerApiKeyConfigured,
  aiFlyerProvider,
  libraryFlyers: flyers,
  onCreated: async (flyer) => {
    await loadAll({ force: true })
    openFlyerPreview(flyer)
  },
  onRevised: async (flyer) => {
    await loadAll({ force: true })
    openFlyerPreview(flyer)
  }
})

function canReviseFlyer(flyer: FlyerGroupItem) {
  return canShowAiFlyerRevise.value && canReviseAiFlyer(flyer)
}

function reviseFlyer(flyer: FlyerGroupItem) {
  if (!canReviseFlyer(flyer)) return
  closeFlyerPreview()
  openAiReviseModal(flyer)
}

function revisePreviewFlyer() {
  const flyer = previewFlyer.value
  if (!flyer) return
  reviseFlyer(flyer)
}

function printPreviewFlyer() {
  const flyer = previewFlyer.value
  if (!flyer) return
  printFlyer(flyer)
}

function sharePreviewFlyer() {
  const flyer = previewFlyer.value
  if (!flyer) return
  openShare(flyer)
}

function deletePreviewFlyer() {
  const flyer = previewFlyer.value
  if (!flyer) return
  requestDeleteFlyer(flyer)
}

const canRevisePreviewFlyer = computed(() => {
  const flyer = previewFlyer.value
  if (!flyer) return false
  return canReviseFlyer(flyer)
})

const canSharePreviewFlyer = computed(() => {
  const flyer = previewFlyer.value
  if (!flyer) return false
  return canShareFlyerRow(flyer)
})

const canPrintPreviewFlyer = computed(() => {
  const flyer = previewFlyer.value
  if (!flyer) return false
  return canPrintFlyer(flyer)
})

const previewFlyerPendingApproval = computed(
  () =>
    approvalUiEnabled.value &&
    previewFlyer.value?.approvalStatus === AI_FLYER_APPROVAL_PENDING
)

const canEditAePreviewFlyer = computed(() => {
  const flyer = previewFlyer.value
  if (!flyer || !canEditFlyers.value) return false
  return isFlyerAeEditableMime(flyer.contentType || '')
})

const canHistoryPreviewFlyer = computed(
  () => canEditAePreviewFlyer.value && Boolean(previewFlyer.value?.aeRevisions?.length)
)

function editAePreviewFlyer() {
  const flyer = previewFlyer.value
  if (!flyer) return
  closeFlyerPreview()
  openAeEditor(flyer)
}

function historyPreviewFlyer() {
  const flyer = previewFlyer.value
  if (!flyer) return
  closeFlyerPreview()
  openHistory(flyer)
}

watch(
  [flyersFlagLoaded, flyersMeLoadSucceeded, allowTenantMarketingFlyers],
  ([loaded, succeeded, allowed]) => {
    if (!loaded || !succeeded) return
    if (!allowed) {
      void router.replace('/tenant/dashboard')
      return
    }
    // Always refetch — approve/reject/create on other pages invalidate the payload cache,
    // but SPA navigation must not reuse a stale in-memory list.
    void loadAll({ force: true })
  },
  { immediate: true }
)

onActivated(() => {
  if (!flyersFlagLoaded.value || allowTenantMarketingFlyers.value !== true) return
  void loadAll({ force: true })
})
</script>

<template>
  <div v-if="canUseMarketingFlyers" class="mx-auto w-full min-w-0 max-w-6xl space-y-6 sm:space-y-8">
    <header class="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
      <div class="min-w-0 space-y-1">
        <p class="text-xs font-semibold uppercase tracking-wider text-primary-600">Content</p>
        <h1 class="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl lg:text-3xl">
          Marketing Flyers
        </h1>
        <p class="max-w-2xl text-sm text-zinc-500 sm:text-[15px]">
          Upload flyers and group them with your existing Template categories.
        </p>
      </div>
      <TenantFlyersPageHeaderActions
        v-if="canReadFlyers"
        :categories-path="categoriesManagePath"
        :show-ai-create="canShowAiFlyerCreate"
        :show-add="canAddFlyers"
        :show-approvals="approvalUiEnabled && canApproveFlyers"
        :approvals-badge-label="pendingApprovalsBadgeLabel"
        :create-disabled="uploadPending || aiCreatePending"
        :refresh-pending="pending"
        @ai-create="openAiCreateModal"
        @add="openAddModal"
        @refresh="loadAll({ force: true })"
      />
    </header>

    <div
      v-if="!canReadFlyers"
      class="rounded-xl border border-zinc-200 bg-white px-5 py-10 text-center shadow-sm"
    >
      <p class="text-sm font-medium text-zinc-900">You do not have access to Custom Flyers.</p>
      <p class="mt-1 text-sm text-zinc-500">
        Ask a superadmin to grant
        <code class="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs">marketing:flyers:read</code>
        on your CRM role.
      </p>
    </div>

    <template v-else>
      <div
        v-if="loadError"
        class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        role="alert"
      >
        {{ loadError }}
      </div>

      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex min-w-0 items-center gap-2 text-sm text-zinc-700">
          <span class="shrink-0 font-medium">Filter</span>
          <TenantFilterSelect
            id="flyers-category-filter"
            :model-value="categoryFilter"
            label="Filter by category"
            variant="field"
            :options="categoryFilterOptions"
            class="w-full min-w-0 max-w-xs sm:w-56"
            @update:model-value="setCategoryFilter"
          />
        </div>
        <p class="shrink-0 text-sm text-zinc-500">
          {{ filteredFlyers.length }} flyer{{ filteredFlyers.length === 1 ? '' : 's' }}
        </p>
      </div>

      <TenantFlyerBadgeGuide v-if="!pending && flyers.length" />

      <TenantFlyersGridSkeleton v-if="pending" />

      <TenantFlyerEmptyState
        v-else-if="!filteredFlyers.length"
        :has-flyers-outside-filter="flyers.length > 0"
        :can-add-flyers="canAddFlyers"
        :categories-manage-path="categoriesManagePath"
      />

      <div v-else class="space-y-8">
        <section v-for="group in categoryGroups" :key="group.key" class="space-y-3">
          <div class="flex items-baseline justify-between gap-3">
            <h2 class="text-sm font-semibold uppercase tracking-wider text-zinc-500">
              {{ group.label }}
            </h2>
            <span class="text-xs text-zinc-400">{{ group.items.length }}</span>
          </div>
          <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <li v-for="flyer in group.items" :key="flyer.id" class="flex">
              <TenantFlyerCard
                :flyer="flyer"
                :can-delete="canDeleteFlyers"
                :can-edit-ae="canEditFlyers"
                :can-revise="canReviseFlyer(flyer)"
                :can-print="canPrintFlyer(flyer)"
                :can-share="canShareFlyerRow(flyer)"
                :show-approval-badge="approvalUiEnabled"
                @edit-ae="openAeEditor(flyer)"
                @history="openHistory(flyer)"
                @print="printFlyer(flyer)"
                @view="openFlyerPreview(flyer)"
                @delete="requestDeleteFlyer(flyer)"
                @revise="reviseFlyer(flyer)"
                @share="openShare(flyer)"
                @filter-category="setCategoryFilter"
              />
            </li>
          </ul>
        </section>
      </div>
    </template>

    <TenantAddFlyerModal
      :open="addModalOpen"
      :flyer-name="flyerName"
      :selected-category-id="selectedCategoryId"
      :category-assign-options="categoryAssignOptions"
      :categories-manage-path="categoriesManagePath"
      :has-categories="categories.length > 0"
      :pending-file-name="pendingFlyerFileName"
      :pending-file-size-label="pendingFlyerSizeLabel"
      :pending-content-type="pendingFlyerContentType"
      :pending-preview-url="pendingFlyerPreviewUrl"
      :can-submit="canSubmitFlyer"
      @close="closeAddModal"
      @update:flyer-name="flyerName = $event"
      @update:selected-category-id="selectedCategoryId = $event"
      @file-change="onFlyerFileChange"
      @clear-file="clearPendingFlyerFile"
      @submit="submitFlyerUpload"
    />

    <TenantCreateAiFlyerModal
      :open="aiCreateOpen"
      :is-revise-mode="aiIsReviseMode"
      :revise-preview-url="aiRevisePreviewUrl"
      :flyer-name="aiFlyerName"
      :selected-category-id="aiSelectedCategoryId"
      :prompt="aiPrompt"
      :output-format="aiOutputFormat"
      :reference-attachments="aiReferenceAttachments"
      :library-refs="aiReferenceLibrary.selected.value"
      :reference-count="aiReferenceCount"
      :category-assign-options="categoryAssignOptions"
      :categories-manage-path="categoriesManagePath"
      :has-categories="categories.length > 0"
      :provider-label="aiProviderLabel"
      :api-key-configured="aiFlyerApiKeyConfigured"
      :can-submit="canSubmitAiFlyer"
      :can-attach-more="canAttachAiReferences"
      :pending="aiCreatePending"
      :form-error="aiCreateFormError"
      :can-configure-brand="canConfigureAiFlyerBrand"
      @close="closeAiCreateModal"
      @brand-settings="aiBrandSettings.openSettings"
      @update:flyer-name="aiFlyerName = $event"
      @update:selected-category-id="aiSelectedCategoryId = $event"
      @update:prompt="aiPrompt = $event"
      @update:output-format="aiOutputFormat = $event"
      @reference-files="addAiReferenceFiles"
      @remove-reference="removeAiReferenceAttachment"
      @remove-library-reference="aiReferenceLibrary.remove"
      @pick-library="aiReferenceLibrary.openPicker"
      @submit="submitAiFlyerCreate"
    />

    <TenantAiFlyerLibraryReferencePicker
      v-model:search-query="aiReferenceLibrary.searchQuery.value"
      :open="aiReferenceLibrary.pickerOpen.value"
      :options="aiReferenceLibrary.filtered.value"
      :has-any="aiReferenceLibrary.available.value.length > 0"
      :draft-ids="aiReferenceLibrary.draftIds.value"
      :remaining="aiReferenceLibrary.draftRemaining.value"
      @toggle="aiReferenceLibrary.toggleDraft"
      @confirm="aiReferenceLibrary.confirmPicker"
      @close="aiReferenceLibrary.closePicker"
    />

    <TenantAiFlyerBrandSettingsModal
      :open="aiBrandSettings.open.value"
      :form="aiBrandSettings.form"
      :loading="aiBrandSettings.loading.value"
      :has-loaded-once="aiBrandSettings.hasLoadedOnce.value"
      :saving="aiBrandSettings.saving.value"
      :can-save="aiBrandSettings.canSave.value"
      :error="aiBrandSettings.error.value"
      :show-compliance-assets="allowTenantAiFlyerComplianceAssets === true"
      @close="aiBrandSettings.close"
      @save="aiBrandSettings.save"
    />

    <TenantFlyerUploadLoader
      :open="uploadPending"
      :flyer-name="uploadingFlyerName"
    />

    <TenantAiFlyerGenerateLoader
      :open="aiCreatePending"
      :flyer-name="aiFlyerName"
      :is-revise-mode="aiIsReviseMode"
    />

    <TenantFlyerPreviewModal
      :open="previewOpen"
      :flyer="previewFlyer"
      :file-url="previewFileUrl"
      :file-url-is-pdf="previewFileIsPdf"
      :can-revise="canRevisePreviewFlyer"
      :can-share="canSharePreviewFlyer"
      :can-delete="canDeleteFlyers"
      :can-print="canPrintPreviewFlyer"
      :can-edit-ae="canEditAePreviewFlyer"
      :can-history="canHistoryPreviewFlyer"
      :pending-approval="previewFlyerPendingApproval"
      @close="closeFlyerPreview"
      @edit-ae="editAePreviewFlyer"
      @history="historyPreviewFlyer"
      @revise="revisePreviewFlyer"
      @share="sharePreviewFlyer"
      @print="printPreviewFlyer"
      @delete="deletePreviewFlyer"
    />

    <TenantShareFlyerModal
      :open="shareOpen"
      :flyer-id="shareFlyer?.id"
      :flyer-name="shareFlyer?.name || ''"
      :flyer-image-url="shareFlyer?.imageUrl"
      :flyer-content-type="shareFlyer?.contentType"
      :contacts="shareContacts"
      :filtered-contacts="shareFilteredContacts"
      :selected-count="shareSelectedCount"
      :has-selection="shareHasSelection"
      :mode="shareMode"
      :filtered-lists="shareFilteredLists"
      :selected-list-count="shareSelectedListCount"
      :is-list-selected="isShareListSelected"
      :search-query="shareSearchQuery"
      :pending-load="sharePendingLoad"
      :pending-send="sharePendingSend"
      :load-error="shareLoadError"
      :is-selected="isShareContactSelected"
      @close="closeShare"
      @continue="openShareMessageComposer"
      @refresh="refreshShareContacts"
      @update:search-query="shareSearchQuery = $event"
      @toggle="toggleShareContact"
      @toggle-list="toggleShareList"
      @update:mode="setShareMode"
    />

    <TenantShareFlyerMessageModal
      :open="shareMessageModalOpen"
      :flyer-name="shareFlyer?.name || ''"
      :message-body="shareMessageBody"
      :pending-send="sharePendingSend"
      @close="closeShareMessageComposer"
      @send="sendShare"
      @send-without-message="sendShareWithoutMessage"
      @update:message-body="shareMessageBody = $event"
    />

    <TenantFlyerShareSendingLoader
      :open="sharePendingSend"
      :flyer-name="shareFlyer?.name || ''"
      :summary="flyerShareSendingSummary(shareSelectedCount, shareSelectedListCount)"
    />

    <TenantFlyerShareResultModal
      :result="shareResult"
      @close="dismissShareResult"
      @retry="retryShare"
    />

    <TenantFlyerPrintPreviewModal
      :open="printPreview.open.value"
      :flyer-label="printPreview.subtitle.value ? `${printPreview.target.value?.title ?? ''} · ${printPreview.subtitle.value}` : (printPreview.target.value?.title ?? '')"
      :print-url="printPreview.target.value?.url ?? ''"
      :file-name="printPreview.target.value?.fileName ?? ''"
      auto-print
      @close="printPreview.closePreview()"
    />

    <TenantFlyerAeEditorModal
      :open="aeEditorOpen"
      :flyer="aeEditorFlyer"
      :base="aeEditorBase"
      @close="closeAeEditor"
      @saved="onAeVersionChanged"
    />

    <TenantFlyerVersionHistoryModal
      :flyer-name="historyFlyer?.name ?? null"
      :rows="historyRows"
      :can-use="canEditFlyers"
      :busy="switching"
      @close="closeHistory"
      @view="viewRevision"
      @edit="editRevision"
      @print="printRevision"
      @use="requestUse"
    />

    <TenantFlyerPreviewModal
      :open="!!versionPreviewFlyer"
      :flyer="versionPreviewFlyer"
      :file-url="versionPreviewUrl"
      :file-url-is-pdf="versionPreviewIsPdf"
      @close="closeVersionPreview"
      @print="printPreviewedRevision"
    />

    <ClientConfirmationModal
      :open="pendingUseRevision !== null"
      :title="FLYER_VERSION_USE_CONFIRM_TITLE"
      :message="useConfirmMessage"
      :confirm-text="FLYER_VERSION_USE_CONFIRM_TEXT"
      :confirm-loading="switching"
      @confirm="confirmUse"
      @cancel="cancelUse"
    />

    <ClientConfirmationModal
      :open="!!flyerToDelete"
      :title="flyerDeleteConfirmTitle"
      :message="deleteModalMessage"
      :confirm-text="flyerDeleteConfirmText"
      variant="danger"
      :confirm-loading="deleteConfirmLoading"
      @confirm="confirmDeleteFlyer"
      @cancel="cancelDeleteFlyer"
    />
  </div>
  <TenantFlyersPageSkeleton v-else-if="!flyersFlagLoaded" />
</template>
