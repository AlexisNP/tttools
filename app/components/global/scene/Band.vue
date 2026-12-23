<script setup lang="ts">
import { cn } from "@/lib/utils"

defineProps<{ drawing: "explore" | "pines" }>()
</script>

<template>
  <div class="@container">
    <section
      :class="
        cn(
          'grain relative overflow-hidden rounded-xl border bg-background p-6 @3xl:min-h-80 @3xl:p-14 @3xl:pb-36',
          drawing === 'explore' ? 'pb-56' : 'pb-28'
        )
      "
      :data-testid="`scene-band-${drawing}`"
    >
      <template v-if="drawing === 'explore'">
        <SceneDrawingExploreSky
          class="absolute right-0 bottom-22 -z-2 w-full max-w-sm @3xl:top-0 @3xl:bottom-auto @3xl:w-7/12 @3xl:max-w-[44.25rem]"
        />
        <SceneDrawingExploreGround class="absolute inset-x-0 bottom-0 -z-2 h-22 w-full @3xl:h-33" />
      </template>
      <SceneDrawingHeaderPines
        v-else
        class="absolute inset-x-0 bottom-0 -z-2 h-50 w-full @3xl:h-80"
      />

      <div :class="cn('grid justify-items-start gap-3', drawing === 'explore' && '@3xl:max-w-2/5')">
        <slot />
      </div>
    </section>
  </div>
</template>
