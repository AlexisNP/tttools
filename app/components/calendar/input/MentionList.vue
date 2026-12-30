<script lang="ts" setup>
import { PhEyeClosed } from "@phosphor-icons/vue"
import { isPrivateCharacter, type CalendarCharacter } from "@@/models/Characters"

export type MentionListStatus = "loading" | "ready" | "error"

const {
  id,
  status,
  characters,
  query = "",
  activeIndex = 0
} = defineProps<{
  id: string
  status: MentionListStatus
  characters: CalendarCharacter[]
  query?: string
  activeIndex?: number
}>()

const emit = defineEmits<{
  choose: [character: CalendarCharacter]
  highlight: [index: number]
  retry: []
}>()

const list = useTemplateRef<HTMLUListElement>("list")
const rows = computed(() =>
  characters.map((character) => {
    const [before, match, after] = splitAtMatch(character.name, query)
    return { character, before, match, after }
  })
)
const isActivePrivate = computed(() => {
  const active = characters[activeIndex]
  return !!active && isPrivateCharacter(active)
})

watch(
  () => activeIndex,
  (index) => list.value?.children[index]?.scrollIntoView({ block: "nearest" }),
  { flush: "post" }
)
</script>

<template>
  <div class="text-sm" data-testid="mention-list" @mousedown.prevent>
    <div v-if="status === 'loading'" aria-hidden="true">
      <div v-for="row in 2" :key="row" class="flex min-h-11 items-center gap-2.5 px-2 py-1">
        <UiSkeleton class="size-8 shrink-0 rounded-sm" />
        <div class="grid flex-1 gap-1.5">
          <UiSkeleton class="h-2.5 w-2/5 rounded-sm" />
          <UiSkeleton class="h-2 w-2/3 rounded-sm" />
        </div>
      </div>
    </div>

    <div v-else-if="status === 'error'" class="grid justify-items-start gap-2 p-2">
      <FieldError>{{ $t("entity.character.mention.loadError") }}</FieldError>
      <UiButton type="button" variant="outline" size="xs" @click="emit('retry')">
        {{ $t("ui.action.retry") }}
      </UiButton>
    </div>

    <p v-else-if="!characters.length" class="p-2">{{ $t("entity.character.ages.none") }}</p>

    <template v-else>
      <ul :id ref="list" role="listbox" :aria-label="$t('entity.character.namePlural')">
        <li
          v-for="({ character, before, match, after }, index) in rows"
          :id="`${id}-${index}`"
          :key="character.id"
          role="option"
          :aria-selected="index === activeIndex"
          class="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1 aria-selected:bg-muted"
          @click="emit('choose', character)"
          @pointermove="index !== activeIndex && emit('highlight', index)"
        >
          <CharacterPortrait :image="character.portraitPath" variant="thumbnail" />
          <span class="grid min-w-0 flex-1 leading-snug">
            <span class="truncate font-medium">
              {{ before }}<strong v-if="match">{{ match }}</strong
              >{{ after }}
            </span>
            <span v-if="character.description" class="truncate text-xs text-muted-foreground">
              {{ character.description }}
            </span>
          </span>
          <span
            v-if="isPrivateCharacter(character)"
            class="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"
          >
            <PhEyeClosed size="14" aria-hidden="true" />
            {{ $t("entity.character.private") }}
          </span>
        </li>
      </ul>
      <p
        v-if="isActivePrivate"
        class="mt-1 border-t p-2 text-xs text-muted-foreground"
        data-testid="mention-list-note"
      >
        {{ $t("entity.character.mention.privateNote") }}
      </p>
    </template>
  </div>
</template>
