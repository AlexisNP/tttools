<script lang="ts" setup>
import { cn } from "@/lib/utils"
import { type RPGColor, rpgColors } from "@@/models/Color"

const {
  id,
  theme = "normal",
  position = "popper",
  clearable = false
} = defineProps<{
  id: string
  theme?: "normal" | "subtle"
  position?: "item-aligned" | "popper" | undefined
  /** Offers "No colour" first, for an optional colour (the model is then undefined) */
  clearable?: boolean
}>()

const model = defineModel<RPGColor | undefined>()

/** The select's value: "none" stands for no colour, which shows as white unless clearable */
const selected = computed<string>({
  get: () => model.value ?? (clearable ? "none" : "white"),
  set: (value) => {
    model.value = value === "none" ? undefined : (value as RPGColor)
  }
})
</script>

<template>
  <UiSelect v-model="selected">
    <UiSelectTrigger :id :class="cn({ 'h-9': theme === 'subtle' })">
      <UiSelectValue
        :placeholder="$t('ui.colors.selectOne')"
        class="bgc"
        :class="cn(`element-${selected}`)"
      />
    </UiSelectTrigger>
    <UiSelectContent :position>
      <UiSelectGroup>
        <UiSelectItem v-if="clearable" value="none" class="bgc element-none">
          {{ $t("ui.colors.none") }}
        </UiSelectItem>
        <UiSelectItem
          v-for="color in rpgColors"
          :key="color"
          :value="color"
          class="bgc"
          :class="cn(`element-${color}`)"
        >
          {{ $t(`ui.colors.${color}`) }}
        </UiSelectItem>
      </UiSelectGroup>
    </UiSelectContent>
  </UiSelect>
</template>
