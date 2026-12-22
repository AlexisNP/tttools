<script setup lang="ts">
import { PhCircleNotch } from "@phosphor-icons/vue"
import type { AdminPage, ModerationHistoryEntry } from "@@/models/Moderation"
import { dayOffset, formatTime } from "../../utils/moderationTime"

definePageMeta({ layout: "moderation", middleware: ["moderator"] })

const { t, locale } = useI18n()
const { historySentence } = useModerationText()

const { data } = await useModerationFetch<AdminPage<ModerationHistoryEntry>>("/api/admin/history", {
  key: "moderation-history"
})

const entries = ref<ModerationHistoryEntry[]>(data.value?.items ?? [])
const loading = ref(false)

const hasMore = computed(() => !!data.value && entries.value.length < data.value.total)

function addEntries(added: ModerationHistoryEntry[]) {
  const byId = new Map([...entries.value, ...added].map((entry) => [entry.id, entry]))
  entries.value = [...byId.values()].sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id
  )
}

watch(data, (latest) => {
  if (!latest) return
  const known = new Set(entries.value.map((entry) => entry.id))
  if (latest.items.some((entry) => known.has(entry.id))) addEntries(latest.items)
  else entries.value = latest.items
})

const days = computed(() => {
  const groups: { key: string; label: string; entries: ModerationHistoryEntry[] }[] = []
  for (const entry of entries.value) {
    const date = new Date(entry.createdAt)
    const key = date.toDateString()
    let group = groups.at(-1)
    if (group?.key !== key) {
      const offset = dayOffset(entry.createdAt)
      group = {
        key,
        label: offset
          ? t(`admin.days.${offset}`)
          : date.toLocaleDateString(locale.value, {
              day: "numeric",
              month: "long",
              year: "numeric"
            }),
        entries: []
      }
      groups.push(group)
    }
    group.entries.push(entry)
  }
  return groups
})

async function showOlder() {
  if (loading.value || !data.value) return
  loading.value = true
  const { data: next } = await tryCatch(
    $fetch<AdminPage<ModerationHistoryEntry>>("/api/admin/history", {
      query: { page: Math.floor(entries.value.length / data.value.pageSize) + 1 }
    })
  )
  loading.value = false
  if (next) addEntries(next.items)
}
</script>

<template>
  <div class="px-5 py-8 md:px-14">
    <Head>
      <Title>{{ t("admin.sections.history") }} · {{ t("admin.title") }}</Title>
    </Head>

    <div class="grid max-w-6xl gap-8">
      <ModerationPageHeader
        :title="t('admin.sections.history')"
        :crumbs="[{ label: t('admin.sections.history') }]"
      />

      <p
        v-if="!entries.length"
        class="rounded-lg border border-border bg-card px-5 py-4 text-muted-foreground"
      >
        {{ t("admin.historyPage.empty") }}
      </p>

      <section
        v-for="(day, index) in days"
        :key="day.key"
        :aria-labelledby="`history-day-${index}`"
        class="grid gap-3"
        data-testid="history-day"
      >
        <Heading :id="`history-day-${index}`" level="h2">{{ day.label }}</Heading>
        <ol class="rounded-lg border border-border bg-card">
          <li
            v-for="entry in day.entries"
            :key="entry.id"
            class="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3 border-b border-border px-4 py-3.5 last:border-b-0 md:grid-cols-[4rem_minmax(0,1fr)] md:gap-4 md:px-6"
            data-testid="history-entry"
          >
            <span class="pt-px text-right text-caption text-muted-foreground tabular-nums">
              {{ formatTime(entry.createdAt, locale) }}
            </span>
            <div class="grid min-w-0 gap-1">
              <span>{{ historySentence(entry) }}</span>
              <RichText
                v-if="entry.note"
                class="content max-w-prose border-l-2 border-border pl-3 text-sm text-muted-foreground"
                :html="entry.note"
              />
            </div>
          </li>
        </ol>
      </section>

      <UiButton
        v-if="hasMore"
        variant="outline"
        class="w-fit gap-2"
        :disabled="loading"
        data-testid="history-older"
        @click="showOlder"
      >
        <PhCircleNotch v-if="loading" class="animate-spin" aria-hidden="true" />
        {{ t("admin.historyPage.older") }}
      </UiButton>
    </div>
  </div>
</template>
