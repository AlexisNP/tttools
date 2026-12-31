<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import {
  PhDownloadSimple,
  PhEye,
  PhEyeClosed,
  PhLink,
  PhPencilSimple,
  PhTrash
} from "@phosphor-icons/vue"
import type { Calendar } from "@@/models/CalendarConfig"
import { isPrivateCharacter, type Character, type CharacterSection } from "@@/models/Characters"
import type { ContentTarget } from "@@/models/Moderation"
import type { Relationship } from "@@/models/Relationships"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

definePageMeta({
  middleware: ["auth-guard"],
  publicFooter: true,
  layout: "sidebar"
})

const route = useRoute()
const id = route.params.id
const user = useSupabaseUser()
const { t } = useI18n()
const { toast } = useToast()
const { origin } = useRequestURL()
const { setDatesCalendar } = useCalendar()

const {
  data: loaded,
  error,
  refresh
} = await useFetch<{ data: Character | null }>("/api/characters/query", {
  key: `my-character-${id}`,
  query: { id }
})
throwLoadError(error.value, "Character not loaded")

const character = computed(() => {
  const data = loaded.value?.data
  return data && data.world?.gmId === user.value?.sub ? data : null
})

const { data: calendars, error: calendarsError } = await useFetch<{ data: Calendar[] }>(
  "/api/calendars/query",
  {
    key: `character-calendars-${id}`,
    query: { worldId: character.value?.worldId },
    immediate: !!character.value
  }
)
throwLoadError(calendarsError.value, "Calendars not loaded")

const worldCalendars = computed(() => calendars.value?.data ?? [])

function showCalendar() {
  const calendar = worldCalendars.value.find((other) => other.id === character.value?.calendarId)
  if (calendar) setDatesCalendar(calendar)
}
showCalendar()

const sections = computed({
  get: () => character.value?.sections ?? [],
  set: (value: CharacterSection[]) => {
    if (character.value) loaded.value = { data: { ...character.value, sections: value } }
  }
})

const relationships = computed({
  get: () => character.value?.relationships ?? [],
  set: (value: Relationship[]) => {
    if (character.value) loaded.value = { data: { ...character.value, relationships: value } }
  }
})

const isPrivate = computed(() => !!character.value && isPrivateCharacter(character.value))
const status = computed(() => {
  if (character.value?.hidden) return t("entity.character.private")
  if (isPrivate.value) return t("entity.character.privateByCategory")
  return character.value?.world?.state === "published"
    ? t("entity.character.public")
    : t("entity.character.publicLater", { world: character.value?.world?.name })
})

const notices = computed(() => {
  const { id: targetId, moderation, worldId, world } = character.value ?? {}
  return [
    { target: "world" as const, targetId: worldId, moderation: world?.moderation },
    { target: "character" as const, targetId, moderation }
  ].flatMap((notice) =>
    notice.targetId && notice.moderation?.hiddenAt
      ? [{ ...notice, targetId: notice.targetId, moderation: notice.moderation }]
      : []
  )
})
const isShared = computed(
  () => !isPrivate.value && character.value?.world?.state === "published" && !notices.value.length
)

function setReviewRequested(target: ContentTarget, reviewRequestedAt: string) {
  const current = character.value
  if (!current) return
  const requested = <T extends Pick<Character, "moderation">>(content: T): T => ({
    ...content,
    moderation: { ...content.moderation, reviewRequestedAt }
  })
  loaded.value = {
    data:
      target === "character"
        ? requested(current)
        : { ...current, world: current.world && requested(current.world) }
  }
}

const hasUnsaved = ref(false)
const leaveTo = ref<string | null>(null)
const isLeaving = computed(() => leaveTo.value !== null)
const hasOpenedLeave = useOpenedOnce(isLeaving)
let canLeave = false

onBeforeRouteLeave((to) => {
  if (canLeave || !hasUnsaved.value) return true
  leaveTo.value = to.fullPath
  return false
})
useEventListener("beforeunload", (event) => {
  if (hasUnsaved.value) event.preventDefault()
})
async function leave(to: string) {
  canLeave = true
  leaveTo.value = null
  await navigateTo(to)
}
useLeaveOnSignOut(() => leave("/"))

const editButton = useTemplateRef<ComponentPublicInstance>("editButton")
const isEditing = ref(false)
const hasOpenedEdit = useOpenedOnce(isEditing)
let opener: Element | null = null

function edit() {
  opener = document.activeElement
  isEditing.value = true
}
onMounted(async () => {
  if (!character.value || route.query.edit === undefined) return
  isEditing.value = true
  await navigateTo({ query: {} }, { replace: true })
})
function closeEdit() {
  isEditing.value = false
  showCalendar()
}
async function handleSaved() {
  await refresh()
  closeEdit()
}
function handleEditClosed(event: Event) {
  if (opener?.isConnected) return
  event.preventDefault()
  ;(editButton.value?.$el as HTMLElement | undefined)?.focus()
}

const isExporting = ref(false)
const hasOpenedExport = useOpenedOnce(isExporting)

