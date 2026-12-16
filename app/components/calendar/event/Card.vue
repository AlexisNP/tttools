<script lang="ts" setup>
import { cn } from "@/lib/utils"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { isPrivateEvent } from "@@/models/Category"

import { PhArrowSquareOut, PhMapPinArea, PhEye } from "@phosphor-icons/vue"

/**
 * An event as a card: its title, dates, place, categories and description. A button in the
 * search results (a click jumps to its date), an article where the card holds its own actions,
 * which a button cannot contain (the orphaned events page).
 */
const props = withDefaults(
  defineProps<{
    event: CalendarEvent
    as?: "button" | "article"
  }>(),
  { as: "article" }
)

/** Only game masters see it: it is hidden, or its category is */
const isPrivate = computed(() => isPrivateEvent(props.event))
</script>

<template>
  <component
    :is="as"
    :type="as === 'button' ? 'button' : undefined"
    class="event-callout group relative block w-full text-left py-2 px-3 md:py-3 md:px-4 transition-colors"
    :class="
      cn(event.category ? `element-${event.category.color}` : '', {
        'pt-4 is-hidden': isPrivate,
        'cursor-pointer': as === 'button'
      })
    "
  >
    <div class="flex gap-2 items-center mb-1">
      <h2
        class="font-semibold md:font-bold md:text-lg underline-offset-4"
        :class="{ 'group-hover:underline': as === 'button' }"
      >
        {{ event.title }}
      </h2>
      <div v-if="event.wiki">
        <UiButton variant="link" size="xs" as-child class="text-inherit">
          <a :href="event.wiki" target="_blank">
            Wiki
            <PhArrowSquareOut size="16" weight="fill" />
          </a>
        </UiButton>
      </div>
    </div>

    <div class="flex gap-2 items-center justify-between mb-2 md:mb-1">
      <div>
        <slot name="date" />
      </div>
      <div v-if="isPrivate" class="flex justify-end">
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiBadge class="flex gap-1">
                <PhEye size="16" weight="fill" /> {{ $t("entity.calendar.event.isHidden") }}
              </UiBadge>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>
                {{
                  event.hidden
                    ? $t("entity.calendar.event.hiddenTooltip")
                    : $t("entity.calendar.event.hiddenByCategoryTooltip", {
                        category: event.category?.name
                      })
                }}
              </p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>
      </div>
    </div>

    <div class="mb-1 flex gap-x-2 items-center">
      <template v-if="event.location">
        <p class="w-fit text-xs md:text-sm italic opacity-75 flex items-center gap-1">
          <PhMapPinArea size="16" weight="fill" /> {{ event.location }}
        </p>
      </template>
      <slot name="meta" />
    </div>

    <div v-if="event.category || event.secondaryCategories" class="absolute top-3 right-4">
      <ul class="flex gap-1">
        <li v-if="event.category">
          <UiBadge
            class="mix-blend-luminosity font-bold bg-gray-300 dark:bg-gray-800 lowercase"
            variant="secondary"
          >
            {{ event.category?.name }}
          </UiBadge>
        </li>

        <li v-for="cat in event.secondaryCategories" :key="cat.id">
          <UiBadge
            class="mix-blend-luminosity bg-gray-300 dark:bg-gray-800 lowercase"
            variant="secondary"
          >
            {{ cat.name }}
          </UiBadge>
        </li>
      </ul>
    </div>

    <div v-if="event.description" class="text-xs md:text-sm">
      <hr class="my-3 md:my-2 border-white opacity-50" />
      <RichText class="content-editor opacity-75" :html="event.description" />
    </div>

    <div v-if="$slots.actions" class="mt-3 flex flex-wrap gap-2">
      <slot name="actions" />
    </div>
  </component>
</template>
