<script setup lang="ts">
import type { Component } from "vue"
import {
  SceneDrawingCamp,
  SceneDrawingDunes,
  SceneDrawingMoon,
  SceneDrawingPines,
  SceneDrawingStones,
  SceneDrawingTide,
  SceneDrawingTown
} from "#components"
import type { WorldScene } from "@@/models/World"

const { scene = "pines" } = defineProps<{ scene?: WorldScene }>()

const drawings: Record<WorldScene, Component> = {
  pines: SceneDrawingPines,
  moon: SceneDrawingMoon,
  stones: SceneDrawingStones,
  tide: SceneDrawingTide,
  dunes: SceneDrawingDunes,
  camp: SceneDrawingCamp,
  town: SceneDrawingTown
}
</script>

<template>
  <div
    class="@container overflow-hidden in-[.card-color]:mix-blend-multiply dark:in-[.card-color:not(.element-white)]:mix-blend-screen"
    :data-scene="scene"
  >
    <component
      :is="drawings[scene]"
      class="ml-auto block h-auto w-full max-w-lg @lg:mask-l-from-70%"
    />
  </div>
</template>
