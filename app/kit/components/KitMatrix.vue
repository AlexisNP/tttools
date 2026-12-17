<script setup lang="ts" generic="Row extends { key: string; label: string }">
import KitSpecimen from "./KitSpecimen.vue"
import KitThemed from "./KitThemed.vue"

const props = withDefaults(
  defineProps<{
    rows: Row[]
    states?: string[]
    caption?: string
    /** Known accessibility issues, keyed "<row key>:<state>" */
    knownIssues?: Record<string, string>
    /** Light and dark copies one above the other, for tables too wide to halve */
    stack?: boolean
  }>(),
  {
    states: () => ["default", "hover", "focus", "active", "disabled"],
    caption: undefined,
    knownIssues: () => ({}),
    stack: false
  }
)

defineSlots<{
  default(props: {
    row: Row
    state: string
    has: (token: string) => boolean
    /** Which copy of the table: ids must differ between the light and dark copies */
    theme: "page" | "dark"
  }): unknown
}>()

function has(state: string) {
  const tokens = state.split("+")
  return (token: string) => tokens.includes(token)
}

const stateLabels = computed(() => props.states.map((state) => state.replaceAll("+", " + ")))
</script>

<template>
  <KitThemed v-slot="{ theme }" :stack="stack">
    <div class="overflow-x-auto">
      <table class="border-separate border-spacing-x-4 border-spacing-y-3 text-left">
        <caption v-if="caption" class="mb-1 text-left text-sm font-semibold">
          {{
            caption
          }}
        </caption>
        <thead>
          <tr>
            <td />
            <th
              v-for="(label, index) in stateLabels"
              :key="states[index]"
              scope="col"
              class="text-xs font-normal text-muted-foreground whitespace-nowrap"
            >
              {{ label }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.key">
            <th
              scope="row"
              class="pr-2 text-xs font-normal text-muted-foreground whitespace-nowrap"
            >
              {{ row.label }}
            </th>
            <td v-for="state in states" :key="state" class="align-middle">
              <KitSpecimen :state="state" :known-issue="knownIssues[`${row.key}:${state}`]">
                <slot :row="row" :state="state" :has="has(state)" :theme="theme" />
              </KitSpecimen>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </KitThemed>
</template>
