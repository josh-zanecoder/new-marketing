<script setup lang="ts">
/**
 * Placeholder for a list of recipients: same rows as the real list (avatar, name + email lines,
 * status badge), so the layout does not jump when the data arrives. Used instead of loading text.
 */
withDefaults(
  defineProps<{
    rows?: number
    /** `card`: the compact list in the filter step; `modal`: the full-width Preview pop-up. */
    inset?: 'card' | 'modal'
  }>(),
  { rows: 5, inset: 'card' }
)

const nameWidths = ['w-2/5', 'w-1/2', 'w-1/3', 'w-3/5', 'w-2/5']
const emailWidths = ['w-3/5', 'w-1/2', 'w-2/3', 'w-2/5', 'w-1/2']
</script>

<template>
  <ul
    class="animate-pulse"
    :class="inset === 'card' ? 'space-y-0.5 px-2 pb-2' : 'divide-y divide-slate-100'"
    aria-hidden="true"
    data-testid="recipient-rows-skeleton"
  >
    <li
      v-for="n in rows"
      :key="n"
      class="flex items-center gap-3"
      :class="inset === 'card' ? 'rounded-xl px-3 py-2.5' : 'px-5 py-2.5'"
    >
      <span class="h-9 w-9 shrink-0 rounded-full bg-slate-200/80" />
      <span class="min-w-0 flex-1 space-y-1.5">
        <span class="block h-3.5 rounded bg-slate-200/80" :class="nameWidths[(n - 1) % nameWidths.length]" />
        <span class="block h-3 rounded bg-slate-200/60" :class="emailWidths[(n - 1) % emailWidths.length]" />
      </span>
      <span class="h-5 w-20 shrink-0 rounded-full bg-slate-200/70" />
    </li>
  </ul>
</template>
