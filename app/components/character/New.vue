<script lang="ts" setup>
import type { Calendar } from "@@/models/CalendarConfig"
import type { World } from "@@/models/World"

defineProps<{ world: World; calendars: Calendar[] }>()

const isOpen = ref(false)

async function handleSaved(id: number) {
  isOpen.value = false
  await navigateTo(`/my/characters/${id}`)
}
</script>

<template>
  <slot :open="() => (isOpen = true)" />

  <LazyCharacterDialogDetails
    :open="isOpen"
    :world
    :calendars
    @saved="handleSaved"
    @close="isOpen = false"
  />
</template>
