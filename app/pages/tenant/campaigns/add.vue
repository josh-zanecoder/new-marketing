<template>
  <div
    v-if="canUseCampaigns"
    class="mx-auto w-full min-w-0 max-w-6xl space-y-6 antialiased sm:space-y-8"
  >
    <div class="w-full min-w-0 space-y-6 sm:space-y-8">
      <NuxtLink
        :to="cancelOrBackHref"
        class="group inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition-colors hover:text-primary-700"
      >
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-500 shadow-sm shadow-slate-900/[0.04] transition group-hover:border-primary-200 group-hover:bg-primary-50/80 group-hover:text-primary-700">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
        </span>
        <span class="whitespace-nowrap">{{ cancelOrBackLabel }}</span>
      </NuxtLink>

      <div
        v-if="showWizardSkeleton"
        class="mb-12 space-y-10 animate-pulse"
        aria-busy="true"
        aria-label="Loading campaign builder"
      >
        <header class="space-y-4">
          <div class="h-4 w-40 rounded-md bg-slate-200" />
          <div class="h-11 max-w-md rounded-lg bg-slate-200" />
          <div class="h-5 max-w-xl rounded-md bg-slate-200" />
          <div class="h-5 w-2/3 max-w-lg rounded-md bg-slate-200" />
        </header>
        <div class="space-y-3">
          <div class="h-5 w-36 rounded bg-slate-200" />
          <div class="h-14 w-full rounded-xl bg-slate-200" />
        </div>
        <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02]">
          <div v-for="n in 4" :key="n" class="flex items-center gap-4 border-b border-slate-100 px-5 py-4 last:border-b-0 sm:px-6 sm:py-5">
            <div class="h-12 w-12 shrink-0 rounded-xl bg-slate-200" />
            <div class="min-w-0 flex-1 space-y-2">
              <div class="h-5 w-32 rounded bg-slate-200" />
              <div class="h-4 max-w-sm rounded bg-slate-200" />
            </div>
            <div class="h-10 w-28 shrink-0 rounded-lg bg-slate-200" />
          </div>
        </div>
        <div class="flex justify-end gap-4 pt-4">
          <div class="h-12 w-28 rounded-xl bg-slate-200" />
          <div class="h-12 w-44 rounded-xl bg-slate-200" />
        </div>
      </div>

      <template v-else>
      <header class="space-y-1">
        <p class="text-xs font-semibold uppercase tracking-wider text-primary-600">Outreach</p>
        <h1 class="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl lg:text-3xl">
          Create campaign
        </h1>
        <p class="max-w-2xl text-sm text-slate-500 sm:text-[0.9375rem] sm:leading-relaxed">
          Configure your campaign step by step: name, recipients, design, and subject.
        </p>
      </header>

      <div class="space-y-6 sm:space-y-8">
        <div>
          <label class="mb-2 block text-sm font-medium text-slate-700">
            Campaign name
            <span class="ml-0.5 text-red-600" aria-hidden="true">*</span>
            <span class="sr-only">(required)</span>
          </label>
          <input
            v-model="form.name"
            type="text"
            required
            aria-required="true"
            autocomplete="off"
            placeholder="e.g. Q1 Newsletter"
            class="w-full rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] placeholder:text-slate-400 transition focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20 sm:text-[15px]"
          >
        </div>

        <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02]">
        <!-- Sender: read-only by default; editable LO identity when superadmin allowTenantEditSender -->
        <div class="border-b border-slate-100 last:border-b-0">
          <button
            v-if="allowTenantEditSender"
            type="button"
            class="flex w-full flex-col items-stretch gap-3 px-4 py-4 text-left transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:px-6 sm:py-5"
            @click="senderOpen = !senderOpen"
          >
            <div class="flex min-w-0 items-center gap-3 sm:gap-4">
              <div
                class="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold sm:h-12 sm:w-12 sm:text-sm"
                :class="form.senderEmail || form.senderName
                  ? 'bg-primary-600 text-white'
                  : 'bg-slate-100 text-slate-400'"
              >
                <img
                  v-if="selectedSenderAvatarUrl && !senderAvatarFailed"
                  :src="selectedSenderAvatarUrl"
                  :alt="form.senderName"
                  class="h-full w-full object-cover"
                  @error="senderAvatarFailed = true"
                >
                <span v-else>{{ senderInitials }}</span>
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-base font-semibold text-slate-900">Sender</div>
                <div
                  v-if="form.senderName || form.senderEmail"
                  class="mt-0.5 break-words text-sm font-medium text-slate-900 sm:text-[15px]"
                >
                  {{ form.senderName || '—' }}
                </div>
                <div
                  v-if="form.senderEmail"
                  class="mt-0.5 break-words text-sm text-slate-600 sm:text-[15px]"
                >
                  {{ form.senderEmail }}
                </div>
                <div
                  v-else
                  class="mt-0.5 text-sm text-slate-500 sm:text-[15px]"
                >
                  Select a sender
                </div>
              </div>
            </div>
            <span class="inline-flex w-full shrink-0 items-center justify-center whitespace-nowrap rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition-colors hover:border-primary-200 hover:bg-primary-50/80 hover:text-primary-800 sm:w-auto sm:px-4 sm:text-[15px]">{{ senderOpen ? 'Close' : 'Edit' }}</span>
          </button>
          <div
            v-else
            class="flex w-full items-center gap-3 px-4 py-4 sm:gap-4 sm:px-6 sm:py-5"
          >
            <div
              class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 sm:h-12 sm:w-12"
            >
              <svg class="h-5 w-5 sm:h-6 sm:w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-base font-semibold text-slate-900">Sender</div>
              <div class="mt-0.5 break-words text-sm text-slate-600 sm:text-[15px]">
                {{ form.senderName }} &lt;{{ form.senderEmail }}&gt;
              </div>
            </div>
          </div>
          <div v-if="allowTenantEditSender && senderOpen" class="border-t border-slate-100 bg-slate-50/50 px-4 py-4 sm:px-6 sm:py-6">
            <template v-if="canSelectAnyLoanOfficer">
              <CampaignSenderEmailPicker
                v-model="form.senderEmail"
                @typed="onSenderEmailTyped"
                @select="onSenderCandidateSelect"
              />
              <p class="mt-2 text-xs text-slate-500">
                Select an LO profile or enter a sender email. That name and email are used as the From identity.
              </p>
            </template>
            <p v-else class="text-sm text-slate-600 sm:text-[15px]">
              Your sender is fixed to your profile for this role.
            </p>
          </div>
        </div>

        <!-- Recipients -->
        <div class="border-b border-slate-100 last:border-b-0">
          <button
            type="button"
            class="flex w-full flex-col items-stretch gap-3 px-4 py-4 text-left transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:px-6 sm:py-5"
            @click="recipientsOpen = !recipientsOpen"
          >
            <div class="flex min-w-0 items-center gap-3 sm:gap-4">
              <div
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors sm:h-12 sm:w-12"
                :class="recipientsComplete ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-600'"
              >
                <svg v-if="recipientsComplete" class="h-5 w-5 sm:h-6 sm:w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                </svg>
                <svg v-else class="h-5 w-5 sm:h-6 sm:w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-base font-semibold text-slate-900">Recipients</div>
                <div class="mt-0.5 line-clamp-2 text-sm text-slate-500 sm:line-clamp-none sm:text-[15px]">{{ recipientsDescription }}</div>
              </div>
            </div>
            <span class="inline-flex w-full shrink-0 items-center justify-center whitespace-nowrap rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition-colors hover:border-primary-200 hover:bg-primary-50/80 hover:text-primary-800 sm:w-auto sm:px-4 sm:text-[15px]">{{ recipientsOpen ? 'Close' : 'Add recipients' }}</span>
          </button>
          <!-- Stays mounted (hidden) in Filters mode, so closing the panel keeps the filters and their count. -->
          <div
            v-if="recipientsOpen || form.recipientsMode === 'filters'"
            v-show="recipientsOpen"
            class="border-t border-slate-100 bg-slate-50/50 px-4 py-4 sm:px-6 sm:py-6"
          >
            <div class="space-y-5">
              <!-- Tenants with Advanced Recipient Filtering: step-by-step flow. -->
              <TenantCampaignRecipientMethodPicker
                v-if="allowTenantAdvancedRecipientFiltering"
                :model-value="recipientsMethod"
                @update:model-value="selectRecipientsMethod"
              />
              <TenantCampaignRecipientStepHeading
                v-if="allowTenantAdvancedRecipientFiltering && recipientsMethod"
                :step="2"
                :title="recipientsStepTwo.title"
              />
              <div
                v-if="!allowTenantAdvancedRecipientFiltering"
                class="grid gap-4 sm:grid-cols-2"
              >
                <button
                  type="button"
                  :class="[
                    'rounded-xl border px-4 py-3.5 text-left text-sm font-medium transition-colors sm:px-5 sm:py-4 sm:text-[15px]',
                    form.recipientsMode === 'list'
                      ? 'border-primary-300 bg-primary-50/50 text-slate-900 shadow-sm ring-1 ring-primary-200/50'
                      : 'border-slate-200 bg-white/60 text-slate-600 hover:bg-white'
                  ]"
                  @click="form.recipientsMode = 'list'"
                >
                  Use a list
                  <div class="mt-1.5 text-sm font-normal text-slate-500">Pick from saved recipient lists</div>
                </button>
                <button
                  type="button"
                  :class="[
                    'rounded-xl border px-4 py-3.5 text-left text-sm font-medium transition-colors sm:px-5 sm:py-4 sm:text-[15px]',
                    form.recipientsMode === 'manual'
                      ? 'border-primary-300 bg-primary-50/50 text-slate-900 shadow-sm ring-1 ring-primary-200/50'
                      : 'border-slate-200 bg-white/60 text-slate-600 hover:bg-white'
                  ]"
                  @click="form.recipientsMode = 'manual'"
                >
                  Enter manually
                  <div class="mt-1.5 text-sm font-normal text-slate-500">Pick recipients from your CRM contacts</div>
                </button>
              </div>
              <div
                v-if="allowTenantAdvancedRecipientFiltering && recipientsMethod === 'filters'"
              >
                <TenantCampaignAdvancedRecipientFilters @update="onAdvancedRecipientFiltersUpdate" />
              </div>
              <TenantCampaignRecipientPreviewModal
                v-if="allowTenantAdvancedRecipientFiltering && (form.recipientsMode === 'list' || form.recipientsMode === 'manual')"
                :open="recipientPreviewOpen"
                :title="form.recipientsMode === 'list' ? 'Recipients from this list' : 'Selected recipients'"
                :load="loadSelectedRecipientsPage"
                :refresh-key="selectedRecipientsKey"
                @close="recipientPreviewOpen = false"
              />
              <div v-if="showRecipientsAudience && form.recipientsMode === 'list'">
                <label class="mb-2 block text-sm font-medium text-slate-700">Recipient list</label>
                <TenantFilterSelect
                  id="campaign-recipient-list"
                  v-model="form.recipientsListId"
                  label="Recipient list"
                  variant="field"
                  :options="recipientListSelectOptions"
                  :disabled="recipientListsPending"
                />
                <p
                  v-if="recipientListsError"
                  class="mt-2 text-sm text-red-600"
                >
                  {{ recipientListsError }}
                </p>
                <p
                  v-else-if="!recipientListsPending && !recipientLists.length"
                  class="mt-2 text-sm text-slate-500"
                >
                  No recipient lists yet.
                  <NuxtLink
                    to="/tenant/recipient-list/add"
                    class="font-semibold text-primary-600 underline hover:text-primary-700"
                  >
                    Create one
                  </NuxtLink>
                </p>
                <div
                  v-if="form.recipientsListId"
                  class="mt-5 space-y-4"
                >
                  <div class="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm shadow-slate-900/[0.03]">
                    <div class="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                      <div>
                        <h3 class="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Recipients for this campaign
                        </h3>
                        <p
                          v-if="listPreviewTotal"
                          class="mt-1 text-xs text-slate-500"
                        >
                          <span class="font-semibold tabular-nums text-slate-700">{{ listSelectedCount }}</span>
                          of {{ listPreviewTotal }} selected
                          <span aria-hidden="true"> · </span>
                          Does not change the saved recipient list
                        </p>
                      </div>
                      <div
                        v-if="listPreviewContacts.length"
                        class="flex flex-wrap gap-2"
                      >
                        <button
                          v-if="allowTenantAdvancedRecipientFiltering"
                          type="button"
                          class="rounded-lg border border-primary-200 bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-800 shadow-sm transition hover:bg-primary-100 disabled:opacity-40"
                          :disabled="listSelectedCount === 0"
                          @click="recipientPreviewOpen = true"
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          class="rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-40"
                          :disabled="listSelectedCount === listPreviewTotal"
                          @click="selectAllListContacts"
                        >
                          Select all
                        </button>
                        <button
                          type="button"
                          class="rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-40"
                          :disabled="listSelectedCount === 0"
                          @click="deselectAllListContacts"
                        >
                          Deselect all
                        </button>
                      </div>
                    </div>
                    <div class="px-4 py-3 sm:px-5 sm:py-4">
                      <p
                        v-if="listPreviewPending"
                        class="text-sm text-slate-500"
                      >
                        Loading contacts…
                      </p>
                      <p
                        v-else-if="listPreviewError"
                        class="text-sm text-red-600"
                      >
                        {{ listPreviewError }}
                      </p>
                      <p
                        v-else-if="!listPreviewTotal"
                        class="text-sm text-slate-500"
                      >
                        No contacts in this list yet.
                      </p>
                      <p
                        v-else-if="!listIncludedContacts.length"
                        class="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-4 py-6 text-center text-sm text-slate-500"
                      >
                        No recipients selected. Restore contacts below, or use Select all.
                      </p>
                      <ul
                        v-else
                        class="max-h-56 divide-y divide-slate-100 overflow-y-auto overscroll-contain sm:max-h-64"
                      >
                        <li
                          v-for="c in listIncludedContacts"
                          :key="`included-${c.id}`"
                          class="flex items-center gap-3 py-2.5 first:pt-0"
                        >
                          <input
                            :id="`campaign-add-list-contact-${c.id}`"
                            type="checkbox"
                            class="h-4 w-4 shrink-0 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                            checked
                            @change="removeListContactFromCampaign(c.id)"
                          >
                          <label
                            :for="`campaign-add-list-contact-${c.id}`"
                            class="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                          >
                            <span class="text-sm font-medium text-slate-900">{{ c.name || '—' }}</span>
                            <span class="break-all text-sm text-slate-600">{{ c.email || '—' }}</span>
                          </label>
                          <button
                            type="button"
                            class="shrink-0 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50"
                            @click="removeListContactFromCampaign(c.id)"
                          >
                            Remove
                          </button>
                        </li>
                      </ul>
                    </div>
                  </div>

                  <div
                    v-if="listExcludedContacts.length"
                    class="overflow-hidden rounded-xl border border-amber-200/70 bg-white shadow-sm shadow-slate-900/[0.03]"
                    aria-label="Removed from this campaign"
                  >
                    <div class="flex flex-col gap-2 border-b border-amber-100/80 bg-amber-50/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                      <div>
                        <h3 class="text-xs font-semibold uppercase tracking-wider text-amber-900/80">
                          Removed from this campaign
                        </h3>
                        <p class="mt-1 text-xs text-amber-900/70">
                          <span class="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-inset ring-amber-600/15">
                            {{ listExcludedContacts.length }}
                            {{ listExcludedContacts.length === 1 ? 'contact' : 'contacts' }}
                          </span>
                          <span class="ml-1.5">Soft-removed — restore anytime. The original recipient list is unchanged.</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        class="rounded-lg border border-amber-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-amber-950 shadow-sm transition hover:bg-amber-50"
                        @click="selectAllListContacts"
                      >
                        Restore all
                      </button>
                    </div>
                    <ul class="max-h-48 divide-y divide-slate-100 overflow-y-auto overscroll-contain px-4 sm:max-h-56 sm:px-5">
                      <li
                        v-for="c in listExcludedContacts"
                        :key="`excluded-${c.id}`"
                        class="flex items-center gap-3 py-2.5"
                      >
                        <div class="min-w-0 flex-1">
                          <p class="truncate text-sm font-medium text-slate-900">{{ c.name || '—' }}</p>
                          <p class="truncate text-sm text-slate-500" :title="c.email">{{ c.email || '—' }}</p>
                        </div>
                        <button
                          type="button"
                          class="shrink-0 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
                          @click="restoreListContactToCampaign(c.id)"
                        >
                          Restore
                        </button>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
              <div v-else-if="showRecipientsAudience && form.recipientsMode === 'manual'" class="space-y-4">
                <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <label class="text-sm font-medium text-slate-700 sm:text-[15px]">Recipients</label>
                    <p class="mt-1 text-sm text-slate-500">
                      Add contacts from your CRM in the picker, then review them below.
                    </p>
                  </div>
                  <div class="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    class="inline-flex w-full shrink-0 items-center justify-center whitespace-nowrap rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition-colors hover:border-primary-200 hover:bg-primary-50/80 disabled:opacity-50 sm:w-auto"
                    :disabled="contactsCatalogPending && !contactsCatalog.length"
                    @click="openAddContactsModal"
                  >
                    Add contacts…
                  </button>
                  <button
                    v-if="allowTenantAdvancedRecipientFiltering"
                    type="button"
                    class="inline-flex w-full shrink-0 items-center justify-center whitespace-nowrap rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition-colors hover:border-primary-200 hover:bg-primary-50/80 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                    :disabled="!manualRecipientsListed.length"
                    @click="recipientPreviewOpen = true"
                  >
                    Preview
                  </button>
                  </div>
                </div>

                <TenantAddContactInCampaign
                  v-model:open="addContactsModalOpen"
                  :contacts="contactsCatalog"
                  :pending="contactsCatalogPending"
                  :error="contactsCatalogError"
                  :truncated="contactsCatalogTruncated"
                  :type-counts="contactPickerTypeCounts"
                  :type-options="contactPickerTypeOptions"
                  :selected-ids="form.recipientsManual"
                  @refresh="loadContactsCatalog"
                  @add-contact="addContactFromPicker"
                />

                <div>
                  <h3 class="text-sm font-medium text-slate-800">
                    Selected
                    <span
                      v-if="manualRecipientsListed.length"
                      class="ml-1 font-normal tabular-nums text-slate-500"
                    >({{ manualRecipientsListed.length }})</span>
                  </h3>
                  <p
                    v-if="!manualRecipientsListed.length"
                    class="mt-2 rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-4 py-6 text-center text-sm text-slate-500"
                  >
                    No recipients yet — tap <span
