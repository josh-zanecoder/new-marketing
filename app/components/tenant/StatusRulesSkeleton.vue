<script setup lang="ts">
/**
 * Placeholder for the Status Automation page while its rules load. It has the same blocks as the
 * real page (the two "create a rule" cards, then the Auto Enroll and Auto Remove lists), so nothing
 * jumps when the data arrives. Replaces loading text.
 */
withDefaults(defineProps<{ withHeader?: boolean }>(), { withHeader: false })

/** Rows shown under each list heading. */
const sections = [
  { key: 'enroll', bar: 'bg-emerald-200', rows: 2 },
  { key: 'exclude', bar: 'bg-rose-200', rows: 1 }
]
</script>

<template>
  <div
    class="animate-pulse space-y-6"
    aria-hidden="true"
    data-testid="status-rules-skeleton"
  >
    <header v-if="withHeader" class="space-y-2">
      <div class="h-3 w-20 rounded bg-zinc-200/80" />
      <div class="h-8 w-56 rounded bg-zinc-200/80" />
      <div class="h-4 w-full max-w-xl rounded bg-zinc-200/60" />
      <div class="h-4 w-full max-w-md rounded bg-zinc-200/60" />
    </header>

    <!-- The two "create a rule" cards -->
    <div class="grid gap-4 sm:grid-cols-2">
      <div
        v-for="n in 2"
        :key="n"
        class="flex flex-col justify-between gap-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
      >
        <div class="flex items-start gap-3.5">
          <span class="h-10 w-10 shrink-0 rounded-xl bg-zinc-200/80" />
          <span class="min-w-0 flex-1 space-y-2">
            <span class="block h-4 w-44 rounded bg-zinc-200/80" />
            <span class="block h-3.5 w-full rounded bg-zinc-200/60" />
            <span class="block h-3.5 w-2/3 rounded bg-zinc-200/60" />
          </span>
        </div>
        <span class="block h-10 w-36 rounded-lg bg-zinc-200/70" />
      </div>
    </div>

    <!-- Auto Enroll / Auto Remove lists -->
    <section
      v-for="section in sections"
      :key="section.key"
      class="space-y-3"
    >
      <div class="flex items-start gap-3 border-b border-zinc-200 pb-3">
        <span class="mt-0.5 h-8 w-1 shrink-0 rounded-full" :class="section.bar" />
        <span class="min-w-0 flex-1 space-y-2">
          <span class="block h-4 w-48 rounded bg-zinc-200/80" />
          <span class="block h-3.5 w-80 max-w-full rounded bg-zinc-200/60" />
        </span>
      </div>
      <ul class="space-y-3">
        <li
          v-for="row in section.rows"
          :key="row"
          class="flex items-start justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
        >
          <div class="min-w-0 flex-1 space-y-2.5">
            <div class="flex items-center gap-2">
              <span class="h-4 w-64 max-w-[60%] rounded bg-zinc-200/80" />
              <span class="h-5 w-20 rounded-full bg-zinc-200/70" />
            </div>
            <span class="block h-10 w-full rounded-lg bg-zinc-100" />
            <div class="flex flex-wrap gap-x-4 gap-y-1">
              <span class="h-3 w-24 rounded bg-zinc-200/60" />
              <span class="h-3 w-40 rounded bg-zinc-200/60" />
              <span class="h-3 w-44 rounded bg-zinc-200/50" />
            </div>
          </div>
          <div class="flex shrink-0 items-center gap-2">
            <span class="h-6 w-11 rounded-full bg-zinc-200/80" />
            <span class="h-8 w-8 rounded-lg bg-zinc-200/60" />
            <span class="h-8 w-8 rounded-lg bg-zinc-200/60" />
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
