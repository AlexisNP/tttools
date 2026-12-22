<script setup lang="ts">
import { cn } from "@/lib/utils"
import { currentPageFill } from "@/lib/interactive"

const { total, pageSize } = defineProps<{ total: number; pageSize: number }>()

const page = defineModel<number>("page", { required: true })
</script>

<template>
  <div v-if="total > pageSize" class="flex justify-end" data-testid="moderation-pagination">
    <UiPagination
      v-model:page="page"
      :total
      :items-per-page="pageSize"
      :sibling-count="1"
      show-edges
    >
      <UiPaginationList v-slot="{ items }" class="flex items-center gap-1">
        <UiPaginationPrev />
        <template v-for="(item, index) in items">
          <UiPaginationListItem
            v-if="item.type === 'page'"
            :key="index"
            :value="item.value"
            as-child
          >
            <UiButton :class="cn('size-8 md:size-10 p-0', currentPageFill)" variant="outline">
              {{ item.value }}
            </UiButton>
          </UiPaginationListItem>
          <UiPaginationEllipsis v-else :key="item.type" :index="index" />
        </template>
        <UiPaginationNext />
      </UiPaginationList>
    </UiPagination>
  </div>
</template>
