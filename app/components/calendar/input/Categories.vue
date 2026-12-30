<script lang="ts" setup>
import { CATEGORY_MAX, CATEGORY_NAME_MAX } from "@@/models/Category"
import {
  formCategoryIssues,
  isValidFormCategory,
  newCategoryColor,
  type FormCategory
} from "~/utils/category/categoryForm"

/**
 * A calendar's event categories: a name, a colour, and whether the category is hidden (its
 * events are then private)
 */
const categories = defineModel<FormCategory[]>({ required: true })

const { i18nPrefix = "entity.category.form" } = defineProps<{
  i18nPrefix?: string
  i18nValues?: Record<string, unknown>
}>()

const { t } = useI18n()
const errorsId = useId()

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
  return category.name.trim() || t(`${i18nPrefix}.unnamed`)
}

/** The issues as sentences, naming their category */
const issueMessages = computed(() =>
  issues.value.map((issue) =>
    t(`${i18nPrefix}.issues.${issue.code}`, {
      category: categoryName(categories.value[issue.category]!)
    })
  )
)

const hasInvalidFields = computed(() => !categories.value.every(isValidFormCategory))
</script>

<template>
  <div class="grid gap-4">
    <CalendarInputAccordionList
      v-model="categories"
      kind="category"
      :i18n-prefix
      :i18n-values
      :max="CATEGORY_MAX"
      :name-max="CATEGORY_NAME_MAX"
      :create="newCategory"
      :name-invalid="hasNameIssue"
      :errors-id="errorsId"
    >
      <template #mark="{ item: category }">
        <span
          class="bgc shrink-0 before:mr-0!"
          :class="`element-${category.color}`"
          aria-hidden="true"
          data-testid="category-mark"
        />
      </template>
      <template #default="{ item: category, id }">
        <div class="sm:col-span-2 flex items-center gap-3">
          <UiSwitch :id="`${id}-hidden`" v-model="category.hidden" data-testid="category-hidden" />
          <UiLabel :for="`${id}-hidden`" class="font-normal">
            {{ t(`${i18nPrefix}.hiddenLabel`) }}
            <span class="block text-xs text-muted-foreground">
              {{ t(`${i18nPrefix}.hiddenHint`) }}
            </span>
          </UiLabel>
        </div>

        <UiLabel :for="`${id}-color`">
          {{ t("ui.colors.label") }}
        </UiLabel>
        <div class="sm:max-w-56" data-testid="category-color">
          <InputColor :id="`${id}-color`" v-model="category.color" theme="subtle" />
        </div>
      </template>
    </CalendarInputAccordionList>

    <!-- Every wrong name points here: the messages say which rule it breaks -->
    <div :id="errorsId" class="grid gap-2 empty:hidden">
      <FieldError v-if="hasInvalidFields" data-testid="categories-invalid-fields">
        {{ t(`${i18nPrefix}.invalidFields`, { max: CATEGORY_NAME_MAX }) }}
      </FieldError>
      <FieldError
        v-for="(message, index) in issueMessages"
        :key="`issue-${index}`"
        data-testid="categories-issue"
      >
        {{ message }}
      </FieldError>
    </div>
  </div>
</template>
