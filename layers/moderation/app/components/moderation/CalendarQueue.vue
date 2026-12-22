<script setup lang="ts">
import type { AdminPage, WaitingCalendar } from "@@/models/Moderation"
import { textLink } from "@/lib/interactive"

const { kind, queue } = defineProps<{
  kind: "waiting" | "edited"
  queue: AdminPage<WaitingCalendar>
}>()

const page = defineModel<number>("page", { required: true })
const { isEmpty } = useModerationPaging(() => queue, page)

const { t } = useI18n()
const { times, since } = useModerationText()

const headingId = useId()
const title = computed(() => t(`admin.validation.${kind}.title`, { count: queue.total }))

function reports({ openReports: { world, calendar, events } }: WaitingCalendar) {
  return [
    ...(world ? [t("admin.validation.notes.world", { times: times(world) })] : []),
    ...(calendar ? [t("admin.validation.notes.calendar", { times: times(calendar) })] : []),
    ...(events ? [t("admin.validation.notes.events", events)] : [])
  ]
}

function dateOf(calendar: WaitingCalendar) {
  return since((kind === "edited" && calendar.reviewedAt) || calendar.createdAt)
}
</script>

<template>
  <section :aria-labelledby="headingId" class="grid gap-3">
    <Heading :id="headingId" level="h2">{{ title }}</Heading>
    <p v-if="kind === 'edited'" class="max-w-prose text-sm text-muted-foreground">
      {{ t("admin.validation.edited.intro") }}
    </p>
    <p
      v-if="isEmpty"
      class="rounded-lg border border-border bg-card px-5 py-4 text-muted-foreground"
    >
      {{ t(`admin.validation.${kind}.none`) }}
    </p>
    <ModerationTable v-else-if="queue.items.length" :caption="title">
      <template #head>
        <th scope="col" class="w-[30%]">{{ t("admin.validation.calendarColumns.calendar") }}</th>
        <th scope="col" class="w-[26%]">{{ t("admin.validation.calendarColumns.world") }}</th>
        <th scope="col" class="w-[16%]">{{ t(`admin.validation.${kind}.date`) }}</th>
        <th scope="col" class="w-[12%]">{{ t("admin.validation.calendarColumns.events") }}</th>
        <th scope="col" class="w-[16%]">{{ t("admin.validation.calendarColumns.notes") }}</th>
      </template>
      <tr v-for="calendar in queue.items" :key="calendar.id" :data-testid="`validation-${kind}`">
        <th scope="row">
          <NuxtLink :to="`/admin/calendars/${calendar.id}`" :class="[textLink, 'font-medium']">
            {{ calendar.name }}
          </NuxtLink>
        </th>
        <td>
          {{
            t("admin.validation.worldBy", {
              world: calendar.world.name,
              owner: calendar.world.owner?.username || t("admin.detail.unknownOwner")
            })
          }}
        </td>
        <td>{{ dateOf(calendar) }}</td>
        <td class="tabular-nums">{{ calendar.eventNb }}</td>
        <td>
          <ul class="grid gap-0.5">
            <li
              v-for="line in reports(calendar)"
              :key="line"
              class="font-medium text-warning-foreground"
            >
              {{ line }}
            </li>
          </ul>
        </td>
      </tr>
    </ModerationTable>
    <ModerationPagination v-model:page="page" :total="queue.total" :page-size="queue.pageSize" />
  </section>
</template>
