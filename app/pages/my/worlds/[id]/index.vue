<script lang="ts" setup>
import type { RealtimeChannel } from "@supabase/supabase-js"
import type { World } from "@@/models/World"
import type { Calendar } from "@@/models/CalendarConfig"
import type { Character } from "@@/models/Characters"
import { textLink } from "@/lib/interactive"
import { PhArrowBendDoubleUpLeft, PhPencil } from "@phosphor-icons/vue"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const supabase = useSupabaseClient()
const route = useRoute()
const id = route.params.id

const user = useSupabaseUser()
const { t } = useI18n()
const { toast } = useToast()
const { tellIfBanned } = useAccountBan()

// Redirect user back home when they log out on the page
watch(user, (n) => {
  if (!n) {
    navigateTo("/")
  }
})

definePageMeta({
  middleware: ["auth-guard"],
  publicFooter: true,
  layout: "sidebar"
})

// useFetch forwards the user's cookies during SSR: a bare $fetch would query as a visitor,
// and the GM's draft worlds would come back empty
const {
  data: world,
  status,
  refresh
} = await useFetch<{ data: World | null }>("/api/worlds/query", {
  key: `user-world-${id}`,
  query: { id }
})
const worldGmId = computed(() => world.value?.data?.gmId)

const {
  data: calendars,
  status: calendarStatus,
  refresh: refreshCalendars
} = useLazyFetch<{ data: Calendar[] }>("/api/calendars/query", {
  key: `world-calendars-${id}`,
  query: { worldId: id }
})
const calendarNb = computed(() => calendars.value?.data?.length)

const LATEST_CHARACTERS = 5
const CHARACTERS_ON_PHONE = 3
const {
  data: characters,
  status: characterStatus,
  error: characterError
} = useLazyFetch<{ data: Character[]; count: number }>("/api/characters/query", {
  key: `world-latest-characters-${id}`,
  query: { worldId: id, latest: LATEST_CHARACTERS }
})

const hiddenModeration = computed(() => {
  const data = world.value?.data
  if (!data?.moderation?.hiddenAt || user.value?.sub !== data.gmId) return null
  return data.moderation
})

function setReviewRequested(reviewRequestedAt: string) {
  const data = world.value?.data
  if (!data) return
  world.value = { data: { ...data, moderation: { ...data.moderation, reviewRequestedAt } } }
}

const sortedCalendars = computed(() => mainFirst(calendars.value?.data ?? []))
const hasChoice = computed(() => sortedCalendars.value.length > 1)
const isOwner = computed(() => Boolean(user.value) && user.value?.sub === worldGmId.value)

const band = computed(() => {
  const data = world.value?.data
  return data && !data.bannerPath ? (data.scene ?? "pines") : undefined
})

const contentStates = ["published", "draft", "archived"]
const meta = computed(() => {
  const state = world.value?.data?.state
  const list = calendars.value?.data
  const count = list?.reduce((sum, { eventNb }) => sum + (eventNb?.[0]?.count ?? 0), 0) ?? 0
  return [
    state && contentStates.includes(state) ? t(`ui.contentState.${state}`) : "",
    list ? t(count > 1 ? "entity.calendar.hasXEvents" : "entity.calendar.hasXEvent", { count }) : ""
  ]
    .filter(Boolean)
    .join(", ")
})

/**
 * === Subscriptions ===
 */
let calendarChannel: RealtimeChannel
let worldChannel: RealtimeChannel

// Register channels
onMounted(() => {
  worldChannel = supabase
    .channel("realtime-world-channel")
    .on("postgres_changes", { event: "*", schema: "public", table: "worlds" }, async () =>
      Promise.all([refresh(), refreshCalendars()])
    )
    .subscribe()
  calendarChannel = supabase
    .channel("realtime-calendar-channel")
    .on("postgres_changes", { event: "*", schema: "public", table: "calendars" }, async () =>
      refreshCalendars()
    )
    .subscribe()
})

