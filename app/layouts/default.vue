<script setup lang="ts">
import {
  filterMarketingSidebarNavItems,
  marketingSidebarNavItems,
} from "~/constants/marketingSidebarNav";
import { marketingTenantHandoffCookieBase } from "~~/shared/marketingTenantHandoffCookies";
import { isMarketingSidebarNavActive } from "~~/shared/utils/marketingSidebarNavActive";

const { data: me, pending, refresh } = useMarketingMe();
const {
  allowTenantLoRecipientLists,
  allowTenantTemplateApproval,
  canSelectAnyLoanOfficer,
  allowTenantImages,
  allowTenantMarketingFlyers,
  allowTenantRequireAiFlyerApproval,
  allowTenantStatusCampaignRules,
  allowTenantTracking,
  allowTenantCustomMarketing,
  allowTenantAnalytics,
  allowTenantTemplateCategories,
  allowTenantRecipientList,
  allowTenantEmailTemplates,
  allowTenantCampaigns,
  allowTenantContacts,
  allowTenantBeefreeBuilder,
  allowTenantGrapesBuilder,
  allowTenantTemplateBuilder,
  loadDefaultCampaignSender,
  loaded: tenantFlagsLoaded,
} = useDefaultCampaignSender();
void loadDefaultCampaignSender();

const {
  showBadge: showApprovalsBadge,
  badgeLabel: approvalsBadgeLabel,
  refreshPendingCount,
} = usePendingEmailTemplateApprovalsCount();

const { canApproveFlyers } = useMarketingFlyersPermissions();

const {
  showBadge: showFlyerApprovalsBadge,
  badgeLabel: flyerApprovalsBadgeLabel,
  refreshPendingCount: refreshFlyerPendingCount,
} = usePendingFlyerApprovalsCount();

const APPROVALS_NAV_TO = "/tenant/email-templates/approvals";
const FLYER_APPROVALS_NAV_TO = "/tenant/flyers/approvals";

function sidebarNavBadgeLabel(to: string): string {
  if (to === APPROVALS_NAV_TO && showApprovalsBadge.value) return approvalsBadgeLabel.value;
  if (to === FLYER_APPROVALS_NAV_TO && showFlyerApprovalsBadge.value) {
    return flyerApprovalsBadgeLabel.value;
  }
  return "";
}

function sidebarNavShowsBadge(to: string): boolean {
  return sidebarNavBadgeLabel(to).length > 0;
}

watch(
  [tenantFlagsLoaded, allowTenantTemplateApproval, canSelectAnyLoanOfficer],
  ([loaded, approvalOn, isApprover]) => {
    if (!loaded) return;
    if (approvalOn === true && isApprover) void refreshPendingCount();
    else void refreshPendingCount({ force: true });
  },
  { immediate: true },
);

watch(
  [tenantFlagsLoaded, allowTenantRequireAiFlyerApproval, canApproveFlyers],
  ([loaded, approvalOn, isApprover]) => {
    if (!loaded) return;
    if (approvalOn === true && isApprover) void refreshFlyerPendingCount();
    else void refreshFlyerPendingCount({ force: true });
  },
  { immediate: true },
);

const route = useRoute();

const SIDEBAR_STORAGE_KEY = "marketing-sidebar-compact";
const MOBILE_SIDEBAR_MQ = "(max-width: 1023px)";

/** When true, sidebar shows icons only (narrow rail). */
const sidebarCompact = useState(
  "layout-marketing-sidebar-compact",
  () => false,
);
const isMobileViewport = ref(false);

/** `null` until client mount — hide handoff “Back” until we know we are not in an iframe (Retail/CRM outer chrome). */
const inIframe = ref<boolean | null>(null);

let sidebarMediaQuery: MediaQueryList | null = null;
let sidebarEscListener: ((e: KeyboardEvent) => void) | null = null;

const mobileDrawerOpen = computed(
  () => isMobileViewport.value && !sidebarCompact.value,
);
const mainScrollRef = ref<HTMLElement | null>(null);

useHead({
  htmlAttrs: { class: "h-full overflow-hidden" },
  bodyAttrs: { class: "h-full overflow-hidden" },
});

