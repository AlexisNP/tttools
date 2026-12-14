<script lang="ts" setup>
import { CATEGORY_MAX, CATEGORY_NAME_MAX } from "@@/models/Category"
import {
  formCategoryIssues,
  isValidFormCategory,
  newCategoryColor,
  type FormCategory
} from "~/utils/categoryForm"

/**
 * A calendar's event categories: a name, a colour, and whether the category is hidden (its
 * events are then private)
 */
const categories = defineModel<FormCategory[]>({ required: true })

const { t } = useI18n()

/** A public category, in a colour no other category has yet */
function newCategory(name: string): FormCategory {
  return { name, color: newCategoryColor(categories.value), hidden: false }
}

const issues = computed(() => formCategoryIssues(categories.value))

/** Whether a category's name is missing, too long or used by another one */
function hasNameIssue(category: FormCategory, index: number): boolean {
  return !isValidFormCategory(category) || issues.value.some((issue) => issue.category === index)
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
    <CalendarInputAccordionList
      v-slot="{ item: category, id }"
      v-model="categories"
      kind="category"
      i18n-prefix="entity.category.form"
      :max="CATEGORY_MAX"
      :name-max="CATEGORY_NAME_MAX"
      :create="newCategory"
      :name-invalid="hasNameIssue"
    >
      <div class="sm:col-span-2 flex items-center gap-3">
        <UiSwitch :id="`${id}-hidden`" v-model="category.hidden" data-testid="category-hidden" />
        <UiLabel :for="`${id}-hidden`" class="font-normal">
          {{ t("entity.category.form.hiddenLabel") }}
          <span class="block text-xs text-muted-foreground">
            {{ t("entity.category.form.hiddenHint") }}
          </span>
        </UiLabel>
      </div>

      <UiLabel :for="`${id}-color`">
        {{ t("ui.colors.label") }}
      </UiLabel>
      <div class="sm:max-w-56" data-testid="category-color">
        <InputColor :id="`${id}-color`" v-model="category.color" theme="subtle" />
      </div>
    </CalendarInputAccordionList>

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
