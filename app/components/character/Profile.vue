<script lang="ts" setup>
import { PhImage } from "@phosphor-icons/vue"
import type { Character, CharacterSection } from "@@/models/Characters"
import type { Relationship } from "@@/models/Relationships"

defineProps<{
  character: Character
  readOnly?: boolean
}>()

const emit = defineEmits<{ "add-portrait": [] }>()

const sections = defineModel<CharacterSection[]>("sections", { required: true })
const relationships = defineModel<Relationship[]>("relationships", { default: () => [] })
const hasUnsaved = defineModel<boolean>("unsaved", { default: false })
</script>

<template>
  <div
    class="grid gap-x-14 gap-y-5 lg:grid-cols-[16.25rem_minmax(0,47.5rem)] lg:grid-rows-[auto_1fr] lg:gap-y-6"
    data-testid="character-profile"
  >
    <header class="grid content-start gap-2.5 lg:col-start-2 lg:gap-3">
      <Heading level="h1">
        <span class="min-w-0 wrap-anywhere">{{ character.name }}</span>
      </Heading>
      <p
        v-if="character.description"
        class="max-w-[34rem] wrap-anywhere lg:text-[1.0625rem]"
        data-testid="character-summary"
      >
        {{ character.description }}
      </p>
      <slot name="header" />
    </header>

    <aside
      class="grid grid-cols-[8.25rem_minmax(0,1fr)] content-start gap-4 lg:row-span-2 lg:row-start-1 lg:grid-cols-1 lg:gap-5"
    >
      <CharacterPortrait
        :image="character.portraitPath"
        :alt="$t('entity.character.portrait.alt', { name: character.name })"
      />
      <CharacterFacts :character :read-only>
        <template v-if="!character.portraitPath && !readOnly" #default>
          <UiButton
            type="button"
            size="sm"
            variant="outline"
            class="h-auto min-h-9 justify-self-start whitespace-normal"
            data-testid="character-add-portrait"
            @click="emit('add-portrait')"
          >
            <PhImage size="16" />
            {{ $t("entity.character.portrait.add") }}
          </UiButton>
        </template>
      </CharacterFacts>
      <CharacterRelationships
        v-model="relationships"
        :character
        :read-only
        class="max-lg:col-span-full"
      />
    </aside>

    <CharacterSections
      v-model="sections"
      v-model:unsaved="hasUnsaved"
      class="min-w-0 lg:col-start-2"
      :character-id="character.id"
      :read-only
    />
  </div>
</template>
