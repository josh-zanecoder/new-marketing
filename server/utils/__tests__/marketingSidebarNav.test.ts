import { describe, expect, it } from "vitest";
import {
  filterMarketingSidebarNavItems,
  marketingSidebarNavItems,
  type MarketingSidebarNavItem,
} from "../../../app/constants/marketingSidebarNav";

const items: MarketingSidebarNavItem[] = [
  { to: "/open", label: "Open", iconPath: "open" },
  {
    to: "/restricted",
    label: "Restricted",
    iconPath: "restricted",
    requiredPermission: "marketing:restricted:read",
  },
];

describe("filterMarketingSidebarNavItems", () => {
  it("maps every Marketing sidebar page to a distinct permission", () => {
    // Images, Status Automation, Beefree, builders, and Template approvals are gated by registry flags
    // (builders may reuse email-templates:read). Page tabs each need a distinct CRM code.
    const permissionBound = marketingSidebarNavItems.filter(
      (item) =>
        !item.requiresTenantImages &&
        !item.requiresTenantStatusCampaignRules &&
        !item.requiresTenantTracking &&
        !item.requiresTenantCustomMarketing &&
        !item.requiresTenantAnalytics &&
        !item.requiresTenantTemplateCategories &&
        !item.requiresTenantRecipientList &&
        !item.requiresTenantEmailTemplates &&
        !item.requiresTenantCampaigns &&
        !item.requiresTenantContacts &&
        !item.requiresTenantBeefree &&
        !item.requiresTenantGrapesBuilder &&
        !item.requiresTenantTemplateBuilder &&
        !item.requiresTenantTemplateApproval &&
        !item.requiresTemplateApprover &&
        !item.requiresTenantRequireAiFlyerApproval &&
        !item.requiresFlyerApprover &&
        !item.requiresLoRecipientLists,
    );
    const permissions = permissionBound.map((item) => item.requiredPermission);
    expect(permissions.every(Boolean)).toBe(true);
    expect(new Set(permissions).size).toBe(permissionBound.length);
    expect(permissions).toContain("marketing:flyers:read");
    const flyersItem = marketingSidebarNavItems.find((item) => item.to === "/tenant/flyers");
    expect(flyersItem?.requiresTenantMarketingFlyers).toBe(true);
    const customMarketingItem = marketingSidebarNavItems.find(
      (item) => item.to === "/tenant/custom-marketing",
    );
    expect(customMarketingItem?.requiresTenantCustomMarketing).toBe(true);
    expect(customMarketingItem?.requiredPermission).toBe("marketing:custom-marketing:read");
    const analyticsItem = marketingSidebarNavItems.find((item) => item.to === "/tenant/analytics");
    expect(analyticsItem?.requiresTenantAnalytics).toBe(true);
    expect(analyticsItem?.requiredPermission).toBe("marketing:analytics:read");
    const categoriesItem = marketingSidebarNavItems.find(
      (item) => item.to === "/tenant/email-templates/categories",
    );
    expect(categoriesItem?.requiresTenantTemplateCategories).toBe(true);
    expect(categoriesItem?.requiredPermission).toBe("marketing:template-categories:read");
    const recipientListItem = marketingSidebarNavItems.find(
      (item) => item.to === "/tenant/recipient-list",
    );
    expect(recipientListItem?.requiresTenantRecipientList).toBe(true);
    expect(recipientListItem?.requiredPermission).toBe("marketing:recipient-lists:read");
    const emailTemplatesItem = marketingSidebarNavItems.find(
      (item) => item.to === "/tenant/email-templates",
    );
    expect(emailTemplatesItem?.requiresTenantEmailTemplates).toBe(true);
    expect(emailTemplatesItem?.requiredPermission).toBe("marketing:email-templates:read");
    const campaignsItem = marketingSidebarNavItems.find((item) => item.to === "/tenant/campaigns");
    expect(campaignsItem?.requiresTenantCampaigns).toBe(true);
    expect(campaignsItem?.requiredPermission).toBe("marketing:campaigns:read");
    const contactsItem = marketingSidebarNavItems.find((item) => item.to === "/tenant/contacts");
    expect(contactsItem?.requiresTenantContacts).toBe(true);
    expect(contactsItem?.requiredPermission).toBe("marketing:contacts:read");
  });

  it("keeps existing navigation for sessions without a CRM permission snapshot", () => {
    expect(filterMarketingSidebarNavItems(items, undefined)).toEqual(items);
  });

  it("hides permission-bound items when the permission is missing", () => {
    expect(filterMarketingSidebarNavItems(items, [])).toEqual([items[0]]);
  });

  it("does not treat the Marketing launch permission as a page permission", () => {
    expect(filterMarketingSidebarNavItems(items, ["marketing:read"])).toEqual([
      items[0],
    ]);
  });

  it("shows permission-bound items when the permission is granted", () => {
    expect(
      filterMarketingSidebarNavItems(items, ["marketing:restricted:read"]),
    ).toEqual(items);
  });
});
