<template>
  <article
    class="flex h-full w-full animate-pulse flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm"
    aria-hidden="true"
  >
    <div class="relative aspect-[4/3] shrink-0 bg-zinc-100">
      <div class="absolute left-2.5 top-2.5 h-5 w-20 rounded-full bg-white/90" />
    </div>
    <div class="flex flex-1 flex-col gap-2.5 p-3.5">
      <div class="h-4 w-3/4 rounded bg-zinc-200" />
      <div class="mt-auto h-px bg-zinc-100" />
      <div class="h-2.5 w-14 rounded bg-zinc-100" />
      <div class="flex gap-1.5">
        <div v-for="n in 4" :key="n" class="h-8 flex-1 rounded-lg bg-zinc-100" />
      </div>
    </div>
  </article>
</template>
