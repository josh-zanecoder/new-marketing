<script setup lang="ts">
import type {
  StatusRuleRow,
  StatusRuleStatusOption
} from '~/composables/useStatusRulesApi'
import { canonicalLendingQbStatusKey } from '~~/shared/lendingQbStatusCategories'
import { STATUS_RULE_ENROLLABLE_CAMPAIGN_STATUSES } from '~~/shared/campaignStatusRules'

export type WorkflowConnectPayload = {
  statusValue: string
  statusLabel: string
  kind: 'enroll' | 'exclude'
  campaignId?: string
  campaignName?: string
}

const props = defineProps<{
  rules: StatusRuleRow[]
  statuses: StatusRuleStatusOption[]
  campaigns: Array<{ id: string; name: string; status: string }>
  statusChips: (row: StatusRuleRow) => string[]
  targetText: (row: StatusRuleRow) => string
  lendingQbStatusOn: boolean
  connecting?: boolean
}>()

const emit = defineEmits<{
  connect: [payload: WorkflowConnectPayload]
  create: [kind: 'enroll' | 'exclude']
  edit: [row: StatusRuleRow]
  duplicate: [row: StatusRuleRow]
  toggle: [row: StatusRuleRow]
  remove: [row: StatusRuleRow]
  removeMany: [rows: StatusRuleRow[]]
}>()

type NodeKind = 'status' | 'campaign' | 'stop_all' | 'stop_campaign'

type CanvasNode = {
  id: string
  nodeKind: NodeKind
  title: string
  subtitle: string
  chips?: string[]
  /** For status nodes: token like `status:lead_new` or `category:new_active_leads` */
  statusValue?: string
  /** For campaign / stop_campaign nodes */
  campaignId?: string
  campaignStatus?: string
  /** If this node was placed manually from the palette (not yet part of a saved rule) */
  staged?: boolean
  x: number
  y: number
}

type CanvasEdge = {
  id: string
  rule: StatusRuleRow
  fromId: string
  toId: string
}

const NODE_W = 248
const NODE_H = 88
const LEFT_COL_X = 48
const RIGHT_COL_X = 520
const ROW_STEP_Y = 124
const POS_STORAGE_KEY = 'statusAutomationNodePositions_v1'

const paletteTab = ref<'statuses' | 'campaigns'>('statuses')
const paletteSearch = ref('')
const canvasEl = ref<HTMLElement | null>(null)

/** User-dragged positions persisted in localStorage by node id. */
const customPositions = reactive<Record<string, { x: number; y: number }>>({})
/** Nodes dragged or clicked from the palette that aren't saved as a rule yet. */
const stagedNodes = ref<CanvasNode[]>([])

onMounted(() => {
  try {
    const raw = window.localStorage.getItem(POS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, { x: number; y: number }>
      if (parsed && typeof parsed === 'object') Object.assign(customPositions, parsed)
    }
  } catch {
    /* ignore storage errors */
  }
})

function savePositions() {
  try {
    window.localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(customPositions))
  } catch {
    /* ignore */
  }
}

const exactStatuses = computed(() => props.statuses.filter((s) => s.kind === 'status'))
const categoryStatuses = computed(() => props.statuses.filter((s) => s.kind === 'category'))
const enrollableCampaigns = computed(() =>
  props.campaigns.filter((c) => (STATUS_RULE_ENROLLABLE_CAMPAIGN_STATUSES as readonly string[]).includes(c.status))
)

/** Statuses nested under their marketing group; each status appears once. */
const groupedPalette = computed(() => {
  const q = paletteSearch.value.trim().toLowerCase()
  const matches = (label: string) => !q || label.toLowerCase().includes(q)
  const groups = categoryStatuses.value
    .map((group) => {
      const members = exactStatuses.value.filter((s) => s.category === group.category)
      const groupMatches = matches(group.label)
      const shown = groupMatches ? members : members.filter((m) => matches(m.label))
      return { group, members: shown, visible: groupMatches || shown.length > 0 }
    })
    .filter((g) => g.visible)
  const ungrouped = exactStatuses.value.filter((s) => !s.category && matches(s.label))
  return { groups, ungrouped }
})
const filteredCampaigns = computed(() => {
  const q = paletteSearch.value.trim().toLowerCase()
  return q
    ? enrollableCampaigns.value.filter((c) => c.name.toLowerCase().includes(q))
    : enrollableCampaigns.value
})

/** Rules saved with an older spelling (status:lead new) land on the same node as status:new lead. */
function canonToken(token: string): string {
  return token.startsWith('status:')
    ? `status:${canonicalLendingQbStatusKey(token.slice('status:'.length))}`
    : token
}

function overlapsAny(
  x: number,
  y: number,
  placed: Iterable<{ x: number; y: number }>
): boolean {
  const pad = 16
  for (const n of placed) {
    if (Math.abs(n.x - x) < NODE_W + pad && Math.abs(n.y - y) < NODE_H + pad) return true
  }
  return false
}

function nextFreePos(
  colX: number,
  placed: Iterable<{ x: number; y: number }>,
  startRow = 0
): { x: number; y: number } {
  let y = 44 + startRow * ROW_STEP_Y
  while (overlapsAny(colX, y, placed)) y += ROW_STEP_Y
  return { x: colX, y }
}

