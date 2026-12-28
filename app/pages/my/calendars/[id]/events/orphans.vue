<script lang="ts" setup>
import {
  PhArrowBendDoubleUpLeft,
  PhCalendarCheck,
  PhCalendarX,
  PhCircleNotch
} from "@phosphor-icons/vue"
import { useMounted } from "@vueuse/core"
import type { BreadcrumbItem } from "~/components/global/Breadcrumb.vue"

// The regular sidebar: the calendar's date tools have nothing to work on here
definePageMeta({
  middleware: ["auth-guard"],
  layout: "sidebar"
})

const { t } = useI18n()
const route = useRoute()
const { calendar, status } = await useMyCalendar(String(route.params.id))
const { orphanedEvents, brokenEvents, isReadOnly, activeCalendar } = storeToRefs(useCalendar())

/** The page's calendar, once the store holds it: it may still hold the last one for a moment */
const loaded = computed(() => {
  const data = calendar.value?.data
  return data && activeCalendar.value?.id === data.id ? data : null
})

const isMounted = useMounted()
/** Only before the first load: a reload keeps the list where it is */
const isLoading = computed(
  () => !isMounted.value || (status.value === "pending" && !calendar.value?.data)
)

const breadcrumbs = computed<BreadcrumbItem[]>(() => {
  const data = loaded.value
  if (!data) return []
  return [
    ...(data.world ? [{ label: data.world.name, to: `/my/worlds/${data.world.id}` }] : []),
    { label: data.name, to: `/my/calendars/${data.id}` },
    { translateKey: "events", to: `/my/calendars/${data.id}/events` },
    { translateKey: "orphans" }
  ]
})

type OrphansTab = "orphaned" | "broken"
const activeTab = ref<OrphansTab>("orphaned")

const isEmpty = computed(() => !orphanedEvents.value.length && !brokenEvents.value.length)
</script>

<template>
  <div v-if="isLoading" class="h-full w-full grid place-items-center">
    <Head>
      <Title>{{ t("entity.calendar.orphans.title") }}</Title>
    </Head>

    <div class="grid gap-2 justify-items-center text-muted-foreground">
      <p>
        {{ t("entity.calendar.isLoading") }}
      </p>
      <PhCircleNotch size="50" class="opacity-33 animate-spin" />
    </div>
  </div>

  <div v-else-if="loaded && !isReadOnly" class="px-4 py-4 md:px-14 md:py-8">
    <Head>
      <Title>{{ t("entity.calendar.orphans.title") }} · {{ loaded.name }}</Title>
    </Head>

    <header class="mb-8">
      <Spacing size="lg">
        <Breadcrumb :items="breadcrumbs" />

        <Heading level="h1">{{ t("entity.calendar.orphans.title") }}</Heading>
      </Spacing>
    </header>

    <div
      v-if="isEmpty"
      class="grid justify-items-center gap-2 py-12 text-center"
      data-testid="orphans-empty"
    >
      <PhCalendarCheck size="60" class="opacity-60" aria-hidden="true" />
      <p>{{ t("entity.calendar.orphans.empty") }}</p>
      <UiButton variant="default" class="mt-4 gap-2" as-child data-testid="orphans-back">
        <NuxtLink :to="`/my/calendars/${loaded.id}`">
          <PhArrowBendDoubleUpLeft size="20" aria-hidden="true" />
          {{ t("entity.calendar.orphans.back") }}
        </NuxtLink>
      </UiButton>
    </div>

    <UiTabs v-else v-model="activeTab" class="lg:max-w-4xl">
      <UiTabsList class="grid w-full h-auto grid-cols-2 gap-1">
        <UiTabsTrigger
          value="orphaned"
          class="h-full whitespace-normal px-1.5 leading-tight"
          data-testid="orphans-tab-orphaned"
        >
          {{ t("entity.calendar.orphans.tabs.orphaned", { count: orphanedEvents.length }) }}
        </UiTabsTrigger>
        <UiTabsTrigger
          value="broken"
          class="h-full whitespace-normal px-1.5 leading-tight"
          data-testid="orphans-tab-broken"
        >
          {{ t("entity.calendar.orphans.tabs.broken", { count: brokenEvents.length }) }}
        </UiTabsTrigger>
      </UiTabsList>

      <UiTabsContent value="orphaned" class="mt-4 grid gap-4">
        <template v-if="orphanedEvents.length">
          <p class="text-sm text-muted-foreground">
            {{
              t(
                "entity.calendar.orphans.intro",
                { count: orphanedEvents.length },
                orphanedEvents.length
              )
            }}
          </p>
          <!-- The left padding leaves room for the cards' left bar -->
          <ul class="grid gap-3 md:gap-4 pl-2" data-testid="orphans-list">
            <li v-for="event in orphanedEvents" :key="event.id">
              <CalendarOrphansEventCard :event kind="orphaned" />
            </li>
          </ul>
        </template>
        <p v-else class="text-sm text-muted-foreground">
          {{ t("entity.calendar.orphans.emptyOrphans") }}
        </p>
      </UiTabsContent>

      <UiTabsContent value="broken" class="mt-4 grid gap-4">
        <template v-if="brokenEvents.length">
          <p class="text-sm text-muted-foreground">
            {{
              t(
                "entity.calendar.orphans.brokenIntro",
                { count: brokenEvents.length },
                brokenEvents.length
              )
            }}
          </p>
          <ul class="grid gap-3 md:gap-4 pl-2" data-testid="broken-list">
            <li v-for="event in brokenEvents" :key="event.id">
              <CalendarOrphansEventCard :event kind="broken" />
            </li>
          </ul>
        </template>
        <p v-else class="text-sm text-muted-foreground">
          {{ t("entity.calendar.orphans.emptyBroken") }}
        </p>
      </UiTabsContent>
    </UiTabs>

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
