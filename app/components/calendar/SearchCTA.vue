<script lang="ts" setup>
import { PhMagnifyingGlass } from "@phosphor-icons/vue"

const { revealAdvancedSearch } = useCalendar()
</script>

<template>
  <!-- Both variants are rendered and CSS picks one, so the server render matches every width -->
  <UiButton
    size="icon"
    class="max-md:size-7 lg:hidden"
    :aria-label="$t('entity.advancedSearch.title')"
    @click="revealAdvancedSearch()"
  >
    <PhMagnifyingGlass class="size-4 md:size-5" weight="light" />
  </UiButton>

  <UiButton search-slash class="max-lg:hidden" @click="revealAdvancedSearch()">
    <PhMagnifyingGlass size="20" weight="light" />

    <span>
      {{ $t("entity.advancedSearch.title") }}
    </span>
  </UiButton>
</template>
