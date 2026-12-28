<script setup lang="ts">
import {
  FieldError,
  InputTitleField,
  UiCheckbox,
  UiInput,
  UiLabel,
  UiRadioGroup,
  UiRadioGroupItem,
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
  UiTagsInputItemText,
  UiTextarea
} from "#components"
import KitMatrix from "../components/KitMatrix.vue"
import KitSection from "../components/KitSection.vue"
import KitSpecimen from "../components/KitSpecimen.vue"
import KitThemed from "../components/KitThemed.vue"

const fieldStates = ["placeholder", "filled", "hover", "focus", "disabled"]

/** The plain field and the wrong field, as UiInput draws it from `aria-invalid` */
const inputRows = [
  { key: "plain", label: "plain", invalid: false },
  { key: "aria-invalid", label: "aria-invalid (fieldInvalid)", invalid: true }
]

const titleRows = [
  { key: "title", label: "title", size: "title" as const, invalid: false },
  { key: "title-invalid", label: "title, aria-invalid", size: "title" as const, invalid: true },
  { key: "line", label: "line", size: "line" as const, invalid: false },
  { key: "line-invalid", label: "line, aria-invalid", size: "line" as const, invalid: true }
]

const checkRows = [
  { key: "checkbox", label: "Checkbox" },
  { key: "radio", label: "Radio group item" },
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

const halfCheckedRows = [{ key: "select-all", label: "Checkbox" }]
const halfCheckedStates = [
  "half-checked",
  "half-checked+hover",
  "half-checked+focus",
  "half-checked+disabled"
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
const liveTitle = ref("")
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
    description="Inputs, text areas, labels, checkboxes, switches, selects and tags inputs."
  >
    <KitMatrix :rows="inputRows" :states="fieldStates" caption="Input" stack>
      <template #default="{ row, state, has }">
        <UiInput
          :model-value="state === 'placeholder' ? '' : 'Primo'"
          :placeholder="'Month name'"
          :aria-label="`Month name, ${row.label}, ${state}`"
          :aria-invalid="row.invalid ? 'true' : undefined"
          :disabled="has('disabled')"
          class="w-40"
        />
      </template>
    </KitMatrix>

    <KitMatrix :rows="inputRows" :states="fieldStates" caption="Text area (UiTextarea)" stack>
      <template #default="{ row, state, has }">
        <UiTextarea
          :model-value="state === 'placeholder' ? '' : 'Ads for a dice shop in every event.'"
          placeholder="Details"
          :aria-label="`Details, ${row.label}, ${state}`"
          :aria-invalid="row.invalid ? 'true' : undefined"
          :disabled="has('disabled')"
          class="w-56"
        />
      </template>
    </KitMatrix>

    <KitMatrix :rows="titleRows" :states="fieldStates" caption="Title field (TitleField)" stack>
      <template #default="{ row, state, has }">
        <InputTitleField
          :model-value="state === 'placeholder' ? '' : row.size === 'title' ? 'Market day' : 'Vel'"
          :size="row.size"
          :placeholder="row.size === 'title' ? 'Title' : 'Add a place'"
          :aria-label="`Event ${row.size === 'title' ? 'title' : 'place'}, ${row.label}, ${state}`"
          :aria-invalid="row.invalid ? 'true' : undefined"
          :disabled="has('disabled')"
          class="w-56"
        />
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Title field (live)</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        Required, at least 3 letters. The browser's own check turns the rule brick only once you
        have edited the field and left it (<code>:user-invalid</code>), never on a form just opened.
      </p>
      <KitThemed v-slot="{ theme }">
        <InputTitleField
          v-model="liveTitle"
          required
          minlength="3"
          placeholder="Title"
          :aria-label="`Event title, live (${theme})`"
          class="max-w-sm"
        />
      </KitThemed>
    </div>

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

    <KitMatrix :rows="checkRows" :states="checkStates" caption="Checkbox, radio and switch" stack>
      <template #default="{ row, state, has, theme }">
        <div class="flex items-center gap-2">
          <UiCheckbox
            v-if="row.key === 'checkbox'"
            :id="`kit-check-${state}-${theme}`"
            :model-value="has('checked')"
            :disabled="has('disabled')"
          />
          <UiRadioGroup
            v-else-if="row.key === 'radio'"
            :model-value="has('checked') ? 'spam' : undefined"
            :disabled="has('disabled')"
            :aria-label="`Reason, ${state}`"
          >
            <div class="flex items-center gap-2">
              <UiRadioGroupItem :id="`kit-radio-${state}-${theme}`" value="spam" />
              <UiLabel :for="`kit-radio-${state}-${theme}`">Spam or advertising</UiLabel>
            </div>
          </UiRadioGroup>
          <UiSwitch
            v-else
            :id="`kit-switch-${state}-${theme}`"
            :model-value="has('checked')"
            :disabled="has('disabled')"
          />
          <UiLabel
            v-if="row.key !== 'radio'"
            :for="`kit-${row.key === 'checkbox' ? 'check' : 'switch'}-${state}-${theme}`"
          >
            Private
          </UiLabel>
        </div>
      </template>
    </KitMatrix>

    <KitMatrix
      :rows="halfCheckedRows"
      :states="halfCheckedStates"
      caption="Half-checked checkbox (indeterminate), when only some of the list is selected"
      stack
    >
      <template #default="{ state, has, theme }">
        <div class="flex items-center gap-2">
          <UiCheckbox
            :id="`kit-half-${state}-${theme}`"
            model-value="indeterminate"
            :disabled="has('disabled')"
          />
          <UiLabel :for="`kit-half-${state}-${theme}`">Select all</UiLabel>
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
