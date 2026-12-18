<script setup lang="ts">
import {
  FieldError,
  UiCheckbox,
  UiInput,
  UiLabel,
  UiSelect,
  UiSelectContent,
  UiSelectGroup,
  UiSelectItem,
  UiSelectTrigger,
  UiSelectValue,
  UiSwitch,
  UiTagsInput,
  UiTagsInputInput,
  UiTagsInputItem,
  UiTagsInputItemDelete,
  UiTagsInputItemText
} from "#components"
import KitMatrix from "../components/KitMatrix.vue"
import KitSection from "../components/KitSection.vue"
import KitSpecimen from "../components/KitSpecimen.vue"
import KitThemed from "../components/KitThemed.vue"

const fieldStates = ["placeholder", "filled", "hover", "focus", "disabled"]

/**
 * The plain field, the wrong field as UiInput draws it (`aria-invalid`), then the three ways
 * forms still mark a wrong field by hand
 */
const inputRows = [
  { key: "plain", label: "plain", class: "", required: false },
  {
    key: "aria-invalid",
    label: "aria-invalid (fieldInvalid)",
    class: "",
    required: false,
    invalid: true
  },
  {
    key: "border-destructive",
    label: "border-destructive (SeasonStart.vue:84)",
    class: "border-destructive",
    required: false
  },
  {
    key: "border-red-600",
    label: "border-red-600 (MonthList.vue:126)",
    class: "border-red-600",
    required: false
  },
  {
    key: "invalid",
    label: "required + invalid:border-red-600 (TodaySelect.vue:91)",
    class: "invalid:border-red-600",
    required: true
  }
]

const checkRows = [
  { key: "checkbox", label: "Checkbox" },
  { key: "switch", label: "Switch" }
]
const checkStates = [
  "default",
  "checked",
  "hover",
  "checked+hover",
  "focus",
  "disabled",
  "checked+disabled"
]

const selectRows = [
  { key: "placeholder", label: "placeholder" },
  { key: "value", label: "value" },
  { key: "invalid", label: "aria-invalid" }
]

const tagRows = [
  { key: "text", label: "text tags (ItemText + ItemDelete)" },
  { key: "category", label: "category tags (CalendarSearch)" }
]

const months = ref("primo")
const categories = ref(["Feast", "War"])
const sampleCategories = [
  { name: "feast", color: "lime" },
  { name: "war", color: "red" }
]
</script>

