<script setup lang="ts">
import type { Editor } from 'grapesjs'
import { deserializeEmailEditorHtml, serializeEmailEditorFragment, serializeEmailEditorHtml } from '~~/shared/utils/emailEditorHtml'
import {
  setupGrapesEmailImageRow,
  withGrapesEmailImageRowLoadSuspended
} from '~~/shared/utils/grapesEmailImageRow'
import { emailImageBuilderExportHtml } from '~~/shared/utils/emailTemplateHtmlImages'
import { mergeMustacheTemplate } from '~~/shared/utils/emailTemplateMerge'

definePageMeta({
  layout: false
})

const DEFAULT_EMAIL_TEMPLATE = `
<table class="email-wrapper" style="width:100%;background:linear-gradient(135deg,#f8f4ef 0%,#f0e8df 100%);padding:32px 16px;font-family:'Segoe UI',system-ui,-apple-system,sans-serif;">
  <tr><td align="center" style="padding:0;">
    <table class="email-container" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(63,38,16,0.08);">
      <tr>
        <td class="header" style="background:linear-gradient(90deg,#2d2a26 0%,#3d3834 100%);padding:28px 40px;text-align:center;">
          <table style="width:100%;"><tr><td style="font-size:22px;font-weight:600;color:#fffdfb;letter-spacing:0.5px;">Your Brand</td></tr><tr><td style="font-size:12px;color:rgba(255,253,251,0.7);padding-top:4px;">Newsletter</td></tr></table>
        </td>
      </tr>
      <tr>
        <td class="hero" style="padding:48px 40px 40px;text-align:center;background:#fffdfb;">
          <h1 style="margin:0 0 16px;font-size:28px;font-weight:700;color:#2d2a26;line-height:1.3;">Welcome to Our Newsletter</h1>
          <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#5c5349;">Discover tips, updates, and exclusive content delivered straight to your inbox.</p>
          <a href="#" class="cta-btn" style="display:inline-block;padding:14px 32px;background:#2d2a26;color:#fffdfb;text-decoration:none;font-size:14px;font-weight:600;border-radius:8px;">Get Started</a>
        </td>
      </tr>
      <tr>
        <td class="divider" style="height:1px;background:#f0e1d4;padding:0;"></td>
      </tr>
      <tr>
        <td class="content" style="padding:40px;">
          <h2 style="margin:0 0 16px;font-size:20px;font-weight:600;color:#2d2a26;">What to expect</h2>
          <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#5c5349;">• Weekly insights and industry updates</p>
          <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#5c5349;">• Exclusive offers and early access</p>
          <p style="margin:0;font-size:15px;line-height:1.6;color:#5c5349;">• Tips to help you succeed</p>
        </td>
      </tr>
      <tr>
        <td class="footer" style="background:#f8f4ef;padding:24px 40px;text-align:center;">
          <p style="margin:0 0 8px;font-size:12px;color:#8a7f73;">© 2025 Your Brand. All rights reserved.</p>
          <p style="margin:0;font-size:11px;color:#a89f95;"><a href="#" style="color:#8a7f73;">Unsubscribe</a> · <a href="#" style="color:#8a7f73;">Preferences</a></p>
        </td>
      </tr>
    </table>
  </td></tr>
</table>
<style>.email-wrapper{width:100%;}.cta-btn:hover{background:#3d3834 !important;}</style>
`

const marketingApi = useTenantMarketingApi()
const route = useRoute()
const {
  allowTenantGrapesBuilder,
  allowTenantTemplateBuilder,
  allowTenantEditText,
  allowTenantEditTextGrapes,
  allowTenantResizeImage,
  allowTenantReplaceImage,
  loaded: imagePermissionLoaded,
  loadDefaultCampaignSender
} = useDefaultCampaignSender()
const builderMode = ref<'template' | 'grapes'>('template')
const visualHtml = ref('')
const isStandaloneEditor = computed(() => queryParamString(route.query.standalone) === '1')
/** Visual canvas: Template Builder (structure) and/or Edit text (copy-only). Template edit uses the editor instead. */
const canUseTemplate = computed(
  () =>
    imagePermissionLoaded.value &&
    !isStandaloneEditor.value &&
    (allowTenantTemplateBuilder.value || allowTenantEditText.value)
)
/** Template Edit opens the editor only when Open Edit in GrapesJS is on. */
const canUseGrapes = computed(() => {
  if (!imagePermissionLoaded.value) return false
  if (isStandaloneEditor.value) {
    return allowTenantEditText.value && allowTenantEditTextGrapes.value
  }
  return allowTenantGrapesBuilder.value || allowTenantEditTextGrapes.value || import.meta.dev
})
const canUseEmailBuilder = computed(() => canUseTemplate.value || canUseGrapes.value)

const editorContainerRef = ref<HTMLDivElement | null>(null)
const editorRef = ref<Editor | null>(null)
const initialHtml = ref<string | null>(null)
const htmlReady = ref(false)
const isMounted = ref(false)
const editorInitInFlight = ref(false)
let editorInitToken = 0
let blockSyncTimer: ReturnType<typeof setTimeout> | null = null
let editorCleanupFns: Array<() => void> = []

function resolvePluginFn(
  mod: unknown
): ((editor: Editor, opts?: Record<string, unknown>) => void) | null {
  let current = mod
  for (let i = 0; i < 4; i += 1) {
    if (typeof current === 'function') {
      return current as (editor: Editor, opts?: Record<string, unknown>) => void
    }
    if (!current || typeof current !== 'object' || !('default' in current)) return null
    current = (current as { default: unknown }).default
  }
  return null
}

