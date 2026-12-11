import {
  AI_FLYER_CREATE_PROMPT_MAX_LENGTH,
  AI_FLYER_CREATE_REFERENCES_MAX
} from '~~/shared/constants/aiFlyerCreateCopy'
import {
  AI_FLYER_CREATE_MODE_CREATE,
  AI_FLYER_CREATE_MODE_REVISE,
  type AiFlyerCreateMode
} from '~~/shared/constants/aiFlyerCreateMode'
import {
  AI_FLYER_REVISE_NOT_AI_MESSAGE,
  AI_FLYER_REVISE_SUCCESS_TOAST
} from '~~/shared/constants/aiFlyerReviseCopy'
import { MARKETING_EMBED_OVERLAY_AI_FLYER_CREATE } from '~~/shared/constants/marketingEmbedOverlaySources'
import {
  AI_FLYER_CREATED_PENDING_APPROVAL_TOAST,
  AI_FLYER_CREATED_TOAST
} from '~~/shared/constants/flyerApprovalCopy'
import { AI_FLYER_APPROVAL_PENDING } from '~~/shared/aiFlyerApproval'
import { normalizeFlyerName } from '~~/shared/utils/normalizeFlyerName'
import { FLYER_NAME_MAX_LENGTH } from '~~/shared/constants/flyerCategory'
import { AI_FLYER_PROVIDER_LABELS, type AiFlyerProvider } from '~~/shared/constants/aiFlyerProvider'
import { validateAiFlyerCreateInput } from '~~/shared/utils/validateAiFlyerCreateInput'
import { validateAiFlyerReferenceFiles } from '~~/shared/utils/validateAiFlyerReferenceFiles'
import { canReviseAiFlyer } from '~~/shared/utils/canReviseAiFlyer'
import { isFlyerImageMime } from '~~/shared/utils/flyerUpload'
import { formatFlyerFileSize } from '~~/shared/utils/formatFlyerFileSize'
import type { FlyerGroupItem } from '~~/shared/utils/groupFlyersByCategory'
import { readFlyerFileAsDataUrl } from '~/utils/readFlyerFileAsDataUrl'
import { fetchErrorMessage } from '~/utils/fetchErrorMessage'
import type { TenantFlyerRow } from '~/composables/useFlyerApi'
import { useMarketingEmbedOverlay } from '~/composables/useMarketingEmbedOverlay'
import { useAiFlyerLibraryReferences } from '~/composables/useAiFlyerLibraryReferences'
import { AI_FLYER_LIBRARY_REFERENCE_BODY_KEY } from '~~/shared/constants/aiFlyerLibraryReference'
import {
  AI_FLYER_OUTPUT_FORMAT_BODY_KEY,
  AI_FLYER_OUTPUT_FORMAT_IMAGE,
  type AiFlyerOutputFormat
} from '~~/shared/constants/aiFlyerOutputFormat'

export type AiFlyerReferenceAttachment = {
  id: string
  file: File
  name: string
  contentType: string
  sizeLabel: string
  previewUrl: string
}

