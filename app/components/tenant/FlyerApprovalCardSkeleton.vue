<template>
  <li class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-hidden="true">
    <div class="flex animate-pulse flex-col sm:flex-row">
      <div class="aspect-[4/5] w-full bg-slate-100 max-sm:max-h-72 sm:w-48" />
      <div class="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:p-5">
        <div class="flex items-start justify-between gap-2">
          <div class="space-y-2">
            <div class="h-4 w-40 rounded bg-slate-200" />
            <div class="h-3 w-56 rounded bg-slate-100" />
          </div>
          <div class="h-6 w-28 rounded-full bg-amber-50" />
        </div>
        <div class="flex-1 space-y-1.5">
          <div class="h-3 w-28 rounded bg-slate-100" />
          <div class="h-20 rounded-xl bg-slate-50 ring-1 ring-slate-100" />
          <div class="ml-auto h-6 w-20 rounded-lg bg-slate-50" />
        </div>
        <div class="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <div class="h-10 w-24 rounded-xl bg-slate-100" />
          <div class="h-10 w-36 rounded-xl bg-emerald-100" />
        </div>
      </div>
    </div>
  </li>
</template>
