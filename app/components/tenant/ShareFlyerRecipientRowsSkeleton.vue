<template>
  <ul class="space-y-1.5" aria-hidden="true">
    <li
      v-for="n in 6"
      :key="n"
      class="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5"
    >
      <span class="h-4 w-4 shrink-0 animate-pulse rounded bg-slate-200" />
      <span class="min-w-0 flex-1 space-y-1.5">
        <span class="block h-3.5 w-40 animate-pulse rounded bg-slate-200" />
        <span class="block h-3 w-56 animate-pulse rounded bg-slate-100" />
      </span>
    </li>
  </ul>
</template>
