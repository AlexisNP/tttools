<script lang="ts" setup>
import {
  PhArrowBendDoubleUpLeft,
  PhCalendarBlank,
  PhCalendarX,
  PhCircleNotch
} from "@phosphor-icons/vue"
import { useMounted } from "@vueuse/core"
import type { BreadcrumbItem } from "~/components/global/Breadcrumb.vue"

definePageMeta({
  middleware: ["auth-guard"],
  layout: "sidebar"
})

const { t } = useI18n()
const route = useRoute()
const { calendar, status } = await useMyCalendar(String(route.params.id))
const { keptEvents, orphanedEvents, brokenEvents, isReadOnly, activeCalendar } =
  storeToRefs(useCalendar())

const loaded = computed(() => {
  const data = calendar.value?.data
  return data && activeCalendar.value?.id === data.id ? data : null
})

const isMounted = useMounted()
const isLoading = computed(
  () => !isMounted.value || (status.value === "pending" && !calendar.value?.data)
)

const breadcrumbs = computed<BreadcrumbItem[]>(() => {
  const data = loaded.value
  if (!data) return []
  return [
    ...(data.world ? [{ label: data.world.name, to: `/my/worlds/${data.world.id}` }] : []),
    { label: data.name, to: `/my/calendars/${data.id}` },
    { translateKey: "events" }
  ]
})

const isSelecting = ref(false)

const emptyState = useTemplateRef("emptyState")
watch(
  () => keptEvents.value.length,
  (count, before) => {
    if (before && !count) setTimeout(() => emptyState.value?.focus())
  },
  { flush: "post" }
)

const toFixCount = computed(() => orphanedEvents.value.length + brokenEvents.value.length)
</script>

<template>
  <div v-if="isLoading" class="h-full w-full grid place-items-center">
    <Head>
      <Title>{{ t("entity.calendar.events.title") }}</Title>
    </Head>

    <div class="grid gap-2 justify-items-center text-muted-foreground">
      <p>
        {{ t("entity.calendar.isLoading") }}
      </p>
      <PhCircleNotch size="50" class="opacity-33 animate-spin" />
    </div>
  </div>

  <div v-else-if="loaded && !isReadOnly" class="px-4 py-4 max-md:pb-28 md:px-14 md:py-8">
    <Head>
      <Title>{{ t("entity.calendar.events.title") }} · {{ loaded.name }}</Title>
    </Head>

    <div class="max-w-5xl">
      <header class="mb-6">
        <Spacing size="lg">
          <Breadcrumb :items="breadcrumbs" />

          <div class="flex items-center justify-between gap-4">
            <Heading level="h1">{{ t("entity.calendar.events.title") }}</Heading>
            <div :class="{ 'max-md:hidden': isSelecting && keptEvents.length }">
              <CalendarDialogQuickCreateEvent />
            </div>
          </div>
        </Spacing>
      </header>

      <WarningNote
        v-if="toFixCount"
        class="mb-5 xl:items-center [&>div]:flex-1"
        data-testid="events-to-fix"
      >
        <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p>{{ t("entity.calendar.events.toFix", { count: toFixCount }, toFixCount) }}</p>
          <UiButton
            variant="outline"
            size="sm"
            class="border-current text-inherit hover:bg-current/10 active:bg-current/20"
            as-child
          >
            <NuxtLink
              :to="`/my/calendars/${loaded.id}/events/orphans`"
              data-testid="events-see-to-fix"
            >
              {{ t("entity.calendar.events.seeToFix", { count: toFixCount }, toFixCount) }}
            </NuxtLink>
          </UiButton>
        </div>
      </WarningNote>

      <CalendarEventsList v-if="keptEvents.length" @selecting="isSelecting = $event" />
      <div
        v-else
        ref="emptyState"
        tabindex="-1"
        class="grid justify-items-center gap-2 py-12 text-center outline-none"
        data-testid="events-empty"
      >
        <PhCalendarBlank size="60" class="opacity-60" aria-hidden="true" />
        <p>{{ t("entity.calendar.events.empty") }}</p>
      </div>
    </div>

    <LazyCalendarDialogUpdateEvent />
    <LazyCalendarDialogDeleteEvent />
  </div>

  <div v-else class="h-full w-full grid place-items-center">
    <Head>
      <Title>{{ t("entity.calendar.notFound") }}</Title>
    </Head>

    <div class="grid justify-items-center opacity-80">
      <PhCalendarX size="75" class="opacity-60" aria-hidden="true" />

      <Heading level="h1">
        {{ t("entity.calendar.notFound") }}
      </Heading>

      <p>
        {{ t("entity.calendar.notFoundDescription") }}
      </p>

      <UiButton variant="default" class="mt-4 gap-2" as-child>
        <RouterLink to="/my">
          <PhArrowBendDoubleUpLeft size="24" />

          {{ t("entity.calendar.backToList") }}
        </RouterLink>
      </UiButton>
    </div>
  </div>
</template>