function resolveGrapesApi(mod: unknown): { init: (config: object) => Editor } | null {
  let current = mod
  for (let i = 0; i < 4; i += 1) {
    if (
      current &&
      typeof current === 'object' &&
      typeof (current as { init?: unknown }).init === 'function'
    ) {
      return current as { init: (config: object) => Editor }
    }
    if (!current || typeof current !== 'object' || !('default' in current)) return null
    current = (current as { default: unknown }).default
  }
  return null
}

const EDITOR_IMAGE_SOURCE_MAX_BYTES = 8 * 1024 * 1024

/**
 * Grapes writes the canvas with document.write, which Chrome treats as a sandboxed
 * about:srcdoc frame and then blocks every script, including the image drop.
 * Vue DevTools also injects into every iframe and repeats that error.
 */
function openCanvasFrame(frame: HTMLIFrameElement | null | undefined) {
  if (!frame) return
  frame.setAttribute('data-vue-devtools-ignore', '')
  if (frame.dataset.emailCanvasReady === '1') return
  frame.dataset.emailCanvasReady = '1'
  const flags = new Set((frame.getAttribute('sandbox') || '').split(/\s+/).filter(Boolean))
  flags.add('allow-same-origin')
  flags.add('allow-scripts')
  flags.add('allow-forms')
  flags.add('allow-modals')
  flags.add('allow-popups')
  flags.add('allow-downloads')
  frame.setAttribute('sandbox', [...flags].join(' '))
  if (!frame.getAttribute('src')) frame.src = 'about:blank'
}

function stopImageLoadLoop(editor: Editor) {
  editor.DomComponents.addType('image', {
    extend: 'image',
    view: {
      onLoad(this: {
        model: { get: (key: string) => unknown; set: (key: string, value: unknown, opts?: object) => void }
        em?: { Canvas?: { refresh?: (opts: object) => void } }
      }) {
        if (this.model.get('emailImageLaidOut')) return
        this.model.set('emailImageLaidOut', 1, { silent: true })
        this.em?.Canvas?.refresh?.({ spots: true })
      }
    }
  })
}

async function uploadCanvasImage(
  editor: Editor,
  event: Event,
  done?: (result: { data: Array<{ src: string; name?: string }> }) => void
) {
  const dragEvent = event as DragEvent
  const input = event.target instanceof HTMLInputElement ? event.target : null
  const file = dragEvent.dataTransfer?.files?.[0] || input?.files?.[0]
  if (input) input.value = ''
  if (!file) return
  try {
    const dataUrl = await compressCustomMarketingImageFile(file, {
      maxSourceBytes: EDITOR_IMAGE_SOURCE_MAX_BYTES
    })
    const uploaded = await marketingApi.uploadEmailTemplateImage({ dataUrl })
    const url = uploaded.url
    if (!url) throw new Error('Image upload did not return a URL.')
    editor.AssetManager.add({ src: url, name: file.name })
    const selected = editor.getSelected()
    if (selected?.get('type') === 'image') {
      selected.addAttributes({ src: url, alt: file.name })
      selected.addStyle({ width: '100%', height: 'auto', 'max-width': '100%' })
    }
    done?.({ data: [{ src: url, name: file.name }] })
    editor.AssetManager.close()
  } catch (err) {
    const data = err && typeof err === 'object' && 'data' in err ? (err as { data?: { message?: string; statusMessage?: string } }).data : undefined
    const message = data?.statusMessage || data?.message || (err instanceof Error ? err.message : '') || 'Could not add that image.'
    window.alert(message)
  }
}

function logEditorCrash(stage: string, details?: unknown) {
  console.error('[EmailEditor][Crash]', {
    stage,
    route: typeof route.fullPath === 'string' ? route.fullPath : '',
    campaignId: campaignId.value || null,
    templateId: standaloneTemplateId.value || null,
    standalone: isStandalone.value,
    builderId: builderId.value || null,
    tenantId: resolvedTenantId.value || null,
    details
  })
}

const DYN_VAR_BLOCK_PREFIX = 'email-dyn-var-'

interface DynamicVariableItem {
  id: string
  key: string
  label: string
  sourceType?: 'recipient' | 'user'
  scopes?: Array<'subject' | 'body'>
  enabled?: boolean
}

const dynamicVariables = ref<DynamicVariableItem[]>([])

function queryParamString(q: unknown): string {
  if (q == null) return ''
  if (Array.isArray(q)) return typeof q[0] === 'string' ? q[0] : ''
  return typeof q === 'string' ? q : String(q)
}

const preferredMode = computed<'template' | 'grapes'>(() =>
  queryParamString(route.query.mode) === 'grapes' ? 'grapes' : 'template'
)

watch([imagePermissionLoaded, canUseTemplate, canUseGrapes, preferredMode], () => {
  if (!imagePermissionLoaded.value) return
  if (preferredMode.value === 'grapes' && canUseGrapes.value) {
    if (builderMode.value !== 'grapes') {
      initialHtml.value = visualHtml.value
      builderMode.value = 'grapes'
    }
    return
  }
  if (builderMode.value === 'grapes' && !canUseGrapes.value) builderMode.value = 'template'
  if (builderMode.value === 'template' && !canUseTemplate.value && canUseGrapes.value) {
    initialHtml.value = visualHtml.value
    builderMode.value = 'grapes'
  }
})

const htmlFromUrl = computed(() => queryParamString(route.query.html))
const builderId = computed(() => queryParamString(route.query.builderId))
const campaignId = computed(() => queryParamString(route.query.campaignId))
const standaloneTemplateId = computed(() => queryParamString(route.query.templateId))
const isStandalone = isStandaloneEditor
/** Edit→Grapes text-only: no Blocks panel / drag-in blocks — click existing copy only. */
const isTextOnly = computed(() => queryParamString(route.query.textOnly) === '1')

