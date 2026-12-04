/** Open / close state of the flyer badge guide accordion (collapsed by default). */
export function useFlyerBadgeGuide() {
  const open = ref(false)
  const panelId = useId()

  function toggle() {
    open.value = !open.value
  }

  return { open, panelId, toggle }
}
