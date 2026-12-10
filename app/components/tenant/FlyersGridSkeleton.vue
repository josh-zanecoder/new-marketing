<template>
  <div class="space-y-8" aria-hidden="true">
    <section v-for="group in 2" :key="group" class="space-y-3">
      <div class="flex animate-pulse items-baseline justify-between gap-3">
        <div class="h-3.5 w-32 rounded bg-zinc-200" />
        <div class="h-3 w-4 rounded bg-zinc-100" />
      </div>
      <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="n in 3" :key="n" class="flex">
          <TenantFlyerCardSkeleton />
        </li>
      </ul>
    </section>
  </div>
</template>
