<script lang="ts" setup>
import { PhArrowBendDoubleUpLeft, PhCalendarX, PhCircleNotch } from "@phosphor-icons/vue"
import type { Calendar } from "@@/models/CalendarConfig"
import { WORLD_BANNER_BUCKET } from "@@/models/World"

// The sidebar shows the calendar's date tools; the route's id is its public id
definePageMeta({
  calendarSidebar: "shortId",
  layout: "sidebar"
})

const route = useRoute()
const shortId = route.params.id

const { t } = useI18n()
const { siteUrl } = useRuntimeConfig().public
const user = useSupabaseUser()

const {
  data: calendar,
  status: calendarStatus,
  error,
  refresh: calRefresh
} = await useLazyFetch<{ data: Calendar }>("/api/calendars/query", {
  key: "active-calendar",
  query: {
    shortId,
    full: true
  }
})
if (import.meta.server) throwLoadError(error.value, "Calendar not loaded")
watch(error, (failure) => throwLoadError(failure, "Calendar not loaded"))

const listedCalendar = computed(() => (calendar.value?.data?.listed ? calendar.value.data : null))
useIndexable(() => (listedCalendar.value ? calendarPath(listedCalendar.value.shortId) : null))
useStructuredData(() =>
  listedCalendar.value
    ? calendarNodes(listedCalendar.value, t("pages.explore.menuLabel"), siteUrl)
    : []
)

const isLoading = computed(() => calendarStatus.value === "pending")

watch(
  () => user.value?.sub,
  () => calRefresh()
)

const { setActiveCalendar, getFormattedDateTitle, urlSelectedDate, selectLinkedDay } = useCalendar()
onMounted(selectLinkedDay)
const { selectedDate } = storeToRefs(useCalendar())
watch(
  isLoading,
  (n) => {
    if (!n && calendar.value?.data) {
      setActiveCalendar(calendar.value?.data)
    }
  },
  { immediate: true }
)

if (import.meta.server) {
  const banners = useSupabaseClient().storage.from(WORLD_BANNER_BUCKET)
  const shared = computed(() => calendar.value?.data ?? undefined)
  const bannerPath = computed(() => shared.value?.world?.bannerPath)
  const hasLandscape = computed(() => shared.value && !bannerPath.value)
  useSeoMeta({
    ogTitle: () => shared.value?.name,
    ogDescription: () =>
      shared.value &&
      previewText(getFormattedDateTitle(selectedDate.value, true), shared.value.world?.authorName),
    ogUrl: () =>
      shared.value &&
      siteHref(previewPath(calendarPath(shared.value.shortId), urlSelectedDate()), siteUrl),
    ogImage: () => {
      if (bannerPath.value) return banners.getPublicUrl(bannerPath.value).data.publicUrl
      return shared.value && siteHref(landscapePath(shared.value.world?.scene), siteUrl)
    },
    ogImageWidth: () => (hasLandscape.value ? 1200 : undefined),
    ogImageHeight: () => (hasLandscape.value ? 630 : undefined),
    ogImageAlt: () => (bannerPath.value ? shared.value?.world?.name : undefined)
  })
}
</script>

<template>
  <div v-if="isLoading" class="h-full w-full grid place-items-center">
    <Head>
      <Title>{{ $t("entity.calendar.nameSingular") }}</Title>
    </Head>

    <div class="grid gap-2 justify-items-center text-muted-foreground">
      <p>
        {{ $t("entity.calendar.isLoading") }}
      </p>
      <PhCircleNotch size="50" class="opacity-33 animate-spin" />
    </div>
  </div>

  <div v-else-if="calendar?.data" class="h-full w-full pt-8">
    <Head>
      <Title>{{ calendar.data.name }}</Title>
    </Head>

    <Calendar />
  </div>

  <div v-else class="h-full w-full grid place-items-center">
    <Head>
      <Title>{{ $t("entity.calendar.notFound") }}</Title>
    </Head>

    <div class="grid justify-items-center opacity-80">
      <PhCalendarX size="75" class="opacity-60" />

      <Heading level="h1">
        {{ $t("entity.calendar.notFound") }}
      </Heading>

      <p>
        {{ $t("entity.calendar.notFoundDescription") }}
      </p>

      <UiButton variant="default" class="mt-4 gap-2" as-child>
        <RouterLink to="/explore">
          <PhArrowBendDoubleUpLeft size="24" />

          {{ $t("entity.calendar.backToList") }}
        </RouterLink>
      </UiButton>
    </div>
  </div>
</template>
