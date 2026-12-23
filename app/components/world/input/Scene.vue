<script lang="ts" setup>
import { WORLD_SCENES, type WorldScene } from "@@/models/World"
import { cn } from "@/lib/utils"
import { clickable } from "@/lib/interactive"

const scene = defineModel<WorldScene>({ default: "pines" })

const id = useId()
</script>

<template>
  <UiRadioGroup v-model="scene" class="grid-cols-2 sm:grid-cols-3">
    <label
      v-for="option in WORLD_SCENES"
      :key="option"
      :for="`${id}-${option}`"
      :class="
        cn(
          'flex flex-col justify-between overflow-hidden rounded-lg border bg-card text-sm text-card-foreground transition-colors hover:border-foreground has-data-[state=checked]:border-foreground has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-foreground',
          clickable
        )
      "
    >
      <span class="flex items-center gap-2 px-3 pt-3 pb-1">
        <UiRadioGroupItem
          :id="`${id}-${option}`"
          :value="option"
          :data-testid="`world-scene-${option}`"
        />
        {{ $t(`entity.world.scene.${option}`) }}
      </span>
      <SceneFoot :scene="option" />
    </label>
  </UiRadioGroup>
</template>
