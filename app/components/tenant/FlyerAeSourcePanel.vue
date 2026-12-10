<script setup lang="ts">
import type { FlyerAeField } from '~~/shared/constants/flyerAePlacement'
import { FLYER_AE_PRINT_STEP_SOURCE } from '~~/shared/constants/flyerAePrintCopy'
import {
  FLYER_AE_PRINT_SOURCE_AE,
  type FlyerAePrintSource
} from '~~/shared/constants/flyerAePrintSource'
import type { FlyerAeValues } from '~~/shared/types/flyerAePlacement'
import type { FlyerAeDirectoryEntry } from '~~/shared/types/flyerAePrint'

defineProps<{
  source: FlyerAePrintSource
  entries: FlyerAeDirectoryEntry[]
  hasAes: boolean
  search: string
  selectedAeEmail: string
  /** Editable details for every source (typed values, or the AE/self values showing). */
  values: FlyerAeValues
  directoryPending: boolean
  directoryError: string
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:source': [source: FlyerAePrintSource]
  'update:search': [value: string]
  selectAe: [email: string]
  editValue: [field: FlyerAeField, value: string]
}>()
</script>

<template>
  <section class="space-y-2">
    <h4 class="text-sm font-semibold text-slate-800">{{ FLYER_AE_PRINT_STEP_SOURCE }}</h4>
    <TenantFlyerAePrintSourceOptions
      :model-value="source"
      :disabled="disabled"
      @update:model-value="emit('update:source', $event)"
    />
    <TenantFlyerAeDirectoryPicker
      v-if="source === FLYER_AE_PRINT_SOURCE_AE"
      :entries="entries"
      :has-aes="hasAes"
      :search="search"
      :selected-email="selectedAeEmail"
      :pending="directoryPending"
      :error="directoryError"
      @update:search="emit('update:search', $event)"
      @select="emit('selectAe', $event)"
    />
    <TenantFlyerAeManualValuesForm
      :source="source"
      :values="values"
      @update="(field, value) => emit('editValue', field, value)"
    />
  </section>
</template>
