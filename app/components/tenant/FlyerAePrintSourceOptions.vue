<script setup lang="ts">
import { CircleCheck, Keyboard, UserRound, Users } from "lucide-vue-next";
import {
  FLYER_AE_PRINT_SOURCE_DESCRIPTIONS,
  FLYER_AE_PRINT_SOURCE_LABELS,
} from "~~/shared/constants/flyerAePrintCopy";
import {
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL,
  FLYER_AE_PRINT_SOURCE_SELF,
  type FlyerAePrintSource,
} from "~~/shared/constants/flyerAePrintSource";

defineProps<{
  modelValue: FlyerAePrintSource;
  sources: readonly FlyerAePrintSource[];
  disabled?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [source: FlyerAePrintSource];
}>();

const SOURCE_ICONS = {
  [FLYER_AE_PRINT_SOURCE_SELF]: UserRound,
  [FLYER_AE_PRINT_SOURCE_AE]: Users,
  [FLYER_AE_PRINT_SOURCE_MANUAL]: Keyboard,
} as const;
const { contactCopy } = useFlyerContactCopy();
</script>

<template>
  <div class="grid gap-2" role="radiogroup">
    <button
      v-for="source in sources"
      :key="source"
      type="button"
      role="radio"
      :aria-checked="modelValue === source"
      :disabled="disabled"
      class="relative grid grid-cols-[auto_1fr] items-start gap-x-2.5 gap-y-0.5 rounded-xl border p-2.5 pr-8 text-left transition disabled:cursor-not-allowed disabled:opacity-60"
      :class="
        modelValue === source
          ? 'border-primary-400 bg-primary-50/70 ring-2 ring-primary-500/20'
          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
      "
      @click="emit('update:modelValue', source)"
    >
      <CircleCheck
        v-if="modelValue === source"
        class="absolute right-2.5 top-2.5 h-4 w-4 text-primary-600"
        aria-hidden="true"
      />
      <span
        class="row-span-2 flex h-8 w-8 items-center justify-center rounded-lg"
        :class="
          modelValue === source
            ? 'bg-primary-600 text-white'
            : 'bg-slate-100 text-slate-600'
        "
      >
        <component
          :is="SOURCE_ICONS[source]"
          class="h-4 w-4"
          aria-hidden="true"
        />
      </span>
      <span class="text-sm font-semibold text-slate-900">{{
        contactCopy(FLYER_AE_PRINT_SOURCE_LABELS[source])
      }}</span>
      <span class="text-xs leading-snug text-slate-500">{{
        contactCopy(FLYER_AE_PRINT_SOURCE_DESCRIPTIONS[source])
      }}</span>
    </button>
  </div>
</template>
