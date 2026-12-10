import {
  AI_FLYER_GENERATE_LOADER_HINTS,
  AI_FLYER_GENERATE_LOADER_HINT_ROTATE_MS,
  AI_FLYER_GENERATE_LOADER_TITLE
} from '~~/shared/constants/aiFlyerGenerateLoaderCopy'
import { AI_FLYER_REVISE_LOADER_TITLE } from '~~/shared/constants/aiFlyerReviseCopy'

/** Rotating friendly hints for the AI flyer generate overlay. */
export function useAiFlyerGenerateLoaderCopy(
  open: Ref<boolean>,
  isRevise: Ref<boolean> | ComputedRef<boolean> = computed(() => false)
) {
  const hintIndex = ref(0)
  let timer: ReturnType<typeof setInterval> | null = null

  const title = computed(() =>
    isRevise.value ? AI_FLYER_REVISE_LOADER_TITLE : AI_FLYER_GENERATE_LOADER_TITLE
  )
  const hint = computed(
    () =>
      AI_FLYER_GENERATE_LOADER_HINTS[hintIndex.value] ??
      AI_FLYER_GENERATE_LOADER_HINTS[0]
  )

  function stop() {
    if (!timer) return
    clearInterval(timer)
    timer = null
  }

  function start() {
    stop()
    hintIndex.value = 0
    timer = setInterval(() => {
      hintIndex.value =
        (hintIndex.value + 1) % AI_FLYER_GENERATE_LOADER_HINTS.length
    }, AI_FLYER_GENERATE_LOADER_HINT_ROTATE_MS)
  }

  watch(
    open,
    (isOpen) => {
      if (isOpen) start()
      else stop()
    },
    { immediate: true }
  )

  onUnmounted(stop)

  return { title, hint }
}
