<template>
  <div class="mx-auto w-full min-w-0 max-w-6xl space-y-6 sm:space-y-8" aria-busy="true">
    <header class="flex animate-pulse flex-col gap-4 xl:flex-row xl:items-end xl:justify-between" aria-hidden="true">
      <div class="min-w-0 space-y-2">
        <div class="h-3 w-16 rounded bg-primary-100" />
        <div class="h-7 w-56 rounded bg-zinc-200 lg:h-8" />
        <div class="h-4 w-80 max-w-full rounded bg-zinc-100" />
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <div class="h-10 w-10 rounded-xl bg-zinc-100" />
        <div class="h-10 w-44 rounded-xl bg-zinc-100" />
        <div class="h-10 w-36 rounded-xl bg-primary-50" />
        <div class="h-10 w-28 rounded-xl bg-primary-100" />
      </div>
    </header>

    <div class="flex animate-pulse flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" aria-hidden="true">
      <div class="flex items-center gap-2">
        <div class="h-4 w-10 rounded bg-zinc-200" />
        <div class="h-10 w-full max-w-xs rounded-xl bg-zinc-100 sm:w-56" />
      </div>
      <div class="h-4 w-16 rounded bg-zinc-100" />
    </div>

    <TenantFlyersGridSkeleton />
  </div>
</template>