function newAttachmentId(): string {
  return `ref-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function useCreateAiFlyerModal(options: {
  aiFlyerApiKeyConfigured: Ref<boolean> | ComputedRef<boolean>
  aiFlyerProvider: Ref<AiFlyerProvider | null> | ComputedRef<AiFlyerProvider | null>
  /** Tenant flyer library — source for "Choose from my flyers". */
  libraryFlyers: Ref<ReadonlyArray<TenantFlyerRow>> | ComputedRef<ReadonlyArray<TenantFlyerRow>>
  onCreated?: (flyer: TenantFlyerRow) => void | Promise<void>
  onRevised?: (flyer: TenantFlyerRow) => void | Promise<void>
}) {
  const toast = useAppToast()
  const { tenantFetchInit } = useTenantMarketingApi()

  const open = ref(false)
  const pending = ref(false)
  const formError = ref('')
  const mode = ref<AiFlyerCreateMode>(AI_FLYER_CREATE_MODE_CREATE)
  const reviseFlyerId = ref<string | null>(null)
  const revisePreviewUrl = ref('')
  const flyerName = ref('')
  const selectedCategoryId = ref('')
  const prompt = ref('')
  const outputFormat = ref<AiFlyerOutputFormat>(AI_FLYER_OUTPUT_FORMAT_IMAGE)
  const referenceAttachments = ref<AiFlyerReferenceAttachment[]>([])
  const library = useAiFlyerLibraryReferences({
    flyers: options.libraryFlyers,
    slotsForLibrary: computed(() => AI_FLYER_CREATE_REFERENCES_MAX - referenceAttachments.value.length),
    excludeId: reviseFlyerId
  })
  const referenceCount = computed(
    () => referenceAttachments.value.length + library.selected.value.length
  )

  /** Hide CRM Back/header for the modal and the generate loader. */
  const embedOverlayOpen = computed(() => open.value || pending.value)
  useMarketingEmbedOverlay(MARKETING_EMBED_OVERLAY_AI_FLYER_CREATE, embedOverlayOpen)

  const isReviseMode = computed(() => mode.value === AI_FLYER_CREATE_MODE_REVISE)

  const providerLabel = computed(() => {
    const provider = options.aiFlyerProvider.value
    return provider ? AI_FLYER_PROVIDER_LABELS[provider] : null
  })

  const canSubmit = computed(() => {
    const name = normalizeFlyerName(flyerName.value).slice(0, FLYER_NAME_MAX_LENGTH)
    const text = prompt.value.trim()
    const reviseReady =
      !isReviseMode.value || Boolean(reviseFlyerId.value && revisePreviewUrl.value)
    return Boolean(
      name &&
        text &&
        text.length <= AI_FLYER_CREATE_PROMPT_MAX_LENGTH &&
        options.aiFlyerApiKeyConfigured.value &&
        !pending.value &&
        reviseReady
    )
  })

  const canAttachMore = computed(() => referenceCount.value < AI_FLYER_CREATE_REFERENCES_MAX)

  function revokeAttachmentPreview(attachment: AiFlyerReferenceAttachment) {
    if (!attachment.previewUrl) return
    if (import.meta.client) URL.revokeObjectURL(attachment.previewUrl)
  }

  function clearReferenceAttachments() {
    for (const attachment of referenceAttachments.value) {
      revokeAttachmentPreview(attachment)
    }
    referenceAttachments.value = []
    library.clear()
  }

  function resetFormFields() {
    formError.value = ''
    flyerName.value = ''
    selectedCategoryId.value = ''
    prompt.value = ''
    outputFormat.value = AI_FLYER_OUTPUT_FORMAT_IMAGE
    reviseFlyerId.value = null
    revisePreviewUrl.value = ''
    clearReferenceAttachments()
  }

  function openModal() {
    mode.value = AI_FLYER_CREATE_MODE_CREATE
    resetFormFields()
    open.value = true
  }

  function openReviseModal(flyer: FlyerGroupItem) {
    if (!canReviseAiFlyer(flyer)) {
      toast.error(AI_FLYER_REVISE_NOT_AI_MESSAGE)
      return
    }
    mode.value = AI_FLYER_CREATE_MODE_REVISE
    formError.value = ''
    reviseFlyerId.value = flyer.id
    revisePreviewUrl.value = flyer.imageUrl
    flyerName.value = flyer.name
    selectedCategoryId.value = flyer.categoryId?.trim() || ''
    prompt.value = ''
    clearReferenceAttachments()
    open.value = true
  }

  function closeModal() {
    if (pending.value) return
    open.value = false
    formError.value = ''
    clearReferenceAttachments()
    reviseFlyerId.value = null
    revisePreviewUrl.value = ''
    mode.value = AI_FLYER_CREATE_MODE_CREATE
  }

  function removeReferenceAttachment(id: string) {
    const next: AiFlyerReferenceAttachment[] = []
    for (const attachment of referenceAttachments.value) {
      if (attachment.id === id) {
        revokeAttachmentPreview(attachment)
        continue
      }
      next.push(attachment)
    }
    referenceAttachments.value = next
  }

  function addReferenceFiles(fileList: FileList | File[] | null) {
    formError.value = ''
    if (!fileList) return
    const incoming = Array.from(fileList)
    if (!incoming.length) return

    const validated = validateAiFlyerReferenceFiles(
      incoming.map((file) => ({
        name: file.name,
        type: file.type,
        size: file.size
      })),
      { existingCount: referenceCount.value }
    )
    if (!validated.ok) {
      formError.value = validated.message
      return
    }

    const added: AiFlyerReferenceAttachment[] = []
    for (const file of incoming) {
      const previewUrl =
        import.meta.client && isFlyerImageMime(file.type)
          ? URL.createObjectURL(file)
          : ''
      added.push({
        id: newAttachmentId(),
        file,
        name: file.name,
        contentType: file.type,
        sizeLabel: formatFlyerFileSize(file.size),
        previewUrl
      })
    }
    referenceAttachments.value = [...referenceAttachments.value, ...added]
  }

  function onReferenceFilesChange(event: Event) {
    const input = event.target as HTMLInputElement | null
    addReferenceFiles(input?.files ?? null)
    if (input) input.value = ''
  }

  async function buildReferencePayload() {
    const references: Array<{ dataUrl: string; fileName: string }> = []
    for (const attachment of referenceAttachments.value) {
      const dataUrl = await readFlyerFileAsDataUrl(attachment.file)
      references.push({ dataUrl, fileName: attachment.name })
    }
    return references
  }

  async function submitCreate() {
    formError.value = ''
    const validated = validateAiFlyerCreateInput({
      flyerName: flyerName.value,
      prompt: prompt.value,
      apiKeyConfigured: options.aiFlyerApiKeyConfigured.value
    })
    if (!validated.ok) {
      formError.value = validated.message
      return
    }

    pending.value = true
    try {
      const references = await buildReferencePayload()

      if (isReviseMode.value && reviseFlyerId.value) {
        const res = await $fetch<{
          ok: boolean
          flyer: TenantFlyerRow
          provider?: string
          model?: string
        }>(`/api/v1/tenant/flyers/${encodeURIComponent(reviseFlyerId.value)}/ai-revise`, {
          ...tenantFetchInit({
            method: 'POST',
            body: {
              name: validated.name,
              prompt: validated.prompt,
              categoryId: selectedCategoryId.value || null,
              references,
              [AI_FLYER_LIBRARY_REFERENCE_BODY_KEY]: library.selectedIds.value
            },
            timeout: 180000
          })
        })
        await options.onRevised?.(res.flyer)
        toast.success(AI_FLYER_REVISE_SUCCESS_TOAST)
      } else {
        const res = await $fetch<{
          ok: boolean
          flyer: TenantFlyerRow
          provider?: string
          model?: string
        }>('/api/v1/tenant/flyers/ai-create', {
          ...tenantFetchInit({
            method: 'POST',
            body: {
              name: validated.name,
              prompt: validated.prompt,
              categoryId: selectedCategoryId.value || null,
              [AI_FLYER_OUTPUT_FORMAT_BODY_KEY]: outputFormat.value,
              references,
              [AI_FLYER_LIBRARY_REFERENCE_BODY_KEY]: library.selectedIds.value
            },
            timeout: 180000
          })
        })
        await options.onCreated?.(res.flyer)
        toast.success(
          res.flyer.approvalStatus === AI_FLYER_APPROVAL_PENDING
            ? AI_FLYER_CREATED_PENDING_APPROVAL_TOAST
            : AI_FLYER_CREATED_TOAST
        )
      }

      open.value = false
      formError.value = ''
      clearReferenceAttachments()
      reviseFlyerId.value = null
      revisePreviewUrl.value = ''
      mode.value = AI_FLYER_CREATE_MODE_CREATE
    } catch (e) {
      formError.value = fetchErrorMessage(
        e,
        isReviseMode.value ? 'Could not revise flyer' : 'Could not generate flyer'
      )
    } finally {
      pending.value = false
    }
  }

  if (import.meta.client) {
    onUnmounted(clearReferenceAttachments)
  }

  return {
    open,
    pending,
    formError,
    mode,
    isReviseMode,
    reviseFlyerId,
    revisePreviewUrl,
    flyerName,
    selectedCategoryId,
    prompt,
    outputFormat,
    referenceAttachments,
    referenceCount,
    library,
    providerLabel,
    canSubmit,
    canAttachMore,
    openModal,
    openReviseModal,
    closeModal,
    submitCreate,
    addReferenceFiles,
    onReferenceFilesChange,
    removeReferenceAttachment
  }
}
