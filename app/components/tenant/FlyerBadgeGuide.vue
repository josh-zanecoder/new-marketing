<script setup lang="ts">
import { ChevronDown, Info } from 'lucide-vue-next'
import {
  FLYER_BADGE_GUIDE_FOOTER,
  FLYER_BADGE_GUIDE_INTRO,
  FLYER_BADGE_GUIDE_SOURCE_HEADING,
  FLYER_BADGE_GUIDE_SOURCE_ITEMS,
  FLYER_BADGE_GUIDE_SUBTITLE,
  FLYER_BADGE_GUIDE_TITLE,
  FLYER_BADGE_GUIDE_VERSION_HEADING,
  FLYER_BADGE_GUIDE_VERSION_ITEMS
} from '~~/shared/constants/flyerBadgeGuideCopy'

const { open, panelId, toggle } = useFlyerBadgeGuide()
const { contactCopy } = useFlyerContactCopy()
</script>

<template>
  <section
    class="overflow-hidden rounded-2xl border bg-white shadow-sm transition-colors duration-300"
    :class="open ? 'border-primary-200' : 'border-zinc-200 hover:border-zinc-300'"
  >
    <button
      type="button"
      class="flex w-full items-center gap-3 px-4 py-3.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary-600"
      :aria-expanded="open"
      :aria-controls="panelId"
      @click="toggle"
    >
      <span
        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600 ring-1 ring-primary-100 transition-transform duration-300 motion-reduce:transition-none"
        :class="open ? 'scale-105' : ''"
      >
        <Info class="h-5 w-5" aria-hidden="true" />
      </span>
      <span class="min-w-0 flex-1">
        <span class="block text-sm font-semibold text-zinc-900">{{ contactCopy(FLYER_BADGE_GUIDE_TITLE) }}</span>
        <span class="block text-xs text-zinc-500">{{ contactCopy(FLYER_BADGE_GUIDE_SUBTITLE) }}</span>
      </span>
      <ChevronDown
        class="h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-300 motion-reduce:transition-none"
        :class="open ? 'rotate-180 text-primary-600' : ''"
        aria-hidden="true"
      />
    </button>

    <div
      :id="panelId"
      class="grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none"
      :class="open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
      role="region"
      :aria-hidden="!open"
      :inert="!open"
    >
      <div class="min-h-0 overflow-hidden">
        <div
          class="space-y-4 border-t border-zinc-100 px-4 pb-4 pt-4 transition-all duration-300 ease-out motion-reduce:transition-none"
          :class="open ? 'translate-y-0 opacity-100' : '-translate-y-1 opacity-0'"
        >
          <p class="text-sm text-zinc-600">{{ contactCopy(FLYER_BADGE_GUIDE_INTRO) }}</p>

          <div class="grid gap-3 lg:grid-cols-2">
            <div class="space-y-3 rounded-xl bg-zinc-50 p-4 ring-1 ring-zinc-100">
              <h3 class="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                {{ contactCopy(FLYER_BADGE_GUIDE_VERSION_HEADING) }}
              </h3>
              <ul class="space-y-3">
                <li
                  v-for="item in FLYER_BADGE_GUIDE_VERSION_ITEMS"
                  :key="item.badge"
                  class="space-y-1"
                >
                  <span
                    class="inline-flex items-center rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 shadow-sm ring-1 ring-zinc-300"
                  >
                    {{ item.badge }}
                  </span>
                  <p class="text-sm text-zinc-600">{{ contactCopy(item.meaning) }}</p>
                </li>
              </ul>
            </div>

            <div class="space-y-3 rounded-xl bg-zinc-50 p-4 ring-1 ring-zinc-100">
              <h3 class="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                {{ contactCopy(FLYER_BADGE_GUIDE_SOURCE_HEADING) }}
              </h3>
              <ul class="space-y-3">
                <li
                  v-for="item in FLYER_BADGE_GUIDE_SOURCE_ITEMS"
                  :key="item.source"
                  class="space-y-1"
                >
                  <TenantFlyerAeSourceBadge :label="contactCopy(item.badge)" />
                  <p class="text-sm text-zinc-600">{{ contactCopy(item.meaning) }}</p>
                </li>
              </ul>
            </div>
          </div>

          <p class="rounded-lg bg-primary-50/60 px-3 py-2 text-xs text-primary-800 ring-1 ring-primary-100">
            {{ contactCopy(FLYER_BADGE_GUIDE_FOOTER) }}
          </p>
        </div>
      </div>
    </div>
  </section>
</template>
