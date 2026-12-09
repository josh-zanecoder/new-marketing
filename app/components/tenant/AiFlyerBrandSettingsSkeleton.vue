<template>
  <div class="space-y-5 animate-pulse" aria-hidden="true">
    <div class="space-y-2">
      <div class="h-3 w-24 rounded bg-slate-200" />
      <div class="h-3 w-64 rounded bg-slate-100" />
      <div class="h-10 w-full rounded-xl bg-slate-100" />
    </div>
    <div class="space-y-2">
      <div class="h-3 w-20 rounded bg-slate-200" />
      <div class="flex items-center gap-3">
        <div class="h-16 w-16 rounded-xl bg-slate-100" />
        <div class="h-9 w-28 rounded-lg bg-slate-100" />
      </div>
      <div class="h-10 w-full rounded-xl bg-slate-100" />
    </div>
    <div class="space-y-2">
      <div class="h-3 w-12 rounded bg-slate-200" />
      <div class="h-10 w-full rounded-xl bg-slate-100" />
      <div class="h-10 w-full rounded-xl bg-slate-100" />
      <div class="h-7 w-28 rounded-lg bg-slate-100" />
    </div>
    <div class="grid gap-4 sm:grid-cols-2">
      <div v-for="column in 2" :key="column" class="space-y-2">
        <div class="h-3 w-32 rounded bg-slate-200" />
        <div class="flex gap-2">
          <div class="h-10 w-10 rounded-xl bg-slate-100" />
          <div class="h-10 flex-1 rounded-xl bg-slate-100" />
        </div>
        <div class="h-7 w-36 rounded-lg bg-slate-100" />
      </div>
    </div>
    <div class="space-y-2">
      <div class="h-3 w-28 rounded bg-slate-200" />
      <div class="h-14 w-full rounded-xl bg-slate-100" />
    </div>
    <div class="space-y-2">
      <div class="h-3 w-44 rounded bg-slate-200" />
      <div class="h-24 w-full rounded-xl bg-slate-100" />
    </div>
  </div>
</template>