watch([imagePermissionLoaded, isStandalone, canUseGrapes], () => {
  if (!imagePermissionLoaded.value || !isStandalone.value) return
  if (!canUseGrapes.value) void navigateTo('/tenant/email-templates')
})
const tenantIdFromQuery = computed(() => queryParamString(route.query.tenantId))
const resolvedTenantId = ref('')
const standaloneName = ref('')
const standaloneSubject = ref('')
const standaloneSaving = ref(false)
const standaloneSaveError = ref('')
const sourceTemplateCategoryId = ref<string | null>(null)
const saveChoiceOpen = ref(false)
const saveChoiceError = ref('')
const pendingSaveHtml = ref('')

function pickTenantId(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return ''
  const obj = payload as Record<string, unknown>
  const direct = obj.tenantId
  if (typeof direct === 'string' && direct.trim()) return direct.trim()
  const me = obj.me
  if (me && typeof me === 'object') {
    const nested = (me as Record<string, unknown>).tenantId
    if (typeof nested === 'string' && nested.trim()) return nested.trim()
  }
  const data = obj.data
  if (data && typeof data === 'object') {
    const nested = (data as Record<string, unknown>).tenantId
    if (typeof nested === 'string' && nested.trim()) return nested.trim()
  }
  return ''
}

async function loadStandaloneTemplateHtml(): Promise<string | null> {
  const tid = standaloneTemplateId.value
  if (!tid || !/^[a-f0-9]{24}$/i.test(tid)) return null
  try {
    const res = await marketingApi.fetchEmailTemplateById(tid)
    if (isStandalone.value && res.template.canEdit === false) {
      standaloneSaveError.value = 'Only an administrator can edit email templates.'
      await navigateTo('/tenant/email-templates')
      return null
    }
    standaloneName.value = res.template.name?.trim() ?? ''
    standaloneSubject.value = res.template.subject?.trim() ?? ''
    sourceTemplateCategoryId.value = res.template.categoryId ?? null
    return res.template.htmlTemplate?.trim() || null
  } catch {
    return null
  }
}

function initStandaloneMetaFromQuery() {
  if (!isStandalone.value) return
  const nameFromQuery = queryParamString(route.query.name)
  const subjectFromQuery = queryParamString(route.query.subject)
  if (nameFromQuery && !standaloneName.value) standaloneName.value = nameFromQuery
  if (subjectFromQuery && !standaloneSubject.value) standaloneSubject.value = subjectFromQuery
}

function currentExportHtml(): string | null {
  if (builderMode.value === 'template') return emailImageBuilderExportHtml(visualHtml.value)
  if (!editorRef.value) return null
  return getEditorExportHtml(editorRef.value)
}

function onLoadedTemplate(template: { name: string; subject: string }) {
  if (!isStandalone.value) return
  if (template.name) standaloneName.value = template.name
  if (template.subject) standaloneSubject.value = template.subject
}

function showTemplateBuilder() {
  if (editorRef.value) {
    try {
      visualHtml.value = getEditorExportHtml(editorRef.value)
    } catch {
      /* keep the template already on screen */
    }
  }
  builderMode.value = 'template'
}

function showGrapesBuilder() {
  initialHtml.value = visualHtml.value
  builderMode.value = 'grapes'
}

function isExistingTemplateId(id: string) {
  return /^[a-f0-9]{24}$/i.test(id)
}

function openSaveChoice(html: string) {
  pendingSaveHtml.value = html
  saveChoiceError.value = ''
  saveChoiceOpen.value = true
}

function pointCampaignAtTemplate(templateId: string) {
  try {
    const raw = window.sessionStorage.getItem('mortdash-pending-campaign')
    if (!raw) return
    const parsed = JSON.parse(raw) as { form?: Record<string, unknown> }
    const form = parsed.form && typeof parsed.form === 'object' ? parsed.form : {}
    form.selectedTemplateId = templateId
    form.templateMode = 'existing'
    parsed.form = form
    window.sessionStorage.setItem('mortdash-pending-campaign', JSON.stringify(parsed))
  } catch {
    /* session storage unavailable */
  }
}

function exitCampaignEditor(fullHtml: string, copiedTemplateId?: string) {
  try {
    let targetId = campaignId.value
    if (typeof window !== 'undefined') {
      if (campaignId.value) {
        window.sessionStorage.setItem(`campaign-template-${campaignId.value}`, fullHtml)
      } else if (builderId.value) {
        targetId = `temp-${Date.now()}`
        window.sessionStorage.setItem(`campaign-template-${targetId}`, fullHtml)
        window.sessionStorage.setItem('mortdash-pending-campaign', JSON.stringify({
          form: { name: '', senderName: '', senderEmail: '', subject: '', recipientsMode: 'list', recipientsListId: '', recipientsManual: [], templateMode: 'scratch', selectedTemplateId: '' },
          campaignId: targetId
        }))
      }
      if (copiedTemplateId) pointCampaignAtTemplate(copiedTemplateId)
    }
    const isRealId = targetId && isExistingTemplateId(targetId)
    const url = targetId
      ? isRealId
        ? `/tenant/campaigns/edit/${targetId}?campaignId=${targetId}&fromEditor=1`
        : `/tenant/campaigns/add?campaignId=${targetId}&fromEditor=1`
      : '/tenant/campaigns'
    navigateTo(url)
  } catch {
    /* save / navigation failed */
  }
}

