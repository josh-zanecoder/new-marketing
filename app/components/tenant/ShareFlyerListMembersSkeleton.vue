<template>
  <ul class="divide-y divide-slate-100" aria-hidden="true">
    <li v-for="n in 3" :key="n" class="flex items-center gap-2.5 py-1.5">
      <span class="h-7 w-7 shrink-0 animate-pulse rounded-full bg-slate-200" />
      <span class="min-w-0 flex-1 space-y-1">
        <span class="block h-3 w-28 animate-pulse rounded bg-slate-200" />
        <span class="block h-2.5 w-44 animate-pulse rounded bg-slate-100" />
      </span>
    </li>
  </ul>
</template>
