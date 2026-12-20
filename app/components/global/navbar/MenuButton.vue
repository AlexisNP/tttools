<script setup lang="ts">
import { PhList, PhX } from "@phosphor-icons/vue"

const { open = false } = defineProps<{ open?: boolean }>()
</script>

<template>
  <UiButton
    size="icon-xs"
    variant="outline"
    :aria-label="open ? $t('ui.navbar.closeMenu') : $t('ui.navbar.openMenu')"
    :aria-expanded="open"
    data-testid="navbar-menu-button"
    class="border-current/30 hover:bg-current/15 active:bg-current/30"
  >
    <PhX v-if="open" size="16" />
    <PhList v-else size="16" />
  </UiButton>
</template>
