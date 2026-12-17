<script setup lang="ts">
import { CONTRAST_PAIRS, contrastTarget } from "../tokens"
import { contrastRatio, resolvedColor } from "../color"
import { useKitRefresh } from "../useKitRefresh"

const root = useTemplateRef<HTMLElement>("root")
const ratios = ref<number[]>([])

useKitRefresh(() => {
  if (!root.value) return
  ratios.value = CONTRAST_PAIRS.map((pair) =>
    contrastRatio(resolvedColor(root.value!, pair.fg), resolvedColor(root.value!, pair.bg))
  )
})

function passes(index: number) {
  return ratios.value[index]! >= contrastTarget(CONTRAST_PAIRS[index]!.use)
}
</script>

<template>
  <div ref="root" class="overflow-x-auto">
    <table data-testid="kit-contrast" class="w-full text-left text-xs">
      <thead class="text-muted-foreground">
        <tr>
          <th scope="col" class="py-1 pr-3 font-normal">Sample</th>
          <th scope="col" class="py-1 pr-3 font-normal">Text / part on background</th>
          <th scope="col" class="py-1 pr-3 font-normal">Ratio</th>
          <th scope="col" class="py-1 font-normal">Needs</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(pair, index) in CONTRAST_PAIRS" :key="`${pair.fg}/${pair.bg}`">
          <!-- A failing pair is the theme's issue, listed here: axe has nothing to add -->
          <td
            class="py-1 pr-3"
            :data-kit-known-issue="ratios[index] !== undefined && !passes(index) ? '' : undefined"
          >
            <span
              v-if="pair.use === 'text'"
              class="inline-block rounded-sm px-2 py-1 text-sm whitespace-nowrap"
              :style="{ color: `var(${pair.fg})`, background: `var(${pair.bg})` }"
            >
              Aa sample
            </span>
            <span
              v-else
              class="inline-block h-7 w-20 rounded-sm border-2"
              :style="{ borderColor: `var(${pair.fg})`, background: `var(${pair.bg})` }"
            />
          </td>
          <td class="py-1 pr-3 font-mono whitespace-nowrap">{{ pair.fg }} / {{ pair.bg }}</td>
          <td class="py-1 pr-3 tabular-nums" data-testid="kit-contrast-ratio">
            {{ ratios[index]?.toFixed(2) ?? "…" }}
          </td>
          <td class="py-1 whitespace-nowrap">
            <span
              v-if="ratios[index] !== undefined"
              :class="[
                'rounded-full px-2 py-0.5 font-semibold',
                passes(index) ? 'bg-emerald-200 text-emerald-950' : 'bg-red-200 text-red-950'
              ]"
            >
              {{ passes(index) ? "pass" : "fail" }}
              {{ contrastTarget(pair.use) }}
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
