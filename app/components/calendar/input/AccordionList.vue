<script lang="ts" setup generic="T extends { name: string; hidden?: boolean }">
import { PhEyeClosed, PhPlus, PhTrash } from "@phosphor-icons/vue"

/**
 * A list the calendar forms edit (eras, seasons, moons, event categories): a field to name a
 * new item above an accordion of the items. Each item has its name and a delete button in its
 * header, and its options (the default slot) inside. A new item is added open.
 */
const items = defineModel<T[]>({ required: true })

const props = defineProps<{
  /**
   * Names the test ids: `new-<kind>-name`, `add-<kind>`, `<kind>-list`, `<kind>-list-full`,
   * `<kind>-list-empty`, `<kind>-item`, `<kind>-toggle`, `<kind>-name`, `<kind>-hidden-mark`
   * and `<kind>-delete`
   */
  kind: string
  /**
   * Prefix of the labels: `description`, `newLabel`, `namePlaceholder`, `name`, `add`,
   * `toggle` and `deleteOne` (given `{name}`), `unnamed`, `isHidden`, `empty`, `full` (given
   * `{max}`)
   */
  i18nPrefix: string
  i18nValues?: Record<string, unknown>
  max: number
  nameMax: number
  /** The item to add, from its trimmed name; none when it cannot be added */
  create: (name: string) => T | undefined
  /** Whether an item's name is shown as wrong */
  nameInvalid: (item: T, index: number) => boolean
  /** The id of the messages under the list, which a wrong name points to */
  errorsId?: string
  /** Prevents adding, besides a full list or an empty name */
  addDisabled?: boolean
}>()

defineSlots<{
  /** An item's options. `id` is unique to the item and stays the same when items before it go. */
  default(props: { item: T; index: number; id: string }): unknown
  mark?(props: { item: T }): unknown
}>()

const { t } = useI18n()
const id = useId()
const label = (key: string, values: Record<string, unknown> = {}) =>
  t(`${props.i18nPrefix}.${key}`, values)

// An item's index changes when one before it goes: the list and the open items need its key
const keys = new WeakMap<T, string>()
let lastKey = 0
function keyOf(item: T): string {
  const raw = toRaw(item) as T
  if (!keys.has(raw)) keys.set(raw, `${id}-${props.kind}-${lastKey++}`)
  return keys.get(raw)!
}

const openItems = ref<string[]>([])

const isFull = computed(() => items.value.length >= props.max)

const newName = ref("")
const newNameInput = useTemplateRef<{ $el: HTMLInputElement }>("newNameInput")
const canAdd = computed(() => !isFull.value && !!newName.value.trim() && !props.addDisabled)

function add() {
  if (!canAdd.value) return
  const item = props.create(newName.value.trim())
  if (!item) return

  items.value.push(item)
  openItems.value.push(keyOf(item))
  newName.value = ""
  newNameInput.value?.$el.focus()
}

function remove(index: number) {
  items.value.splice(index, 1)
}

function nameOf(item: T): string {
  return item.name.trim() || label("unnamed")
}
</script>

<template>
  <div class="grid gap-4">
    <p class="text-sm wrap-anywhere text-muted-foreground">
      {{ label("description", i18nValues) }}
    </p>

    <div class="grid gap-2">
      <UiLabel :for="`${id}-new-name`" class="font-bold">
        {{ label("newLabel") }}
      </UiLabel>
      <div class="flex gap-2">
        <UiInput
          :id="`${id}-new-name`"
          ref="newNameInput"
          v-model="newName"
          type="text"
          :maxlength="nameMax"
          :placeholder="label('namePlaceholder')"
          :data-testid="`new-${kind}-name`"
          @keydown.enter.prevent="add"
        />
        <UiButton
          type="button"
          size="icon"
          class="shrink-0"
          :disabled="!canAdd"
          :aria-label="label('add')"
          :data-testid="`add-${kind}`"
          @click="add"
        >
          <PhPlus size="18" weight="bold" />
        </UiButton>
      </div>
      <p v-if="isFull" class="text-sm text-muted-foreground" :data-testid="`${kind}-list-full`">
        {{ label("full", { max }) }}
      </p>
    </div>

    <UiAccordion
      v-if="items.length"
      v-model="openItems"
      type="multiple"
      class="rounded-md border border-border divide-y divide-border"
      :data-testid="`${kind}-list`"
    >
      <UiAccordionItem
        v-for="(item, index) in items"
        :key="keyOf(item)"
        :value="keyOf(item)"
        class="p-2"
        :data-testid="`${kind}-item`"
      >
        <UiAccordionHeader>
          <UiAccordionTrigger :data-testid="`${kind}-toggle`">
            <span class="sr-only">{{ label("toggle", { name: nameOf(item) }) }}</span>
          </UiAccordionTrigger>
          <slot name="mark" :item />
          <div class="relative min-w-0 flex-1">
            <UiInput
              v-model="item.name"
              type="text"
              :maxlength="nameMax"
              class="h-9"
              :class="{ 'pr-9': item.hidden }"
              :aria-invalid="nameInvalid(item, index) || undefined"
              :aria-describedby="nameInvalid(item, index) ? errorsId : undefined"
              :placeholder="label('namePlaceholder')"
              :aria-label="label('name')"
              :data-testid="`${kind}-name`"
            />
            <PhEyeClosed
              v-if="item.hidden"
              size="18"
              class="absolute right-3 top-1/2 -translate-y-1/2 opacity-60"
              :aria-label="label('isHidden')"
              role="img"
              :data-testid="`${kind}-hidden-mark`"
            />
          </div>
          <UiButton
            type="button"
            variant="destructive"
            size="icon"
            class="size-9 shrink-0"
            :aria-label="label('deleteOne', { name: nameOf(item) })"
            :data-testid="`${kind}-delete`"
            @click="remove(index)"
          >
            <PhTrash size="18" />
          </UiButton>
        </UiAccordionHeader>

        <!-- Labels above their fields on phones, beside them from sm -->
        <UiAccordionContent
          class="grid sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center gap-x-4 gap-y-2 pt-3 pb-1 px-1 sm:pl-10 sm:pr-11"
        >
          <slot :id="keyOf(item)" :item :index />
        </UiAccordionContent>
      </UiAccordionItem>
    </UiAccordion>

    <p v-else class="text-center italic text-muted-foreground" :data-testid="`${kind}-list-empty`">
      {{ label("empty") }}
    </p>
  </div>
</template>
