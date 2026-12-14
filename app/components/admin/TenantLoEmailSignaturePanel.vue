<script setup lang="ts">
import {
  LO_EMAIL_SIGNATURE_MERGE_TOKENS,
  formatLoEmailSignatureHtml,
  getDefaultLoEmailSignatureHtmlTemplate,
  normalizeLoEmailSignatureHtml,
  renderLoEmailSignatureHtml
} from '~~/shared/emailLoSignature'
import { fetchErrorMessage } from '~/utils/fetchErrorMessage'

const props = defineProps<{
  dbName: string
  /** Saved HTML from registry; null = using built-in default. */
  modelValue: string | null
}>()

const emit = defineEmits<{
  saved: [html: string | null]
}>()

const draft = ref('')
const saving = ref(false)
const error = ref('')
const savedFlash = ref(false)
let savedFlashTimer: ReturnType<typeof setTimeout> | null = null

function loadDraft(raw: string | null | undefined) {
  const source = raw?.trim() || getDefaultLoEmailSignatureHtmlTemplate()
  draft.value = formatLoEmailSignatureHtml(source)
}

watch(
  () => props.modelValue,
  (next) => {
    loadDraft(next)
  },
  { immediate: true }
)

const previewHtml = computed(() =>
  renderLoEmailSignatureHtml(draft.value, {
    name: 'Sara Bertocchi',
    title: 'Loan Officer',
    phone: '(586) 894-7969',
    email: 's.bertocchi@sistarmortgage.com',
    nmls: '123456'
  })
)

const baselineHtml = computed(
  () => props.modelValue?.trim() || getDefaultLoEmailSignatureHtmlTemplate()
)

const isDirty = computed(
  () =>
    normalizeLoEmailSignatureHtml(draft.value) !==
    normalizeLoEmailSignatureHtml(baselineHtml.value)
)

function insertToken(token: string) {
  draft.value = `${draft.value.trimEnd()}\n${token}\n`
}

function resetToDefault() {
  loadDraft(null)
}

async function save() {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    const bodyHtml = formatLoEmailSignatureHtml(draft.value).trim()
    // Saving the built-in default clears the override so future product updates apply.
    const defaultHtml = getDefaultLoEmailSignatureHtmlTemplate()
    const loEmailSignatureHtml =
      !bodyHtml ||
      normalizeLoEmailSignatureHtml(bodyHtml) === normalizeLoEmailSignatureHtml(defaultHtml)
        ? null
        : bodyHtml

    const res = await $fetch<{
      ok: boolean
      tenant?: { loEmailSignatureHtml?: string | null }
    }>(`/api/v1/admin/tenants/db/${encodeURIComponent(props.dbName)}/lo-email-signature-html`, {
      method: 'PATCH',
      body: { loEmailSignatureHtml }
    })
    const next = res.tenant?.loEmailSignatureHtml ?? loEmailSignatureHtml
    emit('saved', next ?? null)
    loadDraft(next)
    savedFlash.value = true
    if (savedFlashTimer) clearTimeout(savedFlashTimer)
    savedFlashTimer = setTimeout(() => {
      savedFlash.value = false
    }, 2000)
  } catch (err) {
    error.value = fetchErrorMessage(err) || 'Failed to save signature HTML'
  } finally {
    saving.value = false
  }
}

onBeforeUnmount(() => {
  if (savedFlashTimer) clearTimeout(savedFlashTimer)
})
</script>

<template>
  <div class="flex flex-col gap-5">
    <header class="space-y-1">
      <h2 class="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
        LO email signature
      </h2>
      <p class="max-w-3xl text-sm text-slate-600">
        Full HTML template appended under campaign emails when the
        <strong>LO email signature</strong> permission is on. Use merge tokens for the From
        sender’s LO fields. Leave as the default or clear to the built-in Sistar layout.
      </p>
    </header>

    <div class="flex flex-wrap gap-2">
      <button
        v-for="item in LO_EMAIL_SIGNATURE_MERGE_TOKENS"
        :key="item.token"
        type="button"
        class="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-700 hover:border-primary-300 hover:bg-primary-50"
        :title="item.description"
        @click="insertToken(item.token)"
      >
        {{ item.token }}
      </button>
      <button
        type="button"
        class="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
        @click="resetToDefault"
      >
        Reset to default
      </button>
    </div>

    <div class="grid gap-5 lg:grid-cols-2 lg:items-stretch">
      <div class="flex min-h-0 min-w-0 flex-col gap-2">
        <label class="block text-sm font-medium text-slate-800" for="lo-sig-html">
          Signature HTML
        </label>
        <textarea
          id="lo-sig-html"
          v-model="draft"
          spellcheck="false"
          class="min-h-[32rem] w-full flex-1 resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs leading-relaxed text-slate-800 shadow-sm focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-200 lg:min-h-[36rem]"
        />
      </div>
      <div class="flex min-h-0 min-w-0 flex-col gap-2">
        <div class="text-sm font-medium text-slate-800">Preview</div>
        <!-- eslint-disable vue/no-v-html -- admin signature HTML preview -->
        <div
          class="min-h-[32rem] flex-1 overflow-auto rounded-lg border border-slate-200 bg-white p-4 shadow-sm lg:min-h-[36rem]"
          v-html="previewHtml"
        />
        <!-- eslint-enable vue/no-v-html -->
      </div>
    </div>

    <div
      v-if="error"
      class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
    >
      {{ error }}
    </div>

    <div
      class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4"
    >
      <div class="flex flex-wrap items-center gap-3">
        <button
          type="button"
          class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="saving || !isDirty"
          @click="save"
        >
          {{ saving ? 'Saving…' : 'Save signature HTML' }}
        </button>
        <span v-if="savedFlash" class="text-sm text-emerald-700">Saved</span>
        <span v-else-if="!props.modelValue" class="text-sm text-slate-500">
          Using built-in default (no custom HTML saved yet)
        </span>
        <span v-else-if="isDirty" class="text-sm text-amber-700">Unsaved changes</span>
      </div>
    </div>
  </div>
</template>