class="font-semibold text-primary-600 cursor-pointer" :disabled="contactsCatalogPending && !contactsCatalog.length"
                    @click="openAddContactsModal">Add contacts</span> to open the picker.
                  </p>
                  <ul
                    v-else
                    class="mt-2 max-h-56 divide-y divide-slate-100 overflow-y-auto overscroll-contain rounded-xl border border-slate-200/90 bg-white sm:max-h-64"
                  >
                    <li
                      v-for="(row, idx) in manualRecipientsListed"
                      :key="row.contactId + '-' + idx"
                      class="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <span class="min-w-0 truncate text-sm text-slate-900" :title="row.email">{{ row.displayLine }}</span>
                      <button
                        type="button"
                        class="shrink-0 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 sm:px-3 sm:text-sm"
                        :aria-label="`Remove ${row.displayLine}`"
                        @click="removeManualRecipientById(row.contactId)"
                      >
                        <span class="sm:hidden" aria-hidden="true">×</span>
                        <span class="hidden sm:inline">Remove</span>
                      </button>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Design -->
        <div ref="designSectionRef" class="border-b border-slate-100">
          <button
            type="button"
            class="flex w-full flex-col items-stretch gap-3 px-4 py-4 text-left transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:px-6 sm:py-5"
            @click="openDesignModal"
          >
            <div class="flex min-w-0 items-center gap-3 sm:gap-4">
              <div
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors sm:h-12 sm:w-12"
                :class="designComplete ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-600'"
              >
                <svg v-if="designComplete" class="h-5 w-5 sm:h-6 sm:w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                </svg>
                <svg v-else class="h-5 w-5 sm:h-6 sm:w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
                </svg>
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-base font-semibold text-slate-900">Design</div>
                <div class="mt-0.5 line-clamp-2 text-sm text-slate-500 sm:line-clamp-none sm:text-[15px]">
                  {{ designStepSubtitle }}
                </div>
              </div>
            </div>
            <span class="inline-flex w-full shrink-0 items-center justify-center whitespace-nowrap rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition-colors hover:border-primary-200 hover:bg-primary-50/80 hover:text-primary-800 sm:w-auto sm:px-4 sm:text-[15px]">{{ designSectionToggleLabel }}</span>
          </button>
          <div v-if="savedTemplateHtml" class="border-t border-slate-100">
            <TenantCampaignEmailPreview
              embedded
              :html="designPreviewHtml"
              :thumbnail-html="savedTemplateHtml"
              title="Current email design"
              :subject="form.subject"
              :preview-text="form.previewText"
              :summary="designSourceSummary"
            >
              <template #actions>
                <button
                  type="button"
                  class="w-full rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-700 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition-colors hover:border-primary-200 hover:bg-primary-50/80 hover:text-primary-800 sm:w-auto"
                  @click="confirmChangeDesign"
                >
                  Change design
                </button>
                <button
                  v-if="emailBuilderAllowed && designEditorCampaignId && form.templateMode !== 'upload'"
                  type="button"
                  class="w-full rounded-xl bg-primary-600 px-4 py-2.5 text-center text-sm font-semibold text-white shadow-md shadow-primary-600/25 transition-colors hover:bg-primary-700 sm:w-auto"
                  @click="openEditorWithCurrentDesign"
                >
                  Edit in editor
                </button>
              </template>
              <template #footer>
                <p v-if="form.templateMode === 'upload'" class="border-t border-slate-100 px-4 py-3 text-xs text-slate-500 sm:px-5">
                  Uploaded HTML is stored as-is. Preview shows merge tags filled from your recipients. To change layout, upload a new file.
                </p>
                <p v-else-if="emailBuilderAllowed && !designEditorCampaignId" class="border-t border-slate-100 px-4 py-3 text-xs text-slate-500 sm:px-5">
                  Save the campaign once to get a stable link for the editor.
                </p>
              </template>
            </TenantCampaignEmailPreview>
            <div class="border-t border-slate-100 px-4 py-4 sm:px-6 sm:py-5">
              <TenantCampaignSaveToLibraryOption v-model="form.saveHtmlToLibrary" />
            </div>
          </div>
        </div>

        <ClientEmailTemlatesSelection
          v-model="designModalOpen"
          :templates="existingTemplates"
          :pending="emailTemplatesPending"
          :error="emailTemplatesError"
          :merge-tag-hints="designMergeTagHints"
          :email-editor-enabled="emailBuilderAllowed"
          @create-from-scratch="handleCreateFromScratch"
          @select-template="handleUseTemplate"
          @upload-html="handleUploadHtml"
        />

        <ClientConfirmationModal
          :open="changeDesignConfirmOpen"
          title="Change design?"
          message="Changing design will replace your current email. All unsaved changes will be lost."
          confirm-text="Continue"
          cancel-text="Cancel"
          variant="danger"
          @confirm="onChangeDesignConfirmed"
          @cancel="changeDesignConfirmOpen = false"
        />

        <!-- Subject -->
        <div class="border-b border-slate-100 last:border-b-0">
          <button
            type="button"
            class="flex w-full flex-col items-stretch gap-3 px-4 py-4 text-left transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:px-6 sm:py-5"
            @click="subjectOpen = !subjectOpen"
          >
            <div class="flex min-w-0 items-center gap-3 sm:gap-4">
              <div
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors sm:h-12 sm:w-12"
                :class="subjectComplete ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-600'"
              >
                <svg v-if="subjectComplete" class="h-5 w-5 sm:h-6 sm:w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                </svg>
                <svg v-else class="h-5 w-5 sm:h-6 sm:w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-base font-semibold text-slate-900">Subject</div>
                <div class="mt-0.5 line-clamp-2 text-sm text-slate-500 sm:truncate sm:text-[15px]">{{ form.subject || 'Add a subject line for this campaign' }}</div>
                <div v-if="form.previewText.trim()" class="mt-0.5 truncate text-sm text-slate-400">{{ form.previewText }}</div>
              </div>
            </div>
            <span class="inline-flex w-full shrink-0 items-center justify-center whitespace-nowrap rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition-colors hover:border-primary-200 hover:bg-primary-50/80 hover:text-primary-800 sm:w-auto sm:px-4 sm:text-[15px]">{{ subjectOpen ? 'Close' : 'Manage' }}</span>
          </button>
          <div v-if="subjectOpen" class="border-t border-slate-100 bg-slate-50/50 px-4 py-4 sm:px-6 sm:py-6">
            <label class="mb-2 block text-sm font-medium text-slate-700">Subject line</label>
            <div class="flex flex-col gap-3 sm:flex-row">
              <input
                ref="subjectInputRef"
                v-model="form.subject"
                type="text"
                placeholder="Build with text and Insert variable (merge fields)"
                class="min-w-0 flex-1 rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20 sm:text-[15px]"
                @click="syncSubjectCaret"
                @keyup="syncSubjectCaret"
                @select="syncSubjectCaret"
                @input="syncSubjectCaret"
                @blur="syncSubjectCaret"
              >
              <TenantFilterSelect
                id="campaign-subject-variable"
                v-model="subjectVariable"
                label="Insert variable"
                variant="field"
                :options="subjectVariableSelectOptions"
                class="w-full shrink-0 sm:w-44"
                @before-select="syncSubjectCaret"
              />
            </div>
            <label class="mb-2 mt-4 block text-sm font-medium text-slate-700" for="campaign-preview-text">Preview text</label>
            <p class="mb-2 text-sm text-slate-500">Shown under the subject in the inbox. Optional.</p>
            <div class="flex flex-col gap-3 sm:flex-row">
              <input
                id="campaign-preview-text"
                ref="previewTextInputRef"
                v-model="form.previewText"
                type="text"
                maxlength="150"
                placeholder="Short line recipients see before they open the email"
                class="min-w-0 flex-1 rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20 sm:text-[15px]"
                @click="syncPreviewTextCaret"
                @keyup="syncPreviewTextCaret"
                @select="syncPreviewTextCaret"
                @input="syncPreviewTextCaret"
                @blur="syncPreviewTextCaret"
              >
              <TenantFilterSelect
                id="campaign-preview-text-variable"
                v-model="previewTextVariable"
                label="Insert variable"
                variant="field"
                :options="subjectVariableSelectOptions"
                class="w-full shrink-0 sm:w-44"
                @before-select="syncPreviewTextCaret"
              />
            </div>
          </div>
        </div>
      </div>

      <div
        v-if="saveError"
        class="flex gap-3.5 rounded-2xl border border-red-200/90 bg-red-50 px-5 py-4 text-sm text-red-900 shadow-sm"
        role="alert"
      >
        <svg class="mt-0.5 h-5 w-5 shrink-0 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
        </svg>
        {{ saveError }}
      </div>
      <div
        v-if="templateApprovalBlocksSend"
        class="flex flex-wrap items-start gap-3.5 rounded-2xl border border-amber-200/90 bg-amber-50/90 px-5 py-4 text-sm text-amber-950 shadow-sm"
        role="status"
      >
        <div class="min-w-0 flex-1">
          <p class="font-medium text-amber-950">Template needs approval</p>
          <p class="mt-1 text-amber-900/90">
            This template must be approved by Operations Manager or Marketing before you can send.
            <NuxtLink
              v-if="linkedEmailTemplateCanApprove"
              to="/tenant/email-templates/approvals"
              class="font-semibold text-amber-950 underline underline-offset-2"
            >
              Open approvals
            </NuxtLink>
          </p>
        </div>
        <TenantEmailTemplateApprovalBadge
          v-if="allowTenantTemplateApproval && linkedEmailTemplateApprovalStatus"
          :status="linkedEmailTemplateApprovalStatus"
          class="shrink-0"
        />
      </div>
      <div
        v-if="sendError && !sendingCampaignId"
        class="flex flex-wrap items-start gap-3.5 rounded-2xl border border-amber-200/90 bg-amber-50/90 px-5 py-4 text-sm text-amber-950 shadow-sm"
        role="status"
      >
        <div class="mt-0.5 shrink-0 text-amber-600">
          <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
        </div>
        <div class="min-w-0 flex-1">
          <p class="font-medium text-amber-950">Send failed</p>
          <p class="mt-1 text-amber-900/90">{{ sendError }}</p>
        </div>
        <button
          type="button"
          class="shrink-0 self-start rounded-lg px-2 py-1 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-100/90"
          @click="closeSendModal()"
        >
          Dismiss
        </button>
      </div>
      <div class="flex flex-col gap-2 pt-6 sm:flex-row sm:items-center sm:justify-end sm:gap-3 sm:pt-10">
        <button
          v-if="canSendTestEmail"
          type="button"
          class="inline-flex w-full min-w-0 items-center justify-center gap-1.5 rounded-xl border border-violet-200/90 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-900 shadow-sm shadow-violet-900/[0.04] ring-1 ring-violet-100/80 transition-colors hover:bg-violet-100/90 disabled:opacity-50 sm:order-2 sm:w-auto sm:px-6 sm:text-[15px]"
          :disabled="wizardSendBusy || testEmailSending || templateApprovalBlocksSend"
          @click.prevent="handleOpenTestEmailModal"
        >
          <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          Send test email
        </button>
        <button
          v-if="campaignFormComplete"
          type="button"
          class="inline-flex w-full min-w-0 items-center justify-center rounded-xl border border-sky-200/90 bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-950 shadow-sm shadow-sky-900/[0.06] ring-1 ring-sky-100/80 transition-colors hover:bg-sky-100/90 disabled:opacity-50 sm:order-3 sm:w-auto sm:px-6 sm:text-[15px]"
          :disabled="wizardSendBusy || templateApprovalBlocksSend"
          @click.prevent="handleOpenScheduleWizard"
        >
          Schedule send
        </button>
        <button
          v-if="campaignFormComplete"
          type="button"
          class="inline-flex w-full min-w-0 items-center justify-center rounded-xl border border-emerald-200/90 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 shadow-sm shadow-emerald-900/[0.06] ring-1 ring-emerald-100/80 transition-colors hover:bg-emerald-100/90 disabled:opacity-50 sm:order-4 sm:w-auto sm:px-6 sm:text-[15px]"
          :disabled="wizardSendBusy || templateApprovalBlocksSend"
          @click.prevent="handleSendClick"
        >
          {{
            isSaving
              ? 'Saving...'
              : sendingCampaignId
                ? 'Sending...'
                : 'Send'
          }}
        </button>
        <div
          class="sticky bottom-0 z-[5] -mx-3 mt-1 flex flex-col gap-2 border-t border-slate-200/90 bg-slate-50/95 px-3 py-3 backdrop-blur-sm pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:static sm:z-auto sm:mx-0 sm:mt-0 sm:contents sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none"
        >
          <NuxtLink
            :to="cancelOrBackHref"
            class="inline-flex w-full min-w-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-semibold text-slate-800 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition-colors hover:border-primary-200 hover:bg-primary-50/80 hover:text-primary-800 sm:order-1 sm:w-auto sm:px-5 sm:text-[15px]"
            :class="{ 'pointer-events-none opacity-50': wizardSendBusy }"
          >
            Cancel
          </NuxtLink>
          <button
            type="button"
            class="inline-flex w-full min-w-0 items-center justify-center rounded-xl bg-primary-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-primary-600/25 transition-colors hover:bg-primary-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-50 sm:order-5 sm:w-auto sm:px-8 sm:text-[15px]"
            :disabled="saveCampaignActionDisabled"
            @click.prevent="handleCreate"
          >
            {{ isSaving ? 'Saving...' : 'Save campaign' }}
          </button>
        </div>
      </div>
      </div>
      </template>

    </div>

    <ClientSendProgressModal
      :open="!!sendingCampaignId"
      :campaign-id="sendingCampaignId"
      :campaign-name="campaignNameForSendModal"
      :send-error="sendError"
      :send-progress="sendProgress"
      @close="onSendProgressModalClose"
    />

    <ClientSendSuccessModal
      :open="!!sendSuccessSummary"
      :campaign-name="sendSuccessSummary?.campaignName ?? ''"
      :sent="sendSuccessSummary?.sent ?? 0"
      :failed="sendSuccessSummary?.failed ?? 0"
      :campaign-status="sendSuccessSummary?.campaignStatus ?? ''"
      @close="onSendSuccessModalClose"
    />

    <Teleport to="body">
      <div
        v-if="scheduleModalOpen"
        class="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wizard-schedule-title"
      >
        <div
          class="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          aria-hidden="true"
          @click="closeScheduleModalFromWizard"
        />
        <div
          class="relative w-full max-w-md rounded-t-2xl border border-slate-200/80 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] shadow-2xl shadow-slate-900/20 ring-1 ring-slate-900/[0.04] sm:rounded-2xl sm:p-6 sm:pb-6"
          @click.stop
        >
          <h2 id="wizard-schedule-title" class="text-lg font-semibold text-slate-900">
            Schedule send
          </h2>
          <p class="mt-1 text-sm text-slate-500">
            Campaign will be saved, then set to send at the time below (your local time).
          </p>
          <label class="mt-4 block text-sm font-medium text-slate-700" for="wizard-schedule-datetime">
            Date &amp; time
          </label>
          <input
            id="wizard-schedule-datetime"
            v-model="scheduleLocal"
            type="datetime-local"
            class="mt-2 w-full rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
          >
          <p v-if="scheduleError" class="mt-3 text-sm text-red-600" role="alert">
            {{ scheduleError }}
          </p>
          <div class="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="button"
              class="w-full rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-primary-600/25 transition-colors hover:bg-primary-700 disabled:opacity-50 sm:order-2 sm:w-auto"
              :disabled="wizardSendBusy"
              @click="handleScheduleClick"
            >
              {{ wizardSendBusy ? 'Saving…' : 'Schedule' }}
            </button>
            <button
              type="button"
              class="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50 sm:order-1 sm:w-auto"
              :disabled="wizardSendBusy"
              @click="closeScheduleModalFromWizard"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Advanced Recipient Filtering: last look at recipients, sender and email before Send / Schedule. -->
    <!-- Declared after the schedule dialog so it opens on top of it. -->
    <TenantCampaignSendConfirmModal
      v-if="allowTenantAdvancedRecipientFiltering"
      :open="sendConfirmOpen"
      :mode="sendConfirmMode"
      :campaign-name="form.name"
      :audience-label="sendConfirmAudienceLabel"
      :load="loadConfirmRecipientsPage"
      :sender-name="form.senderName"
      :sender-email="form.senderEmail"
      :sender-name-per-contact="resolvedSenderModeForSave() === 'contact_owner'"
      :subject="form.subject"
      :preview-text="form.previewText"
      :html="designPreviewHtml"
      :scheduled-label="sendConfirmScheduledLabel"
      :busy="wizardSendBusy"
      :error="scheduleError"
      @confirm="onSendConfirmed"
      @cancel="sendConfirmOpen = false"
    />

    <ClientTestEmailModal
      :open="testEmailModalOpen"
      :recipient="testEmailRecipient"
      :sending="testEmailSending"
      :error="testEmailError"
      @update:recipient="testEmailRecipient = $event"
      @close="closeTestEmailModal()"
      @send="submitTestEmail()"
    />

    <ClientTestEmailSuccessModal
      :open="testEmailSuccessModalOpen"
      :recipient="testEmailSentToRecipient"
      @close="closeTestEmailSuccessModal()"
    />

  </div>
