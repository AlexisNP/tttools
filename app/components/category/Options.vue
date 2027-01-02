<script lang="ts" setup>
import { PhEyeClosed, PhMagnifyingGlass } from "@phosphor-icons/vue"
import { ghostHover } from "@/lib/interactive"
import { cn } from "@/lib/utils"
import type { Category } from "@@/models/Category"
import { toSearchText } from "~/utils/text/search"

const SEARCHED_FROM = 9

const {
  kind,
  categories,
  checked,
  isDisabled = () => false,
  divided = false
} = defineProps<{
  kind: "event" | "character"
  categories: Category[]
  checked: (category: Category) => boolean | "indeterminate"
  isDisabled?: (category: Category) => boolean
  divided?: boolean
}>()

const emit = defineEmits<{ toggle: [category: Category] }>()

defineSlots<{ default?: (props: { category: Category }) => unknown }>()

const query = ref("")
const isSearchable = computed(() => categories.length >= SEARCHED_FROM)
const found = computed(() => {
  const searched = toSearchText(query.value)
  return categories.filter(({ name }) => toSearchText(name).includes(searched))
})
</script>

<template>
  <div class="grid min-h-0 grid-cols-1 grid-rows-[auto_minmax(0,1fr)]">
    <div v-if="isSearchable" class="relative border-b border-border p-2">
      <PhMagnifyingGlass
        size="16"
        class="pointer-events-none absolute top-1/2 left-5 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <UiInput
        v-model="query"
        type="search"
        autocomplete="off"
        class="h-9 pl-9"
        :placeholder="$t('entity.category.search')"
        :aria-label="$t('entity.category.search')"
        :data-testid="`${kind}-category-search`"
        @keydown.enter.prevent
      />
    </div>
    <ul
      class="row-start-2 max-h-72 overflow-y-auto"
      :class="divided ? 'divide-y divide-border' : 'p-1'"
    >
      <li v-for="category in found" :key="category.id">
        <label
          :class="
            cn(
              'flex min-h-10 cursor-pointer items-center gap-2.5 py-1 text-sm transition-colors',
              divided ? 'px-3' : 'rounded-md px-2',
              ghostHover,
              isDisabled(category) && 'pointer-events-none text-muted-foreground'
            )
          "
          :data-testid="`${kind}-category-option`"
        >
          <UiCheckbox
            :model-value="checked(category)"
            :disabled="isDisabled(category)"
            @update:model-value="emit('toggle', category)"
          />
          <span
            class="bgc min-w-0 flex-1 before:shrink-0"
            :class="`element-${category.color ?? 'none'}`"
          >
            <span class="min-w-0 wrap-anywhere">{{ capitalize(category.name) }}</span>
          </span>
          <PhEyeClosed
            v-if="category.hidden"
            size="16"
            class="shrink-0 text-muted-foreground"
            role="img"
            :aria-label="$t('entity.category.private')"
          />
          <slot :category />
        </label>
      </li>
      <li v-if="!found.length" class="px-3 py-3 text-sm text-muted-foreground">
        {{ $t("entity.category.notFoundAny") }}
      </li>
    </ul>
  </div>
</template>
