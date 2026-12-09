<script setup lang="ts">
import {
  AI_FLYER_MODEL_COST_TIER_LABELS,
  aiFlyerModelCostTierBadgeClassesForTier,
  type AiFlyerModelCostTier
} from '~~/shared/constants/aiFlyerModelCostTier'

const props = defineProps<{
  costTier: AiFlyerModelCostTier
}>()

const label = computed(() => AI_FLYER_MODEL_COST_TIER_LABELS[props.costTier])
const badgeClass = computed(() =>
  aiFlyerModelCostTierBadgeClassesForTier(props.costTier)
)
</script>

<template>
  <span
    :class="badgeClass"
    :title="costTier === 'cheap' ? 'Lower relative cost' : 'Higher relative cost'"
  >
    {{ label }}
  </span>
</template>
