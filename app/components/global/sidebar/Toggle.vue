<script lang="ts" setup>
import { PhList } from "@phosphor-icons/vue"

const { toggleSidebar } = useUiStore()
const { isSidebarOpened } = storeToRefs(useUiStore())
</script>

<template>
  <!-- Opens the sidebar as a sheet on small screens: says whether it is open -->
  <UiButton
    size="icon"
    variant="outline"
    class="size-7 border-border"
    :aria-label="$t('ui.sidebarMenu.toggle')"
    :aria-expanded="isSidebarOpened"
    @click="toggleSidebar()"
  >
    <PhList size="14" weight="light" />
  </UiButton>
</template>