/** Build nodes + edges from saved rules merged with any staged palette nodes. */
const graph = computed<{ nodes: CanvasNode[]; edges: CanvasEdge[] }>(() => {
  const nodeMap = new Map<string, CanvasNode>()
  const edges: CanvasEdge[] = []
  // Oldest rules first so adding a new rule never shifts existing nodes.
  const orderedRules = [...props.rules].reverse()

  for (const rule of orderedRules) {
    const chips = props.statusChips(rule)
    const statusKey = rule.statuses.map(canonToken).sort().join('|')
    const statusNodeId = `status:${statusKey}`
    if (!nodeMap.has(statusNodeId)) {
      const pos = customPositions[statusNodeId] ?? nextFreePos(LEFT_COL_X, nodeMap.values())
      nodeMap.set(statusNodeId, {
        id: statusNodeId,
        nodeKind: 'status',
        title: chips.length === 1 ? chips[0]! : `${chips.length} Statuses`,
        subtitle: rule.kind === 'enroll' ? 'Loan status trigger' : 'Protected status',
        chips,
        statusValue: canonToken(rule.statuses[0] ?? ''),
        x: pos.x,
        y: pos.y
      })
    }

    let actionNodeId: string
    if (rule.kind === 'enroll') {
      actionNodeId = `campaign:${rule.campaignId}`
      if (!nodeMap.has(actionNodeId)) {
        const pos = customPositions[actionNodeId] ?? nextFreePos(RIGHT_COL_X, nodeMap.values())
        nodeMap.set(actionNodeId, {
          id: actionNodeId,
          nodeKind: 'campaign',
          title: rule.campaignName || 'Campaign',
          subtitle: `Add to campaign · ${rule.campaignStatus || 'Draft'}`,
          campaignId: rule.campaignId,
          campaignStatus: rule.campaignStatus,
          x: pos.x,
          y: pos.y
        })
      }
    } else if (rule.campaignScope === 'all') {
      actionNodeId = 'stop:all'
      if (!nodeMap.has(actionNodeId)) {
        const pos = customPositions[actionNodeId] ?? nextFreePos(RIGHT_COL_X, nodeMap.values())
        nodeMap.set(actionNodeId, {
          id: actionNodeId,
          nodeKind: 'stop_all',
          title: 'Remove From All Campaigns',
          subtitle: 'Remove from campaign recipients',
          x: pos.x,
          y: pos.y
        })
      }
    } else {
      const key = [...rule.campaignIds].sort().join('|')
      actionNodeId = `stop:${key}`
      if (!nodeMap.has(actionNodeId)) {
        const pos = customPositions[actionNodeId] ?? nextFreePos(RIGHT_COL_X, nodeMap.values())
        nodeMap.set(actionNodeId, {
          id: actionNodeId,
          nodeKind: 'stop_campaign',
          title: props.targetText(rule),
          subtitle: 'Remove from selected campaigns',
          campaignId: rule.campaignIds[0] ?? '',
          x: pos.x,
          y: pos.y
        })
      }
    }

    edges.push({ id: rule.id, rule, fromId: statusNodeId, toId: actionNodeId })
  }

  for (const staged of stagedNodes.value) {
    if (!nodeMap.has(staged.id)) {
      const pos = customPositions[staged.id] ?? { x: staged.x, y: staged.y }
      nodeMap.set(staged.id, { ...staged, x: pos.x, y: pos.y })
    }
  }

  return { nodes: [...nodeMap.values()], edges }
})

const nodeById = computed(() => new Map(graph.value.nodes.map((n) => [n.id, n])))

/** Dynamic canvas height/width so dragged nodes never get clipped. */
const canvasSize = computed(() => {
  let maxX = 820
  let maxY = 500
  for (const n of graph.value.nodes) {
    maxX = Math.max(maxX, n.x + NODE_W + 90)
    maxY = Math.max(maxY, n.y + NODE_H + 90)
  }
  return { width: maxX, height: maxY }
})

// ----- Connection state (click-to-connect OR port-drag-to-connect) -----
const connectFromId = ref<string | null>(null)
const connectHint = ref('')
const pointerPos = ref<{ x: number; y: number } | null>(null)
const selectedEdgeId = ref<string | null>(null)
const portDragging = ref<{ id: string; startX: number; startY: number; moved: boolean } | null>(null)

const connectFromNode = computed(() =>
  connectFromId.value ? nodeById.value.get(connectFromId.value) ?? null : null
)

/** Drop any staged node once a saved rule owns that same node id. */
watch(
  () => props.rules,
  () => {
    const savedIds = new Set<string>()
    for (const rule of props.rules) {
      savedIds.add(`status:${rule.statuses.map(canonToken).sort().join('|')}`)
      if (rule.kind === 'enroll') savedIds.add(`campaign:${rule.campaignId}`)
      else if (rule.campaignScope === 'all') savedIds.add('stop:all')
      else savedIds.add(`stop:${[...rule.campaignIds].sort().join('|')}`)
    }
    stagedNodes.value = stagedNodes.value.filter((n) => !savedIds.has(n.id))
  }
)

function cancelConnect() {
  connectFromId.value = null
  connectHint.value = ''
  pointerPos.value = null
  portDragging.value = null
}

function isActionNode(node: CanvasNode): boolean {
  return node.nodeKind !== 'status'
}

function canConnectPair(a: CanvasNode, b: CanvasNode): { status: CanvasNode; action: CanvasNode } | null {
  if (a.nodeKind === 'status' && isActionNode(b)) return { status: a, action: b }
  if (isActionNode(a) && b.nodeKind === 'status') return { status: b, action: a }
  return null
}

