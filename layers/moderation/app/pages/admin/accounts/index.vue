<script setup lang="ts">
import { PhMagnifyingGlass } from "@phosphor-icons/vue"
import {
  ACCOUNT_SEARCH_MIN,
  ACCOUNT_STATUSES,
  personName,
  type AccountStatus,
  type AdminPage,
  type ModeratedAccount
} from "@@/models/Moderation"
import { textLink } from "@/lib/interactive"
import { formatBanEnd } from "../../../utils/moderationTime"

definePageMeta({ layout: "moderation", middleware: ["moderator"] })

const SEARCH_DELAY = 300

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()

const searchIn = (value: unknown) => {
  const text = typeof value === "string" ? value.trim() : ""
  return text.length >= ACCOUNT_SEARCH_MIN ? text : undefined
}

const search = computed(() => searchIn(route.query.q))
const typed = ref(typeof route.query.q === "string" ? route.query.q : "")

const status = computed<AccountStatus>({
  get: () => ACCOUNT_STATUSES.find((value) => value === route.query.status) ?? "all",
  set: (value) =>
    router.replace({
      query: { ...route.query, status: value === "all" ? undefined : value, page: undefined }
    })
})

const page = computed<number>({
  get: () => {
    const value = Number(route.query.page)
    return Number.isInteger(value) && value > 0 ? value : 1
  },
  set: (value) =>
    router.replace({ query: { ...route.query, page: value > 1 ? String(value) : undefined } })
})

function applySearch() {
  const q = searchIn(typed.value)
  if (q !== search.value) router.replace({ query: { ...route.query, q, page: undefined } })
}

const applySearchSoon = useDebounceFn(applySearch, SEARCH_DELAY)

watch(search, (value) => {
  if (value !== searchIn(typed.value)) typed.value = value ?? ""
})

const { data } = await useModerationFetch<AdminPage<ModeratedAccount>>("/api/admin/accounts", {
  key: "moderation-accounts",
  query: computed(() => ({ status: status.value, page: page.value, q: search.value }))
})

const items = computed(() => data.value?.items ?? [])

const lastPage = computed(() =>
  data.value ? Math.max(1, Math.ceil(data.value.total / data.value.pageSize)) : 1
)
const isPastTheEnd = computed(() => !!data.value && data.value.page > lastPage.value)

function leavePastTheEnd() {
  if (isPastTheEnd.value) page.value = lastPage.value
}

onMounted(leavePastTheEnd)
watch(data, leavePastTheEnd)

const titleOf = (account: ModeratedAccount) =>
  personName(account) ?? t("admin.deletedItems.account")
const subtitleOf = ({ username, profile }: ModeratedAccount) =>
  profile?.name ? username : t("admin.accounts.noName")
</script>

