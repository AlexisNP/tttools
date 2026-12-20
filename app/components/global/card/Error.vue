<script lang="ts" setup>
import { PhCloudX } from "@phosphor-icons/vue"

/**
 * Takes the place of a list that could not load: a brick edge and icon on the sheet, the text
 * in ink. Without its slots it still says what happened.
 */
</script>

<template>
  <UiCard class="flex h-full w-full flex-col border-destructive" data-testid="card-error">
    <UiCardHeader class="flex-row items-center gap-2">
      <PhCloudX size="24" class="shrink-0 text-destructive" aria-hidden="true" />
      <UiCardTitle>
        <slot name="title">{{ $t("error.default.title") }}</slot>
      </UiCardTitle>
    </UiCardHeader>
    <UiCardContent class="grid grow gap-2">
      <slot name="content">{{ $t("error.card.content") }}</slot>
    </UiCardContent>
  </UiCard>
</template>