function completeConnection(a: CanvasNode, b: CanvasNode) {
  const pair = canConnectPair(a, b)
  if (!pair || !pair.status.statusValue) {
    cancelConnect()
    return
  }
  const { status, action } = pair
  // Preserve each node's exact position on the canvas so connecting never moves them.
  customPositions[status.id] = { x: status.x, y: status.y }
  customPositions[action.id] = { x: action.x, y: action.y }
  savePositions()
  const statusLabel = status.chips?.[0] || status.title
  if (action.nodeKind === 'campaign' && action.campaignId) {
    emit('connect', {
      statusValue: status.statusValue,
      statusLabel,
      kind: 'enroll',
      campaignId: action.campaignId,
      campaignName: action.title
    })
  } else if (action.nodeKind === 'stop_all') {
    emit('connect', {
      statusValue: status.statusValue,
      statusLabel,
      kind: 'exclude'
    })
  } else if (action.nodeKind === 'stop_campaign' && action.campaignId) {
    emit('connect', {
      statusValue: status.statusValue,
      statusLabel,
      kind: 'exclude',
      campaignId: action.campaignId,
      campaignName: action.title
    })
  }
  cancelConnect()
}

function showIncompatibleHint(first: CanvasNode, second: CanvasNode) {
  if (first.nodeKind !== 'status' && second.nodeKind !== 'status') {
    connectHint.value = `"${first.title}" connects to a Status (like LQB Processing), not another campaign. Click a Status node on the left.`
  } else {
    connectHint.value = 'Connect a Status node to a Campaign or Remove node.'
  }
}

function handleNodeClick(node: CanvasNode) {
  selectedEdgeId.value = null
  connectHint.value = ''
  if (!connectFromId.value) {
    connectFromId.value = node.id
    return
  }
  if (connectFromId.value === node.id) {
    cancelConnect()
    return
  }
  const first = nodeById.value.get(connectFromId.value)
  if (!first) {
    connectFromId.value = node.id
    return
  }
  if (canConnectPair(first, node)) {
    completeConnection(first, node)
  } else {
    showIncompatibleHint(first, node)
    connectFromId.value = node.id
  }
}

// ----- Dragging nodes smoothly on canvas -----
const dragging = ref<{
  id: string
  startClientX: number
  startClientY: number
  origX: number
  origY: number
  moved: boolean
} | null>(null)

function onNodePointerDown(e: PointerEvent, node: CanvasNode) {
  // Ignore clicks on buttons inside the node
  if ((e.target as HTMLElement)?.closest('button')) return
  dragging.value = {
    id: node.id,
    startClientX: e.clientX,
    startClientY: e.clientY,
    origX: node.x,
    origY: node.y,
    moved: false
  }
}

function onPortPointerDown(e: PointerEvent, node: CanvasNode) {
  e.stopPropagation()
  selectedEdgeId.value = null
  connectHint.value = ''
  if (connectFromId.value && connectFromId.value !== node.id) {
    const first = nodeById.value.get(connectFromId.value)
    if (first && canConnectPair(first, node)) {
      completeConnection(first, node)
      return
    }
    if (first) showIncompatibleHint(first, node)
  }
  connectFromId.value = node.id
  portDragging.value = { id: node.id, startX: e.clientX, startY: e.clientY, moved: false }
  updatePointerPos(e)
}

function onNodePointerUp(node: CanvasNode) {
  if (dragging.value) {
    const wasMoved = dragging.value.moved
    dragging.value = null
    if (wasMoved) {
      savePositions()
      return
    }
    handleNodeClick(node)
    return
  }
  const pd = portDragging.value
  portDragging.value = null
  if (connectFromId.value && connectFromId.value !== node.id) {
    const first = nodeById.value.get(connectFromId.value)
    if (first && canConnectPair(first, node)) {
      completeConnection(first, node)
      return
    }
    if (first) showIncompatibleHint(first, node)
  } else if (pd && !pd.moved && pd.id === node.id) {
    // Clicked a port without dragging: stay in click-to-connect mode
    return
  }
}

function updatePointerPos(e: PointerEvent) {
  const el = canvasEl.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  pointerPos.value = {
    x: e.clientX - rect.left + el.scrollLeft,
    y: e.clientY - rect.top + el.scrollTop
  }
}

function onCanvasPointerMove(e: PointerEvent) {
  if (dragging.value) {
    const dx = e.clientX - dragging.value.startClientX
    const dy = e.clientY - dragging.value.startClientY
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragging.value.moved = true
    if (dragging.value.moved) {
      customPositions[dragging.value.id] = {
        x: Math.max(16, Math.round(dragging.value.origX + dx)),
        y: Math.max(16, Math.round(dragging.value.origY + dy))
      }
    }
    return
  }
  if (portDragging.value) {
    const dx = e.clientX - portDragging.value.startX
    const dy = e.clientY - portDragging.value.startY
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) portDragging.value.moved = true
  }
  if (connectFromId.value) updatePointerPos(e)
}

function onCanvasPointerUp() {
  if (dragging.value) {
    if (dragging.value.moved) savePositions()
    dragging.value = null
  }
  if (portDragging.value) {
    const wasDragged = portDragging.value.moved
    portDragging.value = null
    if (wasDragged) cancelConnect()
  }
}

// ----- Palette drag-and-drop & click-to-add -----
type PaletteDragItem =
  | { type: 'status'; value: string; label: string; kind: 'category' | 'status' }
  | { type: 'campaign'; id: string; name: string; status: string }
  | { type: 'stop_all' }
  | { type: 'stop_campaign'; id: string; name: string }

function onPaletteDragStart(e: DragEvent, item: PaletteDragItem) {
  e.dataTransfer?.setData('application/json', JSON.stringify(item))
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy'
}

