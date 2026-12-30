<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import { PhEyeClosed, PhMagnifyingGlass } from "@phosphor-icons/vue"
import type { RelationshipTarget } from "@@/models/Relationships"
import { splitAtMatch } from "~/utils/character/characterMentions"
import { findTargets, targetName } from "~/utils/character/relationshipForm"

const ROWS = 50

const { targets, hasFailed = false } = defineProps<{
  targets?: RelationshipTarget[]
  hasFailed?: boolean
}>()

const emit = defineEmits<{ retry: [] }>()

const model = defineModel<RelationshipTarget | null>({ required: true })

const id = useId()
const query = ref("")
const activeIndex = ref(0)
const shownNb = ref(ROWS)

const found = computed(() => findTargets(targets ?? [], query.value))
const rows = computed(() =>
  found.value.slice(0, shownNb.value).map((target) => {
    const [before, match, after] = splitAtMatch(targetName(target), query.value)
    return { target, before, match, after }
  })
)

watch(query, () => {
  activeIndex.value = 0
  shownNb.value = ROWS
})

const list = useTemplateRef<HTMLUListElement>("list")
function moveBy(step: number) {
  const count = rows.value.length
  if (!count) return
  activeIndex.value = (activeIndex.value + step + count) % count
  list.value?.children[activeIndex.value]?.scrollIntoView({ block: "nearest" })
}

function choose(target: RelationshipTarget | undefined) {
  if (target) model.value = target
}

const search = useTemplateRef<ComponentPublicInstance>("search")
async function focusSearch() {
  await nextTick()
  ;(search.value?.$el as HTMLElement | undefined)?.focus()
}
defineExpose({ focus: focusSearch })

function change() {
  model.value = null
  query.value = ""
  void focusSearch()
}
</script>

<template>
  <div class="grid grid-cols-1 gap-2">
    <template v-if="model">
      <span :id="`${id}-label`" class="text-sm leading-none font-medium">
        {{ $t("entity.character.relationship.form.target") }}
      </span>
      <div
        role="group"
        :aria-labelledby="`${id}-label`"
        class="flex min-h-12 items-center gap-2.5 rounded-md border border-border bg-card py-1.5 pr-1.5 pl-2"
        data-testid="character-relationship-chosen"
      >
        <CharacterRelationshipPicture :target="model" variant="thumbnail" />
        <span class="min-w-0 flex-1 text-sm font-medium wrap-anywhere">
          {{ targetName(model) }}
        </span>
        <UiButton
          type="button"
          size="sm"
          variant="ghost"
          class="shrink-0"
          data-testid="character-relationship-change"
          @click="change"
        >
          {{ $t("entity.character.relationship.form.change") }}
        </UiButton>
      </div>
      <p
        v-if="model.isPrivate"
        class="flex items-start gap-1.5 text-caption text-muted-foreground"
        data-testid="character-relationship-private"
      >
        <PhEyeClosed size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
        {{
          $t(
            `entity.character.relationship.form.${model.type === "character" ? "privateCharacter" : "privateCategory"}`
          )
        }}
      </p>
    </template>

    <template v-else>
      <UiLabel :for="`${id}-search`">
        {{ $t("entity.character.relationship.form.target") }}
      </UiLabel>
      <div class="relative">
        <PhMagnifyingGlass
          size="16"
          class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <UiInput
          :id="`${id}-search`"
          ref="search"
          v-model="query"
          type="search"
          role="combobox"
          autocomplete="off"
          aria-autocomplete="list"
          :aria-expanded="rows.length > 0"
          :aria-controls="rows.length ? `${id}-list` : undefined"
          :aria-activedescendant="rows.length ? `${id}-${activeIndex}` : undefined"
          class="pl-9"
          :placeholder="$t('entity.character.relationship.form.search')"
          data-testid="character-relationship-search"
          @keydown.down.prevent="moveBy(1)"
          @keydown.up.prevent="moveBy(-1)"
          @keydown.enter.prevent="choose(rows[activeIndex]?.target)"
        />
      </div>

      <div v-if="hasFailed" class="grid justify-items-start gap-2" role="alert">
        <FieldError>{{ $t("entity.character.relationship.form.loadError") }}</FieldError>
        <UiButton
          type="button"
          variant="outline"
          size="xs"
          data-testid="character-relationship-retry"
          @click="emit('retry')"
        >
          {{ $t("ui.action.retry") }}
        </UiButton>
      </div>

      <div
        v-else
        class="h-72 overflow-y-auto rounded-md border border-popover-border bg-popover p-1 text-sm"
      >
        <template v-if="!targets">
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
        <ul
          v-else-if="rows.length"
          :id="`${id}-list`"
          ref="list"
          role="listbox"
          :aria-label="$t('entity.character.relationship.form.target')"
        >
          <li
            v-for="({ target, before, match, after }, index) in rows"
            :id="`${id}-${index}`"
            :key="`${target.type}-${target.id}`"
            role="option"
            :aria-selected="index === activeIndex"
            class="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1 aria-selected:bg-muted"
            data-testid="character-relationship-option"
            @mousedown.prevent
            @click="choose(target)"
            @pointermove="activeIndex = index"
          >
            <CharacterRelationshipPicture :target variant="thumbnail" />
            <span class="min-w-0 flex-1 leading-snug wrap-anywhere">
              {{ before }}<strong v-if="match">{{ match }}</strong
              >{{ after }}
              <span v-if="target.type === 'category'" class="block text-xs text-muted-foreground">
                {{ $t("entity.category.nameSingular") }}
              </span>
            </span>
            <span
              v-if="target.isPrivate"
              class="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"
            >
              <PhEyeClosed size="14" aria-hidden="true" />
              {{
                $t(
                  `entity.character.${target.type === "character" ? "private" : "category.form.isHidden"}`
                )
              }}
            </span>
          </li>
        </ul>
        <p v-else class="p-2" role="status" data-testid="character-relationship-none">
          {{ $t("entity.character.relationship.form.none") }}
        </p>
        <UiButton
          v-if="found.length > rows.length"
          type="button"
          size="sm"
          variant="ghost"
          class="mt-1 w-full"
          data-testid="character-relationship-more"
          @click="shownNb += ROWS"
        >
          {{ $t("entity.character.ages.showMore") }}
        </UiButton>
      </div>
    </template>
  </div>
</template>
