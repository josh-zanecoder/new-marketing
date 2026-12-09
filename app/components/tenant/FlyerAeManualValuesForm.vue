<script setup lang="ts">
import {
  FLYER_AE_FIELD_EMAIL,
  FLYER_AE_FIELD_LABELS,
  FLYER_AE_FIELD_NAME,
  FLYER_AE_FIELD_NMLS,
  FLYER_AE_FIELD_PHONE,
  FLYER_AE_FIELD_SAMPLES,
  type FlyerAeField
} from '~~/shared/constants/flyerAePlacement'
import { FLYER_AE_PRINT_MANUAL_HINT, FLYER_AE_PRINT_TYPED_IN_HINT } from '~~/shared/constants/flyerAePrintCopy'
import { FLYER_AE_MANUAL_VALUE_MAX_LENGTH, FLYER_AE_PRINT_SOURCE_MANUAL } from '~~/shared/constants/flyerAePrintSource'
import type { FlyerAePrintSource } from '~~/shared/constants/flyerAePrintSource'
import type { FlyerAeValues } from '~~/shared/types/flyerAePlacement'
import { formatUsPhoneNumber } from '~~/shared/utils/formatUsPhoneNumber'
import { FLYER_AE_FIELD_ICONS } from '~/utils/flyerAeFieldIcons'

defineProps<{
  values: FlyerAeValues
  /** Typed-in starts empty; other options show the AE / self values being edited. */
  source: FlyerAePrintSource
}>()

const emit = defineEmits<{
  update: [field: FlyerAeField, value: string]
}>()

const INPUT_TYPES: Record<FlyerAeField, string> = {
  [FLYER_AE_FIELD_NAME]: 'text',
  [FLYER_AE_FIELD_PHONE]: 'tel',
  [FLYER_AE_FIELD_EMAIL]: 'email',
  [FLYER_AE_FIELD_NMLS]: 'text'
}

/** Contact numbers show and save in US format `(123) 123-1234`. */
function displayValue(field: FlyerAeField, value: string): string {
  return field === FLYER_AE_FIELD_PHONE ? formatUsPhoneNumber(value) : value
}

function onInput(field: FlyerAeField, event: Event) {
  const input = event.target as HTMLInputElement
  const value = displayValue(field, input.value)
  // Write back so digits past the US limit disappear (the bound value may not change).
  if (input.value !== value) input.value = value
  emit('update', field, value)
}
const { contactCopy, contactFields } = useFlyerContactCopy()
</script>

<template>
  <div class="space-y-3">
    <p class="text-xs text-slate-500">
      {{ source === FLYER_AE_PRINT_SOURCE_MANUAL ? contactCopy(FLYER_AE_PRINT_TYPED_IN_HINT) : contactCopy(FLYER_AE_PRINT_MANUAL_HINT) }}
    </p>
    <label v-for="field in contactFields" :key="field" class="block">
      <span class="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600">
        <component :is="FLYER_AE_FIELD_ICONS[field]" class="h-3.5 w-3.5 text-primary-600" aria-hidden="true" />
        {{ contactCopy(FLYER_AE_FIELD_LABELS[field]) }}
      </span>
      <input
        :type="INPUT_TYPES[field]"
        :value="displayValue(field, values[field])"
        :placeholder="`e.g. ${FLYER_AE_FIELD_SAMPLES[field]}`"
        :maxlength="FLYER_AE_MANUAL_VALUE_MAX_LENGTH"
        class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
        @input="onInput(field, $event)"
      >
    </label>
  </div>
</template>