const sidebarTitle = computed(() =>
  me.value?.authType === "apiKey" ? me.value.tenantName : "Mortdash",
);

/**
 * Refresh `/auth/me` once on mount for a fresh `crmAppUrl` (Retail return URL).
 * Do NOT refresh on every route change — that stampeded `/me` on sidebar clicks and
 * Images/Approvals false-redirect bounces (see Network: many useMarketingMe calls).
 */
function refreshMe() {
  return refresh({ dedupe: "defer" });
}

function syncMobileViewport() {
  if (!import.meta.client) return;
  isMobileViewport.value = window.matchMedia(MOBILE_SIDEBAR_MQ).matches;
}

function clearSidebarEscListener() {
  if (!sidebarEscListener) return;
  window.removeEventListener("keydown", sidebarEscListener);
  sidebarEscListener = null;
}

function syncMobileDrawerSideEffects() {
  if (!import.meta.client) return;

  const drawerOpen = mobileDrawerOpen.value;
  const main = mainScrollRef.value;
  if (main) main.style.overflow = drawerOpen ? "hidden" : "";

  clearSidebarEscListener();
  if (drawerOpen) {
    sidebarEscListener = (e: KeyboardEvent) => {
      if (e.key === "Escape") sidebarCompact.value = true;
    };
    window.addEventListener("keydown", sidebarEscListener);
  }
}

onMounted(() => {
  if (import.meta.client) {
    const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    syncMobileViewport();
    if (saved !== null) {
      sidebarCompact.value = saved === "true";
    } else if (isMobileViewport.value) {
      sidebarCompact.value = true;
    }
    try {
      inIframe.value = window.self !== window.top;
    } catch {
      inIframe.value = true;
    }
    sidebarMediaQuery = window.matchMedia(MOBILE_SIDEBAR_MQ);
    sidebarMediaQuery.addEventListener("change", syncMobileViewport);
    syncMobileDrawerSideEffects();
  }
  void refreshMe();
});

onBeforeUnmount(() => {
  if (!import.meta.client) return;
  sidebarMediaQuery?.removeEventListener("change", syncMobileViewport);
  clearSidebarEscListener();
});

watch(sidebarCompact, (v) => {
  if (import.meta.client) localStorage.setItem(SIDEBAR_STORAGE_KEY, String(v));
  syncMobileDrawerSideEffects();
});

watch(isMobileViewport, () => {
  syncMobileDrawerSideEffects();
});

function toggleSidebarCompact() {
  sidebarCompact.value = !sidebarCompact.value;
}

function collapseSidebarIfMobileExpanded() {
  if (!import.meta.client) return;
  if (sidebarCompact.value) return;
  if (window.matchMedia(MOBILE_SIDEBAR_MQ).matches) sidebarCompact.value = true;
}

const sidebarAccount = computed(() => {
  if (!me.value)
    return {
      primary: pending.value ? "Loading…" : "",
      secondary: "" as string,
    };
  const roleLabel =
    me.value.role === "admin"
      ? "Admin"
      : me.value.role === "client"
        ? "Client"
        : "Tenant";
  return { primary: me.value.email, secondary: roleLabel };
});

/** CRM / Retail handoff session — “Back” instead of Logout (hidden when iframed; host has outer Back). */
const isApiKeyBrowserSession = computed(() => me.value?.authType === "apiKey");