async function finishTemplateLibrarySave(mode: 'replace' | 'copy', copyName?: string) {
  const fullHtml = pendingSaveHtml.value || currentExportHtml()
  const templateId = standaloneTemplateId.value
  if (!fullHtml || !isExistingTemplateId(templateId)) return
  const subject = standaloneSubject.value.trim() || 'Email'
  standaloneSaving.value = true
  saveChoiceError.value = ''
  try {
    let copiedId = ''
    if (mode === 'replace') {
      await marketingApi.updateEmailTemplate(templateId, {
        ...(isStandalone.value
          ? { name: standaloneName.value.trim(), subject }
          : {}),
        htmlTemplate: fullHtml,
        htmlSource: 'editor',
        saveToLibrary: true,
        ...(sourceTemplateCategoryId.value ? { categoryId: sourceTemplateCategoryId.value } : {})
      })
    } else {
      const created = await marketingApi.createEmailTemplate({
        name: (copyName || '').trim() || `${standaloneName.value.trim() || 'Template'} (copy)`,
        subject,
        htmlTemplate: fullHtml,
        htmlSource: 'editor',
        saveToLibrary: true,
        categoryId: sourceTemplateCategoryId.value
      })
      copiedId = created.template?.id || ''
    }
    saveChoiceOpen.value = false
    clearNuxtPayloadCache(TENANT_EMAIL_TEMPLATES_INDEX_CACHE_KEY)
    if (isStandalone.value) {
      await navigateTo('/tenant/email-templates')
      return
    }
    exitCampaignEditor(fullHtml, copiedId || undefined)
  } catch {
    saveChoiceError.value = mode === 'replace'
      ? 'Could not replace the original. Please try again.'
      : 'Could not save the copy. Please try again.'
  } finally {
    standaloneSaving.value = false
  }
}

async function saveStandaloneAndExit() {
  if (imagePermissionLoaded.value && !canUseEmailBuilder.value) return
  const fullHtml = currentExportHtml()
  if (!fullHtml || standaloneSaving.value) return
  standaloneSaveError.value = ''
  initStandaloneMetaFromQuery()

  const name = standaloneName.value.trim()
  const subject = standaloneSubject.value.trim()
  if (!name || !subject) {
    standaloneSaveError.value = 'Template name and subject are required.'
    return
  }

  if (isExistingTemplateId(standaloneTemplateId.value)) {
    openSaveChoice(fullHtml)
    return
  }

  standaloneSaving.value = true
  try {
    await marketingApi.createEmailTemplate({
      name,
      subject,
      htmlTemplate: fullHtml,
      htmlSource: 'editor',
      saveToLibrary: true
    })
    clearNuxtPayloadCache(TENANT_EMAIL_TEMPLATES_INDEX_CACHE_KEY)
    await navigateTo('/tenant/email-templates')
  } catch {
    standaloneSaveError.value = 'Failed to save template. Please try again.'
  } finally {
    standaloneSaving.value = false
  }
}

async function resolveTenantId() {
  if (tenantIdFromQuery.value) {
    resolvedTenantId.value = tenantIdFromQuery.value
    return
  }
  try {
    const res = await marketingApi.fetchTenantMe()
    const id = pickTenantId(res)
    resolvedTenantId.value = id || ''
  } catch {
    resolvedTenantId.value = ''
  }
}

async function loadDynamicVariables() {
  try {
    const res = await marketingApi.fetchDynamicVariables()
    const list = res.variables ?? []
    dynamicVariables.value = list.map((v, i) => ({
      id: (typeof v.id === 'string' && v.id.trim()) ? v.id : `var-${v.key}-${i}`,
      key: v.key,
      label: v.label,
      sourceType: v.sourceType,
      scopes: v.scopes,
      enabled: v.enabled
    }))
  } catch {
    dynamicVariables.value = []
  }
}

function tokenFor(v: DynamicVariableItem) {
  return `{{${v.key}}}`
}