</template>
<script setup lang="ts">
import type { Campaign } from '~/types/campaign'
import type { TenantCampaignDetail } from '~/composables/useTenantMarketingApi'
import type { CampaignContactPickerRow, TenantContactTypeOption } from '~/types/tenantContact'
import { storeToRefs } from 'pinia'
import { useCampaignStore } from '~/store/campaignStore'
import { campaignTemplateHtmlSourceFromMode } from '~~/shared/campaignTemplateSource'
import { isFilterAudienceSendable } from '~~/shared/utils/advancedRecipientFilterUi'
import { buildCampaignTemplatePersistFields } from '~~/shared/buildCampaignTemplatePersistFields'
import { CAMPAIGN_EMAIL_EDITOR_ENABLED } from '~/constants/campaignFeatureFlags'
import { resolveEditableCampaignSenderMode } from '~~/shared/resolveEditableCampaignSenderMode'
import { normalizeCampaignSenderDisplayName } from '~~/shared/contactOwnerSender'
import {
  isEmailShapedSenderDisplayName,
  resolveTypedCampaignSenderName
} from '~~/shared/resolveTypedCampaignSenderName'
import {
  campaignSaveMissingFieldsMessage,
  campaignSaveRecipientsSatisfied
} from '~~/shared/campaignSaveRequiredFields'
import { campaignRecipientsTypeForApi } from '~~/shared/campaignAdvancedRecipientFilters'
import {
  CAMPAIGN_SCHEDULE_FAIL_SCHEDULE,
  CAMPAIGN_SCHEDULE_SUCCESS
} from '~~/shared/campaignScheduleWizardCopy'
import { defaultScheduleDatetimeLocal } from '~~/shared/datetimeLocal'

const router = useRouter()
const campaignStore = useCampaignStore()
const {
  defaultSenderName,
  senderDisplayName,
  initialSenderName,
  initialSenderEmail,
  sessionUser,
  allowTenantCampaigns,
  allowTenantEditSender,
  allowTenantLoRecipientLists,
  allowTenantStatusCampaignRules,
  allowTenantAdvancedRecipientFiltering,
  allowTenantTemplateApproval,
  allowTenantGrapesBuilder,
  allowTenantTemplateBuilder,
  allowTenantEditText,
  loaded: tenantFlagsLoaded,
  canSelectAnyLoanOfficer,
  isSelfOnlyAudience,
  loadDefaultCampaignSender
} = useDefaultCampaignSender()
const defaultSenderReady = loadDefaultCampaignSender()

