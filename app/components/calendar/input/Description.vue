<script lang="ts" setup>
import type { CalendarCharacter } from "@@/models/Characters"
import { mentionedIds } from "#shared/utils/mentions"

type MentionEditor = (typeof import("./MentionEditor.vue"))["default"]

const model = defineModel<string>()

const { activeCalendar } = storeToRefs(useCalendar())
const { addMentionedCharacters, findMentioned } = useCalendar()

const id = useId()
const hasLinks = mentionedIds(model.value).length > 0
const canLink = hasLinks || Boolean(activeCalendar.value?.hasCharacters)

const status = ref<"plain" | "loading" | "ready" | "error">(canLink ? "loading" : "plain")
const mentionEditor = shallowRef<MentionEditor>()

async function loadEditor() {
  status.value = "loading"
  const { data, error } = await tryCatch(
    import("./MentionEditor.vue").then((module) => module.default)
  )
  if (error) {
    status.value = hasLinks ? "error" : "plain"
    return
  }
  mentionEditor.value = data
  status.value = "ready"
}
if (canLink) loadEditor()

async function loadCharacters() {
  const { data } = await $fetch<{ data: CalendarCharacter[] }>("/api/characters/query", {
    query: { worldId: activeCalendar.value?.worldId }
  })
  addMentionedCharacters(data)
  return data
}

const nameOf = (shortId: string) => findMentioned(shortId)?.name
</script>

<template>
  <div>
    <span :id="`${id}-label`" hidden>{{ $t("entity.calendar.event.description") }}</span>

    <component
      :is="mentionEditor"
      v-if="mentionEditor"
      v-model="model"
      :load="loadCharacters"
      :name-of="nameOf"
      :labelledby="`${id}-label`"
      :describedby="`${id}-hint`"
      disable-blocks
    />
    <InputEditor
      v-else-if="status === 'plain'"
      v-model="model"
      :labelledby="`${id}-label`"
      :describedby="`${id}-hint`"
      disable-blocks
    />
    <div v-else class="min-h-35.25 max-sm:min-h-43.75" data-testid="description-loading">
      <UiSkeleton v-if="status === 'loading'" class="h-7 w-60 max-w-full rounded-sm" />
      <div v-else class="grid justify-items-start gap-2">
        <FieldError>{{ $t("entity.character.mention.editorError") }}</FieldError>
        <UiButton type="button" variant="outline" size="xs" @click="loadEditor">
          {{ $t("ui.action.retry") }}
        </UiButton>
      </div>
    </div>

    <p :id="`${id}-hint`" class="mt-2 mb-1 text-xs text-muted-foreground">
      {{ $t("entity.calendar.event.patterns.description") }}
      <template v-if="status === 'ready'">{{ $t("entity.character.mention.hint") }}</template>
    </p>
  </div>
</template>