const visibleSidebarNavItems = computed(() =>
  filterMarketingSidebarNavItems(
    marketingSidebarNavItems,
    me.value?.authType === "apiKey" ? me.value.permissions : undefined,
  ).filter((item) => {
    if (item.requiresLoRecipientLists) {
      if (!(tenantFlagsLoaded.value && allowTenantLoRecipientLists.value === true)) {
        return false;
      }
    }
    if (item.requiresTenantTemplateApproval) {
      if (!(tenantFlagsLoaded.value && allowTenantTemplateApproval.value === true)) {
        return false;
      }
    }
    if (item.requiresTemplateApprover) {
      if (!(tenantFlagsLoaded.value && canSelectAnyLoanOfficer.value)) {
        return false;
      }
    }
    if (item.requiresTenantRequireAiFlyerApproval) {
      if (
        !(
          tenantFlagsLoaded.value &&
          allowTenantRequireAiFlyerApproval.value === true
        )
      ) {
        return false;
      }
    }
    if (item.requiresFlyerApprover) {
      if (!(tenantFlagsLoaded.value && canApproveFlyers.value === true)) {
        return false;
      }
    }
    if (item.requiresTenantImages) {
      return tenantFlagsLoaded.value && allowTenantImages.value === true;
    }
    if (item.requiresTenantMarketingFlyers) {
      return tenantFlagsLoaded.value && allowTenantMarketingFlyers.value === true;
    }
    if (item.requiresTenantStatusCampaignRules) {
      return tenantFlagsLoaded.value && allowTenantStatusCampaignRules.value === true;
    }
    if (item.requiresTenantTracking) {
      // Default ON: do not wait for flags (ref starts true). Only explicit false hides.
      // Waiting on tenantFlagsLoaded would flash-hide Tracking for every existing tenant.
      return allowTenantTracking.value !== false;
    }
    if (item.requiresTenantCustomMarketing) {
      // Default ON: do not wait for flags (ref starts true). Only explicit false hides.
      // Waiting on tenantFlagsLoaded would flash-hide Custom Marketing for every existing tenant.
      return allowTenantCustomMarketing.value !== false;
    }
    if (item.requiresTenantAnalytics) {
      // Default ON: do not wait for flags (ref starts true). Only explicit false hides.
      // Waiting on tenantFlagsLoaded would flash-hide Analytics for every existing tenant.
      return allowTenantAnalytics.value !== false;
    }
    if (item.requiresTenantTemplateCategories) {
      // Default ON: do not wait for flags (ref starts true). Only explicit false hides.
      // Waiting on tenantFlagsLoaded would flash-hide Template categories for every existing tenant.
      return allowTenantTemplateCategories.value !== false;
    }
    if (item.requiresTenantRecipientList) {
      // Default ON: do not wait for flags (ref starts true). Only explicit false hides.
      // Waiting on tenantFlagsLoaded would flash-hide Recipient list for every existing tenant.
      return allowTenantRecipientList.value !== false;
    }
    if (item.requiresTenantEmailTemplates) {
      // Default ON: do not wait for flags (ref starts true). Only explicit false hides.
      // Waiting on tenantFlagsLoaded would flash-hide Email templates for every existing tenant.
      return allowTenantEmailTemplates.value !== false;
    }
    if (item.requiresTenantCampaigns) {
      // Default ON: do not wait for flags (ref starts true). Only explicit false hides.
      // Waiting on tenantFlagsLoaded would flash-hide Campaigns for every existing tenant.
      return allowTenantCampaigns.value !== false;
    }
    if (item.requiresTenantContacts) {
      // Default ON: do not wait for flags (ref starts true). Only explicit false hides.
      // Waiting on tenantFlagsLoaded would flash-hide Contacts for every existing tenant.
      return allowTenantContacts.value !== false;
    }
    if (item.requiresTenantBeefree) {
      return tenantFlagsLoaded.value && allowTenantBeefreeBuilder.value === true;
    }
    if (item.requiresTenantGrapesBuilder) {
      // Local Nuxt dev always shows Grapes so we can QA drag/drop without flipping the admin flag.
      if (import.meta.dev) return true
      return tenantFlagsLoaded.value && allowTenantGrapesBuilder.value === true;
    }
    if (item.requiresTenantTemplateBuilder) {
      return tenantFlagsLoaded.value && allowTenantTemplateBuilder.value === true;
    }
    return true;
  }),
);

const showHandoffBack = computed(
  () => isApiKeyBrowserSession.value && inIframe.value === false,
);

const tenantBridgeCookie = useCookie<string | null>(
  "marketing_tenant_bridge",
  marketingTenantHandoffCookieBase(),
);
const crmEmbedCookie = useCookie<string | null>(
  "marketing_crm_embed",
  marketingTenantHandoffCookieBase(),
);

async function handleBackToCrm() {
  const u = me.value?.authType === "apiKey" ? me.value.crmAppUrl : undefined;
  try {
    await $fetch("/api/v1/auth/logout", { method: "POST" });
  } catch {
    /* ignore */
  }
  await clearNuxtData("marketing-me");
  tenantBridgeCookie.value = null;
  crmEmbedCookie.value = null;
  if (import.meta.client && u) {
    window.location.assign(u);
    return;
  }
  await navigateTo("/auth/login");
}

