<script lang="ts" setup>
import { PhPencil } from "@phosphor-icons/vue"

defineProps<{ name: string; editable?: boolean }>()

const emit = defineEmits<{ "on-edit": [] }>()
</script>

<template>
  <div class="flex items-center gap-2">
    <div class="flex min-w-0 items-center gap-3">
      <Heading level="h1">
        <span class="min-w-0 wrap-anywhere">{{ name }}</span>
      </Heading>
    </div>

    <UiTooltipProvider v-if="editable" :delay-duration="250">
      <UiTooltip>
        <UiTooltipTrigger as-child>
          <UiButton
            size="icon-xs"
            class="shrink-0 rounded-full"
            :aria-label="$t('entity.world.editSingle')"
            data-testid="world-edit"
            @click="emit('on-edit')"
          >
            <PhPencil size="16" weight="fill" />
          </UiButton>
        </UiTooltipTrigger>
        <UiTooltipContent :side-offset="12" side="right">
          <p>
            {{ $t("entity.world.editSingle") }}
          </p>
        </UiTooltipContent>
      </UiTooltip>
    </UiTooltipProvider>
  </div>
</template>
