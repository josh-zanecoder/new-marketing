<script setup lang="ts">
import {
  FLYER_VERSION_USE_CONFIRM_TEXT,
  FLYER_VERSION_USE_CONFIRM_TITLE
} from '~~/shared/constants/flyerVersionHistoryCopy'
import { AI_FLYER_CREATE_BUTTON_LABEL } from '~~/shared/constants/aiFlyerCreateCopy'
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
  allowTenantMarketingFlyers,
  allowTenantAiFlyers,
  aiFlyerProvider,
  aiFlyerApiKeyConfigured,
  loadDefaultCampaignSender,
  loaded: flyersFlagLoaded
} = useDefaultCampaignSender()
void loadDefaultCampaignSender()

const canUseMarketingFlyers = computed(
  () => flyersFlagLoaded.value && allowTenantMarketingFlyers.value === true
)

const { canCreateAiFlyers, canReviseAiFlyers } = useMarketingFlyersPermissions()

const {
  open: shareOpen,
  flyer: shareFlyer,
  contacts: shareContacts,
  filteredContacts: shareFilteredContacts,
  selectedCount: shareSelectedCount,
  searchQuery: shareSearchQuery,
  pendingLoad: sharePendingLoad,
  pendingSend: sharePendingSend,
  loadError: shareLoadError,
  canShareFlyerRow,
  openShare,
  closeShare,
  toggleContact: toggleShareContact,
  isSelected: isShareContactSelected,
  sendShare,
  loadContacts: refreshShareContacts
} = useShareFlyerToContacts()

const canShowAiFlyerCreate = computed(
  () =>
    canUseMarketingFlyers.value &&
    allowTenantAiFlyers.value === true &&
    canCreateAiFlyers.value
)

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
  referenceAttachments: aiReferenceAttachments,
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
  [flyersFlagLoaded, allowTenantMarketingFlyers],
  ([loaded, allowed]) => {
    if (!loaded) return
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
    <header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="min-w-0 space-y-1">
        <p class="text-xs font-semibold uppercase tracking-wider text-primary-600">Content</p>
        <h1 class="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl lg:text-3xl">
          Marketing Flyers
        </h1>
        <p class="max-w-2xl text-sm text-zinc-500 sm:text-[15px]">
          Upload flyers and group them with your existing Template categories.
        </p>
      </div>
      <div v-if="canReadFlyers" class="flex flex-wrap items-center gap-2">
        <NuxtLink
          :to="categoriesManagePath"
          class="inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-700 shadow-sm hover:bg-zinc-50"
        >
          Manage categories
        </NuxtLink>
        <button
          v-if="canShowAiFlyerCreate"
          type="button"
          class="inline-flex items-center justify-center rounded-xl border border-primary-200 bg-primary-50 px-4 py-2.5 text-sm font-semibold text-primary-700 shadow-sm hover:bg-primary-100 disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="uploadPending || aiCreatePending"
          @click="openAiCreateModal"
        >
          {{ AI_FLYER_CREATE_BUTTON_LABEL }}
        </button>
        <button
          v-if="canAddFlyers"
          type="button"
          class="inline-flex items-center justify-center rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="uploadPending || aiCreatePending"
          @click="openAddModal"
        >
          Add flyer
        </button>
        <NuxtLink
          v-if="approvalUiEnabled && canApproveFlyers"
          to="/tenant/flyers/approvals"
          class="inline-flex items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-950 shadow-sm hover:bg-amber-100"
        >
          Flyer approvals
        </NuxtLink>
        <TenantRefreshIconButton
          label="Refresh flyers"
          :pending="pending"
          @click="() => loadAll({ force: true })"
        />
      </div>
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

      <div v-if="pending" class="space-y-4">
        <div v-for="n in 3" :key="n" class="h-40 animate-pulse rounded-2xl border border-zinc-200 bg-white" />
      </div>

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
            <li v-for="flyer in group.items" :key="flyer.id">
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
      :reference-attachments="aiReferenceAttachments"
      :category-assign-options="categoryAssignOptions"
      :categories-manage-path="categoriesManagePath"
      :has-categories="categories.length > 0"
      :provider-label="aiProviderLabel"
      :api-key-configured="aiFlyerApiKeyConfigured"
      :can-submit="canSubmitAiFlyer"
      :can-attach-more="canAttachAiReferences"
      :pending="aiCreatePending"
      :form-error="aiCreateFormError"
      @close="closeAiCreateModal"
      @update:flyer-name="aiFlyerName = $event"
      @update:selected-category-id="aiSelectedCategoryId = $event"
      @update:prompt="aiPrompt = $event"
      @reference-files="addAiReferenceFiles"
      @remove-reference="removeAiReferenceAttachment"
      @submit="submitAiFlyerCreate"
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
      :flyer-name="shareFlyer?.name || ''"
      :flyer-image-url="shareFlyer?.imageUrl"
      :contacts="shareContacts"
      :filtered-contacts="shareFilteredContacts"
      :selected-count="shareSelectedCount"
      :search-query="shareSearchQuery"
      :pending-load="sharePendingLoad"
      :pending-send="sharePendingSend"
      :load-error="shareLoadError"
      :is-selected="isShareContactSelected"
      @close="closeShare"
      @send="sendShare"
      @refresh="refreshShareContacts"
      @update:search-query="shareSearchQuery = $event"
      @toggle="toggleShareContact"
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
</template>
