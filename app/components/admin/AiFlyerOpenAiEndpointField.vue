<script setup lang="ts">
import { useAiFlyerOpenAiEndpointPicker } from '~/composables/admin/tenants/useAiFlyerOpenAiEndpointPicker'
import {
  AI_FLYER_OPENAI_BASE_URL_HINT,
  AI_FLYER_OPENAI_BASE_URL_INVALID_MESSAGE,
  AI_FLYER_OPENAI_DEFAULT_BASE_URL
} from '~~/shared/constants/aiFlyerOpenAiBaseUrl'
import { AI_FLYER_OPENAI_ENDPOINT_PICKER_LABEL } from '~~/shared/constants/aiFlyerOpenAiEndpointPresets'

defineProps<{
  valid: boolean
  disabled: boolean
}>()

const baseUrl = defineModel<string>({ required: true })

const picker = useAiFlyerOpenAiEndpointPicker(baseUrl)
</script>

<template>
  <div>
    <p class="block text-xs font-medium text-slate-700">API endpoint</p>
    <p class="mt-0.5 text-xs text-slate-500">{{ AI_FLYER_OPENAI_BASE_URL_HINT }}</p>

    <div class="mt-2 grid gap-2 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
      <div>
        <label for="ai-flyer-openai-endpoint-region" class="sr-only">
          {{ AI_FLYER_OPENAI_ENDPOINT_PICKER_LABEL }}
        </label>
        <select
          id="ai-flyer-openai-endpoint-region"
          v-model="picker.selected.value"
          class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
          :disabled="disabled"
        >
          <option v-for="option in picker.options" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </div>

      <div>
        <label for="ai-flyer-openai-base-url" class="sr-only">API base URL</label>
        <input
          id="ai-flyer-openai-base-url"
          v-model="baseUrl"
          type="url"
          inputmode="url"
          autocomplete="off"
          spellcheck="false"
          :placeholder="AI_FLYER_OPENAI_DEFAULT_BASE_URL"
          class="w-full rounded-xl border bg-white px-3 py-2 font-mono text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:outline-none focus:ring-[3px]"
          :class="
            valid
              ? 'border-slate-200 focus:border-primary-300 focus:ring-primary-500/20'
              : 'border-red-300 focus:border-red-400 focus:ring-red-500/20'
          "
          :aria-invalid="!valid"
          :disabled="disabled"
        >
      </div>
    </div>

    <p v-if="!valid" class="mt-1 text-xs text-red-600" role="alert">
      {{ AI_FLYER_OPENAI_BASE_URL_INVALID_MESSAGE }}
    </p>
    <p v-else-if="picker.note.value" class="mt-1 text-xs text-amber-700">
      {{ picker.note.value }}
    </p>
  </div>
</template>
