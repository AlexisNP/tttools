<script setup lang="ts">
import { cn } from "@/lib/utils"

defineProps<{ drawing: "moons" | "ridge" }>()
</script>

<template>
  <div
    :class="cn('flex', drawing === 'moons' ? 'items-center gap-7' : 'items-end')"
    aria-hidden="true"
    :data-testid="`scene-divider-${drawing}`"
  >
    <span class="grow border-t border-foreground" />
    <SceneDrawingDividerMoons v-if="drawing === 'moons'" class="h-7 w-52 shrink-0" />
    <SceneDrawingDividerRidge v-else class="h-7.5 w-74 shrink-0" />
    <span class="grow border-t border-foreground" />
  </div>
</template>