function addPaletteItem(item: PaletteDragItem, dropPos?: { x: number; y: number }) {
  let node: CanvasNode
  const freeLeft = nextFreePos(LEFT_COL_X, graph.value.nodes)
  const freeRight = nextFreePos(RIGHT_COL_X, graph.value.nodes)

  if (item.type === 'status') {
    const id = `status:${item.value}`
    if (nodeById.value.has(id)) {
      if (dropPos) {
        customPositions[id] = dropPos
        savePositions()
      }
      handleNodeClick(nodeById.value.get(id)!)
      return
    }
    node = {
      id,
      nodeKind: 'status',
      title: item.label,
      subtitle: item.kind === 'category' ? 'Status group trigger' : 'LendingQB status trigger',
      chips: [item.label],
      statusValue: item.value,
      staged: true,
      x: dropPos?.x ?? freeLeft.x,
      y: dropPos?.y ?? freeLeft.y
    }
  } else if (item.type === 'campaign') {
    const id = `campaign:${item.id}`
    if (nodeById.value.has(id)) {
      if (dropPos) {
        customPositions[id] = dropPos
        savePositions()
      }
      handleNodeClick(nodeById.value.get(id)!)
      return
    }
    node = {
      id,
      nodeKind: 'campaign',
      title: item.name,
      subtitle: `Add to campaign · ${item.status}`,
      campaignId: item.id,
      campaignStatus: item.status,
      staged: true,
      x: dropPos?.x ?? freeRight.x,
      y: dropPos?.y ?? freeRight.y
    }
  } else if (item.type === 'stop_all') {
    const id = 'stop:all'
    if (nodeById.value.has(id)) {
      if (dropPos) {
        customPositions[id] = dropPos
        savePositions()
      }
      handleNodeClick(nodeById.value.get(id)!)
      return
    }
    node = {
      id,
      nodeKind: 'stop_all',
      title: 'Remove From All Campaigns',
      subtitle: 'Remove from campaign recipients',
      staged: true,
      x: dropPos?.x ?? freeRight.x,
      y: dropPos?.y ?? freeRight.y
    }
  } else {
    const id = `stop:${item.id}`
    if (nodeById.value.has(id)) {
      if (dropPos) {
        customPositions[id] = dropPos
        savePositions()
      }
      handleNodeClick(nodeById.value.get(id)!)
      return
    }
    node = {
      id,
      nodeKind: 'stop_campaign',
      title: item.name,
      subtitle: 'Remove from this campaign',
      campaignId: item.id,
      staged: true,
      x: dropPos?.x ?? freeRight.x,
      y: dropPos?.y ?? freeRight.y
    }
  }

  customPositions[node.id] = { x: node.x, y: node.y }
  savePositions()
  stagedNodes.value.push(node)

  // If the user already had a compatible node selected to connect, connect them right away!
  if (connectFromId.value) {
    const first = nodeById.value.get(connectFromId.value)
    if (first && canConnectPair(first, node)) {
      completeConnection(first, node)
    }
  }
}

function onCanvasDrop(e: DragEvent) {
  const raw = e.dataTransfer?.getData('application/json')
  if (!raw || !canvasEl.value) return
  try {
    const item = JSON.parse(raw) as PaletteDragItem
    const rect = canvasEl.value.getBoundingClientRect()
    const x = Math.max(16, Math.round(e.clientX - rect.left + canvasEl.value.scrollLeft - NODE_W / 2))
    const y = Math.max(16, Math.round(e.clientY - rect.top + canvasEl.value.scrollTop - NODE_H / 2))
    addPaletteItem(item, { x, y })
  } catch {
    /* ignore bad drop data */
  }
}

function nodeEdges(node: CanvasNode): CanvasEdge[] {
  return graph.value.edges.filter((e) => e.fromId === node.id || e.toId === node.id)
}

/** Trash on a node: delete every connection attached to it, or just drop an unconnected node. */
function deleteNode(node: CanvasNode) {
  const attached = nodeEdges(node)
  if (attached.length) {
    emit('removeMany', attached.map((e) => e.rule))
    return
  }
  removeStagedNode(node.id)
}

function removeStagedNode(id: string) {
  stagedNodes.value = stagedNodes.value.filter((n) => n.id !== id)
  if (connectFromId.value === id) cancelConnect()
}

function autoArrange() {
  for (const key of Object.keys(customPositions)) {
    Reflect.deleteProperty(customPositions, key)
  }
  let leftIdx = 0
  let rightIdx = 0
  for (const staged of stagedNodes.value) {
    if (staged.nodeKind === 'status') {
      staged.x = LEFT_COL_X
      staged.y = 44 + (graph.value.nodes.filter((n) => n.nodeKind === 'status' && !n.staged).length + leftIdx) * ROW_STEP_Y
      leftIdx += 1
    } else {
      staged.x = RIGHT_COL_X
      staged.y = 44 + (graph.value.nodes.filter((n) => n.nodeKind !== 'status' && !n.staged).length + rightIdx) * ROW_STEP_Y
      rightIdx += 1
    }
  }
  savePositions()
}

// ----- SVG Bézier curves -----
function curvePath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.max(60, Math.abs(x2 - x1) * 0.5)
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
}

function edgeGeometry(edge: CanvasEdge) {
  const from = nodeById.value.get(edge.fromId)
  const to = nodeById.value.get(edge.toId)
  if (!from || !to) return null
  const x1 = from.x + NODE_W
  const y1 = from.y + NODE_H / 2
  const x2 = to.x
  const y2 = to.y + NODE_H / 2
  return {
    d: curvePath(x1, y1, x2, y2),
    midX: (x1 + x2) / 2,
    midY: (y1 + y2) / 2
  }
}