// Unsubscribe from realtime
onUnmounted(() => {
  supabase.removeChannel(calendarChannel)
  supabase.removeChannel(worldChannel)
})

const markedCalendar = ref<Calendar | null>(null)
const isEditWorldModalOpen = ref<boolean>(false)

/** A new calendar starts in the template chooser; a blank one goes on in the creation form */
const isTemplateModalOpen = ref<boolean>(false)
const isCreateCalendarModalOpen = ref<boolean>(false)
const isUpdateCalendarModalOpen = ref<boolean>(false)
const isDeleteCalendarModalOpen = ref<boolean>(false)

function deployTemplateDialog() {
  isTemplateModalOpen.value = true
}
function hideTemplateDialog() {
  isTemplateModalOpen.value = false
}
function deployBlankCreateDialog() {
  isTemplateModalOpen.value = false
  isCreateCalendarModalOpen.value = true
}
function hideCreateDialog() {
  isCreateCalendarModalOpen.value = false
}

let lastUpdateRequest = 0
async function deployUpdateDialog(calendar: Calendar) {
  const request = ++lastUpdateRequest
  const { data, error } = await tryCatch(
    $fetch<{ data: Calendar | null }>("/api/calendars/query", {
      query: { id: calendar.id, full: true }
    })
  )
  if (request !== lastUpdateRequest) return
  if (error || !data?.data) {
    toast({
      title: t("entity.calendar.updateDialog.loadError"),
      variant: "destructive",
      duration: ToastLifetime.MEDIUM
    })
    return
  }

  markedCalendar.value = data.data
  isUpdateCalendarModalOpen.value = true
}
function hideUpdateDialog() {
  isUpdateCalendarModalOpen.value = false
}
async function handleCalendarSaved() {
  await refreshCalendars()
  hideUpdateDialog()
}

async function makeMain(calendar: Calendar) {
  const { error } = await tryCatch(
    $fetch(`/api/worlds/${id}/main-calendar`, {
      method: "PATCH",
      body: { calendarId: calendar.id }
    })
  )
  if (error) {
    if (tellIfBanned(error)) return
    toast({
      title: t("entity.calendar.main.error"),
      variant: "destructive",
      duration: ToastLifetime.MEDIUM
    })
    return
  }

  await refreshCalendars()
  toast({
    title: t("entity.calendar.main.done", { calendar: calendar.name }),
    variant: "success",
    duration: ToastLifetime.SHORT
  })

  await nextTick()
  if (document.activeElement === document.body) {
    document
      .getElementById(`calendar-${calendar.id}`)
      ?.querySelector<HTMLElement>('[aria-haspopup="menu"]')
      ?.focus()
  }
}

const replacement = computed(() =>
  markedCalendar.value
    ? nextMainCalendar(sortedCalendars.value, markedCalendar.value)?.name
    : undefined
)
function deployDeleteCalendarModal(calendar: Calendar) {
  lastUpdateRequest++
  isDeleteCalendarModalOpen.value = true
  markedCalendar.value = calendar
}
function hideDeleteCalendarModal() {
  isDeleteCalendarModalOpen.value = false
  markedCalendar.value = null
}

function deployEditModal() {
  isEditWorldModalOpen.value = true
}
function hideEditModal() {
  isEditWorldModalOpen.value = false
}
async function handleWorldSaved() {
  await Promise.all([refresh(), refreshCalendars()])
  hideEditModal()
}
</script>

