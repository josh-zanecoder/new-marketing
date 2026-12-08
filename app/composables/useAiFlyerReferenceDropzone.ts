/** Drag-and-drop state for Create with AI reference attachments. */
export function useAiFlyerReferenceDropzone(options: {
  disabled: Ref<boolean> | ComputedRef<boolean>
  onFiles: (files: FileList | File[] | null) => void
}) {
  const dragging = ref(false)
  let dragDepth = 0

  function resetDragging() {
    dragDepth = 0
    dragging.value = false
  }

  function onDragEnter(event: DragEvent) {
    event.preventDefault()
    if (options.disabled.value) return
    dragDepth += 1
    dragging.value = true
  }

  function onDragOver(event: DragEvent) {
    event.preventDefault()
    if (options.disabled.value) return
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  }

  function onDragLeave(event: DragEvent) {
    event.preventDefault()
    if (options.disabled.value) return
    dragDepth = Math.max(0, dragDepth - 1)
    if (dragDepth === 0) dragging.value = false
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    resetDragging()
    if (options.disabled.value) return
    options.onFiles(event.dataTransfer?.files ?? null)
  }

  return {
    dragging,
    onDragEnter,
    onDragOver,
    onDragLeave,
    onDrop,
    resetDragging
  }
}
