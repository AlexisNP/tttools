<script lang="ts" setup>
import { PhEyeClosed, PhPlus, PhTrash } from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"
import { CATEGORY_MAX, CATEGORY_NAME_MAX } from "@@/models/Category"
import {
  formCategoryIssues,
  isValidFormCategory,
  newCategoryColor,
  type FormCategory
} from "~/utils/categoryForm"

/**
 * A calendar's event categories: a name, a colour, and whether the category is hidden (its
 * events are then private). Each category is an accordion item: its name in the header, its
 * options inside.
 */
const categories = defineModel<FormCategory[]>({ required: true })

const { t } = useI18n()
const id = useId()

/**
 * A stable key per category (its index changes when one before it goes), for the list and the
 * accordion's open items
 */
const keys = new WeakMap<FormCategory, string>()
let lastKey = 0
function keyOf(category: FormCategory): string {
  const raw = toRaw(category)
  if (!keys.has(raw)) keys.set(raw, `${id}-category-${lastKey++}`)
  return keys.get(raw)!
}

/** Keys of the open items */
const openItems = ref<string[]>([])

const isFull = computed(() => categories.value.length >= CATEGORY_MAX)

/** The new category's name, typed above the list */
const newName = ref("")
const newNameInput = useTemplateRef<{ $el: HTMLInputElement }>("newNameInput")
const canAdd = computed(() => !isFull.value && !!newName.value.trim())

/** Adds a public category, in a colour no other category has yet, open to set its options */
function addCategory() {
  if (!canAdd.value) return

  const category: FormCategory = {
    name: newName.value.trim(),
    color: newCategoryColor(categories.value),
    hidden: false
  }
  categories.value.push(category)
  openItems.value.push(keyOf(category))
  newName.value = ""
  newNameInput.value?.$el.focus()
}

function removeCategory(index: number) {
  categories.value.splice(index, 1)
}

const issues = computed(() => formCategoryIssues(categories.value))

/** Whether a category's name is missing, too long or used by another one */
function hasNameIssue(index: number): boolean {
  return (
    !isValidFormCategory(categories.value[index]!) ||
    issues.value.some((issue) => issue.category === index)
  )
}

function categoryName(category: FormCategory): string {
  return category.name.trim() || t("entity.category.form.unnamed")
}

/** The issues as sentences, naming their category */
const issueMessages = computed(() =>
  issues.value.map((issue) =>
    t(`entity.category.form.issues.${issue.code}`, {
      category: categoryName(categories.value[issue.category]!)
    })
  )
)

const hasInvalidFields = computed(() => !categories.value.every(isValidFormCategory))
</script>

<template>
  <div class="grid gap-4">
    <p class="text-sm text-muted-foreground">
      {{ t("entity.category.form.description") }}
    </p>

    <div class="grid gap-2">
      <UiLabel :for="`${id}-new-category-name`" class="font-bold">
        {{ t("entity.category.form.newLabel") }}
      </UiLabel>
      <div class="flex gap-2">
        <UiInput
          :id="`${id}-new-category-name`"
          ref="newNameInput"
          v-model="newName"
          type="text"
          :maxlength="CATEGORY_NAME_MAX"
          :placeholder="t('entity.category.form.namePlaceholder')"
          data-testid="new-category-name"
          @keydown.enter.prevent="addCategory"
        />
        <UiButton
          type="button"
          size="icon"
          class="shrink-0"
          :disabled="!canAdd"
          :aria-label="t('entity.category.form.add')"
          data-testid="add-category"
          @click="addCategory"
        >
          <PhPlus size="18" weight="bold" />
        </UiButton>
      </div>
      <p v-if="isFull" class="text-sm text-muted-foreground" data-testid="categories-full">
        {{ t("entity.category.form.full", { max: CATEGORY_MAX }) }}
      </p>
    </div>

    <UiAccordion
      v-if="categories.length"
      v-model="openItems"
      type="multiple"
      class="rounded-md border border-border divide-y divide-border"
      data-testid="categories"
    >
      <UiAccordionItem
        v-for="(category, index) in categories"
        :key="keyOf(category)"
        :value="keyOf(category)"
        class="p-2"
        data-testid="category"
      >
        <UiAccordionHeader>
          <UiAccordionTrigger data-testid="category-toggle">
            <span class="sr-only">
              {{ t("entity.category.form.toggle", { category: categoryName(category) }) }}
            </span>
          </UiAccordionTrigger>
          <div class="relative min-w-0 flex-1">
            <UiInput
              v-model="category.name"
              type="text"
              :maxlength="CATEGORY_NAME_MAX"
              class="h-9"
              :class="cn({ 'border-destructive': hasNameIssue(index), 'pr-9': category.hidden })"
              :placeholder="t('entity.category.form.namePlaceholder')"
              :aria-label="t('entity.category.form.name')"
              data-testid="category-name"
            />
            <PhEyeClosed
              v-if="category.hidden"
              size="18"
              class="absolute right-3 top-1/2 -translate-y-1/2 opacity-60"
              :aria-label="t('entity.category.form.isHidden')"
              role="img"
              data-testid="category-hidden-mark"
            />
          </div>
          <UiButton
            type="button"
            variant="destructive"
            size="icon"
            class="size-9 shrink-0"
            :aria-label="t('entity.category.form.deleteOne', { category: categoryName(category) })"
            data-testid="category-delete"
            @click="removeCategory(index)"
          >
            <PhTrash size="18" />
          </UiButton>
        </UiAccordionHeader>

        <!-- Labels above their fields on phones, beside them from sm -->
        <UiAccordionContent
          class="grid sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center gap-x-4 gap-y-2 pt-3 pb-1 px-1 sm:pl-10 sm:pr-11"
        >
          <div class="sm:col-span-2 flex items-center gap-3">
            <UiSwitch
              :id="`${keyOf(category)}-hidden`"
              v-model="category.hidden"
              data-testid="category-hidden"
            />
            <UiLabel :for="`${keyOf(category)}-hidden`" class="font-normal">
              {{ t("entity.category.form.hiddenLabel") }}
              <span class="block text-xs text-muted-foreground">
                {{ t("entity.category.form.hiddenHint") }}
              </span>
            </UiLabel>
          </div>

          <UiLabel :for="`${keyOf(category)}-color`">
            {{ t("ui.colors.label") }}
          </UiLabel>
          <div class="sm:max-w-56" data-testid="category-color">
            <InputColor :id="`${keyOf(category)}-color`" v-model="category.color" theme="subtle" />
          </div>
        </UiAccordionContent>
      </UiAccordionItem>
    </UiAccordion>

    <p v-else class="text-center italic opacity-50" data-testid="categories-empty">
      {{ t("entity.category.form.empty") }}
    </p>

    <p
      v-if="hasInvalidFields"
      class="text-sm text-destructive"
      data-testid="categories-invalid-fields"
    >
      {{ t("entity.category.form.invalidFields", { max: CATEGORY_NAME_MAX }) }}
    </p>
    <p
      v-for="(message, index) in issueMessages"
      :key="`issue-${index}`"
      class="text-sm text-destructive"
      data-testid="categories-issue"
    >
      {{ message }}
    </p>
  </div>
</template>
