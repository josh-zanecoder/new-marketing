<template>
  <!-- Same two-column layout as the real filter step: filters on the left, audience card on the right. -->
  <div
    class="animate-pulse"
    aria-hidden="true"
    data-testid="advanced-filters-skeleton"
  >
    <div class="grid items-start gap-8 lg:grid-cols-[minmax(18rem,24rem)_minmax(0,1fr)]">
      <div class="min-w-0 space-y-6">
        <div class="flex items-center gap-3">
          <span class="min-w-0 flex-1 space-y-1.5">
            <span class="block h-4 w-14 rounded bg-slate-200/80" />
            <span class="block h-3 w-48 max-w-full rounded bg-slate-200/60" />
          </span>
          <span class="h-4 w-12 rounded bg-slate-200/60" />
        </div>
        <div
          v-for="n in 4"
          :key="n"
          class="flex min-w-0 flex-col gap-1.5"
        >
          <span class="flex items-center gap-2">
            <span class="h-4 w-4 rounded bg-slate-200/70" />
            <span class="h-3 w-24 rounded bg-slate-200/70" />
          </span>
          <span class="block h-10 w-full rounded-lg bg-slate-100" />
        </div>
      </div>

      <div class="min-w-0 overflow-hidden rounded-2xl bg-slate-50/80">
        <div class="flex items-center gap-3 px-4 py-4 sm:px-5">
          <span class="h-10 w-10 shrink-0 rounded-full bg-slate-200/80" />
          <span class="min-w-0 space-y-1.5">
            <span class="block h-5 w-32 rounded bg-slate-200/80" />
            <span class="block h-3 w-44 rounded bg-slate-200/60" />
          </span>
          <span class="ml-auto h-9 w-24 shrink-0 rounded-lg bg-slate-200/70" />
        </div>
        <div class="px-4 py-3 sm:px-5">
          <span class="block h-10 w-full rounded-lg bg-white" />
        </div>
        <TenantRecipientRowsSkeleton :rows="5" />
      </div>
    </div>
  </div>
</template>
