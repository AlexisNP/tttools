<script setup lang="ts">
import { PhCheck, PhFunnel } from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"
import { clickable, focusRing, ghostHover, ghostOpen } from "@/lib/interactive"

export interface ColumnFilterGroup {
  key: string
  heading: string
  options: { value: string; label: string }[]
}

defineOptions({ inheritAttrs: false })

const {
  label,
  text = undefined,
  placeholder,
  empty,
  groups,
  variant = "icon",
  align = "start"
} = defineProps<{
  label: string
  text?: string
  placeholder: string
  empty: string
  groups: ColumnFilterGroup[]
  variant?: "icon" | "button"
  align?: "start" | "end"
}>()

const model = defineModel<string[]>({ default: () => [] })

const open = ref(false)
const search = ref("")

const isFiltered = computed(() => model.value.length > 0)

const shownGroups = computed(() => {
  const term = search.value.trim().toLowerCase()
  return groups
    .map((group) => ({
      ...group,
      options: term
        ? group.options.filter((option) => option.label.toLowerCase().includes(term))
        : group.options
    }))
    .filter((group) => group.options.length)
})

watch(open, (isOpen) => {
  if (!isOpen) search.value = ""
})
</script>

<template>
  <UiPopover v-model:open="open">
    <UiPopoverTrigger as-child>
      <UiButton
        v-if="variant === 'button'"
        variant="outline"
        size="sm"
        :class="cn('gap-1.5', ghostOpen)"
        :data-filtered="isFiltered ? '' : undefined"
        data-testid="column-filter"
        v-bind="$attrs"
      >
        <PhFunnel :size="16" :weight="isFiltered ? 'fill' : 'regular'" aria-hidden="true" />
        {{ text ?? label }}
      </UiButton>
      <button
        v-else
        type="button"
        :aria-label="label"
        :class="
          cn(
            'inline-flex size-6 items-center justify-center rounded-sm transition-colors',
            isFiltered ? 'text-foreground' : 'text-muted-foreground',
            clickable,
            focusRing,
            ghostHover,
            ghostOpen
          )
        "
        :data-filtered="isFiltered ? '' : undefined"
        data-testid="column-filter"
        v-bind="$attrs"
      >
        <PhFunnel :size="14" :weight="isFiltered ? 'fill' : 'bold'" aria-hidden="true" />
      </button>
    </UiPopoverTrigger>
    <UiPopoverContent :align side="bottom" :aria-label="label" class="w-64 p-0">
      <UiCommand v-model="model" :multiple="true" ignore-filter>
        <UiCommandInput v-model="search" :placeholder :aria-label="placeholder" />
        <UiCommandEmpty>{{ empty }}</UiCommandEmpty>
        <UiCommandList class="max-h-72 overflow-y-auto" @escape-key-down="open = false">
          <UiCommandGroup
            v-for="(group, index) in shownGroups"
            :key="group.key"
            :heading="group.heading"
            :class="cn(index > 0 && 'border-t border-border')"
          >
            <UiCommandItem
              v-for="option in group.options"
              :key="option.value"
              :value="option.value"
              class="flex items-center justify-between"
              :data-testid="`column-filter-${option.value}`"
            >
              {{ option.label }}
              <PhCheck v-if="model.includes(option.value)" aria-hidden="true" />
            </UiCommandItem>
          </UiCommandGroup>
        </UiCommandList>
      </UiCommand>
    </UiPopoverContent>
  </UiPopover>
</template>
