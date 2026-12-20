<script setup lang="ts">
import { RING_TOKEN, THEME_TOKENS } from "../tokens"
import { resolvedValue } from "../color"
import { useKitRefresh } from "../useKitRefresh"

const groups = ["Surfaces", "Brand", "Status", "Motifs"] as const
const colorTokens = [
  ...THEME_TOKENS.filter((token) => token.kind === "color"),
  { name: RING_TOKEN, group: "Brand" as const, kind: "color" as const }
]

const root = useTemplateRef<HTMLElement>("root")
const values = ref<Record<string, string>>({})

useKitRefresh(() => {
  if (!root.value) return
  values.value = Object.fromEntries(
    colorTokens.map((token) => [token.name, resolvedValue(root.value!, token.name)])
  )
})
</script>

<template>
  <div ref="root" class="space-y-4">
    <div v-for="group in groups" :key="group" class="space-y-2">
      <h4 class="text-sm font-semibold">{{ group }}</h4>
      <ul class="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3">
        <li
          v-for="token in colorTokens.filter((t) => t.group === group)"
          :key="token.name"
          class="flex items-center gap-2"
        >
          <span
            class="size-10 shrink-0 rounded-md border"
            :style="{ background: `var(${token.name})` }"
          />
          <span class="min-w-0 text-xs">
            <span class="block font-mono font-semibold">{{ token.name }}</span>
            <span class="block truncate text-muted-foreground" :title="values[token.name]">
              {{ token.name === RING_TOKEN ? "follows --accent" : values[token.name] }}
            </span>
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>
