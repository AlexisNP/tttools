<script lang="ts" setup>
import { textLink } from "@/lib/interactive"
import type { RelationshipTarget } from "@@/models/Relationships"
import {
  sortTargets,
  TARGET_KINDS,
  targetKind,
  type TargetKind
} from "~/utils/character/relationshipForm"
import { itemKey } from "~/utils/character/relationshipMap"

const {
  targets,
  worldId,
  excluded = new Set<string>(),
  hasFailed = false,
  startKind = "characters",
  chosen
} = defineProps<{
  id: string
  testId: string
  label: string
  targets?: RelationshipTarget[]
  worldId?: number
  excluded?: Set<string>
  hasFailed?: boolean
  startKind?: TargetKind
  chosen?: Set<string>
  isFull?: boolean
}>()

const emit = defineEmits<{ choose: [target: RelationshipTarget]; retry: [] }>()

const { t } = useI18n()

function listed(kind: TargetKind) {
  return targets?.filter((target) => targetKind(target) === kind && !excluded.has(itemKey(target)))
}
const characters = computed(() => listed("characters"))
const listedEvents = computed(() => sortTargets(listed("events") ?? []))

const characterSearch = useTargetSearch(() => characters.value)
const listedEventSearch = useTargetSearch(() => listedEvents.value)
const worldEventSearch = useEventSearch(() => worldId)
const worldEvents = computed(() =>
  worldEventSearch.events.value?.filter((target) => !excluded.has(itemKey(target)))
)

const lists = reactive({
  characters: {
    ...characterSearch,
    hasFailed: computed(() => hasFailed),
    isLoading: false,
    hasCalendarNames: false,
    errorText: computed(() => t("entity.character.relationship.form.loadError")),
    retry: () => emit("retry")
  },
  events: {
    ...(worldId ? { ...worldEventSearch, rows: worldEvents } : listedEventSearch),
    hasFailed: worldId ? worldEventSearch.hasFailed : false,
    isLoading: worldId ? worldEventSearch.isLoading : false,
    hasCalendarNames: worldId
      ? worldEventSearch.hasSeveralCalendars
      : computed(() => new Set(listedEvents.value.map(({ event }) => event?.calendar.id)).size > 1),
    errorText: computed(() => t("entity.character.relationship.form.eventsLoadError")),
    retry: worldEventSearch.retry
  }
})

const kinds = computed(() => {
  if (worldId) return TARGET_KINDS
  const filled = TARGET_KINDS.filter((kind) => listed(kind)?.length)
  return filled.length ? filled : TARGET_KINDS.slice(0, 1)
})
const activeKind = ref(startKind)
const shownKind = computed(() =>
  kinds.value.includes(activeKind.value) ? activeKind.value : kinds.value[0]!
)

watch(
  shownKind,
  (kind) => {
    if (worldId && kind === "events") void worldEventSearch.load()
  },
  { immediate: true }
)
watch(
  () =>
    worldEvents.value?.length === 0 &&
    worldEventSearch.hasMore.value &&
    !worldEventSearch.isLoading.value &&
    !worldEventSearch.hasFailed.value,
  (isNextNeeded) => {
    if (isNextNeeded) void worldEventSearch.loadMore()
  }
)

const emptyText = computed(() => {
  if (!worldId || lists[shownKind.value].query.trim()) return "none"
  if (shownKind.value === "characters") {
    return chosen && !characters.value?.length ? "charactersOnMap" : "none"
  }
  return worldEventSearch.events.value?.length ? "eventsOnMap" : "noEvents"
})

const [DefineList, List] = createReusableTemplate<{ kind: TargetKind }>()
</script>

<template>
  <div class="grid grid-cols-1 gap-2">
    <DefineList v-slot="{ kind }">
      <CharacterTargetList
        :id
        v-model:query="lists[kind].query"
        :test-id
        :label
        :rows="lists[kind].rows"
        :has-more="lists[kind].hasMore"
        :is-loading="lists[kind].isLoading"
        :has-failed="lists[kind].hasFailed"
        :has-calendar-names="lists[kind].hasCalendarNames"
        :error-text="lists[kind].errorText"
        :chosen
        :is-full
        @choose="(target) => emit('choose', target)"
        @retry="lists[kind].retry()"
        @more="lists[kind].loadMore()"
      >
        <template #none>
          <i18n-t
            v-if="emptyText === 'noEvents'"
            keypath="entity.character.relationship.form.noEvents"
            scope="global"
          >
            <template #calendars>
              <NuxtLink :to="`/my/worlds/${worldId}`" :class="textLink">{{
                $t("entity.character.relationship.form.itsCalendars")
              }}</NuxtLink>
            </template>
          </i18n-t>
          <template v-else-if="emptyText === 'none'">{{
            $t("entity.character.relationship.form.none")
          }}</template>
          <template v-else>{{ $t(`entity.map.${emptyText}`) }}</template>
        </template>
      </CharacterTargetList>
    </DefineList>

    <UiTabs v-if="kinds.length > 1" v-model="activeKind">
      <UiTabsList class="grid w-full grid-cols-2" :aria-label="label">
        <UiTabsTrigger
          v-for="kind in kinds"
          :key="kind"
          :value="kind"
          :data-testid="`${testId}-tab-${kind}`"
        >
          {{
            $t(
              kind === "events" ? "entity.calendar.event.namePlural" : "entity.character.namePlural"
            )
          }}
        </UiTabsTrigger>
      </UiTabsList>
      <UiTabsContent v-for="kind in kinds" :key="kind" :value="kind">
        <List :kind />
      </UiTabsContent>
    </UiTabs>
    <List v-else :kind="shownKind" />
  </div>
</template>
