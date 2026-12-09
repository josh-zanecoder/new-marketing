<template>
  <div class="space-y-2" aria-hidden="true">
    <div class="h-9 w-full animate-pulse rounded-lg bg-slate-200/80" />
    <div class="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div v-for="n in 4" :key="n" class="flex items-center gap-3 px-3 py-2.5">
        <div class="h-8 w-8 shrink-0 animate-pulse rounded-full bg-slate-200/80" />
        <div class="min-w-0 flex-1 space-y-1.5">
          <div class="h-3 w-32 animate-pulse rounded bg-slate-200/80" />
          <div class="h-2.5 w-48 animate-pulse rounded bg-slate-100" />
        </div>
      </div>
    </div>
  </div>
</template>