const isDeleting = ref(false)
const hasOpenedDelete = useOpenedOnce(isDeleting)
const deleteButton = useTemplateRef<ComponentPublicInstance>("deleteButton")
async function handleDeleted() {
  if (!character.value) return
  const { name, worldId: world } = character.value
  isDeleting.value = false
  toast({
    title: t("entity.character.deleted", { name }),
    variant: "success",
    duration: ToastLifetime.SHORT
  })
  await leave(`/my/worlds/${world}`)
}

async function copyLink() {
  const url = `${origin}${characterPath(character.value?.shortId ?? "")}`
  const { error } = await tryCatch((async () => navigator.clipboard.writeText(url))())
  toast({
    title: t(`entity.character.${error ? "copyError" : "linkCopied"}`),
    variant: error ? "destructive" : "default",
    duration: ToastLifetime.SHORT
  })
}
</script>

<template>
  <div class="px-4 py-4 md:px-14 md:py-8">
    <template v-if="character">
      <Head>
        <Title>{{ character.name }}</Title>
      </Head>

      <Breadcrumb
        class="mb-5 md:mb-7"
        :items="[
          { label: character.world?.name, to: `/my/worlds/${character.worldId}` },
          { translateKey: 'characters', to: `/my/worlds/${character.worldId}/characters` },
          { label: character.name }
        ]"
      />

      <div v-if="notices.length" class="mb-6 grid max-w-3xl gap-3">
        <ModerationNotice
          v-for="notice in notices"
          :key="notice.target"
          v-bind="notice"
          @requested="(at) => setReviewRequested(notice.target, at)"
        />
      </div>

      <CharacterProfile
        v-model:sections="sections"
        v-model:relationships="relationships"
        v-model:unsaved="hasUnsaved"
        :character
        @add-portrait="edit"
      >
        <template #header>
          <p
            v-if="isPrivate || !notices.length"
            class="flex items-center gap-1.5 text-sm text-muted-foreground"
            data-testid="character-status"
          >
            <PhEyeClosed v-if="isPrivate" size="16" class="shrink-0" />
            <PhEye v-else size="16" class="shrink-0" />
            {{ status }}
          </p>
          <div class="mt-2 flex flex-wrap gap-2">
            <UiButton
              ref="editButton"
              type="button"
              size="sm"
              class="gap-1.5"
              data-testid="character-edit"
              @click="edit"
            >
              <PhPencilSimple size="16" />
              <span class="max-sm:hidden">{{ $t("entity.character.edit") }}</span>
              <span class="sm:hidden">{{ $t("ui.action.edit") }}</span>
            </UiButton>
            <UiButton
              v-if="isShared"
              type="button"
              size="sm"
              variant="outline"
              class="gap-1.5"
              data-testid="character-copy-link"
              @click="copyLink"
            >
              <PhLink size="16" />
              {{ $t("entity.character.copyLink") }}
            </UiButton>
            <UiButton
              type="button"
              size="sm"
              variant="outline"
              class="gap-1.5"
              :disabled="hasUnsaved"
              data-testid="character-export"
              @click="isExporting = true"
            >
              <PhDownloadSimple size="16" />
              <span class="max-sm:sr-only">{{ $t("entity.character.files.export") }}</span>
            </UiButton>
            <UiButton
              ref="deleteButton"
              type="button"
              size="icon-sm"
              variant="destructive"
              :aria-label="$t('entity.character.delete')"
              :title="$t('entity.character.delete')"
              data-testid="character-delete"
              @click="isDeleting = true"
            >
              <PhTrash size="16" />
            </UiButton>
          </div>
        </template>
      </CharacterProfile>

      <LazyCharacterDialogDetails
        v-if="character.world && hasOpenedEdit"
        :open="isEditing"
        :character
        :world="character.world"
        :calendars="worldCalendars"
        @saved="handleSaved"
        @close="closeEdit"
        @closed="handleEditClosed"
      />
      <LazyCharacterDialogExport
        v-if="character.world && hasOpenedExport"
        :open="isExporting"
        :characters="[character]"
        :world="character.world"
        @close="isExporting = false"
      />
      <LazyCharacterDialogDelete
        v-if="hasOpenedDelete"
        :open="isDeleting"
        :title="$t('entity.character.delete')"
        :text="$t('entity.character.deleteText', { name: character.name })"
        :url="`/api/characters/${character.id}`"
        @deleted="handleDeleted"
        @close="isDeleting = false"
        @closed="(deleteButton?.$el as HTMLElement | undefined)?.focus()"
      />
      <LazyCharacterDialogLeave
        v-if="hasOpenedLeave"
        :open="isLeaving"
        @stay="leaveTo = null"
        @leave="leaveTo && leave(leaveTo)"
      />
    </template>

    <template v-else>
      <Head>
        <Title>{{ $t("entity.character.notFound") }}</Title>
      </Head>
      <NotFound
        :title="$t('entity.character.notFound')"
        :text="$t('entity.character.notFoundText')"
        to="/my"
        data-testid="character-not-found"
      />
    </template>
  </div>
</template>
