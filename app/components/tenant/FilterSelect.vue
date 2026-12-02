<script setup lang="ts">
import {
  flattenTreeOptions,
  parentValueOf,
  selectedTreeLabel,
  visibleTreeRows
} from '~~/shared/utils/filterSelectTree'

export type FilterSelectOption = {
  value: string
  label: string
  /** Optional number shown at the right of the row (e.g. how many contacts match). */
  count?: number
  /** Optional second level: shows a chevron that opens the nested options under this one. */
  children?: readonly FilterSelectOption[]
}

const props = withDefaults(
  defineProps<{
    id: string
    label: string
    options: readonly FilterSelectOption[]
    disabled?: boolean
    /** `filter` = toolbar filters; `field` = form fields inside cards/modals; `tracking` = Brevo tracking toolbar; `minimal` = compact pill (optional `icon` slot) */
    variant?: 'filter' | 'field' | 'tracking' | 'plain' | 'minimal'
  }>(),
  { disabled: false, variant: 'filter' }
)

const model = defineModel<string>({ required: true })

const emit = defineEmits<{
  'before-select': []
  change: [value: string]
}>()

const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const searchInputRef = ref<HTMLInputElement | null>(null)
const panelStyle = ref<Record<string, string>>({})
const searchQuery = ref('')

/** Groups whose nested options are currently shown. */
const expandedGroups = ref<Set<string>>(new Set())

const selectedLabel = computed(() => selectedTreeLabel(props.options, model.value))

/** Show search once the list is long enough that scrolling alone is awkward. */
const searchable = computed(() => props.options.length > 6)

const visibleRows = computed(() =>
  visibleTreeRows(props.options, searchQuery.value, expandedGroups.value)
)

function toggleGroup(value: string) {
  const next = new Set(expandedGroups.value)
  if (next.has(value)) next.delete(value)
  else next.add(value)
  expandedGroups.value = next
}

/** A pill-style filter highlights once something other than its first ("all") option is picked. */
const isFiltered = computed(
  () => props.options.length > 0 && model.value !== props.options[0]!.value
)

const triggerClass = computed(() => {
  if (props.variant === 'minimal') {
    return [
      'inline-flex h-9 max-w-full items-center gap-2 rounded-full px-3.5 text-left text-sm font-medium transition',
      'focus:outline-none focus:ring-2 focus:ring-primary-200 disabled:cursor-not-allowed disabled:opacity-50',
      isFiltered.value
        ? 'bg-primary-50 text-primary-700 hover:bg-primary-100/70'
        : 'bg-slate-100/80 text-slate-700 hover:bg-slate-100'
    ].join(' ')
  }
  if (props.variant === 'plain') {
    return 'relative flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-lg bg-slate-100/80 px-3 text-left text-sm text-slate-800 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500'
  }
  if (props.variant === 'field') {
    return 'relative flex w-full min-w-0 max-w-full items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white py-2.5 pl-3 pr-10 text-left text-sm text-slate-900 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500'
  }
  if (props.variant === 'tracking') {
    return 'inline-flex w-full min-w-0 max-w-full items-center justify-between gap-2 rounded-2xl border border-zinc-200/90 bg-white px-3 py-2.5 text-left text-sm font-medium text-zinc-800 shadow-sm shadow-zinc-950/5 transition hover:border-zinc-300 focus:border-zinc-300 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 disabled:cursor-not-allowed disabled:opacity-50'
  }
  return 'relative flex w-full min-w-0 max-w-full items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white py-3.5 pl-4 pr-10 text-left text-[0.9375rem] font-medium text-slate-900 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition-colors focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500'
})

const rootClass = computed(() => {
  if (props.variant === 'minimal') return 'relative min-w-0 max-w-full'
  return props.variant === 'tracking'
    ? 'relative w-full min-w-0 shrink-0'
    : 'relative min-w-0 w-full max-w-full'
})