<template>
  <div class="px-5 py-8 md:px-14">
    <Head>
      <Title>{{ t("admin.sections.accounts") }} · {{ t("admin.title") }}</Title>
    </Head>

    <div class="grid max-w-6xl gap-6">
      <ModerationPageHeader
        :title="t('admin.sections.accounts')"
        :crumbs="[{ label: t('admin.sections.accounts') }]"
      >
        <template #after>
          <p class="max-w-prose text-muted-foreground">{{ t("admin.accounts.intro") }}</p>
        </template>
      </ModerationPageHeader>

      <UiTabs v-model="status" class="grid gap-6">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <UiTabsList
            :aria-label="t('admin.accounts.statusLabel')"
            class="grid w-full grid-cols-2 md:inline-flex md:w-auto"
          >
            <UiTabsTrigger
              v-for="tab in ACCOUNT_STATUSES"
              :key="tab"
              :value="tab"
              :data-testid="`accounts-status-${tab}`"
            >
              {{ t(`admin.accounts.statuses.${tab}`) }}
            </UiTabsTrigger>
          </UiTabsList>

          <form role="search" class="grid w-full gap-2 md:max-w-sm" @submit.prevent="applySearch">
            <UiLabel for="accounts-search">{{ t("admin.accounts.search") }}</UiLabel>
            <div class="relative">
              <PhMagnifyingGlass
                size="18"
                class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                aria-hidden="true"
              />
              <UiInput
                id="accounts-search"
                v-model="typed"
                type="search"
                autocomplete="off"
                class="pl-9"
                data-testid="accounts-search"
                @update:model-value="applySearchSoon"
              />
            </div>
          </form>
        </div>

        <UiTabsContent v-for="tab in ACCOUNT_STATUSES" :key="tab" :value="tab" class="mt-0">
          <div role="status" class="empty:hidden">
            <p
              v-if="!items.length && !isPastTheEnd"
              class="rounded-lg border border-border bg-card px-5 py-4 text-muted-foreground"
              data-testid="accounts-empty"
            >
              {{ search ? t("admin.accounts.noMatch") : t("admin.accounts.empty") }}
            </p>
          </div>

          <template v-if="items.length">
            <ModerationTable :caption="t('admin.accounts.table')" class="hidden md:block">
              <template #head>
                <th scope="col" class="w-[22%]">{{ t("admin.accounts.columns.account") }}</th>
                <th scope="col" class="w-[20%]">{{ t("admin.accounts.columns.reasons") }}</th>
                <th scope="col" class="w-[14%]">{{ t("admin.accounts.columns.until") }}</th>
                <th scope="col" class="w-[30%]">{{ t("admin.accounts.columns.note") }}</th>
                <th scope="col" class="w-[14%]">{{ t("admin.accounts.columns.since") }}</th>
              </template>
              <tr v-for="item in items" :key="item.id" data-testid="account-row">
                <th scope="row">
                  <div class="grid gap-0.5">
                    <NuxtLink
                      :to="`/admin/accounts/${item.id}`"
                      :class="[textLink, 'w-fit font-medium wrap-anywhere']"
                    >
                      {{ titleOf(item) }}
                    </NuxtLink>
                    <span class="text-caption wrap-anywhere text-muted-foreground">
                      {{ subtitleOf(item) }}
                    </span>
                  </div>
                </th>
                <template v-if="item.ban">
                  <td><ModerationBanReasons :reasons="item.ban.reasons" /></td>
                  <td>{{ formatBanEnd(item.ban, locale) || t("admin.account.definitive") }}</td>
                  <td>
                    <RichText
                      v-if="item.ban.note"
                      class="content text-sm wrap-anywhere"
                      :html="item.ban.note"
                    />
                    <span v-else class="text-muted-foreground">{{ t("admin.hidden.noNote") }}</span>
                  </td>
                  <td>{{ formatFullDay(item.ban.createdAt, locale) }}</td>
                </template>
                <template v-else>
                  <td class="text-muted-foreground">{{ t("admin.accounts.notBanned") }}</td>
                  <td v-for="column in 3" :key="column" class="text-muted-foreground">–</td>
                </template>
              </tr>
            </ModerationTable>

            <ul class="grid gap-2.5 md:hidden" data-testid="accounts-cards">
              <li
                v-for="item in items"
                :key="item.id"
                class="grid gap-1.5 rounded-lg border border-border bg-card px-4 py-3.5 text-sm"
                data-testid="account-card"
              >
                <NuxtLink
                  :to="`/admin/accounts/${item.id}`"
                  :class="[textLink, 'w-fit text-base font-medium wrap-anywhere']"
                >
                  {{ titleOf(item) }}
                </NuxtLink>
                <span class="text-caption wrap-anywhere text-muted-foreground">
                  {{ subtitleOf(item) }}
                </span>
                <template v-if="item.ban">
                  <div class="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                    <ModerationBanReasons :reasons="item.ban.reasons" />
                    <span>
                      {{
                        item.ban.expiresAt
                          ? t("admin.accounts.untilDate", { date: formatBanEnd(item.ban, locale) })
                          : t("admin.account.definitive")
                      }}
                    </span>
                  </div>
                  <RichText
                    v-if="item.ban.note"
                    class="content wrap-anywhere"
                    :html="item.ban.note"
                  />
                  <span v-else class="text-muted-foreground">{{ t("admin.hidden.noNote") }}</span>
                  <span class="text-caption text-muted-foreground">
                    {{
                      t("admin.accounts.sinceDate", {
                        date: formatFullDay(item.ban.createdAt, locale)
                      })
                    }}
                  </span>
                </template>
                <span v-else class="text-muted-foreground">{{
                  t("admin.accounts.notBanned")
                }}</span>
              </li>
            </ul>
          </template>
        </UiTabsContent>
      </UiTabs>

      <ModerationPagination
        v-if="data"
        v-model:page="page"
        :total="data.total"
        :page-size="data.pageSize"
      />
    </div>
  </div>
</template>