<template>
  <div class="px-4 py-4 md:px-14 md:py-8">
    <template v-if="status === 'pending'">
      <Head>
        <Title>{{ $t("entity.world.namePlural") }}</Title>
      </Head>

      <header class="mb-8">
        <Spacing size="lg">
          <Breadcrumb :items="[]" />

          <div class="lg:w-1/2">
            <div class="flex items-center gap-2 mb-2">
              <div class="flex items-center gap-3">
                <UiSkeleton class="h-10 w-32 max-md:max-w-full" />
              </div>

              <UiButton
                size="icon-xs"
                class="rounded-full"
                :aria-label="$t('entity.world.editSingle')"
                disabled
              >
                <PhPencil size="16" weight="fill" />
              </UiButton>
            </div>

            <div class="grid gap-1">
              <UiSkeleton class="h-6 w-full max-md:max-w-full" />
              <UiSkeleton class="h-6 w-8/12 max-md:max-w-full" />
              <UiSkeleton class="h-6 w-7/12 max-md:max-w-full" />
            </div>
          </div>
        </Spacing>
      </header>
    </template>
    <template v-else-if="status === 'error' || (status === 'success' && !world?.data)">
      <Head>
        <Title>{{ $t("entity.world.notFound") }}</Title>
      </Head>

      <ScenePattern class="min-h-96 rounded-xl">
        <div class="grid justify-items-start gap-4" data-testid="world-not-found">
          <Heading level="h1">
            {{ $t("entity.world.notFound") }}
          </Heading>

          <p>
            {{ $t("entity.world.notFoundDescription") }}
          </p>

          <UiButton variant="default" class="gap-2" as-child>
            <RouterLink to="/my">
              <PhArrowBendDoubleUpLeft size="24" />

              {{ $t("entity.world.backToList") }}
            </RouterLink>
          </UiButton>
        </div>
      </ScenePattern>
    </template>
    <template v-else-if="world?.data && status === 'success'">
      <Head>
        <Title>{{ world.data.name }}</Title>
      </Head>

      <!-- Full width, against the page's padding; the header then sits on its faded bottom -->
      <WorldBanner
        v-if="world.data.bannerPath"
        :path="world.data.bannerPath"
        variant="page"
        class="-mt-8 -mx-5 md:-mx-14"
      />

      <header class="mb-8" :class="{ 'relative -mt-16': world.data.bannerPath }">
        <Spacing size="lg">
          <Breadcrumb :items="[{ label: world.data.name }]" />

          <SceneBand v-if="band" :drawing="band">
            <WorldTitle :name="world.data.name" @on-edit="deployEditModal" />
            <p class="text-muted-foreground" data-testid="world-meta">{{ meta }}</p>
          </SceneBand>

          <div class="lg:max-w-2xl">
            <WorldTitle
              v-if="!band"
              class="mb-2"
              :name="world.data.name"
              @on-edit="deployEditModal"
            />

            <RichText class="content max-sm:text-sm" :html="world.data.description" />
          </div>

          <ModerationNotice
            v-if="hiddenModeration && world.data.id"
            target="world"
            :target-id="world.data.id"
            :moderation="hiddenModeration"
            :calendar-nb="calendarNb"
            class="max-w-3xl"
            @requested="setReviewRequested"
          />
        </Spacing>
      </header>
    </template>

    <template v-if="world?.data">
      <LazyWorldDialogEdit
        :world="world.data"
        :modal-state="isEditWorldModalOpen"
        @on-saved="handleWorldSaved"
        @on-close="hideEditModal"
      />
      <LazyCalendarDialogChooseTemplate
        :world="world.data"
        :modal-state="isTemplateModalOpen"
        @on-close="hideTemplateDialog"
        @on-blank="deployBlankCreateDialog"
      />
      <LazyCalendarDialogCreate
        :world="world.data"
        :modal-state="isCreateCalendarModalOpen"
        @on-close="hideCreateDialog"
      />
      <LazyCalendarDialogUpdate
        :world="world.data"
        :calendar="markedCalendar"
        :modal-state="isUpdateCalendarModalOpen"
        @on-saved="handleCalendarSaved"
        @on-close="hideUpdateDialog"
      />
      <LazyCalendarDialogDelete
        :calendar="markedCalendar"
        :modal-state="isDeleteCalendarModalOpen"
        :replacement="replacement"
        @on-close="hideDeleteCalendarModal"
      />
    </template>

    <section v-if="status === 'pending' || world?.data">
      <Spacing size="lg">
        <div class="grid gap-1">
          <Heading level="h2">
            {{ $t("entity.calendar.namePlural") }}
          </Heading>
          <p
            v-if="isOwner && hasChoice"
            class="text-sm text-muted-foreground"
            data-testid="main-calendar-hint"
          >
            {{ $t("entity.calendar.main.hint") }}
          </p>
        </div>

        <!-- Only before the first load: a refresh (realtime) keeps the cards, and their open menus -->
        <template v-if="calendarStatus === 'pending' && !calendars?.data">
          <ul class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2">
            <li>
              <LazyCardLoading />
            </li>
            <li class="w-64 max-w-full">
              <LazyCardLoading />
            </li>
          </ul>
        </template>

        <template v-else-if="!calendars?.data && calendarStatus === 'error'">
          <div class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
            <LazyCardError>
              <template #title>
                {{ $t("error.default.title") }}
              </template>
              <template #content>
                {{ $t("entity.calendar.error.cannotFindAny") }}
              </template>
            </LazyCardError>
          </div>
        </template>

        <template v-else-if="calendars?.data && calendarStatus !== 'error' && worldGmId">
          <ul class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2">
            <li
              v-for="calendar in sortedCalendars"
              :id="`calendar-${calendar.id}`"
              :key="calendar.id"
            >
              <LazyCalendarPreviewCard
                :calendar="calendar"
                :gm-id="worldGmId"
                show-actions
                :is-main="hasChoice && calendar.isMain"
                :can-be-main="hasChoice && !calendar.isMain"
                @on-edit="() => deployUpdateDialog(calendar)"
                @on-make-main="() => makeMain(calendar)"
                @on-delete="() => deployDeleteCalendarModal(calendar)"
              />
            </li>

            <li class="xl:w-fit">
              <LazyCardAdd
                :label="
                  sortedCalendars.length > 0
                    ? $t('entity.calendar.addSingle')
                    : $t('entity.calendar.addSingleFirst')
                "
                @on-click="deployTemplateDialog"
              />
            </li>
          </ul>
        </template>
      </Spacing>
    </section>

    <section v-if="isOwner && world?.data" class="mt-10" data-testid="world-characters">
      <Spacing size="lg">
        <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <Heading level="h2">{{ $t("entity.character.namePlural") }}</Heading>
          <NuxtLink
            v-if="characters && characters.count > CHARACTERS_ON_PHONE"
            :to="`/my/worlds/${id}/characters`"
            :class="[textLink, 'text-sm']"
            data-testid="characters-all"
          >
            {{ $t("entity.character.list.seeAll", { count: characters.count }) }}
          </NuxtLink>
        </div>

        <ul class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2">
          <li v-if="characterStatus === 'pending' && !characters">
            <LazyCardLoading />
          </li>
          <li v-else-if="characterError">
            <LazyCardError>
              <template #title>{{ $t("error.default.title") }}</template>
              <template #content>{{ $t("entity.character.list.error") }}</template>
            </LazyCardError>
          </li>
          <li
            v-for="(character, index) in characters?.data"
            :key="character.id"
            :class="{ 'max-lg:hidden': index >= CHARACTERS_ON_PHONE }"
          >
            <CharacterPreviewCard :character :gm-id="worldGmId" />
          </li>
          <li v-if="calendars?.data">
            <CharacterNew v-slot="{ open }" :world="world.data" :calendars="calendars.data">
              <CardAdd
                :label="$t('entity.character.new')"
                data-testid="character-new"
                @on-click="open"
              />
            </CharacterNew>
          </li>
        </ul>
      </Spacing>
    </section>
  </div>
</template>
