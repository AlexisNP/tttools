<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"
import type { Character } from "@@/models/Characters"
import type { ProfileWorld } from "@@/models/Profile"

const { world } = defineProps<{ world: ProfileWorld }>()

const all = ref<Character[]>()
const shown = computed(() => all.value ?? world.characters)
const isLoading = ref(false)
const hasError = ref(false)
const list = useTemplateRef<HTMLElement>("list")

async function showAll() {
  if (isLoading.value) return
  isLoading.value = true
  hasError.value = false
  const { data, error } = await tryCatch(
    $fetch<{ data: Character[] }>("/api/characters/query", {
      query: { worldId: world.id, asVisitor: true }
    })
  )
  isLoading.value = false
  if (error) {
    hasError.value = true
    return
  }
  all.value = data.data
  await nextTick()
  list.value?.querySelectorAll<HTMLElement>("a")[world.characters.length]?.focus()
}
</script>

<template>
  <div class="grid gap-3" data-testid="profile-characters">
    <h3 :id="`profile-characters-${world.id}`" class="font-bold">
      {{ $t("entity.character.namePlural") }}
    </h3>
    <ul
      ref="list"
      class="grid grid-cols-1 gap-2 lg:grid-cols-2 xl:grid-cols-3"
      :aria-labelledby="`profile-characters-${world.id}`"
    >
      <li v-for="character in shown" :key="character.id">
        <CharacterPreviewCard :character />
      </li>
    </ul>
    <UiButton
      v-if="!all && world.characterNb > world.characters.length"
      type="button"
      size="sm"
      variant="outline"
      class="gap-1.5 justify-self-start"
      data-testid="profile-characters-all"
      @click="showAll"
    >
      <PhCircleNotch v-if="isLoading" size="16" class="animate-spin" />
      {{ $t("entity.character.showAll", { count: world.characterNb }) }}
    </UiButton>
    <FieldError v-if="hasError" role="alert" data-testid="profile-characters-error">
      {{ $t("entity.character.showAllError") }}
    </FieldError>
  </div>
</template>