// Default ON: show while flags load (ref starts true). Redirect only after load says off.
const canUseCampaigns = computed(() => allowTenantCampaigns.value !== false)

watch(
  [tenantFlagsLoaded, allowTenantCampaigns],
  ([loaded, allowed]) => {
    if (!loaded) return
    if (allowed === false) {
      void router.replace('/tenant/dashboard')
    }
  },
  { immediate: true }
)

const emailBuilderAllowed = computed(
  () =>
    CAMPAIGN_EMAIL_EDITOR_ENABLED &&
    tenantFlagsLoaded.value &&
    (allowTenantGrapesBuilder.value ||
      allowTenantTemplateBuilder.value ||
      allowTenantEditText.value)
)
const marketingApi = useTenantMarketingApi()
const toast = useAppToast()
const { campaigns, sendingCampaignId, sendError, sendStatus } = storeToRefs(campaignStore)
const { canScheduleDraft, sendProgress, startSendStatusPolling, closeSendModal } =
  useCampaignSendFlow()
const {
  open: testEmailModalOpen,
  recipient: testEmailRecipient,
  sending: testEmailSending,
  error: testEmailError,
  successModalOpen: testEmailSuccessModalOpen,
  sentToRecipient: testEmailSentToRecipient,
  openModal: openTestEmailModal,
  closeModal: closeTestEmailModal,
  closeSuccessModal: closeTestEmailSuccessModal,
  sendForDraft: sendTestEmailForDraft
} = useCampaignTestEmail()

const PENDING_CAMPAIGN_KEY = 'mortdash-pending-campaign'

const form = ref({
  name: '',
  senderName: '',
  senderEmail: '',
  /** `selected` when an LO is picked or a complete From email is entered (edit sender ON). */
  senderMode: 'contact_owner' as 'contact_owner' | 'selected',
  subject: '',
  previewText: '',
  recipientsMode: 'list' as 'list' | 'manual' | 'filters',
  recipientsListId: '',
  recipientsManual: [] as string[],
  templateMode: 'scratch' as 'scratch' | 'existing' | 'upload',
  selectedTemplateId: '',
  saveHtmlToLibrary: false
})

const subjectField = computed({
  get: () => form.value.subject,
  set: (value: string) => {
    form.value.subject = value
  }
})
const { subjectVariable, subjectInputRef, syncSubjectCaret } = useSubjectVariableInsert(subjectField)
const previewTextField = computed({
  get: () => form.value.previewText,
  set: (value: string) => {
    form.value.previewText = value
  }
})
const {
  subjectVariable: previewTextVariable,
  subjectInputRef: previewTextInputRef,
  syncSubjectCaret: syncPreviewTextCaret
} = useSubjectVariableInsert(previewTextField)

const recipientsOpen = ref(false)
const recipientPreviewOpen = ref(false)
watch(() => form.value.recipientsMode, () => { recipientPreviewOpen.value = false })

// Advanced Recipient Filtering tenants get a step-by-step recipients flow (pick a method, then
// define the audience). Everyone else keeps the original screen: step two is always visible.
const recipientsMethodChosen = ref(false)
const recipientsMethod = computed(() =>
  recipientsMethodChosen.value ? form.value.recipientsMode : null
)
const showRecipientsAudience = computed(
  () => !allowTenantAdvancedRecipientFiltering.value || recipientsMethodChosen.value
)
function selectRecipientsMethod(method: 'list' | 'manual' | 'filters') {
  form.value.recipientsMode = method
  recipientsMethodChosen.value = true
}
const recipientsStepTwo = computed(() => {
  switch (form.value.recipientsMode) {
    case 'filters':
      return { title: 'Set your filters' }
    case 'manual':
      return { title: 'Pick contacts' }
    default:
      return { title: 'Choose a list' }
  }
})
// A restored draft, a ?recipientListId link or an editor return already has an audience: skip step one.
watch(
  () =>
    [
      form.value.recipientsMode,
      form.value.recipientsListId,
      form.value.recipientsManual.length
    ] as const,
  ([mode, listId, manualCount]) => {
    if (mode === 'filters' || listId || manualCount > 0) recipientsMethodChosen.value = true
  },
  { immediate: true }
)

const subjectOpen = ref(false)
const senderOpen = ref(false)
const selectedSenderAvatarUrl = ref('')
const senderAvatarFailed = ref(false)

