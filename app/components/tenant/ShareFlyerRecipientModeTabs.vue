<script setup lang="ts">
import {
  FLYER_SHARE_RECIPIENT_MODE_OPTIONS,
  type FlyerShareRecipientMode
} from '~~/shared/constants/flyerShareRecipientMode'

defineProps<{
  mode: FlyerShareRecipientMode
  disabled: boolean
}>()

const emit = defineEmits<{ 'update:mode': [value: FlyerShareRecipientMode] }>()
</script>

<template>
  <div class="inline-flex w-full rounded-xl bg-slate-100 p-1" role="tablist">
    <button
      v-for="option in FLYER_SHARE_RECIPIENT_MODE_OPTIONS"
      :key="option.value"
      type="button"
      role="tab"
      :aria-selected="mode === option.value"
      class="flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold transition disabled:opacity-50"
      :class="
        mode === option.value
          ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200'
          : 'text-slate-500 hover:text-slate-800'
      "
      :disabled="disabled"
      @click="emit('update:mode', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>
