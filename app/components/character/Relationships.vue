<script lang="ts" setup>
import type { Character } from "@@/models/Characters"
import type { Relationship } from "@@/models/Relationships"

const { character, readOnly = false } = defineProps<{
  character: Character
  readOnly?: boolean
}>()

const relationships = defineModel<Relationship[]>({ required: true })
</script>

<template>
  <section
    v-if="relationships.length || !readOnly"
    aria-labelledby="relationships-title"
    class="grid grid-cols-1 content-start gap-3.5 border-t pt-5"
    data-testid="character-relationships"
  >
    <Heading id="relationships-title" level="h2">
      {{ $t("entity.character.relationship.title") }}
    </Heading>
    <CharacterRelationshipRows v-model="relationships" :character :read-only />
  </section>
</template>
