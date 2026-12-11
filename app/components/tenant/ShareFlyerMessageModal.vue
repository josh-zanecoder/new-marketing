<script setup lang="ts">
import { Loader2, Send, X } from 'lucide-vue-next'
import { FLYER_SHARE_SEND_LABEL } from '~~/shared/constants/flyerShareCopy'
import { FLYER_SHARE_MODAL_TRANSITION } from '~~/shared/constants/flyerShareModalMotion'

const props = defineProps<{
  open: boolean
  flyerName: string
  messageBody: string
  pendingSend: boolean
}>()

const emit = defineEmits<{
  close: []
  send: []
  'send-without-message': []
  'update:messageBody': [value: string]
}>()
</script>

<template>
  <Teleport to="body">
    <Transition :name="FLYER_SHARE_MODAL_TRANSITION">
      <div
        v-if="open"
        class="fixed inset-0 z-[110] flex items-end justify-center sm:items-center sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-flyer-message-title"
      >
        <div
          class="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px]"
          aria-hidden="true"
          @click="emit('close')"
        />
        <div class="relative flex h-[min(92dvh,760px)] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-slate-200/80 bg-white shadow-2xl shadow-slate-900/20 sm:h-[min(88vh,760px)] sm:rounded-2xl">
          <header class="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
            <div class="min-w-0">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-primary-600">Optional message</p>
              <h2 id="share-flyer-message-title" class="mt-0.5 text-lg font-semibold text-slate-900">Add a message</h2>
              <p class="mt-1 text-sm text-slate-500">
                Your message will appear above <span class="font-medium text-slate-700">{{ flyerName }}</span> in the email.
              </p>
            </div>
            <button
              type="button"
              class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-50"
              aria-label="Close message editor"
              :disabled="pendingSend"
              @click="emit('close')"
            >
              <X class="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto bg-slate-50/60 px-4 py-4 sm:px-5">
            <TenantCustomMarketingRichTextEditor
              :model-value="messageBody"
              @update:model-value="emit('update:messageBody', $event)"
            />
          </div>

          <footer class="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-100 bg-white px-4 py-3 sm:px-5">
            <button
              type="button"
              class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              :disabled="pendingSend"
              @click="emit('close')"
            >
              Back
            </button>
            <button
              type="button"
              class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              :disabled="pendingSend"
              @click="emit('send-without-message')"
            >
              Send without message
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="pendingSend"
              @click="emit('send')"
            >
              <Loader2 v-if="pendingSend" class="h-4 w-4 animate-spin" aria-hidden="true" />
              <Send v-else class="h-4 w-4" aria-hidden="true" />
              {{ FLYER_SHARE_SEND_LABEL }}
            </button>
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
