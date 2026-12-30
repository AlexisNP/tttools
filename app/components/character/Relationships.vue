<script lang="ts" setup>
import { PhEyeClosed } from "@phosphor-icons/vue"
import type { Character } from "@@/models/Characters"
import type { Relationship } from "@@/models/Relationships"

const { character, readOnly = false } = defineProps<{
  character: Character
  readOnly?: boolean
}>()

const relationships = defineModel<Relationship[]>({ required: true })

const maps = computed(() => character.maps ?? [])
</script>

<template>
  <section
    v-if="relationships.length || maps.length || !readOnly"
    aria-labelledby="relationships-title"
    class="grid grid-cols-1 content-start gap-3.5 border-t pt-5"
    data-testid="character-relationships"
  >
    <Heading id="relationships-title" level="h2">
      {{ $t("entity.character.relationship.title") }}
    </Heading>
    <CharacterRelationshipRows
      v-if="relationships.length || !readOnly"
      v-model="relationships"
      :character
      :read-only
    />
    <i18n-t
      v-if="maps.length"
      keypath="entity.map.onMaps"
      :plural="maps.length"
      tag="p"
      scope="global"
      class="text-sm wrap-anywhere text-muted-foreground"
      data-testid="character-maps"
    >
      <template #maps>
        <template v-for="(map, index) in maps" :key="map.id">
          <template v-if="index">, </template>
          <NuxtLink
            :to="readOnly ? mapPath(map.shortId) : `/my/maps/${map.id}`"
            class="text-primary-strong underline underline-offset-4 hover:text-foreground"
            >{{ map.name }}</NuxtLink
          >
          <PhEyeClosed
            v-if="map.hidden"
            size="16"
            class="ml-1.5 inline align-[-3px]"
            role="img"
            :aria-label="$t('entity.map.private')"
          />
        </template>
      </template>
    </i18n-t>
  </section>
</template>