async function handleLogout() {
  await logoutMarketingSession();
}

const navLinkClass = "nav-item";

const navLinkActiveClass = "nav-item-active";

const navIconClass = "nav-item-icon";

const sidebarNavItemTos = computed(() =>
  visibleSidebarNavItems.value.map((item) => item.to),
);

function sidebarNavItemIsActive(to: string): boolean {
  return isMarketingSidebarNavActive(
    route.path,
    to,
    sidebarNavItemTos.value,
  );
}

function navLinkLayoutClass(compact: boolean) {
  return compact
    ? "justify-center px-2 py-2.5 [&>.nav-item-label]:sr-only"
    : "px-3 py-2.5";
}

function onSidebarNavClick(event: MouseEvent) {
  collapseSidebarIfMobileExpanded();
  // Drop focus-visible blue rings so a previously focused item does not look
  // “still selected” next to the real active page.
  const target = event.currentTarget;
  if (target instanceof HTMLElement) {
    target.blur();
  }
}
</script>

<template>
  <div
    class="flex h-svh min-h-0 overflow-hidden bg-[var(--color-background)] text-slate-900 antialiased"
  >
    <NuxtLoadingIndicator
      :height="3"
      color="#2563eb"
      error-color="#dc2626"
      :throttle="50"
    />
    <Transition
      enter-active-class="transition-opacity duration-200 ease-out"
      leave-active-class="transition-opacity duration-150 ease-in"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div
        v-if="!sidebarCompact"
        class="fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-sm lg:hidden"
        aria-hidden="true"
        @click="sidebarCompact = true"
      />
    </Transition>

    <aside
      id="marketing-app-sidebar"
      class="marketing-app-sidebar fixed inset-y-0 left-0 z-50 flex h-svh min-h-0 flex-col overflow-hidden border-r border-slate-200 bg-white transition-[width,transform] duration-200 ease-smooth lg:sticky lg:top-0 lg:z-auto lg:h-svh lg:max-w-none lg:shrink-0 lg:translate-x-0"
      :class="[
        sidebarCompact
          ? 'w-16 lg:w-16'
          : 'w-[min(18rem,88vw)] shadow-xl shadow-slate-900/10 lg:w-72 lg:shadow-none',
      ]"
    >
      <div
        class="flex shrink-0 items-center gap-2 border-b border-slate-100 pt-[max(0px,env(safe-area-inset-top))] transition-[padding] duration-200"
        :class="
          sidebarCompact
            ? 'flex-col px-2 py-3'
            : 'justify-between px-4 py-4 lg:px-5 lg:py-5'
        "
      >
        <div
          class="min-w-0 transition-[opacity] duration-200"
          :class="sidebarCompact ? 'sr-only' : 'flex-1'"
        >
          <h1 class="truncate text-lg font-bold tracking-tight text-slate-900">
            {{ sidebarTitle }}
          </h1>
          <p
            class="mt-0.5 text-[11px] font-semibold uppercase tracking-widest text-primary-600"
          >
            Marketing
          </p>
        </div>
        <button
          type="button"
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
          :aria-expanded="!sidebarCompact"
          aria-controls="marketing-app-sidebar-nav"
          :aria-label="
            sidebarCompact ? 'Expand sidebar' : 'Collapse sidebar to icons'
          "
          @click="toggleSidebarCompact"
        >
          <svg
            v-if="sidebarCompact"
            class="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="1.75"
              d="M5 6v12M10 8.5l4.5 3.5-4.5 3.5"
            />
          </svg>
          <svg
            v-else
            class="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="1.75"
              d="M14.5 8.5L10 12l4.5 3.5M19 6v12"
            />
          </svg>
        </button>
      </div>

      <nav
        id="marketing-app-sidebar-nav"
        class="marketing-sidebar-scroll flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain p-3"
        aria-label="Primary"
      >
        <NuxtLink
          v-for="item in visibleSidebarNavItems"
          :key="item.to"
          :to="item.to"
          :data-marketing-path="item.to"
          :title="sidebarCompact ? item.label : undefined"
          :class="[
            navLinkClass,
            navLinkLayoutClass(sidebarCompact),
            sidebarCompact && sidebarNavShowsBadge(item.to) ? 'relative' : '',
            sidebarNavItemIsActive(item.to) ? navLinkActiveClass : '',
          ]"
          active-class="marketing-sidebar-link-match"
          exact-active-class="marketing-sidebar-link-exact"
          @click="onSidebarNavClick"
        >
          <span
            v-if="sidebarCompact && sidebarNavShowsBadge(item.to)"
            class="relative inline-flex shrink-0"
          >
            <svg
              :class="navIconClass"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="1.5"
                :d="item.iconPath"
              />
            </svg>
            <span
              v-if="sidebarNavShowsBadge(item.to)"
              class="absolute -right-1.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white"
              :aria-label="`${sidebarNavBadgeLabel(item.to)} pending approvals`"
            >
              {{ sidebarNavBadgeLabel(item.to) }}
            </span>
          </span>
          <svg
            v-else
            :class="navIconClass"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="1.5"
              :d="item.iconPath"
            />
          </svg>
          <span class="nav-item-label min-w-0 truncate">{{ item.label }}</span>
          <span
            v-if="!sidebarCompact && sidebarNavShowsBadge(item.to)"
            class="ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold leading-none text-white ring-2 ring-white"
            :aria-label="`${sidebarNavBadgeLabel(item.to)} pending approvals`"
          >
            {{ sidebarNavBadgeLabel(item.to) }}
          </span>
        </NuxtLink>
      </nav>

      <div
        class="shrink-0 border-t border-slate-100 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div
          v-if="!isApiKeyBrowserSession && !sidebarCompact"
          class="mb-3 rounded-card border border-slate-200 bg-slate-50 px-3.5 py-3 shadow-sm"
        >
          <p class="truncate text-xs font-medium text-slate-900">
            {{ sidebarAccount.primary }}
          </p>
          <p
            v-if="sidebarAccount.secondary"
            class="mt-0.5 text-xs text-slate-500"
          >
            {{ sidebarAccount.secondary }}
          </p>
        </div>
        <button
          v-if="showHandoffBack"
          class="flex w-full items-center gap-3 rounded-xl text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          :class="
            sidebarCompact
              ? 'justify-center px-2 py-2.5'
              : 'px-3 py-2.5 text-left'
          "
          type="button"
          title="Back"
          @click="handleBackToCrm"
        >
          <svg
            class="h-5 w-5 shrink-0"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="1.5"
              d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25"
            />
          </svg>
          <span :class="sidebarCompact ? 'sr-only' : ''">Back</span>
        </button>
        <button
          v-else-if="!isApiKeyBrowserSession"
          class="flex w-full items-center gap-3 rounded-xl text-sm font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
          :class="sidebarCompact ? 'justify-center px-2 py-2.5' : 'px-3 py-2.5'"
          type="button"
          title="Logout"
          @click="handleLogout"
        >
          <svg
            class="h-5 w-5 shrink-0"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="1.5"
              d="M17 16l4-4m0 0l-4-4m4 4H9m4 4v1a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h5a2 2 0 012 2v1"
            />
          </svg>
          <span :class="sidebarCompact ? 'sr-only' : ''">Logout</span>
        </button>
      </div>
    </aside>

    <main
      ref="mainScrollRef"
      class="marketing-main-scroll main-canvas flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-y-contain transition-[padding] duration-200 ease-smooth"
      :class="sidebarCompact ? 'pl-16 lg:pl-0' : 'pl-0'"
    >
      <div
        class="flex-1 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-6 lg:p-8"
      >
        <slot />
      </div>
    </main>
    <UiAppToastHost />
    <TenantCampaignUnsubscribeSecondCheckHost />
  </div>
</template>

<style scoped>
.marketing-sidebar-scroll {
  scrollbar-width: none;
  -ms-overflow-style: none;
  -webkit-overflow-scrolling: touch;
}

.marketing-sidebar-scroll::-webkit-scrollbar {
  display: none;
}

@media (prefers-reduced-motion: reduce) {
  .marketing-app-sidebar {
    transition-duration: 0.01ms !important;
  }
}
</style>
