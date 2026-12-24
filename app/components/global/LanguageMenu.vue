<script setup lang="ts">
import { PhTranslate } from "@phosphor-icons/vue"

const open = defineModel<boolean>("open", { default: false })
</script>

<template>
  <UiDropdownMenu v-model:open="open">
    <UiDropdownMenuTrigger as-child>
      <UiButton
        size="icon-xs"
        variant="outline"
        :aria-label="$t('ui.sidebarMenu.language')"
        :title="$t('ui.sidebarMenu.language')"
        data-testid="language-menu"
        class="border-current/30 hover:bg-current/15 active:bg-current/30 data-[state=open]:bg-current/15"
      >
        <PhTranslate size="16" />
      </UiButton>
    </UiDropdownMenuTrigger>

    <UiDropdownMenuContent align="end">
      <LanguageItems />
    </UiDropdownMenuContent>
  </UiDropdownMenu>
</template>
