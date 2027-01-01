<script lang="ts" setup>
import { PhEyeClosed } from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { eventCategories, isSecretCategory } from "@@/models/Category"

const { event } = defineProps<{ event: CalendarEvent }>()

const categories = computed(() => eventCategories(event))
</script>

<template>
  <ul v-if="categories.length" class="flex flex-wrap gap-1" data-testid="event-categories">
    <li v-for="category in categories" :key="category.id" class="min-w-0">
      <UiBadge
        :class="
          cn(
            'gap-1 border-current text-inherit lowercase wrap-anywhere',
            category.id === event.category?.id && 'font-bold'
          )
        "
        variant="outline"
      >
        {{ category.name }}
        <PhEyeClosed
          v-if="isSecretCategory(category)"
          size="14"
          class="shrink-0"
          role="img"
          :aria-label="$t('entity.category.hidden')"
          data-testid="event-category-secret"
        />
      </UiBadge>
    </li>
  </ul>
</template>