const chevronClass = computed(() => {
  if (props.variant === 'minimal') return 'h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform'
  if (props.variant === 'tracking') return 'h-4 w-4 shrink-0 text-zinc-400 transition-transform'
  if (props.variant === 'plain') return 'h-4 w-4 shrink-0 text-slate-400 transition-transform'
  return 'pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-transform'
})

function updatePanelPosition() {
  const root = rootRef.value
  if (!root || !import.meta.client) return
  const rect = root.getBoundingClientRect()
  const viewportPadding = 8
  const gap = 8
  const maxPanelHeight = searchable.value ? 320 : 240
  const spaceBelow = window.innerHeight - rect.bottom - viewportPadding
  const spaceAbove = rect.top - viewportPadding
  const openUp = spaceBelow < Math.min(maxPanelHeight, 160) && spaceAbove > spaceBelow
  const maxHeight = openUp
    ? Math.min(maxPanelHeight, spaceAbove - gap)
    : Math.min(maxPanelHeight, spaceBelow - gap)

  // Email / long labels: don't shrink the menu to a short selected label like "All users".
  const longestLabelChars = flattenTreeOptions(props.options).reduce(
    (max, option) => Math.max(max, String(option.label ?? '').length),
    0
  )
  const contentMinWidth = Math.min(360, Math.max(220, longestLabelChars * 8 + 48))
  const panelWidth = Math.min(
    window.innerWidth - viewportPadding * 2,
    Math.max(rect.width, props.variant === 'tracking' || props.variant === 'minimal' ? contentMinWidth : rect.width)
  )
  const left = Math.max(
    viewportPadding,
    Math.min(rect.left, window.innerWidth - panelWidth - viewportPadding)
  )

  if (openUp) {
    panelStyle.value = {
      bottom: `${window.innerHeight - rect.top + gap}px`,
      left: `${left}px`,
      width: `${panelWidth}px`,
      maxHeight: `${Math.max(maxHeight, 120)}px`
    }
    return
  }

  panelStyle.value = {
    top: `${rect.bottom + gap}px`,
    left: `${left}px`,
    width: `${panelWidth}px`,
    maxHeight: `${Math.max(maxHeight, 120)}px`
  }
}

function selectOption(value: string) {
  if (props.disabled) return
  emit('before-select')
  model.value = value
  emit('change', value)
  open.value = false
}

function toggleOpen() {
  if (props.disabled) return
  if (!open.value) emit('before-select')
  open.value = !open.value
}

function onDocumentPointerDown(event: MouseEvent) {
  if (!open.value) return
  const target = event.target
  if (!(target instanceof Node)) return
  if (rootRef.value?.contains(target)) return
  if (panelRef.value?.contains(target)) return
  open.value = false
}

function onViewportChange() {
  if (!open.value) return
  updatePanelPosition()
}

function onSearchKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.stopPropagation()
    open.value = false
  }
}

watch(
  () => props.disabled,
  (isDisabled) => {
    if (isDisabled) open.value = false
  }
)

watch(open, (isOpen) => {
  if (!import.meta.client) return
  if (isOpen) {
    searchQuery.value = ''
    // Re-open on the group that holds the current pick so it is visible.
    const parent = parentValueOf(props.options, model.value)
    expandedGroups.value = parent ? new Set([parent]) : new Set()
    nextTick(() => {
      updatePanelPosition()
      if (searchable.value) searchInputRef.value?.focus()
    })
    window.addEventListener('scroll', onViewportChange, true)
    window.addEventListener('resize', onViewportChange)
  } else {
    searchQuery.value = ''
    window.removeEventListener('scroll', onViewportChange, true)
    window.removeEventListener('resize', onViewportChange)
  }
})

watch(
  () => props.options,
  () => {
    if (open.value) nextTick(() => updatePanelPosition())
  },
  { deep: true }
)

