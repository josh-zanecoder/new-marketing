import { resolveMarketingFlyersAccess } from "~~/shared/utils/marketingFlyersAccess";

/**
 * CRM handoff permission gates for the Marketing Flyers tab.
 * Firebase / legacy sessions without a permission snapshot keep full access
 * for read/add/delete/AI create/revise; approve falls back to OM/Marketing role.
 */
export function useMarketingFlyersPermissions() {
  const { data: me } = useMarketingMe();

  const access = computed(() =>
    resolveMarketingFlyersAccess({
      hasCrmPermissionSnapshot: me.value?.authType === "apiKey",
      permissions:
        me.value?.authType === "apiKey" ? me.value.permissions : undefined,
      tenantUserRole:
        me.value?.authType === "apiKey" ? me.value.tenantRole : undefined,
    }),
  );

  return {
    canReadFlyers: computed(() => access.value.canReadFlyers),
    canAddFlyers: computed(() => access.value.canAddFlyers),
    canEditFlyers: computed(() => access.value.canEditFlyers),
    canDeleteFlyers: computed(() => access.value.canDeleteFlyers),
    canApproveFlyers: computed(() => access.value.canApproveFlyers),
    canShareFlyers: computed(() => access.value.canShareFlyers),
    canCreateAiFlyers: computed(() => access.value.canCreateAiFlyers),
    canReviseAiFlyers: computed(() => access.value.canReviseAiFlyers),
    canConfigureAiFlyers: computed(() => access.value.canConfigureAiFlyers),
    allowedFlyerAeSources: computed(() => access.value.allowedFlyerAeSources),
  };
}
