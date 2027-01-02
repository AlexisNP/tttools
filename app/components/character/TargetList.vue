<script lang="ts" setup>
import { PhCircleNotch, PhMagnifyingGlass } from "@phosphor-icons/vue"
import type { RelationshipTarget } from "@@/models/Relationships"
import { ghostHover } from "@/lib/interactive"
import { itemKey } from "~/utils/character/relationshipMap"

const {
  id,
  rows,
  label,
  isLoading = false,
  hasFailed = false,
  hasCalendarNames = false,
  chosen,
  isFull = false
} = defineProps<{
  id: string
  testId: string
  label: string
  errorText: string
  rows?: RelationshipTarget[]
  hasMore: boolean
  isLoading?: boolean
  hasFailed?: boolean
  hasCalendarNames?: boolean
  chosen?: Set<string>
  isFull?: boolean
}>()

const emit = defineEmits<{ choose: [target: RelationshipTarget]; retry: []; more: [] }>()

const query = defineModel<string>("query", { required: true })

interface Group {
  key: string
  heading?: string
  rows: { target: RelationshipTarget; index: number }[]
}
const groups = computed(() => {
  const list: Group[] = []
  for (const [index, target] of (rows ?? []).entries()) {
    const calendar = hasCalendarNames ? target.event?.calendar : undefined
    const key = String(calendar?.id ?? "all")
    if (list.at(-1)?.key !== key) list.push({ key, heading: calendar?.name, rows: [] })
    list.at(-1)!.rows.push({ target, index })
  }
  return list
})

const isCombobox = computed(() => !chosen)
const activeIndex = ref(0)
watch(query, () => {
  activeIndex.value = 0
})

const combobox = computed(() =>
  isCombobox.value
    ? {
        role: "combobox",
        "aria-autocomplete": "list" as const,
        "aria-expanded": Boolean(rows?.length),
        "aria-controls": rows?.length ? `${id}-list` : undefined,
        "aria-activedescendant": rows?.length ? `${id}-${activeIndex.value}` : undefined
      }
    : { "aria-label": label }
)

function moveBy(step: number) {
  const count = rows?.length ?? 0
  if (!count || !isCombobox.value) return
  activeIndex.value = (activeIndex.value + step + count) % count
  document.getElementById(`${id}-${activeIndex.value}`)?.scrollIntoView({ block: "nearest" })
}

function chooseActive() {
  const target = rows?.[activeIndex.value]
  if (isCombobox.value && target && !isLoading) emit("choose", target)
}
</script>

<template>
  <div class="grid grid-cols-1 gap-2">
    <div class="relative">
      <PhCircleNotch
        v-if="isLoading && rows"
        size="16"
        class="pointer-events-none absolute top-3 left-3 animate-spin text-muted-foreground"
        aria-hidden="true"
      />
      <PhMagnifyingGlass
        v-else
        size="16"
        class="pointer-events-none absolute top-3 left-3 text-muted-foreground"
        aria-hidden="true"
      />
      <UiInput
        :id="`${id}-search`"
        v-model="query"
        type="search"
        autocomplete="off"
        class="pl-9"
        :placeholder="$t('entity.character.relationship.form.search')"
        v-bind="combobox"
        :data-testid="`${testId}-search`"
        @keydown.down.prevent="moveBy(1)"
        @keydown.up.prevent="moveBy(-1)"
        @keydown.enter.prevent="chooseActive"
      />
    </div>

    <div v-if="hasFailed" class="grid justify-items-start gap-2" role="alert">
      <FieldError>{{ errorText }}</FieldError>
      <UiButton
        type="button"
        variant="outline"
        size="xs"
        :data-testid="`${testId}-retry`"
        @click="emit('retry')"
      >
        {{ $t("ui.action.retry") }}
      </UiButton>
    </div>

    <div
      v-if="rows || !hasFailed"
      class="h-72 overflow-y-auto rounded-md border border-popover-border bg-popover p-1 text-sm"
      :aria-busy="isLoading"
    >
      <template v-if="!rows || (isLoading && !rows.length)">
        <div
          v-for="row in 4"
          :key="row"
          class="flex min-h-11 items-center gap-2.5 px-2 py-1"
          aria-hidden="true"
        >
          <UiSkeleton class="size-8 shrink-0 rounded-sm" />
          <UiSkeleton class="h-2.5 w-2/5 rounded-sm" />
        </div>
      </template>
      <div
        v-else-if="rows.length"
        :id="`${id}-list`"
        :role="isCombobox ? 'listbox' : undefined"
        :aria-label="isCombobox ? label : undefined"
      >
        <div
          v-for="group in groups"
          :key="group.key"
          :role="group.heading ? 'group' : undefined"
          :aria-labelledby="group.heading ? `${id}-calendar-${group.key}` : undefined"
        >
          <p
            v-if="group.heading"
            :id="`${id}-calendar-${group.key}`"
            class="px-2 pt-2 pb-1 text-xs font-medium wrap-anywhere text-muted-foreground"
            :data-testid="`${testId}-calendar`"
          >
            {{ group.heading }}
          </p>
          <template v-if="isCombobox">
            <div
              v-for="{ target, index } in group.rows"
              :id="`${id}-${index}`"
              :key="itemKey(target)"
              role="option"
              :aria-selected="index === activeIndex"
              class="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1 aria-selected:bg-muted"
              :data-testid="`${testId}-option`"
              @mousedown.prevent
              @click="emit('choose', target)"
              @pointermove="activeIndex = index"
            >
              <CharacterTargetRow :target :query />
            </div>
          </template>
          <ul v-else>
            <li v-for="{ target } in group.rows" :key="itemKey(target)">
              <label
                class="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1 transition-colors has-disabled:pointer-events-none has-disabled:text-muted-foreground"
                :class="ghostHover"
                :data-testid="`${testId}-option`"
              >
                <UiCheckbox
                  :model-value="chosen?.has(itemKey(target))"
                  :disabled="isFull && !chosen?.has(itemKey(target))"
                  @update:model-value="emit('choose', target)"
                />
                <CharacterTargetRow :target :query />
              </label>
            </li>
          </ul>
        </div>
      </div>
      <p v-else class="p-2" role="status" :data-testid="`${testId}-none`">
        <slot name="none">{{ $t("entity.character.relationship.form.none") }}</slot>
      </p>
      <UiButton
        v-if="hasMore"
        type="button"
        size="sm"
        variant="ghost"
        class="mt-1 w-full"
        :disabled="isLoading"
        :data-testid="`${testId}-more`"
        @click="emit('more')"
      >
        {{ $t("entity.character.ages.showMore") }}
      </UiButton>
    </div>
  </div>
</template>