<template>
  <KitSection
    id="fields"
    title="Fields"
    description="Inputs, labels, checkboxes, switches, selects and tags inputs."
  >
    <KitMatrix :rows="inputRows" :states="fieldStates" caption="Input" stack>
      <template #default="{ row, state, has }">
        <UiInput
          :model-value="
            state === 'placeholder' || (row.required && state !== 'filled') ? '' : 'Primo'
          "
          :placeholder="'Month name'"
          :aria-label="`Month name, ${row.label}, ${state}`"
          :required="row.required"
          :aria-invalid="'invalid' in row ? 'true' : undefined"
          :disabled="has('disabled')"
          :class="row.class"
          class="w-40"
        />
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">A wrong field with its error (FieldError)</h3>
      <KitThemed v-slot="{ theme }">
        <div class="grid max-w-sm gap-2">
          <UiLabel :for="`kit-error-name-${theme}`">Month name</UiLabel>
          <UiInput
            :id="`kit-error-name-${theme}`"
            model-value="Primo"
            aria-invalid="true"
            :aria-describedby="`kit-error-message-${theme}`"
          />
          <FieldError :id="`kit-error-message-${theme}`">
            Another month already has this name.
          </FieldError>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Label</h3>
      <KitThemed v-slot="{ theme }">
        <div class="flex flex-wrap items-center gap-8">
          <div class="grid gap-2">
            <UiLabel :for="`kit-label-name-${theme}`">Calendar name</UiLabel>
            <UiInput :id="`kit-label-name-${theme}`" placeholder="Harptos" class="w-48" />
          </div>
          <div class="flex items-center gap-2">
            <UiCheckbox :id="`kit-label-disabled-${theme}`" disabled />
            <UiLabel :for="`kit-label-disabled-${theme}`">Label of a disabled peer</UiLabel>
          </div>
        </div>
      </KitThemed>
    </div>

    <KitMatrix :rows="checkRows" :states="checkStates" caption="Checkbox and switch" stack>
      <template #default="{ row, state, has, theme }">
        <div class="flex items-center gap-2">
          <UiCheckbox
            v-if="row.key === 'checkbox'"
            :id="`kit-check-${state}-${theme}`"
            :model-value="has('checked')"
            :disabled="has('disabled')"
          />
          <UiSwitch
            v-else
            :id="`kit-switch-${state}-${theme}`"
            :model-value="has('checked')"
            :disabled="has('disabled')"
          />
          <UiLabel :for="`kit-${row.key === 'checkbox' ? 'check' : 'switch'}-${state}-${theme}`">
            Private
          </UiLabel>
        </div>
      </template>
    </KitMatrix>

    <KitMatrix
      :rows="selectRows"
      :states="['default', 'hover', 'focus', 'disabled']"
      caption="Select trigger"
      stack
    >
      <template #default="{ row, state, has }">
        <UiSelect
          :model-value="row.key === 'value' ? 'primo' : undefined"
          :disabled="has('disabled')"
        >
          <UiSelectTrigger
            class="w-40"
            :aria-label="`Month, ${row.label}, ${state}`"
            :aria-invalid="row.key === 'invalid' ? 'true' : undefined"
          >
            <UiSelectValue placeholder="Pick a month" />
          </UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem value="primo">Primo</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Select (live)</h3>
      <KitThemed>
        <UiSelect v-model="months">
          <UiSelectTrigger class="w-56" aria-label="Month">
            <UiSelectValue />
          </UiSelectTrigger>
          <UiSelectContent>
            <UiSelectGroup>
              <UiSelectItem value="primo">Primo</UiSelectItem>
              <UiSelectItem value="secundo">Secundo</UiSelectItem>
              <UiSelectItem value="tertio" disabled>Tertio (disabled)</UiSelectItem>
              <UiSelectItem value="midwinter">Midwinter</UiSelectItem>
            </UiSelectGroup>
          </UiSelectContent>
        </UiSelect>
      </KitThemed>
    </div>

    <KitMatrix
      :rows="tagRows"
      :states="['default', 'hover', 'focus', 'disabled']"
      caption="Tags input (forcing applies to every element in the cell)"
      stack
    >
      <template #default="{ row, has }">
        <UiTagsInput
          v-if="row.key === 'text'"
          :model-value="['Feast', 'War']"
          :disabled="has('disabled')"
          class="w-64"
        >
          <UiTagsInputItem v-for="tag in ['Feast', 'War']" :key="tag" :value="tag">
            <UiTagsInputItemText />
            <UiTagsInputItemDelete :aria-label="`Remove ${tag}`" />
          </UiTagsInputItem>
          <UiTagsInputInput placeholder="Categories" class="min-w-16" />
        </UiTagsInput>
        <UiTagsInput
          v-else
          :model-value="sampleCategories.map((c) => c.name)"
          :disabled="has('disabled')"
          class="w-64"
        >
          <UiTagsInputItem v-for="cat in sampleCategories" :key="cat.name" :value="cat.name">
            <button
              type="button"
              class="bgc cursor-pointer px-2 capitalize"
              :class="`element-${cat.color}`"
            >
              {{ cat.name }}
            </button>
          </UiTagsInputItem>
          <UiTagsInputInput placeholder="Categories" class="min-w-16" />
        </UiTagsInput>
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Tags input (live, and empty)</h3>
      <KitThemed>
        <div class="flex flex-wrap items-start gap-6">
          <UiTagsInput v-model="categories" class="w-64">
            <UiTagsInputItem v-for="tag in categories" :key="tag" :value="tag">
              <UiTagsInputItemText />
              <UiTagsInputItemDelete :aria-label="`Remove ${tag}`" />
            </UiTagsInputItem>
            <UiTagsInputInput placeholder="Add a category" class="min-w-16" />
          </UiTagsInput>
          <UiTagsInput :model-value="[]" class="w-64">
            <UiTagsInputInput placeholder="No tags yet" class="min-w-16" />
          </UiTagsInput>
          <KitSpecimen state="hover" label="Tag delete button, hovered">
            <UiTagsInput :model-value="['Feast']" class="w-40">
              <UiTagsInputItem value="Feast">
                <UiTagsInputItemText />
                <UiTagsInputItemDelete aria-label="Remove Feast" />
              </UiTagsInputItem>
            </UiTagsInput>
          </KitSpecimen>
        </div>
      </KitThemed>
    </div>
  </KitSection>
</template>
