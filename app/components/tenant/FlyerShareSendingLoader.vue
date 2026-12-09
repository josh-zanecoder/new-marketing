<script setup lang="ts">
import { Send } from 'lucide-vue-next'
import {
  FLYER_SHARE_SENDING_HINT,
  FLYER_SHARE_SENDING_TITLE
} from '~~/shared/constants/flyerShareFeedbackCopy'

defineProps<{
  open: boolean
  flyerName: string
  /** "3 contacts · 1 recipient list". */
  summary: string
}>()
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      leave-active-class="transition duration-150 ease-in"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        class="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
        role="status"
        aria-live="polite"
        aria-busy="true"
        :aria-label="FLYER_SHARE_SENDING_TITLE"
      >
        <div class="w-full max-w-sm rounded-2xl bg-white px-6 py-8 text-center shadow-2xl shadow-slate-900/25">
          <div class="flyer-upload-loader__stack" aria-hidden="true">
            <div class="flyer-upload-loader__sheet flyer-upload-loader__sheet--left">
              <div class="flyer-upload-loader__sheet-bar" />
              <div class="flyer-upload-loader__sheet-bar" />
            </div>
            <div class="flyer-upload-loader__sheet flyer-upload-loader__sheet--right">
              <div class="flyer-upload-loader__sheet-bar" />
              <div class="flyer-upload-loader__sheet-bar" />
            </div>
            <div class="flyer-upload-loader__sheet flyer-upload-loader__sheet--front">
              <div class="flyer-upload-loader__sheet-icon">
                <Send class="h-3.5 w-3.5" />
              </div>
              <div class="flyer-upload-loader__sheet-bar flyer-upload-loader__sheet-bar--accent" />
              <div class="flyer-upload-loader__sheet-bar flyer-upload-loader__sheet-bar--accent" />
            </div>
          </div>

          <p class="mt-5 text-base font-semibold tracking-tight text-zinc-900">
            {{ FLYER_SHARE_SENDING_TITLE }}
          </p>
          <p v-if="flyerName" class="mt-1.5 truncate text-sm font-medium text-primary-700" :title="flyerName">
            “{{ flyerName }}”
          </p>
          <p v-if="summary" class="mt-1 text-xs font-medium text-zinc-500">{{ summary }}</p>
          <p class="mt-3 text-sm leading-relaxed text-zinc-500">{{ FLYER_SHARE_SENDING_HINT }}</p>

          <div class="flyer-upload-loader__track mt-5" aria-hidden="true">
            <div class="flyer-upload-loader__shimmer" />
          </div>
          <div class="flyer-upload-loader__dots" aria-hidden="true">
            <span class="flyer-upload-loader__dot" />
            <span class="flyer-upload-loader__dot" />
            <span class="flyer-upload-loader__dot" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
