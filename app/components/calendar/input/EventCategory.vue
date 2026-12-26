<script lang="ts" setup>
import { PhCaretDown, PhXCircle } from "@phosphor-icons/vue"
import type { ComponentPublicInstance } from "vue"
import { cn } from "@/lib/utils"
import type { Category } from "@@/models/Category"

const isPopoverOpen = ref<boolean>(false)

const props = defineProps<{
  placeholder?: string
}>()

const model = defineModel<Category | null>()

const { categories: availableCategories } = storeToRefs(useCalendar())

const searchTerm = ref<string>("")

const trigger = useTemplateRef<ComponentPublicInstance>("trigger")

function handleCatSelect() {
  isPopoverOpen.value = false
}

function handleRemove() {
  model.value = null
  trigger.value?.$el.focus()
}

const filteredCategories = computed(() =>
  searchTerm.value === ""
    ? availableCategories.value
    : availableCategories.value.filter((category) => {
        return category.name.toLowerCase().includes(searchTerm.value.toLowerCase())
      })
)
</script>

<template>
  <UiPopover v-model:open="isPopoverOpen">
    <div class="flex w-full min-w-0">
      <UiPopoverTrigger as-child>
        <UiButton
          ref="trigger"
          variant="outline"
          :aria-expanded="isPopoverOpen"
          :aria-label="
            model ? $t('entity.category.chosen', { category: capitalize(model.name) }) : undefined
          "
          aria-controls="event-category"
          class="min-w-0 grow justify-between"
          :class="{ 'rounded-tr-none rounded-br-none': model }"
        >
          <template v-if="!model">
            {{ props.placeholder }}
          </template>
          <template v-else>
            <span class="bgc min-w-0 before:shrink-0" :class="cn(`element-${model.color}`)">
              <span class="truncate">{{ capitalize(model.name) }}</span>
            </span>
          </template>

          <PhCaretDown class="ml-2 size-4 shrink-0 opacity-50" />
        </UiButton>
      </UiPopoverTrigger>
      <UiButton
        v-if="model"
        type="button"
        variant="outline"
        class="rounded-tl-none rounded-bl-none px-2"
        :aria-label="$t('entity.category.remove')"
        data-testid="remove-category"
        @click="handleRemove"
      >
        <PhXCircle size="14" />
      </UiButton>
    </div>
    <UiPopoverContent
      id="event-category"
      align="start"
      side="bottom"
      :collision-padding="50"
      class="w-fit h-[33vh] p-0"
    >
      <UiCommand v-model="model" ignore-filter>
        <UiCommandInput v-model="searchTerm" :placeholder="$t('entity.category.search')" />
        <UiCommandEmpty>{{ $t("entity.category.notFoundAny") }}</UiCommandEmpty>
        <UiCommandList @escape-key-down="isPopoverOpen = false">
          <UiCommandGroup>
            <UiCommandItem
              v-for="category in filteredCategories"
              :key="category.id"
              :value="category"
              class="cursor-pointer"
              @select="handleCatSelect"
            >
              <span class="bgc" :class="cn(`element-${category.color}`)">
                {{ capitalize(category.name) }}
              </span>
            </UiCommandItem>
          </UiCommandGroup>
        </UiCommandList>
      </UiCommand>
    </UiPopoverContent>
  </UiPopover>
</template>