function variableCategory(v: DynamicVariableItem) {
  if (v.sourceType === 'user') return 'User variables'
  if (v.sourceType === 'recipient') return 'Recipient variables'
  if (/^user\./i.test(v.key)) return 'User variables'
  return 'Recipient variables'
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function getEditorExportHtml(editor: Editor): string {
  const html = editor.getHtml({ cleanId: false }) ?? ''
  const css = editor.getCss({ keepUnusedStyles: true }) ?? ''
  return serializeEmailEditorHtml(html, css)
}

function isTextEditingTarget(target: EventTarget | null): boolean {
  const el = target as Partial<HTMLElement> | null
  if (!el || typeof el !== 'object') return false
  const tag = el.tagName?.toLowerCase() || ''
  if (tag === 'input' || tag === 'textarea') return true
  if (el.isContentEditable === true) return true
  if (typeof el.closest !== 'function') return false
  return Boolean(el.closest('[contenteditable="true"]'))
}

function syncDynamicVariableBlocks(editor: Editor, list: DynamicVariableItem[]) {
  const bm = editor.BlockManager
  const coll = bm.getAll() as {
    each?: (fn: (block: { get(k: string): string }) => void) => void
    models?: Array<{ get(k: string): string }>
  }
  const toRemove: string[] = []
  if (typeof coll.each === 'function') {
    coll.each((block) => {
      const id = block.get('id')
      if (id?.startsWith(DYN_VAR_BLOCK_PREFIX)) toRemove.push(id)
    })
  } else if (coll.models) {
    for (const block of coll.models) {
      const id = block.get('id')
      if (id?.startsWith(DYN_VAR_BLOCK_PREFIX)) toRemove.push(id)
    }
  }
  for (const id of toRemove) bm.remove(id)

  const mergeMedia =
    '<div style="font-size:22px;font-weight:800;letter-spacing:-0.06em;line-height:1;color:currentColor">{{}}</div>'
  let addedCount = 0

  for (const v of list) {
    if (v.enabled === false) continue
    if (v.scopes?.length && !v.scopes.includes('body')) continue

    const token = tokenFor(v)
    const id = `${DYN_VAR_BLOCK_PREFIX}${v.id}`
    bm.add(id, {
      label: v.label,
      category: variableCategory(v),
      media: mergeMedia,
      attributes: { title: `${token} — ${v.label}` },
      content: `<span style="display:inline;">${token}</span>`
    })
    addedCount += 1
  }

  if (addedCount === 0) {
    const tid = resolvedTenantId.value.trim()
    const shortId = tid ? tid.slice(-8) : ''
    const title = tid
      ? `Tenant ID ${tid}. None configured yet — add them in Admin › Tenants › Dynamic variables.`
      : 'Sign in as a tenant user or open this page with ?tenantId=… so your tenant can be resolved.'
    const body = tid
      ? `No merge fields for your tenant yet. ID: ${tid}`
      : 'Tenant could not be resolved — dynamic variables were not loaded.'
    bm.add(`${DYN_VAR_BLOCK_PREFIX}empty`, {
      label: tid ? `No variables · …${shortId}` : 'No tenant context',
      category: 'Dynamic variables',
      media: mergeMedia,
      attributes: { title },
      content: `<p style="margin:0;font-size:12px;line-height:1.45;color:#64748b">${escapeHtml(body)}</p>`
    })
  }

  bm.render()
}

function queueDynamicVariableBlocksSync() {
  if (blockSyncTimer) clearTimeout(blockSyncTimer)
  blockSyncTimer = setTimeout(() => {
    blockSyncTimer = null
    const editor = editorRef.value
    if (!editor) return
    try {
      syncDynamicVariableBlocks(editor, dynamicVariables.value)
    } catch (err) {
      logEditorCrash('dynamic-variable-blocks.sync', err)
    }
  }, 120)
}

const EDITABLE_STYLE_SECTORS = new Set(['typography', 'decorations'])

function limitStyleSectors(editor: Editor) {
  const styleManager = editor.StyleManager
  for (const sector of [...styleManager.getSectors()]) {
    const name = String(sector.getName()).toLowerCase()
    if (!EDITABLE_STYLE_SECTORS.has(name)) {
      styleManager.removeSector(sector.getId())
    } else if (name === 'typography') {
      sector.setOpen(true)
    }
  }
}

const NEWSLETTER_PRESET_BLOCK_IDS = [
  'sect100',
  'sect50',
  'sect30',
  'sect37',
  'button',
  'divider',
  'text',
  'text-sect',
  'image',
  'quote',
  'link',
  'link-block',
  'grid-items',
  'list-items'
] as const

/** Edit text Grapes: strip drag-in blocks and hide the Blocks panel. */
function applyTextOnlyGrapesBlocks(editor: Editor) {
  const bm = editor.BlockManager
  for (const id of NEWSLETTER_PRESET_BLOCK_IDS) {
    if (bm.get(id)) bm.remove(id)
  }
  bm.render()

  try {
    editor.Commands.stop('open-blocks')
  } catch {
    /* panel may not be open */
  }

  const panels = editor.Panels
  const blocksBtn = panels.getButton('views', 'open-blocks')
  if (blocksBtn) {
    blocksBtn.set('active', false)
    panels.removeButton('views', 'open-blocks')
  }
}

function hardenTextBlocks(editor: Editor) {
  const bm = editor.BlockManager
  const safeTextContent = `
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
      <tr>
        <td style="padding:10px 0;color:#334155;font-size:14px;line-height:1.6;" data-gjs-type="text">
          Add your text here
        </td>
      </tr>
    </table>
  `
  const safeQuoteContent = `
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
      <tr>
        <td style="padding:14px 16px;border-left:4px solid #cbd5e1;background:#f8fafc;color:#334155;font-size:14px;line-height:1.7;" data-gjs-type="text">
          "Add a quote here"
        </td>
      </tr>
    </table>
  `

  const textBlock = bm.get('text')
  if (textBlock) {
    textBlock.set({
      activate: false,
      content: safeTextContent
    })
  }

  const textSectionBlock = bm.get('text-sect')
  if (textSectionBlock) {
    textSectionBlock.set({
      activate: false,
      content: safeTextContent
    })
  }

  const quoteBlock = bm.get('quote')
  if (quoteBlock) {
    quoteBlock.set({
      activate: false,
      content: safeQuoteContent
    })
  }
}

function runEditorCleanups() {
  for (const fn of editorCleanupFns) {
    try {
      fn()
    } catch {
      /* cleanup failed */
    }
  }
  editorCleanupFns = []
}

function destroyEditorInstance() {
  if (blockSyncTimer) {
    clearTimeout(blockSyncTimer)
    blockSyncTimer = null
  }
  runEditorCleanups()
  if (editorRef.value) {
    editorRef.value.destroy()
    editorRef.value = null
  }
}

watch([editorRef, dynamicVariables, isTextOnly], () => {
  const editor = editorRef.value
  if (!editor || isTextOnly.value) return
  queueDynamicVariableBlocksSync()
})

const mergePreviewOpen = ref(false)
const mergePreviewSrcdoc = ref('')

function mergePreviewSrcdocHtml(html: string, scale = 0.85): string {
  return `<!DOCTYPE html><html><head><meta charset=utf-8><style>
*{box-sizing:border-box}
body{margin:0;padding:24px;overflow:auto;background:linear-gradient(135deg,#f8f4ef 0%,#f0e8df 100%);min-height:100%}
#preview-merge-wrap{transform:scale(${scale});transform-origin:center top;width:600px;margin:0 auto}
</style></head><body><div id=preview-merge-wrap>${html}</div></body></html>`
}

async function openMergePreview() {
  const editor = editorRef.value
  if (!editor) return
  const cid = campaignId.value
  let root: Record<string, unknown> = {}
  if (cid && /^[a-f0-9]{24}$/i.test(cid)) {
    try {
      const r = await marketingApi.fetchEmailMergeContext({ campaignId: cid })
      root = r.mergeRoot ?? {}
    } catch {
      root = {}
    }
  }
  const html = editor.getHtml({ cleanId: false })
  const css = editor.getCss({ keepUnusedStyles: true })
  const merged = mergeMustacheTemplate(
    serializeEmailEditorFragment(html ?? '', css),
    root
  )
  mergePreviewSrcdoc.value = mergePreviewSrcdocHtml(merged)
  mergePreviewOpen.value = true
}

function closeMergePreview() {
  mergePreviewOpen.value = false
}

onMounted(() => {
  isMounted.value = true
  void loadDefaultCampaignSender()
  resolveTenantId().then(loadDynamicVariables)
})

watch(tenantIdFromQuery, () => {
  resolveTenantId().then(loadDynamicVariables)
})

let htmlResolveToken = 0

watch([isMounted, htmlFromUrl, builderId, campaignId, standaloneTemplateId, isStandalone], async () => {
  if (!isMounted.value) return
  const token = ++htmlResolveToken
  initStandaloneMetaFromQuery()

  let resolved: string | null = null

  if (htmlFromUrl.value) {
    try {
      resolved = decodeURIComponent(htmlFromUrl.value)
    } catch {
      /* invalid query encoding */
    }
  }

  if (!resolved && builderId.value && typeof window !== 'undefined') {
    try {
      const stored = window.sessionStorage.getItem(builderId.value)
      if (stored) {
        resolved = stored
        window.sessionStorage.removeItem(builderId.value)
      }
    } catch {
      /* sessionStorage blocked or unavailable */
    }
  }

  if (!resolved && campaignId.value && typeof window !== 'undefined') {
    try {
      const stored = window.sessionStorage.getItem(`campaign-template-${campaignId.value}`)
      if (stored) resolved = stored
    } catch {
      /* sessionStorage blocked or unavailable */
    }
  }

  if (!resolved && isStandalone.value && standaloneTemplateId.value) {
    const fetched = await loadStandaloneTemplateHtml()
    if (token !== htmlResolveToken) return
    resolved = fetched
  } else if (isExistingTemplateId(standaloneTemplateId.value) && !standaloneName.value) {
    void loadStandaloneTemplateHtml()
  }

  if (token !== htmlResolveToken) return
  initialHtml.value = resolved
  if (isStandalone.value || !visualHtml.value) visualHtml.value = resolved || DEFAULT_EMAIL_TEMPLATE
  htmlReady.value = true
}, { immediate: true })

watch([isMounted, htmlReady, builderMode, canUseGrapes], async () => {
  if (!isMounted.value || !htmlReady.value) return
  if (builderMode.value !== 'grapes' || !canUseGrapes.value) {
    editorInitToken += 1
    destroyEditorInstance()
    return
  }
  if (editorRef.value || editorInitInFlight.value) return

  editorInitInFlight.value = true
  const token = ++editorInitToken

  try {
    await nextTick()
    if (token !== editorInitToken) return
    if (!editorContainerRef.value) return

    destroyEditorInstance()

    const [grapesjsModule, presetModule] = await Promise.all([
      import('grapesjs'),
      import('grapesjs-preset-newsletter')
    ])
    if (token !== editorInitToken) return

    const grapesjs = resolveGrapesApi(grapesjsModule)
    const presetNewsletter = resolvePluginFn(presetModule)
    if (!grapesjs || !presetNewsletter) {
      throw new Error('Email editor failed to load')
    }

    if (!editorContainerRef.value) return

    let editorForUpload: Editor | null = null
    const editor = grapesjs.init({
      height: '100%',
      width: 'auto',
      storageManager: false,
      container: editorContainerRef.value,
      fromElement: false,
      noticeOnUnload: false,
      canvas: {
        frameContent: ''
      },
      assetManager: {
        embedAsBase64: false,
        autoAdd: true,
        uploadFile: (event, done) => {
          if (!editorForUpload) return
          return uploadCanvasImage(editorForUpload, event, done)
        }
      },
      plugins: [
        (editorInstance: Editor) => {
          editorInstance.on('frame:render', (frameView: { el?: HTMLIFrameElement }) => {
            openCanvasFrame(frameView?.el)
          })
          presetNewsletter(editorInstance, {
            modalLabelImport: 'Paste all your code here below and click import',
            modalLabelExport: 'Copy the code and use it wherever you want',
            importPlaceholder: '<table class="table"><tr><td class="cell">Hello world!</td></tr></table>',
            cellStyle: {
              'font-size': '12px',
              'font-weight': '300',
              'vertical-align': 'top',
              color: 'rgb(111, 119, 125)',
              margin: '0',
              padding: '0'
            },
            inlineCss: false,
            updateStyleManager: true,
            showStylesOnChange: true,
            showBlocksOnLoad: !isTextOnly.value,
            useCustomTheme: true,
            textCleanCanvas: 'Are you sure you want to clear the canvas?'
          })
        }
      ]
    })
    editorForUpload = editor
    stopImageLoadLoop(editor)
    editorCleanupFns.push(() => {
      try {
        editor.stopCommand?.('*')
      } catch {
        /* noop */
      }
    })

    editor.Commands.add('save-and-exit', {
      run: () => {
        if (isStandalone.value) {
          void saveStandaloneAndExit()
          return
        }
        try {
          const fullHtml = getEditorExportHtml(editor)
          let targetId = campaignId.value
          if (typeof window !== 'undefined') {
            if (campaignId.value) {
              window.sessionStorage.setItem(`campaign-template-${campaignId.value}`, fullHtml)
            } else if (builderId.value) {
              targetId = `temp-${Date.now()}`
              window.sessionStorage.setItem(`campaign-template-${targetId}`, fullHtml)
              window.sessionStorage.setItem('mortdash-pending-campaign', JSON.stringify({
                form: { name: '', senderName: '', senderEmail: '', subject: '', recipientsMode: 'list', recipientsListId: '', recipientsManual: [], templateMode: 'scratch', selectedTemplateId: '' },
                campaignId: targetId
              }))
            }
          }
          const isRealId = targetId && /^[a-f0-9]{24}$/i.test(targetId)
          const url = targetId
            ? isRealId
              ? `/tenant/campaigns/edit/${targetId}?campaignId=${targetId}&fromEditor=1`
              : `/tenant/campaigns/add?campaignId=${targetId}&fromEditor=1`
            : '/tenant/campaigns'
          navigateTo(url)
        } catch {
          /* navigation / storage failed */
        }
      }
    })

    editor.Commands.add('save-to-device', {
      run: () => {
        try {
          const fullHtml = getEditorExportHtml(editor)
          const blob = new Blob([fullHtml], { type: 'text/html' })
          const url = URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.href = url
          link.download = `email-template-${Date.now()}.html`
          document.body.appendChild(link)
          link.click()
          document.body.removeChild(link)
          URL.revokeObjectURL(url)
        } catch {
          /* download failed */
        }
      }
    })

    editor.onReady(() => {
      const onWindowError = (ev: ErrorEvent) => {
        logEditorCrash('window.error', {
          message: ev.message,
          filename: ev.filename,
          lineno: ev.lineno,
          colno: ev.colno,
          error: ev.error instanceof Error ? ev.error.stack || ev.error.message : ev.error
        })
      }
      const onUnhandledRejection = (ev: PromiseRejectionEvent) => {
        logEditorCrash('window.unhandledrejection', {
          reason:
            ev.reason instanceof Error
              ? ev.reason.stack || ev.reason.message
              : String(ev.reason)
        })
      }
      window.addEventListener('error', onWindowError)
      window.addEventListener('unhandledrejection', onUnhandledRejection)
      editorCleanupFns.push(() => {
        window.removeEventListener('error', onWindowError)
        window.removeEventListener('unhandledrejection', onUnhandledRejection)
      })

      const frameDoc = editor.Canvas?.getDocument?.()
      if (frameDoc) {
        const onFrameKeydown = (e: KeyboardEvent) => {
          if (!(e.ctrlKey || e.metaKey)) return
          if (e.key.toLowerCase() !== 'a') return
          // Keep Cmd/Ctrl+A scoped to text editing instead of GrapesJS global select-all.
          if (!isTextEditingTarget(e.target)) return
          e.stopPropagation()
        }
        frameDoc.addEventListener('keydown', onFrameKeydown, true)
        editorCleanupFns.push(() => {
          frameDoc.removeEventListener('keydown', onFrameKeydown, true)
        })
      }

      const panels = editor.Panels
      const optionsPanel = panels.getPanel('options')
      if (optionsPanel) {
        panels.addButton('options', {
          id: 'save-to-device',
          label: '<svg style="display:block;max-width:22px" viewBox="0 0 24 24"><path fill="currentColor" d="M5,20H19V18H5M19,11H15V17H9V11H5L12,4L19,11Z"/></svg>',
          command: 'save-to-device',
          attributes: { title: 'Save to Device' }
        })
      }
      limitStyleSectors(editor)
      if (isTextOnly.value) {
        applyTextOnlyGrapesBlocks(editor)
      } else {
        hardenTextBlocks(editor)
        setupGrapesEmailImageRow(editor)
      }
      withGrapesEmailImageRowLoadSuspended(() => {
        if (initialHtml.value) {
          try {
            editor.setComponents(deserializeEmailEditorHtml(initialHtml.value))
          } catch {
            editor.setComponents(DEFAULT_EMAIL_TEMPLATE)
          }
        } else {
          editor.setComponents(DEFAULT_EMAIL_TEMPLATE)
        }
      })

      // Host mount must not scroll (overflow-hidden); canvas iframe scrolls.
      // Refresh Absolute toolbar/badge offsets after layout + on window resize.
      const refreshCanvasOffsets = () => {
        try {
          editor.refresh()
        } catch {
          /* editor may be tearing down */
        }
      }
      requestAnimationFrame(() => {
        refreshCanvasOffsets()
        window.setTimeout(refreshCanvasOffsets, 50)
        window.setTimeout(refreshCanvasOffsets, 200)
      })
      const onWinResize = () => refreshCanvasOffsets()
      window.addEventListener('resize', onWinResize)
      editorCleanupFns.push(() => {
        window.removeEventListener('resize', onWinResize)
      })

      if (!isTextOnly.value) {
        queueDynamicVariableBlocksSync()
      }
    })
    editor.on('error', (err: unknown) => {
      logEditorCrash('grapesjs.error', err)
    })

    editorRef.value = editor
  } catch (err) {
    logEditorCrash('editor.init', err)
  } finally {
    if (token === editorInitToken) {
      editorInitInFlight.value = false
    }
  }
}, { immediate: true })

onBeforeUnmount(() => {
  editorInitToken += 1
  editorInitInFlight.value = false
  destroyEditorInstance()
})

function handleSaveAndExit() {
  if (imagePermissionLoaded.value && !canUseEmailBuilder.value) return
  if (isStandalone.value) {
    void saveStandaloneAndExit()
    return
  }
  const fullHtml = currentExportHtml()
  if (!fullHtml) return
  if (isExistingTemplateId(standaloneTemplateId.value)) {
    openSaveChoice(fullHtml)
    return
  }
  exitCampaignEditor(fullHtml)
}
</script>

<template>
  <ClientOnly>
    <div v-if="!isMounted" class="flex h-screen items-center justify-center bg-slate-100">
      <div class="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" />
    </div>
    <div v-else class="flex h-screen flex-col">
      <div
        class="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-800 px-4 py-2.5"
      >
        <div class="flex min-w-0 items-center gap-3">
          <NuxtLink
            v-if="isStandalone"
            to="/tenant/email-templates"
            class="shrink-0 text-sm font-medium text-slate-300 hover:text-white"
          >
            ← Templates
          </NuxtLink>
          <div v-if="canUseTemplate && canUseGrapes" class="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
            <button
              type="button"
              class="rounded-md px-3 py-1.5 text-sm font-medium"
              :class="builderMode === 'template' ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'"
              @click="showTemplateBuilder"
            >
              Template
            </button>
            <button
              type="button"
              class="rounded-md px-3 py-1.5 text-sm font-medium"
              :class="builderMode === 'grapes' ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'"
              @click="showGrapesBuilder"
            >
              Editor
            </button>
          </div>
          <span
            v-else-if="canUseGrapes && builderMode === 'grapes'"
            class="rounded-md bg-white px-3 py-1.5 text-sm font-medium text-slate-900"
          >
            Editor
          </span>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <p
            v-if="standaloneSaveError"
            class="max-w-xs truncate text-sm text-red-300"
            role="alert"
          >
            {{ standaloneSaveError }}
          </p>
          <button
            v-if="campaignId && /^[a-f0-9]{24}$/i.test(campaignId)"
            type="button"
            class="rounded-lg border border-slate-500 bg-transparent px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
            @click="openMergePreview"
          >
            Preview with merge data
          </button>
          <button
            type="button"
            class="rounded-lg bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
            :disabled="standaloneSaving || (imagePermissionLoaded && !canUseEmailBuilder)"
            @click="handleSaveAndExit"
          >
            {{ isStandalone ? (standaloneSaving ? 'Saving…' : 'Save template') : 'Save and exit' }}
          </button>
        </div>
      </div>
      <Teleport to="body">
        <div
          v-if="mergePreviewOpen"
          class="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Merged email preview"
          @click.self="closeMergePreview"
        >
          <div
            class="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
          >
            <div class="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3">
              <span class="text-sm font-semibold text-slate-800">Preview (user + recipient from Contacts)</span>
              <button
                type="button"
                class="rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
                aria-label="Close preview"
                @click="closeMergePreview"
              >
                Close
              </button>
            </div>
            <iframe
              v-if="mergePreviewSrcdoc"
              class="min-h-[70vh] w-full flex-1 border-0 bg-slate-100"
              title="Merged email preview"
              :srcdoc="mergePreviewSrcdoc"
            />
          </div>
        </div>
      </Teleport>
      <div
        v-if="imagePermissionLoaded && !canUseEmailBuilder"
        class="flex flex-1 items-center justify-center px-6 text-center text-sm text-slate-600"
      >
        Email builders are turned off for this tenant.
      </div>
      <TenantEmailTemplateImageBuilder
        v-else-if="builderMode === 'template' && canUseTemplate"
        v-model="visualHtml"
        class="min-h-0 flex-1"
        :source-html="initialHtml || ''"
        :can-upload-image="true"
        :can-edit-text="allowTenantEditText"
        :can-edit-structure="allowTenantTemplateBuilder"
        :can-resize-image="allowTenantResizeImage"
        :can-replace-image="allowTenantReplaceImage"
        @loaded-template="onLoadedTemplate"
      />
      <div
        v-else-if="canUseGrapes"
        ref="editorContainerRef"
        class="email-editor-grapes-mount min-h-0 flex-1 overflow-hidden"
        style="height: calc(100vh - 52px)"
      />
      <TenantEmailTemplateSaveChoiceModal
        :open="saveChoiceOpen"
        :template-name="standaloneName.trim() || 'This template'"
        :saving="standaloneSaving"
        :error="saveChoiceError"
        @close="saveChoiceOpen = false"
        @replace="finishTemplateLibrarySave('replace')"
        @copy="finishTemplateLibrarySave('copy', $event)"
      />
    </div>
    <template #fallback>
      <div class="flex h-screen items-center justify-center bg-slate-100">
        <div class="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" />
      </div>
    </template>
  </ClientOnly>
</template>

<style scoped>
/* Host must not scroll — Grapes Absolute tools (toolbar/badge) use canvas offsets
   that only clear on window scroll. Let the canvas iframe body scroll instead. */
.email-editor-grapes-mount :deep(.gjs-editor-cont),
.email-editor-grapes-mount :deep(.gjs-editor) {
  height: 100% !important;
}
.email-editor-grapes-mount :deep(.gjs-cv-canvas) {
  width: 100% !important;
}
</style>
