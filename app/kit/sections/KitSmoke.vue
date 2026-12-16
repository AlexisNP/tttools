<script setup lang="ts">
import { UiButton } from "#components"
import KitMatrix from "../components/KitMatrix.vue"
import KitSection from "../components/KitSection.vue"

const rows = [
  { key: "default", label: "default" },
  { key: "outline", label: "outline" }
] as const
</script>

<template>
  <KitSection
    id="smoke"
    title="Forced states"
    description="Proof that hover, focus and pressed are forced in their columns. Replaced by the primitives sections."
  >
    <KitMatrix :rows="[...rows]" caption="Button">
      <template #default="{ row, has }">
        <UiButton :variant="row.key" :disabled="has('disabled')">Save</UiButton>
      </template>
    </KitMatrix>
  </KitSection>
</template>
