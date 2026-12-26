<script lang="ts" setup>
import type { ContentState } from "@@/models/Entity"

defineProps<{
  id: string
}>()

const state = defineModel<ContentState>("state", { default: "draft" })
const listOnExplore = defineModel<boolean>("listOnExplore", { default: false })
</script>

<template>
  <div class="grid gap-3">
    <UiLabel :for="id">
      {{ $t("ui.contentState.label") }}
    </UiLabel>

    <InputContentState :id v-model="state" kind="calendar" />

    <div v-if="state === 'published'" class="flex items-center gap-3">
      <UiSwitch
        :id="`${id}-explore`"
        v-model="listOnExplore"
        data-testid="calendar-list-on-explore"
      />
      <UiLabel :for="`${id}-explore`" class="font-normal">
        {{ $t("entity.calendar.explore.label") }}
        <span class="block text-xs text-muted-foreground">
          {{ $t("entity.calendar.explore.hint") }}
        </span>
      </UiLabel>
    </div>
  </div>
</template>