const rubberBandPath = computed(() => {
  if (!connectFromNode.value || !pointerPos.value) return ''
  const n = connectFromNode.value
  const startX = n.nodeKind === 'status' ? n.x + NODE_W : n.x
  const startY = n.y + NODE_H / 2
  const endX = pointerPos.value.x
  const endY = pointerPos.value.y
  return n.nodeKind === 'status'
    ? curvePath(startX, startY, endX, endY)
    : curvePath(endX, endY, startX, startY)
})

const activeCount = computed(() => props.rules.filter((r) => r.enabled).length)
</script>

<template>
  <div
    class="overflow-hidden rounded border border-zinc-200 bg-white shadow-sm"
    @keydown.escape="cancelConnect(); selectedEdgeId = null"
  >
    <!-- Top toolbar -->
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50/90 px-4 py-2.5 text-xs"
    >
      <div class="flex flex-wrap items-center gap-3">
        <span class="inline-flex items-center gap-1.5 font-semibold text-zinc-800">
          <span
            class="h-2 w-2 rounded-full"
            :class="lendingQbStatusOn && activeCount > 0 ? 'bg-emerald-500' : 'bg-zinc-300'"
          />
          {{ activeCount }} of {{ rules.length }} {{ rules.length === 1 ? 'connection' : 'connections' }} active
        </span>

        <span
          v-if="connectHint"
          class="inline-flex items-center gap-2 rounded-sm border border-amber-300 bg-amber-50 px-2.5 py-1 font-medium text-amber-900"
        >
          {{ connectHint }}
          <button
            type="button"
            class="ml-1 rounded-sm px-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
            @click="connectHint = ''"
          >
            ×
          </button>
        </span>
        <span
          v-else-if="connectFromNode"
          class="inline-flex items-center gap-2 rounded-sm bg-primary-600 px-3 py-1 font-medium text-white shadow-sm"
        >
          Connecting "{{ connectFromNode.title }}" → click a
          {{ connectFromNode.nodeKind === 'status' ? 'Campaign or Remove node' : 'Status node' }}
          <button
            type="button"
            class="ml-1 rounded-sm bg-white/20 px-1.5 text-[11px] hover:bg-white/30"
            @click="cancelConnect"
          >
            Cancel
          </button>
        </span>
        <span v-else class="text-zinc-500">
          Drag buttons from the left onto the canvas, then <strong>click 2 nodes</strong> (or drag port to port) to connect them.
        </span>
      </div>

      <div class="flex items-center gap-2">
        <span v-if="connecting" class="font-medium text-primary-600">Connecting…</span>
        <button
          type="button"
          class="inline-flex h-8 items-center gap-1.5 rounded-sm border border-zinc-300 bg-white px-3 font-semibold text-zinc-700 hover:bg-zinc-50"
          @click="autoArrange"
        >
          <svg
            class="h-3.5 w-3.5 text-zinc-500"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M4 6h6v4H4V6zm10 0h6v4h-6V6zM4 14h6v4H4v-4zm10 0h6v4h-6v-4z"
            />
          </svg>
          Auto-arrange
        </button>
      </div>
    </div>

    <!-- Main split: Left button palette + Right interactive canvas -->
    <div class="grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <!-- Left Palette: Statuses & Campaigns buttons -->
      <aside class="flex flex-col border-b border-zinc-200 bg-zinc-50/60 lg:border-b-0 lg:border-r">
        <div class="grid grid-cols-2 gap-0.5 border-b border-zinc-200 bg-zinc-100 p-1 text-xs font-semibold">
          <button
            type="button"
            class="rounded-sm px-2.5 py-1.5 transition"
            :class="
              paletteTab === 'statuses'
                ? 'bg-white text-zinc-900 shadow-sm ring-1 ring-zinc-300'
                : 'text-zinc-600 hover:bg-white/60'
            "
            @click="paletteTab = 'statuses'"
          >
            Statuses
          </button>
          <button
            type="button"
            class="rounded-sm px-2.5 py-1.5 transition"
            :class="
              paletteTab === 'campaigns'
                ? 'bg-white text-zinc-900 shadow-sm ring-1 ring-zinc-300'
                : 'text-zinc-600 hover:bg-white/60'
            "
            @click="paletteTab = 'campaigns'"
          >
            Campaigns
          </button>
        </div>

        <div class="p-2.5">
          <input
            v-model="paletteSearch"
            type="search"
            :placeholder="paletteTab === 'statuses' ? 'Search statuses…' : 'Search campaigns…'"
            class="w-full rounded-sm border border-zinc-200 bg-white px-2.5 py-1.5 text-xs focus:border-primary-500 focus:outline-none"
          >
        </div>

        <!-- Statuses: grouped like the marketing categories; each status appears once -->
        <div
          v-if="paletteTab === 'statuses'"
          class="max-h-[440px] flex-1 space-y-2 overflow-y-auto px-2.5 pb-3"
        >
          <details
            v-for="entry in groupedPalette.groups"
            :key="entry.group.value"
            class="rounded-sm border border-violet-200 bg-white shadow-sm"
            open
          >
            <summary
              class="flex cursor-grab list-none items-center gap-2 rounded-sm px-2.5 py-2 hover:bg-violet-50/40 active:cursor-grabbing"
              draggable="true"
              title="Drag this group onto the canvas to use every status in it"
              @dragstart="onPaletteDragStart($event, { type: 'status', value: entry.group.value, label: entry.group.label, kind: 'category' })"
            >
              <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-violet-600 text-[10px] font-bold text-white">
                G
              </span>
              <span class="min-w-0 flex-1 truncate text-xs font-semibold text-zinc-900">
                {{ entry.group.label }}
              </span>
              <span class="shrink-0 rounded-sm bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-500">
                {{ entry.group.count }}
              </span>
            </summary>
            <div class="space-y-1 border-t border-violet-100 px-2 py-2">
              <p v-if="!entry.members.length" class="px-1 text-[11px] text-zinc-400">
                No statuses in this group.
              </p>
              <button
                v-for="opt in entry.members"
                :key="opt.value"
                type="button"
                draggable="true"
                class="flex w-full cursor-grab items-center justify-between gap-2 rounded-sm border border-blue-100 bg-blue-50/40 px-2 py-1.5 text-left text-xs font-medium text-zinc-800 transition hover:border-blue-400 hover:bg-blue-50"
                title="Drag onto canvas or click to add"
                @dragstart="onPaletteDragStart($event, { type: 'status', value: opt.value, label: opt.label, kind: 'status' })"
                @click="addPaletteItem({ type: 'status', value: opt.value, label: opt.label, kind: 'status' })"
              >
                <span class="truncate">{{ opt.label }}</span>
                <span class="shrink-0 rounded-sm bg-white px-1.5 py-0.5 text-[10px] text-zinc-500">
                  {{ opt.count }}
                </span>
              </button>
            </div>
          </details>

          <div v-if="groupedPalette.ungrouped.length">
            <p class="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
              Not grouped yet
            </p>
            <div class="space-y-1.5">
              <button
                v-for="opt in groupedPalette.ungrouped"
                :key="opt.value"
                type="button"
                draggable="true"
                class="flex w-full cursor-grab items-center justify-between gap-2 rounded-sm border border-zinc-200 bg-white px-2 py-1.5 text-left text-xs font-medium text-zinc-800 transition hover:border-zinc-400"
                title="Drag onto canvas or click to add"
                @dragstart="onPaletteDragStart($event, { type: 'status', value: opt.value, label: opt.label, kind: 'status' })"
                @click="addPaletteItem({ type: 'status', value: opt.value, label: opt.label, kind: 'status' })"
              >
                <span class="truncate">{{ opt.label }}</span>
                <span class="shrink-0 rounded-sm bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-500">
                  {{ opt.count }}
                </span>
              </button>
            </div>
          </div>

          <p
            v-if="!groupedPalette.groups.length && !groupedPalette.ungrouped.length"
            class="px-1 text-xs text-zinc-400"
          >
            No matching statuses.
          </p>
        </div>

        <!-- Campaigns & Stop Actions button area -->
        <div
          v-else
          class="max-h-[440px] flex-1 space-y-3 overflow-y-auto px-2.5 pb-3"
        >
          <div>
            <p class="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
              Remove / Exclude
            </p>
            <button
              type="button"
              draggable="true"
              class="flex w-full cursor-grab items-center gap-2 rounded-sm border border-rose-200 bg-rose-50/60 px-2.5 py-2 text-left text-xs font-semibold text-rose-800 shadow-sm transition hover:border-rose-400 hover:bg-rose-50 active:cursor-grabbing"
              title="Drag onto canvas or click to add, then connect to a Status"
              @dragstart="onPaletteDragStart($event, { type: 'stop_all' })"
              @click="addPaletteItem({ type: 'stop_all' })"
            >
              <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-rose-600 text-xs font-bold text-white">
                −
              </span>
              <span class="truncate">Remove From All Campaigns</span>
            </button>
            <details v-if="filteredCampaigns.length" class="mt-2 rounded-sm border border-rose-100 bg-white">
              <summary class="cursor-pointer px-2.5 py-1.5 text-[11px] font-medium text-rose-700 hover:bg-rose-50/50">
                Or remove from a specific campaign…
              </summary>
              <div class="space-y-1 border-t border-rose-100 p-1.5">
                <button
                  v-for="c in filteredCampaigns"
                  :key="`stop-${c.id}`"
                  type="button"
                  draggable="true"
                  class="flex w-full cursor-grab items-center gap-2 rounded-sm border border-rose-100 bg-rose-50/30 px-2 py-1.5 text-left text-xs font-medium text-zinc-800 transition hover:border-rose-400 hover:bg-rose-50 active:cursor-grabbing"
                  title="Drag onto canvas or click to add, then connect to a Status"
                  @dragstart="onPaletteDragStart($event, { type: 'stop_campaign', id: c.id, name: c.name })"
                  @click="addPaletteItem({ type: 'stop_campaign', id: c.id, name: c.name })"
                >
                  <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-rose-600 text-[10px] font-bold text-white">
                    −
                  </span>
                  <span class="truncate">Remove from {{ c.name }}</span>
                </button>
              </div>
            </details>
          </div>

          <div>
            <p class="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
              Add to Campaign
            </p>
            <p v-if="!filteredCampaigns.length" class="px-1 text-xs text-zinc-400">
              No enrollable campaigns.
            </p>
            <div class="space-y-1.5">
              <button
                v-for="c in filteredCampaigns"
                :key="c.id"
                type="button"
                draggable="true"
                class="flex w-full cursor-grab items-center justify-between gap-2 rounded-sm border border-emerald-200 bg-white px-2.5 py-2 text-left text-xs font-medium text-zinc-800 shadow-sm transition hover:border-emerald-400 hover:bg-emerald-50/40 active:cursor-grabbing"
                title="Drag onto canvas or click to add"
                @dragstart="onPaletteDragStart($event, { type: 'campaign', id: c.id, name: c.name, status: c.status })"
                @click="addPaletteItem({ type: 'campaign', id: c.id, name: c.name, status: c.status })"
              >
                <span class="flex min-w-0 items-center gap-2">
                  <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-emerald-600 text-xs font-bold text-white">
                    +
                  </span>
                  <span class="truncate">{{ c.name }}</span>
                </span>
                <span class="shrink-0 text-[10px] text-zinc-400">{{ c.status }}</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      <!-- Right Dotted Interactive Canvas -->
      <div
        ref="canvasEl"
        class="workflow-canvas relative h-[520px] overflow-auto select-none bg-zinc-50/80"
        @dragover.prevent
        @drop="onCanvasDrop"
        @pointermove="onCanvasPointerMove"
        @pointerup="onCanvasPointerUp"
        @click.self="cancelConnect(); selectedEdgeId = null"
      >
        <div
          class="relative"
          :style="{ width: `${canvasSize.width}px`, height: `${canvasSize.height}px` }"
          @click.self="cancelConnect(); selectedEdgeId = null"
        >
          <!-- Empty helper hint -->
          <div
            v-if="!graph.nodes.length"
            class="pointer-events-none absolute inset-0 flex items-center justify-center p-6"
          >
            <div class="max-w-sm rounded border border-dashed border-zinc-300 bg-white/90 p-6 text-center shadow-sm">
              <p class="text-sm font-semibold text-zinc-900">Build your first connection</p>
              <p class="mt-1 text-xs text-zinc-500">
                Drag a <strong>Status</strong> button and a <strong>Campaign</strong> (or
                <strong>Remove From All Campaigns</strong>) button from the left onto this canvas, then click both
                nodes to connect them.
              </p>
            </div>
          </div>

          <!-- SVG Layer for curved connection wires -->
          <svg
            class="pointer-events-none absolute inset-0 h-full w-full"
            :width="canvasSize.width"
            :height="canvasSize.height"
          >
            <template v-for="edge in graph.edges" :key="edge.id">
              <g v-if="edgeGeometry(edge)">
                <!-- Soft wide halo for easier clicking -->
                <path
                  :d="edgeGeometry(edge)!.d"
                  fill="none"
                  stroke="transparent"
                  stroke-width="16"
                  class="pointer-events-auto cursor-pointer"
                  @click.stop="selectedEdgeId = selectedEdgeId === edge.id ? null : edge.id"
                />
                <!-- Visible wire -->
                <path
                  :d="edgeGeometry(edge)!.d"
                  fill="none"
                  :stroke="
                    !edge.rule.enabled
                      ? '#a1a1aa'
                      : edge.rule.kind === 'enroll'
                        ? '#10b981'
                        : '#f43f5e'
                  "
                  :stroke-width="selectedEdgeId === edge.id ? 3.5 : 2.5"
                  :stroke-dasharray="edge.rule.enabled ? undefined : '6 5'"
                  class="transition-all"
                />
              </g>
            </template>

            <!-- Live rubber-band wire while connecting -->
            <path
              v-if="rubberBandPath"
              :d="rubberBandPath"
              fill="none"
              stroke="#2563eb"
              stroke-width="2.5"
              stroke-dasharray="6 4"
            />
          </svg>

          <!-- Edge midpoint pills (status + quick Edit / Toggle / Delete) -->
          <template v-for="edge in graph.edges" :key="`badge-${edge.id}`">
            <div
              v-if="edgeGeometry(edge)"
              class="absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1"
              :class="selectedEdgeId === edge.id ? 'z-40' : 'z-20'"
              :style="{ left: `${edgeGeometry(edge)!.midX}px`, top: `${edgeGeometry(edge)!.midY}px` }"
              @click.stop
            >
              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[11px] font-semibold shadow-sm transition hover:scale-105"
                :class="
                  !edge.rule.enabled
                    ? 'border-zinc-300 bg-white text-zinc-500'
                    : edge.rule.kind === 'enroll'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-rose-300 bg-rose-50 text-rose-800'
                "
                @click="selectedEdgeId = selectedEdgeId === edge.id ? null : edge.id"
              >
                <span
                  class="h-1.5 w-1.5 rounded-full"
                  :class="
                    !edge.rule.enabled
                      ? 'bg-zinc-400'
                      : edge.rule.kind === 'enroll'
                        ? 'bg-emerald-500'
                        : 'bg-rose-500'
                  "
                />
                <span>{{ edge.rule.kind === 'enroll' ? 'Add' : 'Remove' }}</span>
                <span v-if="edge.rule.kind === 'enroll' && edge.rule.enrolledCount > 0" class="text-[10px] opacity-75">
                  · {{ edge.rule.enrolledCount }} added
                </span>
              </button>

              <button
                type="button"
                class="flex h-6 w-6 items-center justify-center rounded-sm border border-zinc-200 bg-white text-zinc-400 shadow-sm transition hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                title="Delete this connection"
                aria-label="Delete connection"
                @click.stop="emit('remove', edge.rule)"
              >
                <svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>

              <!-- Popover menu on the wire -->
              <div
                v-if="selectedEdgeId === edge.id"
                class="absolute left-1/2 top-8 z-30 w-48 -translate-x-1/2 rounded-sm border border-zinc-200 bg-white p-2 text-xs shadow-xl"
              >
                <p class="truncate px-2 py-1 font-semibold text-zinc-900" :title="edge.rule.name">
                  {{ edge.rule.name }}
                </p>
                <p v-if="edge.rule.kind === 'enroll'" class="px-2 pb-1 text-[11px] text-zinc-500">
                  {{ edge.rule.enrolledCount }} in the campaign
                </p>
                <div class="my-1 border-t border-zinc-100" />
                <button
                  type="button"
                  class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left font-medium text-zinc-700 hover:bg-zinc-100"
                  @click="selectedEdgeId = null; emit('toggle', edge.rule)"
                >
                  {{ edge.rule.enabled ? '⏸ Pause connection' : '▶ Start connection' }}
                </button>
                <button
                  type="button"
                  class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left font-medium text-zinc-700 hover:bg-zinc-100"
                  @click="selectedEdgeId = null; emit('edit', edge.rule)"
                >
                  ✎ Edit rule details
                </button>
                <button
                  type="button"
                  class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left font-medium text-red-600 hover:bg-red-50"
                  @click="selectedEdgeId = null; emit('remove', edge.rule)"
                >
                  ✕ Disconnect (Delete)
                </button>
              </div>
            </div>
          </template>

          <!-- Draggable Nodes -->
          <div
            v-for="node in graph.nodes"
            :key="node.id"
            class="absolute z-10 flex cursor-grab flex-col justify-center rounded-sm border-2 bg-white px-3.5 py-2.5 shadow-sm transition-shadow active:cursor-grabbing"
            :style="{
              left: `${node.x}px`,
              top: `${node.y}px`,
              width: `${NODE_W}px`,
              minHeight: `${NODE_H}px`
            }"
            :class="[
              connectFromId === node.id
                ? 'border-primary-500 ring-4 ring-primary-500/20 shadow-md'
                : connectFromNode && canConnectPair(connectFromNode, node)
                  ? 'border-primary-400 border-dashed hover:ring-4 hover:ring-primary-500/20'
                  : node.nodeKind === 'status'
                    ? 'border-blue-200 hover:border-blue-400 hover:shadow-md'
                    : node.nodeKind === 'campaign'
                      ? 'border-emerald-200 hover:border-emerald-400 hover:shadow-md'
                      : 'border-rose-200 hover:border-rose-400 hover:shadow-md'
            ]"
            @pointerdown="onNodePointerDown($event, node)"
            @pointerup.stop="onNodePointerUp(node)"
          >
            <!-- Left Input Port (for Campaign / Stop nodes) -->
            <button
              v-if="node.nodeKind !== 'status'"
              type="button"
              class="absolute -left-2.5 top-[44px] flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white shadow transition hover:scale-125 focus:outline-none"
              :class="[
                node.nodeKind === 'campaign' ? 'bg-emerald-500' : 'bg-rose-500',
                connectFromId === node.id ? 'ring-2 ring-primary-500 ring-offset-1' : ''
              ]"
              title="Click or drag to connect with a Status node"
              @pointerdown="onPortPointerDown($event, node)"
              @pointerup.stop="onNodePointerUp(node)"
              @click.stop
            />

            <!-- Right Output Port (for Status nodes) -->
            <button
              v-if="node.nodeKind === 'status'"
              type="button"
              class="absolute -right-2.5 top-[44px] flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-blue-600 shadow transition hover:scale-125 focus:outline-none"
              :class="connectFromId === node.id ? 'ring-2 ring-primary-500 ring-offset-1' : ''"
              title="Click or drag from here to connect to a campaign or Stop node"
              @pointerdown="onPortPointerDown($event, node)"
              @pointerup.stop="onNodePointerUp(node)"
              @click.stop
            />

            <!-- Clear "Click to connect" badge on valid target nodes while connecting -->
            <span
              v-if="connectFromNode && canConnectPair(connectFromNode, node)"
              class="pointer-events-none absolute -top-2.5 right-2 rounded-sm bg-primary-600 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-sm"
            >
              Click to connect
            </span>

            <div class="flex items-start justify-between gap-2">
              <div class="flex min-w-0 items-start gap-2.5">
                <span
                  class="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-xs font-bold text-white shadow-sm"
                  :class="
                    node.nodeKind === 'status'
                      ? 'bg-blue-600'
                      : node.nodeKind === 'campaign'
                        ? 'bg-emerald-600'
                        : 'bg-rose-600'
                  "
                >
                  {{ node.nodeKind === 'status' ? 'S' : node.nodeKind === 'campaign' ? '+' : '−' }}
                </span>
                <div class="min-w-0">
                  <p class="truncate text-sm font-semibold text-zinc-900" :title="node.title">
                    {{ node.title }}
                  </p>
                  <p class="truncate text-[11px] text-zinc-500">{{ node.subtitle }}</p>
                </div>
              </div>

              <button
                type="button"
                class="shrink-0 rounded-sm p-1 text-zinc-400 transition hover:bg-red-50 hover:text-red-600"
                :title="
                  nodeEdges(node).length
                    ? `Delete this node and its ${nodeEdges(node).length} connection(s)`
                    : 'Remove from canvas'
                "
                aria-label="Delete node"
                @pointerdown.stop
                @pointerup.stop
                @click.stop="deleteNode(node)"
              >
                <svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>

            <div v-if="node.chips && node.chips.length > 1" class="mt-2 flex flex-wrap gap-1">
              <span
                v-for="chip in node.chips"
                :key="chip"
                class="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700"
              >
                {{ chip }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.workflow-canvas {
  background-image: radial-gradient(#d4d4d8 1px, transparent 1px);
  background-size: 20px 20px;
}
</style>
