<script lang="ts" setup>
import type { MapItem, MapRelationship } from "@@/models/RelationshipMaps"
import type { RelationshipTarget } from "@@/models/Relationships"
import { targetName } from "~/utils/character/relationshipForm"
import { itemKey, listRelationships, type ListedItem } from "~/utils/character/relationshipMap"

const { items, relationships } = defineProps<{
  items: MapItem[]
  relationships: MapRelationship[]
}>()

const { locale } = useI18n()

const listed = computed(() => listRelationships(items, relationships, locale.value))

function linkTo({ type, shortId }: RelationshipTarget) {
  return type === "character" && shortId ? characterPath(shortId) : undefined
}
function describe({ links }: ListedItem) {
  return links
    .map(
      ({ target, names }) => `${targetName(target)} (${names.map(({ name }) => name).join(", ")})`
    )
    .join(", ")
}
</script>

<template>
  <ul class="max-w-[47.5rem] divide-y border-y" data-testid="map-list">
    <li
      v-for="item in listed"
      :key="itemKey(item.target)"
      class="flex items-start gap-3 py-3.5"
      data-testid="map-list-item"
    >
      <CharacterRelationshipPicture :target="item.target" />
      <div class="min-w-0 flex-1 leading-snug" :class="{ 'self-center': !item.links.length }">
        <p class="font-medium wrap-anywhere">
          <NuxtLink
            v-if="linkTo(item.target)"
            :to="linkTo(item.target)"
            class="underline decoration-input underline-offset-4 hover:decoration-foreground"
            >{{ targetName(item.target) }}</NuxtLink
          >
          <template v-else>{{ targetName(item.target) }}</template>
        </p>
        <p v-if="item.links.length" class="mt-0.5 text-sm wrap-anywhere">{{ describe(item) }}</p>
      </div>
    </li>
  </ul>
</template>
