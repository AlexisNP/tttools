<script setup lang="ts">
import { PhArrowCounterClockwise, PhCircleNotch } from "@phosphor-icons/vue"
import type { AdminPage, HiddenItem } from "@@/models/Moderation"
import { textLink } from "@/lib/interactive"

definePageMeta({ layout: "moderation", middleware: ["moderator"] })

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const { since } = useModerationText()

const page = computed<number>({
  get: () => {
    const value = Number(route.query.page)
    return Number.isInteger(value) && value > 0 ? value : 1
  },
  set: (value) =>
    router.replace({ query: { ...route.query, page: value > 1 ? String(value) : undefined } })
})

const { data, refresh } = await useModerationFetch<AdminPage<HiddenItem>>("/api/admin/hidden", {
  key: "moderation-hidden",
  query: computed(() => ({ page: page.value }))
})

const items = computed(() => data.value?.items ?? [])
const { isEmpty } = useModerationPaging(data, page)

const { sending, decide } = useModerationDecision(() =>
  Promise.all([refresh(), refreshNuxtData("moderation-summary")])
)

function itemKey(item: HiddenItem) {
  return `${item.target}-${item.targetId}`
}

function itemLink(item: HiddenItem) {
  return item.target === "calendar"
    ? `/admin/calendars/${item.targetId}`
    : `/admin/reports/${item.target}/${item.targetId}`
}

function context(item: HiddenItem) {
  if (item.target === "world") {
    const count = item.calendarNb ?? 0
    return t(
      "admin.hidden.context.world",
      { owner: item.owner || t("admin.detail.unknownOwner"), count },
      count
    )
  }
  if (item.target === "calendar" || item.target === "character") {
    if (!item.world) return t(`admin.kinds.${item.target}`)
    return t(`admin.hidden.context.${item.target}`, { world: item.world.name })
  }
  return t("admin.hidden.context.event", { calendar: item.calendar?.name })
}

function hiddenLine(item: HiddenItem) {
  const date = item.moderation.hiddenAt
    ? formatDateTime(item.moderation.hiddenAt, locale.value)
    : ""
  return item.hiddenBy ? t("admin.hidden.by", { date, name: item.hiddenBy }) : date
}
</script>

<template>
  <div class="px-5 py-8 md:px-14">
    <Head>
      <Title>{{ t("admin.sections.hidden") }} · {{ t("admin.title") }}</Title>
    </Head>

    <div class="grid max-w-6xl gap-8">
      <ModerationPageHeader
        :title="t('admin.sections.hidden')"
        :crumbs="[{ label: t('admin.sections.hidden') }]"
      >
        <template #after>
          <p class="max-w-prose text-muted-foreground">{{ t("admin.hidden.intro") }}</p>
        </template>
      </ModerationPageHeader>

      <p
        v-if="isEmpty"
        class="rounded-lg border border-border bg-card px-5 py-4 text-muted-foreground"
        data-testid="hidden-empty"
      >
        {{ t("admin.hidden.empty") }}
      </p>
      <ModerationTable v-else-if="items.length" :caption="t('admin.hidden.table')">
        <template #head>
          <th scope="col" class="w-[26%]">{{ t("admin.hidden.columns.item") }}</th>
          <th scope="col" class="w-[36%]">{{ t("admin.hidden.columns.note") }}</th>
          <th scope="col" class="w-[20%]">{{ t("admin.hidden.columns.hidden") }}</th>
          <th scope="col" class="w-[18%]">{{ t("admin.hidden.columns.action") }}</th>
        </template>
        <tr v-for="item in items" :key="itemKey(item)" data-testid="hidden-item">
          <th scope="row">
            <div class="grid gap-0.5">
              <NuxtLink :to="itemLink(item)" :class="[textLink, 'w-fit font-medium']">
                {{ item.title }}
              </NuxtLink>
              <span class="text-caption text-muted-foreground">{{ context(item) }}</span>
            </div>
          </th>
          <td>
            <RichText
              v-if="item.moderation.note"
              class="content text-sm"
              :html="item.moderation.note"
            />
            <span v-else class="text-muted-foreground">{{ t("admin.hidden.noNote") }}</span>
          </td>
          <td>
            <div class="grid gap-0.5">
              <span>{{ hiddenLine(item) }}</span>
              <span
                v-if="item.moderation.reviewRequestedAt"
                class="text-caption font-medium text-warning-foreground"
              >
                {{
                  t("admin.hidden.requested", { when: since(item.moderation.reviewRequestedAt) })
                }}
              </span>
            </div>
          </td>
          <td>
            <UiButton
              variant="outline"
              size="sm"
              class="gap-1.5"
              :disabled="!!sending"
              :aria-label="t('admin.hidden.restoreLabel', { name: item.title })"
              data-testid="hidden-restore"
              @click="decide(item.target, item.targetId, 'restore', itemKey(item))"
            >
              <PhCircleNotch
                v-if="sending === itemKey(item)"
                size="16"
                class="animate-spin"
                aria-hidden="true"
              />
              <PhArrowCounterClockwise v-else size="16" aria-hidden="true" />
              {{ t("admin.hidden.restore") }}
            </UiButton>
          </td>
        </tr>
      </ModerationTable>

      <ModerationPagination
        v-if="data"
        v-model:page="page"
        :total="data.total"
        :page-size="data.pageSize"
      />
    </div>
  </div>
</template>