const senderInitials = computed(() => {
  const name = String(form.value.senderName || '').trim()
  const parts = name.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0]!.charAt(0)}${parts[1]!.charAt(0)}`.toUpperCase()
  }
  if (parts.length === 1 && parts[0]) return parts[0].charAt(0).toUpperCase()
  const email = String(form.value.senderEmail || '').trim()
  if (email) return email.charAt(0).toUpperCase()
  return '?'
})

let senderNameLookupSeq = 0

async function syncSenderNameForTypedEmail(emailOverride?: string) {
  const seq = ++senderNameLookupSeq
  const email = String(emailOverride ?? form.value.senderEmail ?? '')
    .trim()
    .toLowerCase()
  if (emailOverride != null) {
    form.value.senderEmail = email
  }
  const sessionEmail = String(sessionUser.value?.email || '')
    .trim()
    .toLowerCase()
  let matchedName = ''
  let matchedAvatar = ''
  let directoryMatch: boolean | null = null
  if (email.includes('@')) {
    directoryMatch = false
    if (sessionEmail && email === sessionEmail) directoryMatch = true
    try {
      const res = await marketingApi.fetchCampaignSenderCandidates(email)
      if (seq !== senderNameLookupSeq) return
      const match = (res.candidates ?? []).find(
        (c) => String(c.email || '').trim().toLowerCase() === email
      )
      if (match) {
        matchedName = String(match.displayName || '').trim()
        matchedAvatar = String(match.avatarUrl || '').trim()
        directoryMatch = true
      }
    } catch {
      if (seq !== senderNameLookupSeq) return
    }
  }
  if (seq !== senderNameLookupSeq) return
  // LO/session match → their name; unknown email → tenant company default (not stale LO name).
  form.value.senderName = resolveTypedCampaignSenderName({
    senderEmail: email,
    defaultDisplayName: defaultSenderName.value,
    sessionEmail: sessionUser.value?.email,
    sessionDisplayName: senderDisplayName.value,
    matchedCandidateDisplayName: matchedName || null
  })
  // Directory/session match → selected; unknown typed email → contact_owner (save/test parity).
  form.value.senderMode = resolveEditableCampaignSenderMode({
    allowTenantEditSender: true,
    senderEmail: email,
    preferredMode: 'contact_owner',
    directoryMatch
  })
  selectedSenderAvatarUrl.value = matchedAvatar
  senderAvatarFailed.value = false
}

function onSenderEmailTyped(email?: string) {
  if (!allowTenantEditSender.value || isSelfOnlyAudience.value) return
  selectedSenderAvatarUrl.value = ''
  void syncSenderNameForTypedEmail(email)
}

function onSenderCandidateSelect(c: {
  email: string
  displayName: string
  avatarUrl: string
  firstName?: string
  lastName?: string
}) {
  if (isSelfOnlyAudience.value) return
  senderNameLookupSeq += 1
  form.value.senderEmail = c.email
  // LO recipient-list flag: prefer first+last. Flag OFF: classic displayName || email.
  if (allowTenantLoRecipientLists.value === true) {
    const fromParts = [String(c.firstName ?? '').trim(), String(c.lastName ?? '').trim()]
      .filter(Boolean)
      .join(' ')
    const display = String(c.displayName || '').trim()
    form.value.senderName =
      fromParts ||
      (!isEmailShapedSenderDisplayName(display, c.email) ? display : '') ||
      display ||
      c.email
  } else {
    form.value.senderName = c.displayName || c.email
  }
  form.value.senderMode = 'selected'
  selectedSenderAvatarUrl.value = c.avatarUrl || ''
  senderAvatarFailed.value = false
  senderOpen.value = false
}

function resolvedSenderModeForSave(): 'contact_owner' | 'selected' {
  return resolveEditableCampaignSenderMode({
    allowTenantEditSender: allowTenantEditSender.value,
    senderEmail: form.value.senderEmail,
    preferredMode: form.value.senderMode
  })
}
const designModalOpen = ref(false)
const changeDesignConfirmOpen = ref(false)

function openDesignModal() {
  designModalOpen.value = true
  void loadEmailTemplates()
}

function confirmChangeDesign() {
  changeDesignConfirmOpen.value = true
}

function onChangeDesignConfirmed() {
  changeDesignConfirmOpen.value = false
  openDesignModal()
}
const returnCampaignId = ref<string | null>(null)
const savedTemplateHtml = ref<string | null>(null)
const templateDesignModified = ref(false)
const isSaving = ref(false)
const saveError = ref<string | null>(null)

interface RecipientListOption {
  id: string
  name: string
  associatedLoanOfficerEmail?: string
  associatedLoanOfficerName?: string
}

const recipientLists = ref<RecipientListOption[]>([])
const recipientListsPending = ref(false)
const recipientListsError = ref('')

const listPreviewPending = ref(false)
const listPreviewError = ref('')
const listPreviewContacts = ref<Array<{ id: string; name: string; email: string }>>([])
const listPreviewTotal = ref(0)
/** Tracks which list id last synced selection into `recipientsManual` (avoids resetting user toggles). */
const listSelectionSyncedForId = ref('')

const addContactsModalOpen = ref(false)
const contactPickerTypeCounts = ref<Record<string, number> | null>(null)
const contactPickerTypeOptions = ref<TenantContactTypeOption[]>([])
const contactsCatalog = ref<CampaignContactPickerRow[]>([])
const contactsCatalogPending = ref(false)
const contactsCatalogError = ref('')
const contactsCatalogTruncated = ref(false)
let recipientListResourcePromise: Promise<Awaited<ReturnType<typeof marketingApi.fetchRecipientListResource>>> | null = null
let recipientListsIndexPromise: Promise<Awaited<ReturnType<typeof marketingApi.fetchRecipientListResource>>> | null = null

function fetchRecipientListResourceOnce() {
  if (!recipientListResourcePromise) {
    recipientListResourcePromise = marketingApi.fetchRecipientListResource().catch((e) => {
      recipientListResourcePromise = null
      throw e
    })
  }
  return recipientListResourcePromise
}

function fetchRecipientListsIndexOnce() {
  if (!recipientListsIndexPromise) {
    recipientListsIndexPromise = marketingApi
      .fetchRecipientListResource({ scope: 'index' })
      .catch((e) => {
        recipientListsIndexPromise = null
        throw e
      })
  }
  return recipientListsIndexPromise
}

/** Display names/emails for manual recipient contact ids. */
const manualRecipientLabels = ref<Record<string, { email: string; name: string }>>({})

function isManualContactIdString(raw: string): boolean {
  return /^[a-f0-9]{24}$/i.test(String(raw ?? '').trim())
}

function setManualRecipientLabel(contactId: string, email: string, name: string) {
  manualRecipientLabels.value = {
    ...manualRecipientLabels.value,
    [contactId]: { email, name }
  }
}

function addContactsToManual(rows: Array<{ id: string; email: string; name: string }>) {
  const next = new Set(form.value.recipientsManual.filter(isManualContactIdString))
  for (const r of rows) {
    const id = r.id.trim()
    if (!isManualContactIdString(id)) continue
    next.add(id)
    setManualRecipientLabel(id, (r.email ?? '').trim(), (r.name ?? '').trim())
  }
  form.value.recipientsManual = [...next]
}

function addContactFromPicker(row: CampaignContactPickerRow) {
  addContactsToManual([{ id: row.id, email: row.email, name: row.name }])
}

async function loadContactsCatalog() {
  contactsCatalogPending.value = true
  contactsCatalogError.value = ''
  try {
    const res = await fetchRecipientListResourceOnce()
    const rows = Array.isArray(res.contacts) ? res.contacts : []
    const cc = res.contactCounts
    contactPickerTypeCounts.value =
      cc && typeof cc === 'object'
        ? Object.fromEntries(
            Object.entries(cc as Record<string, unknown>).map(([k, v]) => [
              String(k).trim().toLowerCase(),
              Number(v) || 0
            ])
          )
        : null
    contactPickerTypeOptions.value = Array.isArray(res.contactTypes)
      ? (res.contactTypes as TenantContactTypeOption[])
      : []
    contactsCatalog.value = rows
      .map((c) => {
        const rawTypes = Array.isArray(c.contactType) ? c.contactType : []
        const typeKeys = [
          ...new Set(rawTypes.map((k) => String(k).trim().toLowerCase()).filter(Boolean))
        ]
        const opts = contactPickerTypeOptions.value
        const fallbackKey =
          Array.isArray(opts) && opts.length
            ? String(
                opts.find((t) => t.enabled !== false)?.key ??
                  opts[0]?.key ??
                  ''
              )
                .trim()
                .toLowerCase()
            : ''
        const keys = typeKeys.length ? typeKeys : fallbackKey ? [fallbackKey] : []
        return {
          id: c.id,
          name: (c.name ?? '').trim(),
          email: (c.email ?? '').trim(),
          company: (c.company ?? '').trim() || undefined,
          contactType: keys
        }
      })
      .filter((c) => c.email.includes('@'))
    contactsCatalogTruncated.value = Boolean(res.contactsTruncated)
    for (const row of contactsCatalog.value) {
      if (form.value.recipientsManual.includes(row.id)) {
        setManualRecipientLabel(row.id, row.email, row.name)
      }
    }
  } catch {
    contactsCatalogError.value = 'Could not load contacts.'
    contactsCatalog.value = []
    contactsCatalogTruncated.value = false
    contactPickerTypeCounts.value = null
    contactPickerTypeOptions.value = []
  } finally {
    contactsCatalogPending.value = false
  }
}

function openAddContactsModal() {
  addContactsModalOpen.value = true
  if (!contactsCatalogPending.value && !contactsCatalog.value.length) {
    void loadContactsCatalog()
  }
}

watch(
  () => form.value.recipientsMode,
  (mode) => {
    if (mode === 'manual') {
      void loadContactsCatalog()
    }
  }
)

const scheduleModalOpen = ref(false)
const scheduleLocal = ref('')
const scheduleError = ref('')
const scheduleSubmitting = ref(false)

const wizardSendBusy = computed(
  () => isSaving.value || !!sendingCampaignId.value || scheduleSubmitting.value
)

function openScheduleModalFromWizard() {
  scheduleError.value = ''
  scheduleLocal.value = scheduleLocal.value || defaultScheduleDatetimeLocal()
  scheduleModalOpen.value = true
}

function closeScheduleModalFromWizard() {
  scheduleModalOpen.value = false
  scheduleError.value = ''
}

const campaignNameForSendModal = computed(() => {
  const id = sendingCampaignId.value
  if (!id) return 'campaign'
  return campaigns.value.find((c) => c.id === id)?.name || form.value.name.trim() || 'campaign'
})

const sendSuccessSummary = ref<{
  campaignName: string
  sent: number
  failed: number
  campaignStatus: string
} | null>(null)

/** After send from this wizard, navigate to campaign when the success modal is dismissed. */
const pendingPostSendNavigationId = ref<string | null>(null)

function onSendProgressModalClose() {
  const hadError = !!sendError.value
  const waitingForSuccessModal = !!sendSuccessSummary.value
  closeSendModal()
  if (hadError || !waitingForSuccessModal) pendingPostSendNavigationId.value = null
}

function onSendSuccessModalClose() {
  sendSuccessSummary.value = null
  const target = pendingPostSendNavigationId.value
  pendingPostSendNavigationId.value = null
  if (target) {
    campaignStore.removeCampaignDetailCache(target)
    clearNuxtPayloadCache(TENANT_CAMPAIGNS_LIST_CACHE_KEY)
    void campaignStore.fetchCampaigns({ force: true })
    void navigateTo(`/tenant/campaigns/${target}`)
  }
}

function buildCampaignForSend(savedId: string): Campaign {
  // Always use the wizard selection — list-index rows report recipientsCount: 0 for
  // list audiences, which falsely blocked Schedule on duplicated campaigns.
  const selectedIds = form.value.recipientsManual.filter(isManualContactIdString)
  // Filter-built audiences have no picked ids; the server-side match count is the audience size.
  const recipientsCount =
    form.value.recipientsMode === 'filters'
      ? advancedRecipientFilters.value.total
      : selectedIds.length
  return {
    id: savedId,
    name: form.value.name.trim(),
    sender: { name: form.value.senderName, email: form.value.senderEmail },
    senderMode: resolvedSenderModeForSave(),
    recipientsType: recipientsTypeForApi.value,
    recipientsListId: form.value.recipientsListId || undefined,
    recipients: selectedIds.map((id) => ({
      email: manualRecipientLabels.value[id]?.email?.trim() ?? '',
      contactId: id
    })),
    recipientsCount,
    subject: form.value.subject,
    status: 'Draft',
    createdAt: '',
    updatedAt: ''
  }
}

async function loadRecipientLists() {
  recipientListsPending.value = true
  recipientListsError.value = ''
  try {
    const res = await fetchRecipientListsIndexOnce()
    const rows = Array.isArray(res.lists) ? res.lists : []
    recipientLists.value = rows.map((row) => {
      const r = row as RecipientListOption
      return {
        id: String(r.id ?? ''),
        name: String(r.name ?? ''),
        associatedLoanOfficerEmail:
          typeof r.associatedLoanOfficerEmail === 'string'
            ? r.associatedLoanOfficerEmail.trim().toLowerCase()
            : '',
        associatedLoanOfficerName:
          typeof r.associatedLoanOfficerName === 'string'
            ? r.associatedLoanOfficerName.trim()
            : ''
      }
    })
  } catch {
    recipientListsError.value = 'Could not load recipient lists.'
    recipientLists.value = []
  } finally {
    recipientListsPending.value = false
  }
}

/**
 * LO recipient-list flag only: fill first+last for a selected LO list sender.
 * Must NOT reuse syncSenderNameForTypedEmail — that can flip senderMode to contact_owner.
 */
async function resolveSelectedListSenderDisplayName(email: string) {
  const seq = ++senderNameLookupSeq
  try {
    const res = await marketingApi.fetchCampaignSenderCandidates(email)
    if (seq !== senderNameLookupSeq) return
    const match = (res.candidates ?? []).find(
      (c) => String(c.email || '').trim().toLowerCase() === email
    )
    if (!match) return
    const fromParts = [String(match.firstName ?? '').trim(), String(match.lastName ?? '').trim()]
      .filter(Boolean)
      .join(' ')
    const display = String(match.displayName || '').trim()
    const resolved =
      fromParts ||
      (!isEmailShapedSenderDisplayName(display, email) ? display : '') ||
      display
    if (resolved && !isEmailShapedSenderDisplayName(resolved, email)) {
      form.value.senderName = resolved
    }
    selectedSenderAvatarUrl.value = String(match.avatarUrl || '').trim()
    senderAvatarFailed.value = false
  } catch {
    /* keep list name / email — mode stays selected */
  }
  // Always preserve selected mode from the LO list association.
  if (seq === senderNameLookupSeq) {
    form.value.senderMode = 'selected'
  }
}

/**
 * Marketing/OM: when a LO-scoped list is selected, fill campaign From from that list's LO.
 * LO/LOA stay locked to self (skip).
 * When allowTenantLoRecipientLists is ON and the list stored email-as-name, resolve first+last.
 */
function applySenderFromSelectedRecipientList() {
  if (!allowTenantEditSender.value || isSelfOnlyAudience.value) return
  if (form.value.recipientsMode !== 'list') return
  const listId = form.value.recipientsListId?.trim()
  if (!listId) return
  const list = recipientLists.value.find((l) => l.id === listId)
  const email = String(list?.associatedLoanOfficerEmail ?? '')
    .trim()
    .toLowerCase()
  if (!email.includes('@')) return
  const listName = String(list?.associatedLoanOfficerName ?? '').trim()
  senderNameLookupSeq += 1
  form.value.senderEmail = email
  form.value.senderName = listName || email
  form.value.senderMode = 'selected'
  selectedSenderAvatarUrl.value = ''
  senderAvatarFailed.value = false
  if (
    allowTenantLoRecipientLists.value === true &&
    isEmailShapedSenderDisplayName(listName, email)
  ) {
    void resolveSelectedListSenderDisplayName(email)
  }
}

async function loadListContactsPreview() {
  const id = form.value.recipientsListId?.trim()
  if (!id || form.value.recipientsMode !== 'list') {
    listPreviewContacts.value = []
    listPreviewTotal.value = 0
    listPreviewError.value = ''
    listSelectionSyncedForId.value = ''
    return
  }
  listPreviewPending.value = true
  listPreviewError.value = ''
  try {
    const pageSize = 100
    let page = 1
    let total = 0
    const all: Array<{ id: string; name: string; email: string }> = []
    for (;;) {
      const res = await marketingApi.fetchRecipientListById(id, { limit: pageSize, page })
      total = res.members?.total ?? 0
      const batch = (res.members?.items ?? []).map((c) => ({
        id: c.id,
        name: c.name || '',
        email: c.email || ''
      }))
      all.push(...batch)
      if (!batch.length || all.length >= total) break
      page += 1
      if (page > 50) break
    }
    listPreviewContacts.value = all
    listPreviewTotal.value = total || all.length

    const memberIds = all.map((c) => c.id).filter(isManualContactIdString)
    const memberIdSet = new Set(memberIds)
    if (listSelectionSyncedForId.value !== id) {
      const existing = form.value.recipientsManual
        .map((x) => x.trim())
        .filter((cid) => memberIdSet.has(cid))
      form.value.recipientsManual = existing.length ? existing : [...memberIds]
      listSelectionSyncedForId.value = id
    } else {
      form.value.recipientsManual = form.value.recipientsManual
        .map((x) => x.trim())
        .filter((cid) => memberIdSet.has(cid))
    }
    for (const c of all) {
      if (form.value.recipientsManual.includes(c.id)) {
        setManualRecipientLabel(c.id, c.email, c.name)
      }
    }
  } catch {
    listPreviewError.value = 'Could not load contacts for this list.'
    listPreviewContacts.value = []
    listPreviewTotal.value = 0
  } finally {
    listPreviewPending.value = false
  }
}

const listSelectedCount = computed(
  () => form.value.recipientsManual.filter(isManualContactIdString).length
)

const listIncludedContacts = computed(() => {
  const selected = new Set(form.value.recipientsManual.filter(isManualContactIdString))
  return listPreviewContacts.value.filter((c) => selected.has(c.id))
})

const listExcludedContacts = computed(() => {
  const selected = new Set(form.value.recipientsManual.filter(isManualContactIdString))
  return listPreviewContacts.value.filter((c) => isManualContactIdString(c.id) && !selected.has(c.id))
})

function removeListContactFromCampaign(contactId: string) {
  const id = String(contactId ?? '').trim()
  if (!id || !isManualContactIdString(id)) return
  form.value.recipientsManual = form.value.recipientsManual.filter((x) => x.trim() !== id)
}

function restoreListContactToCampaign(contactId: string) {
  const id = String(contactId ?? '').trim()
  if (!id || !isManualContactIdString(id)) return
  const set = new Set(form.value.recipientsManual.filter(isManualContactIdString))
  set.add(id)
  form.value.recipientsManual = [...set]
  const row = listPreviewContacts.value.find((c) => c.id === id)
  if (row) setManualRecipientLabel(id, row.email, row.name)
}

function selectAllListContacts() {
  const ids = listPreviewContacts.value.map((c) => c.id).filter(isManualContactIdString)
  form.value.recipientsManual = [...ids]
  for (const c of listPreviewContacts.value) {
    if (isManualContactIdString(c.id)) {
      setManualRecipientLabel(c.id, c.email, c.name)
    }
  }
}

function deselectAllListContacts() {
  form.value.recipientsManual = []
}

watch(
  () => [form.value.recipientsMode, form.value.recipientsListId] as const,
  () => {
    applySenderFromSelectedRecipientList()
    void loadListContactsPreview()
  },
  { immediate: true }
)

interface DynamicVariableOption {
  key: string
  label: string
  scopes?: Array<'subject' | 'body'>
  enabled?: boolean
}

const dynamicVariables = ref<DynamicVariableOption[]>([])

const designMergeTagHints = computed(() => {
  const fromDyn = dynamicVariables.value
    .filter((v) => v.enabled !== false && (!v.scopes?.length || v.scopes.includes('body')))
    .map((v) => `{{${v.key}}}`)
  const extras = ['{{aeFullName}}', '{{aeEmail}}', '{{aePhoneNumber}}', '{{recipient.email}}']
  return [...new Set([...fromDyn, ...extras])].slice(0, 12)
})

const designPreviewSender = computed(() => ({
  name: form.value.senderName,
  email: form.value.senderEmail
}))

const { designPreviewHtml } = useCampaignDesignPreview(
  marketingApi,
  savedTemplateHtml,
  form,
  returnCampaignId,
  designPreviewSender
)

/** Subject “Insert variable” options come only from tenant dynamic variables (API). */
const subjectVariables = computed(() => {
  const vars = dynamicVariables.value
    .filter((v) => v.enabled !== false && (!v.scopes?.length || v.scopes.includes('subject')))
    .map((v) => ({
      value: `{{${v.key}}}`,
      label: v.label || v.key
    }))
  const seen = new Set<string>()
  return vars.filter((v) => {
    if (seen.has(v.value)) return false
    seen.add(v.value)
    return true
  })
})

const subjectVariableSelectOptions = computed(() => [
  { value: '', label: 'Insert variable' },
  ...subjectVariables.value
])

const recipientListSelectOptions = computed(() => [
  {
    value: '',
    label: recipientListsPending.value ? 'Loading lists…' : 'Choose a list'
  },
  ...recipientLists.value.map((list) => ({
    value: list.id,
    label: list.name
  }))
])

async function loadDynamicVariables() {
  try {
    const res = await marketingApi.fetchDynamicVariables()
    dynamicVariables.value = Array.isArray(res.variables) ? res.variables : []
  } catch {
    dynamicVariables.value = []
  }
}

interface ExistingTemplateOption {
  id: string
  name: string
  html: string
  /** Mirrors saved email template default subject; may be empty. */
  subject?: string
  approvalStatus?: 'pending_approval' | 'approved' | 'rejected'
  canApprove?: boolean
}

const existingTemplates = ref<ExistingTemplateOption[]>([])
const emailTemplatesPending = ref(false)
const emailTemplatesError = ref('')
const linkedEmailTemplateApprovalStatus = ref<string | null>(null)
const linkedEmailTemplateSendable = ref(true)
const linkedEmailTemplateCanApprove = ref(false)
const templateApprovalBlocksSend = computed(
  () =>
    allowTenantTemplateApproval.value === true &&
    !linkedEmailTemplateCanApprove.value &&
    Boolean(linkedEmailTemplateApprovalStatus.value) &&
    linkedEmailTemplateSendable.value === false
)

async function loadEmailTemplates() {
  emailTemplatesPending.value = true
  emailTemplatesError.value = ''
  try {
    const res = await marketingApi.fetchEmailTemplates()
    existingTemplates.value = (res.templates ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      html: t.htmlTemplate,
      subject: (t.subject ?? '').trim() || undefined,
      approvalStatus: t.approvalStatus,
      canApprove: t.canApprove === true
    }))
  } catch {
    emailTemplatesError.value = 'Could not load email templates.'
    existingTemplates.value = []
  } finally {
    emailTemplatesPending.value = false
  }
}

const route = useRoute()
const cancelOrBackHref = computed(() => '/tenant/campaigns')
const cancelOrBackLabel = computed(() => 'Back to campaigns')
/** Create mode: skeleton until sender defaults, lists, templates, and variables are ready. */
const wizardBootPending = ref(true)

const showWizardSkeleton = computed(() => wizardBootPending.value)

function readRecipientListIdFromQuery(): string {
  const q = route.query.recipientListId
  if (Array.isArray(q)) return typeof q[0] === 'string' ? q[0].trim() : ''
  return typeof q === 'string' ? q.trim() : ''
}

function applyRecipientListFromQuery(): void {
  // Do not override existing editor-return restore behavior.
  if (route.query.fromEditor === '1') return
  const listId = readRecipientListIdFromQuery()
  if (!listId) return
  const exists = recipientLists.value.some((l) => l.id === listId)
  if (!exists) return
  form.value.recipientsMode = 'list'
  form.value.recipientsListId = listId
  recipientsOpen.value = true
  applySenderFromSelectedRecipientList()
}

function readTemplateIdFromQuery(): string {
  const q = route.query.templateId
  if (Array.isArray(q)) return typeof q[0] === 'string' ? q[0].trim() : ''
  return typeof q === 'string' ? q.trim() : ''
}

function applyLoadedTemplateOption(template: ExistingTemplateOption): void {
  form.value.templateMode = 'existing'
  form.value.selectedTemplateId = template.id
  templateDesignModified.value = false
  linkedEmailTemplateApprovalStatus.value = template.approvalStatus ?? null
  linkedEmailTemplateCanApprove.value = template.canApprove === true
  linkedEmailTemplateSendable.value =
    template.canApprove === true ||
    !template.approvalStatus ||
    template.approvalStatus === 'approved'
  const fromTemplate = template.subject?.trim()
  if (fromTemplate) {
    form.value.subject = fromTemplate
  }
  savedTemplateHtml.value = template.html
  const campaignId = returnCampaignId.value || `temp-${Date.now()}`
  returnCampaignId.value = campaignId
  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem(`campaign-template-${campaignId}`, template.html)
    window.sessionStorage.setItem(PENDING_CAMPAIGN_KEY, JSON.stringify({ form: { ...form.value }, campaignId }))
  }
  void nextTick(() => {
    designSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}

async function applyTemplateFromQuery(): Promise<void> {
  if (route.query.fromEditor === '1') return
  const templateId = readTemplateIdFromQuery()
  if (!templateId) return
  const fromList = existingTemplates.value.find((t) => t.id === templateId)
  if (fromList) {
    applyLoadedTemplateOption(fromList)
    return
  }
  // Pending templates are hidden from the library list for Marketing/OM —
  // still allow Make campaign from Template approvals via direct fetch.
  try {
    const res = await marketingApi.fetchEmailTemplateById(templateId)
    const t = res.template
    if (!t?.id) return
    const option: ExistingTemplateOption = {
      id: t.id,
      name: t.name,
      html: t.htmlTemplate,
      subject: (t.subject ?? '').trim() || undefined,
      approvalStatus: t.approvalStatus,
      canApprove: t.canApprove === true
    }
    if (!existingTemplates.value.some((row) => row.id === option.id)) {
      existingTemplates.value = [option, ...existingTemplates.value]
    }
    applyLoadedTemplateOption(option)
  } catch {
    /* leave wizard without preselected template */
  }
}

async function loadFromEditorReturn() {
  await defaultSenderReady
  const campaignId = route.query.campaignId as string
  const fromEditor = route.query.fromEditor
  if (!campaignId || fromEditor !== '1') return
  templateDesignModified.value = true
  returnCampaignId.value = campaignId
  if (typeof window !== 'undefined') {
    const template = window.sessionStorage.getItem(`campaign-template-${campaignId}`)
    if (template) savedTemplateHtml.value = template
    try {
      const raw = window.sessionStorage.getItem(PENDING_CAMPAIGN_KEY)
      const storedId = raw ? (JSON.parse(raw) as { form?: { selectedTemplateId?: string } }).form?.selectedTemplateId : ''
      if (typeof storedId === 'string' && /^[a-f0-9]{24}$/i.test(storedId)) {
        form.value.selectedTemplateId = storedId
        form.value.templateMode = 'existing'
      }
    } catch {
      /* ignore invalid stored JSON */
    }
  }
  const isRealCampaignId = /^[a-f0-9]{24}$/i.test(campaignId)
  if (isRealCampaignId) {
    try {
      const res = await marketingApi.fetchCampaignById(campaignId)
      const c = res.campaign
      const ids: string[] = []
      const labels: Record<string, { email: string; name: string }> = {}
      for (const r of c.recipients ?? []) {
        const cid = r.contactId?.trim()
        if (cid && isManualContactIdString(cid)) {
          ids.push(cid)
          labels[cid] = { email: (r.email ?? '').trim(), name: '' }
        }
      }
      manualRecipientLabels.value = labels
      listSelectionSyncedForId.value = ''
      selectedSenderAvatarUrl.value = ''
      senderAvatarFailed.value = false
      const selectedLo = allowTenantEditSender.value && c.senderMode === 'selected'
      const storedSenderName = normalizeCampaignSenderDisplayName(c.sender?.name, '')
      form.value = {
        name: c.name,
        // Toggle ON + empty admin: stay empty until LO pick; never force session LO.
        senderName:
          storedSenderName ||
          (allowTenantEditSender.value ? initialSenderName.value : senderDisplayName.value),
        senderEmail: c.sender?.email || initialSenderEmail.value,
        senderMode: selectedLo ? 'selected' : 'contact_owner',
        subject: c.subject || '',
        previewText: c.previewText || '',
        recipientsMode: c.recipientsType || 'manual',
        recipientsListId: c.recipientsListId || '',
        recipientsManual: ids,
        templateMode: form.value.templateMode,
        selectedTemplateId: form.value.selectedTemplateId,
        saveHtmlToLibrary: form.value.saveHtmlToLibrary
      }
      if (!savedTemplateHtml.value && c.templateHtml) {
        savedTemplateHtml.value = c.templateHtml
      }
      if (c.templateHtmlSource === 'upload') {
        form.value.templateMode = 'upload'
      }
    } catch {
      /* ignore prefetch errors; session path may still apply */
    }
  } else if (typeof window !== 'undefined') {
    const stored = window.sessionStorage.getItem(PENDING_CAMPAIGN_KEY)
    if (stored) {
      try {
        const { form: storedForm } = JSON.parse(stored)
        if (storedForm) {
          form.value = allowTenantEditSender.value
            ? {
                ...form.value,
                ...storedForm
              }
            : {
                ...form.value,
                ...storedForm,
                senderName: senderDisplayName.value,
                senderEmail: initialSenderEmail.value
              }
        }
      } catch {
        /* ignore invalid stored JSON */
      }
    }
  }
  await nextTick()
  designSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const designSectionRef = ref<HTMLElement | null>(null)

// Temporarily disabled dynamic-variable merge in design preview.
// const mergeRootDraft = ref<Record<string, unknown> | null>(null)
// let mergeDraftTimer: ReturnType<typeof setTimeout> | null = null
// let mergeDraftInFlight: Promise<void> | null = null
// let mergeDraftLastKey = ''
//
// function buildMergeDraftRequest() {
//   const recipientsType = form.value.recipientsMode
//   const recipientsListId = form.value.recipientsListId || undefined
//   const manual = recipientsType === 'manual'
//     ? [...new Set(form.value.recipientsManual.map((e) => e?.trim()).filter(isManualContactIdString))]
//     : []
//   const recipientsManual = manual.length ? manual : undefined
//   const key = JSON.stringify({
//     recipientsType,
//     recipientsListId: recipientsListId ?? '',
//     recipientsManual: recipientsManual ?? []
//   })
//   return { key, recipientsType, recipientsListId, recipientsManual }
// }
//
// async function refreshMergeRootDraft() {
//   const req = buildMergeDraftRequest()
//   if (req.key === mergeDraftLastKey) return
//   if (mergeDraftInFlight) return
//
//   mergeDraftInFlight = (async () => {
//     try {
//       const res = await marketingApi.fetchEmailMergeContext({
//         recipientsType: req.recipientsType,
//         recipientsListId: req.recipientsListId,
//         recipientsManual: req.recipientsManual
//       })
//       mergeRootDraft.value = res.mergeRoot
//       mergeDraftLastKey = req.key
//     } catch {
//       mergeRootDraft.value = null
//     } finally {
//       mergeDraftInFlight = null
//     }
//   })()
//   await mergeDraftInFlight
// }
//
// function scheduleMergeRootDraftRefresh() {
//   if (!import.meta.client) return
//   if (mergeDraftTimer) clearTimeout(mergeDraftTimer)
//   mergeDraftTimer = setTimeout(() => {
//     mergeDraftTimer = null
//     void refreshMergeRootDraft()
//   }, 350)
// }

// watch(
//   () =>
//     [
//       form.value.recipientsMode,
//       form.value.recipientsListId,
//       form.value.recipientsManual.map((e) => e?.trim()).join('\n'),
//       savedTemplateHtml.value
//     ] as const,
//   () => scheduleMergeRootDraftRefresh()
// )

onMounted(async () => {
  wizardBootPending.value = true
  try {
    await Promise.all([
      defaultSenderReady,
      loadRecipientLists(),
      loadEmailTemplates(),
      loadDynamicVariables(),
      loadFromEditorReturn()
    ])
    if (!returnCampaignId.value) {
      form.value.senderName = initialSenderName.value
      form.value.senderEmail = initialSenderEmail.value
      // LO/LOA: lock From to self as selected sender.
      if (allowTenantEditSender.value && isSelfOnlyAudience.value && form.value.senderEmail) {
        form.value.senderMode = 'selected'
      }
    }
    applyRecipientListFromQuery()
    applyTemplateFromQuery()
    applySenderFromSelectedRecipientList()
  } finally {
    wizardBootPending.value = false
  }
})
watch(() => [route.query.campaignId, route.query.fromEditor], loadFromEditorReturn, { immediate: false })
watch(
  () => route.query.recipientListId,
  () => {
    applyRecipientListFromQuery()
  },
  { immediate: false }
)
watch(
  () => route.query.templateId,
  () => {
    applyTemplateFromQuery()
  },
  { immediate: false }
)

function pickQueryString(q: unknown): string {
  if (q == null || q === '') return ''
  if (Array.isArray(q)) return typeof q[0] === 'string' ? q[0] : ''
  return typeof q === 'string' ? q : String(q)
}

const designEditorCampaignId = computed(() =>
  returnCampaignId.value || pickQueryString(route.query.campaignId)
)

function openEditorWithCurrentDesign() {
  const campaignId = designEditorCampaignId.value
  if (!campaignId) return
  if (typeof window !== 'undefined') {
    if (savedTemplateHtml.value) {
      window.sessionStorage.setItem(`campaign-template-${campaignId}`, savedTemplateHtml.value)
    }
    window.sessionStorage.setItem(PENDING_CAMPAIGN_KEY, JSON.stringify({
      form: { ...form.value },
      campaignId
    }))
  }
  const templateQuery = /^[a-f0-9]{24}$/i.test(form.value.selectedTemplateId)
    ? `&templateId=${encodeURIComponent(form.value.selectedTemplateId)}`
    : ''
  navigateTo(`/tenant/email-editor?campaignId=${campaignId}&token=local${templateQuery}`)
}

/** Advanced Recipient Filtering state from CampaignAdvancedRecipientFilters (flag-gated). */
const advancedRecipientFilters = ref<{
  body: Record<string, unknown> | null
  ready: boolean
  total: number
  counting: boolean
}>({ body: null, ready: false, total: 0, counting: false })

function onAdvancedRecipientFiltersUpdate(payload: {
  body: Record<string, unknown> | null
  ready: boolean
  total: number
  counting: boolean
}) {
  advancedRecipientFilters.value = payload
}

const recipientsDescription = computed(() => {
  if (allowTenantAdvancedRecipientFiltering.value && !recipientsMethodChosen.value) {
    return 'Choose how to select recipients'
  }
  if (form.value.recipientsMode === 'filters') {
    if (!advancedRecipientFilters.value.ready) return 'Set up contact filters'
    if (advancedRecipientFilters.value.counting) return 'Filtered audience · counting recipients…'
    const n = advancedRecipientFilters.value.total
    return `Filtered audience · ${n.toLocaleString()} recipient${n === 1 ? '' : 's'}`
  }
  if (form.value.recipientsMode === 'manual') {
    const count = form.value.recipientsManual.filter(isManualContactIdString).length
    return count > 0 ? `${count} manual recipient${count === 1 ? '' : 's'}` : 'Add recipients manually'
  }
  const selected = recipientLists.value.find((l) => l.id === form.value.recipientsListId)
  if (!selected) return 'Select a recipient list'
  const count = form.value.recipientsManual.filter(isManualContactIdString).length
  if (listPreviewTotal.value > 0 && count < listPreviewTotal.value) {
    return `List: ${selected.name} · ${count} of ${listPreviewTotal.value} selected`
  }
  return count > 0 ? `List: ${selected.name} · ${count} recipient${count === 1 ? '' : 's'}` : `List: ${selected.name}`
})

/** Stored/API recipient type: filter-built audiences persist as a live dynamic list. */
const recipientsTypeForApi = computed<'manual' | 'list'>(() =>
  campaignRecipientsTypeForApi(form.value.recipientsMode)
)

const recipientsComplete = computed(() => {
  if (form.value.recipientsMode === 'filters') {
    return isFilterAudienceSendable(advancedRecipientFilters.value)
  }
  if (form.value.recipientsMode === 'list') {
    return (
      !!form.value.recipientsListId &&
      form.value.recipientsManual.some(isManualContactIdString)
    )
  }
  return form.value.recipientsManual.some(isManualContactIdString)
})
const subjectComplete = computed(() => !!form.value.subject?.trim())
const designComplete = computed(() => !!savedTemplateHtml.value || (form.value.templateMode === 'existing' && form.value.selectedTemplateId))

const designSourceSummary = computed(() => {
  if (form.value.templateMode === 'upload') {
    return 'Uploaded HTML design (saved without GrapesJS editing).'
  }
  if (form.value.templateMode === 'scratch') return 'Edited in the email editor.'
  const t = existingTemplates.value.find((x) => x.id === form.value.selectedTemplateId)
  if (t) return `Based on saved template “${t.name}”.`
  return 'Your campaign email is ready to refine or send.'
})

const designSectionToggleLabel = computed(() => {
  if (savedTemplateHtml.value) return 'Change design'
  return 'Choose design'
})

const designStepSubtitle = computed(() => {
  if (savedTemplateHtml.value) {
    return form.value.templateMode === 'upload'
      ? 'Uploaded HTML — preview with merge tags applied.'
      : 'Preview ready — change design or edit in the editor.'
  }
  if (form.value.templateMode === 'upload') return 'Upload HTML file'
  if (form.value.templateMode === 'scratch') return 'Edit the email'
  if (form.value.templateMode === 'existing') return 'Pick a template'
  return 'Edit your email'
})

const campaignFormComplete = computed(
  () =>
    !!form.value.name?.trim()
    && recipientsComplete.value
    && subjectComplete.value
    && designComplete.value
)

const canSendTestEmail = computed(() => subjectComplete.value && designComplete.value)

function buildTestEmailDraftPayload() {
  applyStoredOrSelectedTemplate()
  if (!savedTemplateHtml.value || !form.value.subject?.trim()) return null
  const recipientsManual = [
    ...new Set(form.value.recipientsManual.map((e) => e?.trim()).filter(isManualContactIdString))
  ]
  return {
    subject: form.value.subject.trim(),
    previewText: form.value.previewText.trim(),
    senderName: form.value.senderName,
    senderEmail: form.value.senderEmail,
    senderMode: resolvedSenderModeForSave(),
    templateHtml: savedTemplateHtml.value,
    recipientsType: recipientsTypeForApi.value,
    recipientsListId: form.value.recipientsMode === 'list' ? form.value.recipientsListId : undefined,
    recipientsManual: form.value.recipientsMode === 'filters' ? [] : recipientsManual
  }
}

function handleOpenTestEmailModal() {
  openTestEmailModal(form.value.senderEmail)
}

async function submitTestEmail() {
  const draft = buildTestEmailDraftPayload()
  if (!draft) return
  await sendTestEmailForDraft(draft)
}

/** Name, recipients, subject, and template — required to actually persist. */
/**
 * Saving a draft needs no recipients for tenants with the Status Automation permission: a rule
 * adds people to the campaign later. Send / schedule still use `campaignFormComplete`.
 */
const recipientsSatisfiedForSave = computed(() =>
  campaignSaveRecipientsSatisfied({
    hasRecipients: recipientsComplete.value,
    statusAutomationEnabled: allowTenantStatusCampaignRules.value === true
  })
)

const readyToSaveCampaign = computed(
  () =>
    !!form.value.name?.trim()
    && recipientsSatisfiedForSave.value
    && subjectComplete.value
    && designComplete.value
)

/**
 * Classic: disable Save until required fields are complete.
 * LO recipient-list flag: keep Save enabled; click shows which fields are missing.
 */
const saveCampaignActionDisabled = computed(
  () =>
    isSaving.value
    || !!sendingCampaignId.value
    || (
      allowTenantLoRecipientLists.value !== true
      && !readyToSaveCampaign.value
    )
)

function campaignSaveRequiredFlags() {
  return {
    hasName: !!form.value.name?.trim(),
    hasRecipients: recipientsSatisfiedForSave.value,
    hasDesign: designComplete.value,
    hasSubject: subjectComplete.value
  }
}

const manualRecipientsListed = computed(() =>
  form.value.recipientsManual
    .map((id) => id.trim())
    .filter(isManualContactIdString)
    .map((contactId) => {
      const lbl = manualRecipientLabels.value[contactId]
      const email = lbl?.email ?? ''
      const name = lbl?.name ?? ''
      const displayLine =
        name && email ? `${name} · ${email}` : email || `Contact ${contactId.slice(0, 8)}…`
      return { contactId, email, name, displayLine }
    })
)

/** Who the campaign goes to right now when picked by hand or from a list (checked/unchecked state included). */
const selectedRecipientsForPreview = computed(() => {
  if (form.value.recipientsMode === 'list') {
    return listIncludedContacts.value.map((c) => ({ id: c.id, name: c.name, email: c.email }))
  }
  return manualRecipientsListed.value.map((r) => ({ id: r.contactId, name: r.name, email: r.email }))
})
const selectedRecipientsKey = computed(() =>
  selectedRecipientsForPreview.value.map((r) => r.id).join(',')
)
async function loadSelectedRecipientsPage(args: { page: number, limit: number, search: string }) {
  const q = args.search.toLowerCase()
  const all = q
    ? selectedRecipientsForPreview.value.filter(
        (r) => r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q)
      )
    : selectedRecipientsForPreview.value
  const from = (args.page - 1) * args.limit
  return { total: all.length, contacts: all.slice(from, from + args.limit) }
}

function removeManualRecipientById(contactId: string) {
  const id = String(contactId ?? '').trim()
  if (!id) return
  form.value.recipientsManual = form.value.recipientsManual.filter((x) => x.trim() !== id)
  const { [id]: _removed, ...rest } = manualRecipientLabels.value
  manualRecipientLabels.value = rest
}

function campaignDesignIsReady(): boolean {
  if (savedTemplateHtml.value) return true
  return form.value.templateMode === 'existing' && Boolean(form.value.selectedTemplateId)
}

function handleUploadHtml(payload: { html: string; saveToLibrary: boolean }) {
  designModalOpen.value = false
  templateDesignModified.value = true
  form.value.templateMode = 'upload'
  form.value.selectedTemplateId = ''
  form.value.saveHtmlToLibrary = false
  linkedEmailTemplateApprovalStatus.value = null
  linkedEmailTemplateSendable.value = true
  linkedEmailTemplateCanApprove.value = false
  savedTemplateHtml.value = payload.html
  const campaignId = returnCampaignId.value || `temp-${Date.now()}`
  returnCampaignId.value = campaignId
  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem(`campaign-template-${campaignId}`, payload.html)
    window.sessionStorage.setItem(PENDING_CAMPAIGN_KEY, JSON.stringify({
      form: { ...form.value, templateMode: 'upload' },
      campaignId
    }))
  }
}

function handleCreateFromScratch() {
  designModalOpen.value = false
  templateDesignModified.value = true
  form.value.templateMode = 'scratch'
  form.value.selectedTemplateId = ''
  form.value.saveHtmlToLibrary = false
  linkedEmailTemplateApprovalStatus.value = null
  linkedEmailTemplateSendable.value = true
  linkedEmailTemplateCanApprove.value = false
  const campaignId = `temp-${Date.now()}`
  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem(PENDING_CAMPAIGN_KEY, JSON.stringify({
      form: { ...form.value, templateMode: 'scratch' },
      campaignId
    }))
  }
  navigateTo(`/tenant/email-editor?campaignId=${campaignId}&token=local`)
}

function handleUseTemplate(template: ExistingTemplateOption) {
  designModalOpen.value = false
  applyLoadedTemplateOption(template)
}

function applyStoredOrSelectedTemplate() {
  const cid = returnCampaignId.value || (route.query.campaignId as string)
  if (!savedTemplateHtml.value && cid && typeof window !== 'undefined') {
    const template = window.sessionStorage.getItem(`campaign-template-${cid}`)
    if (template) savedTemplateHtml.value = template
  }
  if (!savedTemplateHtml.value && form.value.templateMode === 'existing' && form.value.selectedTemplateId) {
    const template = existingTemplates.value.find(t => t.id === form.value.selectedTemplateId)
    if (template) {
      savedTemplateHtml.value = template.html
      const sub = (template.subject ?? '').trim()
      if (sub && !form.value.subject?.trim()) {
        form.value.subject = sub
      }
    }
  }
}

function clearCampaignSessionStorage() {
  if (typeof window !== 'undefined') {
    if (returnCampaignId.value) {
      window.sessionStorage.removeItem(`campaign-template-${returnCampaignId.value}`)
    }
    window.sessionStorage.removeItem(PENDING_CAMPAIGN_KEY)
  }
}

function buildTenantDetailForCache(campaignId: string): TenantCampaignDetail {
  const recipientsManual = [
    ...new Set(form.value.recipientsManual.map((e) => e?.trim()).filter(isManualContactIdString))
  ]
  const recipients: TenantCampaignDetail['recipients'] = recipientsManual.map((contactId) => {
    const lab = manualRecipientLabels.value[contactId]
    return {
      email: lab?.email?.trim() ?? '',
      contactId,
      name: lab?.name
    }
  })
  const now = new Date().toISOString()
  return {
    id: campaignId,
    name: form.value.name.trim(),
    sender: { name: form.value.senderName, email: form.value.senderEmail },
    senderMode: resolvedSenderModeForSave(),
    recipientsType: recipientsTypeForApi.value,
    recipientsListId: form.value.recipientsListId || undefined,
    subject: form.value.subject,
    previewText: form.value.previewText,
    status: 'Draft',
    recipients,
    templateHtml: savedTemplateHtml.value ?? '',
    templateHtmlSource: campaignTemplateHtmlSourceFromMode(form.value.templateMode),
    saveHtmlToLibrary: form.value.saveHtmlToLibrary,
    createdAt: now,
    updatedAt: now
  }
}

function primeCampaignCacheAfterSave(savedId: string) {
  const detail = buildTenantDetailForCache(savedId)
  if (form.value.recipientsMode === 'filters') {
    // The audience lives in a list resolved by the server. A cached detail with no recipients would
    // hide Schedule/Send on the detail page, so let it refetch and only prime the list row's count.
    campaignStore.removeCampaignDetailCache(savedId)
    campaignStore.upsertCampaignInList({
      ...campaignStore.listRowFromDetail(detail),
      recipientsCount: advancedRecipientFilters.value.total
    })
    return
  }
  campaignStore.setCampaignDetailCache(savedId, detail)
  campaignStore.upsertCampaignInList(campaignStore.listRowFromDetail(detail))
}

async function persistSavedCampaign(): Promise<string> {
  const recipientsManual = [
    ...new Set(form.value.recipientsManual.map((e) => e?.trim()).filter(isManualContactIdString))
  ]

  const templateFields = buildCampaignTemplatePersistFields({
    templateMode: form.value.templateMode,
    selectedTemplateId: form.value.selectedTemplateId,
    templateDesignModified: templateDesignModified.value,
    savedTemplateHtml: savedTemplateHtml.value,
    saveHtmlToLibrary: form.value.saveHtmlToLibrary
  })

  const isFilterAudience = form.value.recipientsMode === 'filters'
  if (isFilterAudience && !advancedRecipientFilters.value.body) {
    throw new Error('Complete the contact filters before saving.')
  }
  const body = {
    name: form.value.name.trim(),
    senderName: form.value.senderName,
    senderEmail: form.value.senderEmail,
    senderMode: resolvedSenderModeForSave(),
    subject: form.value.subject,
    previewText: form.value.previewText,
    recipientsType: isFilterAudience ? 'filters' as const : recipientsTypeForApi.value,
    recipientsListId: form.value.recipientsListId || undefined,
    recipientsManual: isFilterAudience ? [] : recipientsManual,
    ...(isFilterAudience ? { advancedRecipientFilters: advancedRecipientFilters.value.body ?? undefined } : {}),
    ...templateFields
  }

  const res = await marketingApi.createCampaign(body)
  return res.id
}

function setSaveErrorFromCatch(e: unknown) {
  const data =
    e && typeof e === 'object' && 'data' in e
      ? (e as { data?: { message?: string; statusMessage?: string } }).data
      : undefined
  const raw = data?.message ?? data?.statusMessage ?? (e instanceof Error ? e.message : undefined)
  saveError.value = typeof raw === 'string' ? raw : 'Failed to save campaign'
}

function recipientsReadyForSchedule(): boolean {
  if (form.value.recipientsMode === 'filters') {
    return isFilterAudienceSendable(advancedRecipientFilters.value)
  }
  if (form.value.recipientsMode === 'manual') {
    return form.value.recipientsManual.some((id) => isManualContactIdString(String(id ?? '').trim()))
  }
  return (
    !!form.value.recipientsListId?.trim() &&
    form.value.recipientsManual.some((id) => isManualContactIdString(String(id ?? '').trim()))
  )
}

function handleOpenScheduleWizard() {
  if (!campaignFormComplete.value) return
  saveError.value = null
  if (!form.value.name.trim()) {
    saveError.value = 'Campaign name is required'
    return
  }
  applyStoredOrSelectedTemplate()
  if (!campaignDesignIsReady()) {
    saveError.value = 'Complete the email design before scheduling.'
    return
  }
  if (!recipientsReadyForSchedule()) {
    saveError.value = 'Add recipients before scheduling.'
    return
  }
  openScheduleModalFromWizard()
}

async function confirmScheduleFromWizard() {
  if (!campaignFormComplete.value) return
  saveError.value = null
  scheduleError.value = ''
  if (!form.value.name.trim()) {
    saveError.value = 'Campaign name is required'
    return
  }
  const parsed = new Date(scheduleLocal.value)
  if (Number.isNaN(parsed.getTime())) {
    scheduleError.value = 'Pick a valid date and time.'
    return
  }
  applyStoredOrSelectedTemplate()
  if (!campaignDesignIsReady()) {
    saveError.value = 'Complete the email design before scheduling.'
    return
  }
  isSaving.value = true
  scheduleSubmitting.value = true
  try {
    const id = await persistSavedCampaign()
    clearCampaignSessionStorage()
    primeCampaignCacheAfterSave(id)
    const campaign = buildCampaignForSend(id)
    if (!canScheduleDraft(campaign)) {
      saveError.value = 'Add recipients before scheduling.'
      return
    }
    try {
      const scheduledIso = parsed.toISOString()
      await marketingApi.scheduleCampaignSend(id, scheduledIso)
      scheduleModalOpen.value = false
      const now = new Date().toISOString()
      campaignStore.patchCampaignDetailCache(id, {
        status: 'Scheduled',
        scheduledAt: scheduledIso,
        updatedAt: now
      })
      const cached = campaignStore.getCampaignDetailCache(id)
      if (cached) campaignStore.upsertCampaignInList(campaignStore.listRowFromDetail(cached))
      clearNuxtPayloadCache(TENANT_CAMPAIGNS_LIST_CACHE_KEY)
      void campaignStore.fetchCampaigns({ force: true })
      toast.success(CAMPAIGN_SCHEDULE_SUCCESS)
      await navigateTo(`/tenant/campaigns/${id}`)
    } catch (e: unknown) {
      const msg =
        e && typeof e === 'object' && 'data' in e
          ? (e as { data?: { message?: string } }).data?.message
          : e instanceof Error
            ? e.message
            : CAMPAIGN_SCHEDULE_FAIL_SCHEDULE
      const message = typeof msg === 'string' ? msg : CAMPAIGN_SCHEDULE_FAIL_SCHEDULE
      scheduleError.value = message
      toast.error(message)
    }
  } catch (e: unknown) {
    setSaveErrorFromCatch(e)
  } finally {
    scheduleSubmitting.value = false
    isSaving.value = false
  }
}

/* ---- Confirmation before Send / Schedule (Advanced Recipient Filtering only) ---- */
const sendConfirmOpen = ref(false)
const sendConfirmMode = ref<'send' | 'schedule'>('send')

const sendConfirmAudienceLabel = computed(() => {
  if (form.value.recipientsMode === 'filters') return 'Filtered audience'
  return form.value.recipientsMode === 'list' ? 'Recipient list' : 'Selected recipients'
})

const sendConfirmScheduledLabel = computed(() => {
  const when = new Date(scheduleLocal.value)
  if (Number.isNaN(when.getTime())) return ''
  return when.toLocaleString([], { dateStyle: 'full', timeStyle: 'short' })
})

/** Recipients shown in the confirmation: the live filter result, or the picked list / contacts. */
async function loadConfirmRecipientsPage(args: { page: number, limit: number, search: string }) {
  if (form.value.recipientsMode === 'filters') {
    const body = advancedRecipientFilters.value.body
    if (!body) return { total: 0, contacts: [] }
    const res = await marketingApi.previewRecipientFilters({
      ...body,
      page: args.page,
      limit: args.limit,
      search: args.search
    })
    return { total: res.total, contacts: res.contacts }
  }
  return loadSelectedRecipientsPage(args)
}

/** Same checks as the real send / schedule, run before the confirmation opens. */
function openSendConfirm(mode: 'send' | 'schedule'): boolean {
  if (!campaignFormComplete.value) return false
  saveError.value = null
  if (!form.value.name.trim()) {
    saveError.value = 'Campaign name is required'
    return false
  }
  applyStoredOrSelectedTemplate()
  if (!campaignDesignIsReady()) {
    saveError.value = mode === 'send'
      ? 'Complete the email design before sending.'
      : 'Complete the email design before scheduling.'
    return false
  }
  if (!recipientsReadyForSchedule()) {
    saveError.value = mode === 'send' ? 'Add recipients before sending.' : 'Add recipients before scheduling.'
    return false
  }
  sendConfirmMode.value = mode
  sendConfirmOpen.value = true
  return true
}

function handleSendClick() {
  if (!allowTenantAdvancedRecipientFiltering.value) return void handleSendFromWizard()
  openSendConfirm('send')
}

function handleScheduleClick() {
  if (!allowTenantAdvancedRecipientFiltering.value) return void confirmScheduleFromWizard()
  scheduleError.value = ''
  if (Number.isNaN(new Date(scheduleLocal.value).getTime())) {
    scheduleError.value = 'Pick a valid date and time.'
    return
  }
  openSendConfirm('schedule')
}

async function onSendConfirmed() {
  const mode = sendConfirmMode.value
  sendConfirmOpen.value = false
  if (mode === 'schedule') await confirmScheduleFromWizard()
  else await handleSendFromWizard()
}

async function handleSendFromWizard() {
  if (!campaignFormComplete.value) return
  saveError.value = null
  if (!form.value.name.trim()) {
    saveError.value = 'Campaign name is required'
    return
  }
  try {
    applyStoredOrSelectedTemplate()
    if (!campaignDesignIsReady()) {
      saveError.value = 'Complete the email design before sending.'
      return
    }
    isSaving.value = true
    try {
      const id = await persistSavedCampaign()
      clearCampaignSessionStorage()
      pendingPostSendNavigationId.value = id
      const campaign = buildCampaignForSend(id)
      const { poll } = await campaignStore.sendCampaign(campaign)
      if (!poll) {
        if (sendError.value) return
        const s = sendStatus.value
        if (s?.done) {
          sendSuccessSummary.value = {
            campaignName: form.value.name.trim() || 'campaign',
            sent: s.sent,
            failed: s.failed,
            campaignStatus: s.campaignStatus || 'Sent'
          }
          closeSendModal()
          return
        }
        pendingPostSendNavigationId.value = null
        primeCampaignCacheAfterSave(id)
        clearNuxtPayloadCache(TENANT_CAMPAIGNS_LIST_CACHE_KEY)
        void campaignStore.fetchCampaigns({ force: true })
        await navigateTo(`/tenant/campaigns/${id}`)
        return
      }
      startSendStatusPolling(id, async (res) => {
        sendSuccessSummary.value = {
          campaignName: form.value.name.trim() || campaignNameForSendModal.value,
          sent: res.sent,
          failed: res.failed,
          campaignStatus: res.campaignStatus
        }
      })
    } catch (e: unknown) {
      setSaveErrorFromCatch(e)
    } finally {
      isSaving.value = false
    }
  } catch (e: unknown) {
    if (e instanceof Error) {
      saveError.value = e.message
    } else if (
      typeof e === 'object'
      && e !== null
      && 'message' in e
      && typeof (e as { message: unknown }).message === 'string'
    ) {
      saveError.value = (e as { message: string }).message
    } else {
      saveError.value = 'Something went wrong'
    }
  }
}

async function handleCreate() {
  saveError.value = null

  // LO flag path: button stays enabled — surface every incomplete required field.
  if (allowTenantLoRecipientLists.value === true) {
    const missingMsg = campaignSaveMissingFieldsMessage(campaignSaveRequiredFlags())
    if (missingMsg) {
      saveError.value = missingMsg
      return
    }
  } else if (!form.value.name.trim()) {
    saveError.value = 'Campaign name is required'
    return
  }

  try {
    applyStoredOrSelectedTemplate()

    if (!campaignDesignIsReady()) {
      saveError.value = 'Add an email design before saving.'
      return
    }

    isSaving.value = true
    try {
      const savedId = await persistSavedCampaign()
      clearCampaignSessionStorage()
      primeCampaignCacheAfterSave(savedId)
      clearNuxtPayloadCache(TENANT_CAMPAIGNS_LIST_CACHE_KEY)
      void campaignStore.fetchCampaigns({ force: true })
      await navigateTo(`/tenant/campaigns/${savedId}`)
    } catch (e: unknown) {
      setSaveErrorFromCatch(e)
      isSaving.value = false
    }
  } catch (e: unknown) {
    if (e instanceof Error) {
      saveError.value = e.message
    } else if (
      typeof e === 'object'
      && e !== null
      && 'message' in e
      && typeof (e as { message: unknown }).message === 'string'
    ) {
      saveError.value = (e as { message: string }).message
    } else {
      saveError.value = 'Something went wrong'
    }
  }
}
</script>
