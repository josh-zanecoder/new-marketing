import { fetchErrorMessage } from '~/utils/fetchErrorMessage'
import { useAiFlyerBrandApi } from '~/composables/useAiFlyerBrandApi'
import { useAiFlyerBrandGuidelinesForm } from '~/composables/useAiFlyerBrandGuidelinesForm'
import {
  AI_FLYER_BRAND_OVERRIDE_LOAD_ERROR,
  AI_FLYER_BRAND_OVERRIDE_SAVE_ERROR,
  AI_FLYER_BRAND_OVERRIDE_SAVED_TOAST
} from '~~/shared/constants/aiFlyerBrandOverrideCopy'
import type { AiFlyerBrandGuidelines } from '~~/shared/utils/parseAiFlyerBrandGuidelines'

/** Tenant brand override modal: load, edit, and save AI flyer brand guidelines. */
export function useTenantAiFlyerBrandSettings() {
  const toast = useAppToast()
  const api = useAiFlyerBrandApi()

  const open = ref(false)
  const loading = ref(false)
  const hasLoadedOnce = ref(false)
  const saving = ref(false)
  const error = ref('')
  const saved = ref<AiFlyerBrandGuidelines | null>(null)

  const form = useAiFlyerBrandGuidelinesForm({ saved: () => saved.value, error })
  const canSave = computed(
    () => hasLoadedOnce.value && !loading.value && !saving.value && form.isDirty.value
  )

  async function load() {
    loading.value = true
    error.value = ''
    try {
      const res = await api.fetchAiFlyerBrand()
      saved.value = res.aiFlyerBrandGuidelines
      form.syncFromSaved()
      hasLoadedOnce.value = true
    } catch (e) {
      error.value = fetchErrorMessage(e, AI_FLYER_BRAND_OVERRIDE_LOAD_ERROR)
    } finally {
      loading.value = false
    }
  }

  function openSettings() {
    open.value = true
    void load()
  }

  function close() {
    if (saving.value) return
    open.value = false
    error.value = ''
    form.syncFromSaved()
  }

  async function save() {
    if (!canSave.value) return
    saving.value = true
    error.value = ''
    try {
      const res = await api.saveAiFlyerBrand(form.draftGuidelines.value)
      saved.value = res.aiFlyerBrandGuidelines
      toast.success(AI_FLYER_BRAND_OVERRIDE_SAVED_TOAST)
      open.value = false
    } catch (e) {
      error.value = fetchErrorMessage(e, AI_FLYER_BRAND_OVERRIDE_SAVE_ERROR)
    } finally {
      saving.value = false
    }
  }

  return { open, loading, hasLoadedOnce, saving, error, form, canSave, openSettings, close, save }
}