onMounted(() => {
  document.addEventListener('mousedown', onDocumentPointerDown)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocumentPointerDown)
  if (import.meta.client) {
    window.removeEventListener('scroll', onViewportChange, true)
    window.removeEventListener('resize', onViewportChange)
  }
})
</script>

<template>
  <div ref="rootRef" :class="rootClass">
    <label class="sr-only" :for="id">{{ label }}</label>
    <button
      :id="id"
      type="button"
      :class="triggerClass"
      :disabled="disabled"
      :aria-expanded="open"
      aria-haspopup="listbox"
      @click="toggleOpen"
    >
      <span
        v-if="$slots.icon"
        class="flex h-4 w-4 shrink-0 items-center justify-center"
        :class="isFiltered ? 'text-primary-600' : 'text-slate-400'"
      >
        <slot name="icon" />
      </span>
      <span class="min-w-0 truncate" :class="variant === 'minimal' ? 'max-w-[11rem]' : ''">{{ selectedLabel }}</span>
      <svg
        :class="[chevronClass, { 'rotate-180': open }]"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
      </svg>
    </button>

    <Teleport v-if="open" to="body">
      <div
        ref="panelRef"
        class="fixed z-[200] flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-lg shadow-slate-900/10 ring-1 ring-slate-900/[0.04]"
        :style="panelStyle"
        role="listbox"
        :aria-label="label"
      >
        <div
          v-if="searchable"
          class="sticky top-0 z-10 shrink-0 border-b border-slate-100 bg-white p-2"
        >
          <label class="sr-only" :for="`${id}-search`">Search {{ label }}</label>
          <div class="relative">
            <svg
              class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z"
              />
            </svg>
            <input
              :id="`${id}-search`"
              ref="searchInputRef"
              v-model="searchQuery"
              type="search"
              autocomplete="off"
              placeholder="Search…"
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              @keydown="onSearchKeydown"
              @click.stop
              @mousedown.stop
            >
          </div>
        </div>

        <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1">
          <p
            v-if="!visibleRows.length"
            class="px-4 py-3 text-sm text-slate-500"
          >
            No matches
          </p>
          <div
            v-for="row in visibleRows"
            :key="`${row.option.value}-${row.option.label}`"
            class="flex items-stretch transition-colors hover:bg-slate-50"
            :class="[
              model === row.option.value ? 'bg-primary-50/80 font-semibold text-primary-900' : 'font-medium text-slate-800',
              row.depth === 1 ? 'bg-slate-50/60' : ''
            ]"
          >
            <button
              type="button"
              class="flex min-w-0 flex-1 items-center justify-between gap-2 py-2.5 text-left text-sm disabled:opacity-50"
              :class="[row.depth === 1 ? 'pl-9' : 'pl-4', row.hasChildren ? 'pr-1' : 'pr-4']"
              role="option"
              :aria-selected="model === row.option.value"
              :disabled="disabled"
              @click="selectOption(row.option.value)"
            >
              <span class="min-w-0 truncate" :class="row.depth === 1 ? 'font-normal' : ''">{{ row.option.label }}</span>
              <span class="flex shrink-0 items-center gap-2">
                <span
                  v-if="row.option.count !== undefined"
                  class="text-xs font-normal tabular-nums text-slate-400"
                >{{ row.option.count }}</span>
                <svg
                  v-if="model === row.option.value"
                  class="h-4 w-4 shrink-0 text-primary-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                </svg>
              </span>
            </button>
            <button
              v-if="row.hasChildren"
              type="button"
              class="flex w-10 shrink-0 items-center justify-center text-slate-400 transition-colors hover:text-slate-700"
              :aria-expanded="row.expanded"
              :aria-label="`${row.expanded ? 'Hide' : 'Show'} ${row.option.label} statuses`"
              :data-testid="`filter-group-toggle-${row.option.value}`"
              @click.stop="toggleGroup(row.option.value)"
            >
              <svg
                class="h-4 w-4 transition-transform"
                :class="row.expanded ? 'rotate-180' : ''"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
