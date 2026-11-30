<script setup lang="ts">
import { campaignEmailPreviewSrcdoc } from '~/utils/campaignEmailPreviewSrcdoc'
import { ctaIdFromClickedUrl } from '~~/shared/campaignCtaLinks'

type Stat = {
  id: string
  label: string
  href: string
  totalClicks: number
  uniqueClicks: number
  clickRate: number | null
}

type Box = { id: string; left: number; top: number; width: number; height: number }

const props = defineProps<{
  /** Email HTML with each link already tagged and merge tags filled in. */
  html: string
  stats: Stat[]
  selectedId: string
}>()

const emit = defineEmits<{ select: [id: string] }>()

const frame = ref<HTMLIFrameElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const stageWidth = ref(0)
const boxes = ref<Box[]>([])

const srcdoc = computed(() => campaignEmailPreviewSrcdoc(props.html))
const statById = computed(() => new Map(props.stats.map((stat) => [stat.id, stat])))
const maxUnique = computed(() => Math.max(1, ...props.stats.map((stat) => stat.uniqueClicks)))

/** Grey when nobody clicked, then amber to red as a button gets more of the clicks. */
function tone(stat: Stat | undefined): { solid: string; soft: string } {
  if (!stat || !stat.uniqueClicks) return { solid: 'hsl(215 16% 62%)', soft: 'hsl(215 16% 62% / 0.12)' }
  const hue = Math.round(42 - 42 * (stat.uniqueClicks / maxUnique.value))
  return { solid: `hsl(${hue} 90% 46%)`, soft: `hsl(${hue} 90% 46% / 0.14)` }
}

function measure() {
  const iframe = frame.value
  const doc = iframe?.contentDocument
  if (!iframe || !doc?.body) return
  const wrap = doc.getElementById('preview-wrap')
  if (wrap) iframe.style.height = `${Math.ceil(wrap.getBoundingClientRect().height) + 48}px`
  stageWidth.value = stage.value?.clientWidth ?? 0

  const seen = new Set<string>()
  const next: Box[] = []
  doc.querySelectorAll('a[href]').forEach((anchor) => {
    const id = ctaIdFromClickedUrl(anchor.getAttribute('href') || '')
    if (!id || seen.has(id) || !statById.value.has(id)) return
    // A link that wraps a block image reports empty fragments too, so take the biggest box.
    const rect = [...anchor.getClientRects(), anchor.getBoundingClientRect()].reduce((best, next) =>
      next.width * next.height > best.width * best.height ? next : best
    )
    if (rect.width < 2 || rect.height < 2) return
    seen.add(id)
    next.push({ id, left: rect.left, top: rect.top, width: rect.width, height: rect.height })
  })
  boxes.value = next
}

let frameObserver: ResizeObserver | null = null
let stageObserver: ResizeObserver | null = null

function onFrameLoad() {
  measure()
  frameObserver?.disconnect()
  const win = frame.value?.contentWindow as (Window & typeof globalThis) | null | undefined
  const doc = frame.value?.contentDocument
  if (win?.ResizeObserver && doc?.body) {
    frameObserver = new win.ResizeObserver(() => measure())
    frameObserver.observe(doc.body)
  }
  doc?.querySelectorAll('img').forEach((img) => {
    if (!img.complete) img.addEventListener('load', measure, { once: true })
  })
}

onMounted(() => {
  if (!stage.value) return
  stageObserver = new ResizeObserver(() => measure())
  stageObserver.observe(stage.value)
})

onBeforeUnmount(() => {
  frameObserver?.disconnect()
  stageObserver?.disconnect()
})

watch(
  () => props.stats,
  () => void nextTick(measure)
)

function tooltipSide(box: Box): string {
  return box.left + box.width / 2 > stageWidth.value / 2 ? 'right-0' : 'left-0'
}
</script>

<template>
  <div>
    <div ref="stage" class="relative mx-auto w-full max-w-[640px] rounded-xl border border-slate-200 bg-[#f8f4ef]">
      <iframe
        ref="frame"
        :srcdoc="srcdoc"
        sandbox="allow-same-origin"
        scrolling="no"
        title="Email with click counts"
        class="pointer-events-none block w-full rounded-xl border-0"
        style="height: 480px"
        @load="onFrameLoad"
      />
      <div class="pointer-events-none absolute inset-0">
        <button
          v-for="box in boxes"
          :key="box.id"
          type="button"
          class="group pointer-events-auto absolute rounded-md outline-none"
          :style="{ left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` }"
          :aria-label="`${statById.get(box.id)?.label}: ${statById.get(box.id)?.totalClicks ?? 0} clicks`"
          @click="emit('select', box.id)"
        >
          <span
            class="absolute -inset-0.5 rounded-md border-2 transition-shadow group-hover:shadow-md group-focus-visible:shadow-md"
            :class="box.id === selectedId ? 'border-solid' : 'border-dashed'"
            :style="{
              borderColor: tone(statById.get(box.id)).solid,
              background: tone(statById.get(box.id)).soft,
              boxShadow: box.id === selectedId ? `0 0 0 3px ${tone(statById.get(box.id)).soft}` : undefined
            }"
          />
          <span
            class="absolute -right-2.5 -top-3 flex h-6 min-w-[1.5rem] items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums text-white shadow ring-2 ring-white"
            :style="{ background: tone(statById.get(box.id)).solid }"
          >
            {{ (statById.get(box.id)?.totalClicks ?? 0).toLocaleString() }}
          </span>
          <span
            role="tooltip"
            class="pointer-events-none invisible absolute top-full z-30 mt-3 w-60 rounded-lg bg-slate-900 px-3 py-2 text-left text-xs text-white opacity-0 shadow-lg transition-opacity group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100"
            :class="tooltipSide(box)"
          >
            <span class="block font-semibold">{{ statById.get(box.id)?.label }}</span>
            <span class="mt-0.5 block truncate text-slate-300">{{ statById.get(box.id)?.href }}</span>
            <span class="mt-1.5 block">
              <span class="font-semibold">{{ (statById.get(box.id)?.uniqueClicks ?? 0).toLocaleString() }}</span> people ·
              <span class="font-semibold">{{ (statById.get(box.id)?.totalClicks ?? 0).toLocaleString() }}</span> Total Clicks
              <template v-if="statById.get(box.id)?.clickRate != null">· {{ statById.get(box.id)?.clickRate }}%</template>
            </span>
            <span class="mt-1 block text-slate-400">Click to see who clicked</span>
          </span>
        </button>
      </div>
    </div>
    <div class="mx-auto mt-3 flex max-w-[640px] flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
      <span>The number on each link is its Total Clicks. Hover a link for details.</span>
      <span class="inline-flex items-center gap-1.5">
        Fewer
        <span
          class="h-2 w-24 rounded-full"
          style="background: linear-gradient(to right, hsl(215 16% 62%), hsl(42 90% 46%), hsl(0 90% 46%))"
          aria-hidden="true"
        />
        More
      </span>
    </div>
  </div>
</template>
