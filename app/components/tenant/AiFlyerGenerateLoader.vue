<script setup lang="ts">
import { useAiFlyerGenerateLoaderCopy } from '~/composables/useAiFlyerGenerateLoaderCopy'

const props = defineProps<{
  open: boolean
  flyerName: string
  isReviseMode?: boolean
}>()

const isRevise = computed(() => props.isReviseMode === true)
const { title, hint } = useAiFlyerGenerateLoaderCopy(toRef(props, 'open'), isRevise)
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
      role="status"
      aria-live="polite"
      aria-busy="true"
      :aria-label="isRevise ? 'Revising flyer' : 'Generating flyer'"
    >
      <div
        class="w-full max-w-sm rounded-2xl border border-white/10 bg-white px-6 py-8 text-center shadow-2xl shadow-slate-900/25"
      >
        <div class="ai-flyer-gen-loader__stage" aria-hidden="true">
          <div class="ai-flyer-gen-loader__canvas">
            <div class="ai-flyer-gen-loader__bar" />
            <div class="ai-flyer-gen-loader__bar" />
            <div class="ai-flyer-gen-loader__bar" />
            <div class="ai-flyer-gen-loader__bar" />
            <div class="ai-flyer-gen-loader__scan" />
            <span class="ai-flyer-gen-loader__spark ai-flyer-gen-loader__spark--a" />
            <span class="ai-flyer-gen-loader__spark ai-flyer-gen-loader__spark--b" />
            <span class="ai-flyer-gen-loader__spark ai-flyer-gen-loader__spark--c" />
          </div>
        </div>

        <p class="mt-5 text-base font-semibold tracking-tight text-zinc-900">
          {{ title }}
        </p>
        <p
          v-if="flyerName"
          class="mt-1.5 truncate text-sm font-medium text-primary-700"
          :title="flyerName"
        >
          “{{ flyerName }}”
        </p>
        <p
          class="ai-flyer-gen-loader__hint mt-2 min-h-[2.5rem] text-sm leading-relaxed text-zinc-500"
        >
          {{ hint }}
        </p>

        <div class="ai-flyer-gen-loader__track mt-5" aria-hidden="true">
          <div class="ai-flyer-gen-loader__shimmer" />
        </div>
        <div class="ai-flyer-gen-loader__dots" aria-hidden="true">
          <span class="ai-flyer-gen-loader__dot" />
          <span class="ai-flyer-gen-loader__dot" />
          <span class="ai-flyer-gen-loader__dot" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
