<script setup lang="ts">
import { PhCaretRight } from "@phosphor-icons/vue"
import {
  UiBreadcrumb,
  UiBreadcrumbItem,
  UiBreadcrumbLink,
  UiBreadcrumbList,
  UiBreadcrumbPage,
  UiBreadcrumbSeparator,
  UiButton,
  UiPagination,
  UiPaginationEllipsis,
  UiPaginationFirst,
  UiPaginationLast,
  UiPaginationList,
  UiPaginationListItem,
  UiPaginationNext,
  UiPaginationPrev
} from "#components"
import KitMatrix from "../components/KitMatrix.vue"
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"

const linkRow = [{ key: "link", label: "breadcrumb link" }]
/** As the search modal shows its results: 10 a page */
const pages = [
  { page: 1, label: "First page" },
  { page: 5, label: "A middle page" }
]
</script>

<template>
  <KitSection
    id="navigation"
    title="Navigation"
    description="Breadcrumbs (the page header) and pagination (the search modal)."
  >
    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Breadcrumb</h3>
      <KitThemed>
        <UiBreadcrumb>
          <UiBreadcrumbList>
            <UiBreadcrumbItem>
              <UiBreadcrumbLink href="#navigation">My profile</UiBreadcrumbLink>
            </UiBreadcrumbItem>
            <UiBreadcrumbSeparator><PhCaretRight /></UiBreadcrumbSeparator>
            <UiBreadcrumbItem>
              <UiBreadcrumbLink href="#navigation">Faerûn</UiBreadcrumbLink>
            </UiBreadcrumbItem>
            <UiBreadcrumbSeparator><PhCaretRight /></UiBreadcrumbSeparator>
            <UiBreadcrumbItem>
              <UiBreadcrumbPage>Harptos</UiBreadcrumbPage>
            </UiBreadcrumbItem>
          </UiBreadcrumbList>
        </UiBreadcrumb>
      </KitThemed>
    </div>

    <KitMatrix :rows="linkRow" :states="['default', 'hover', 'focus']" caption="Breadcrumb link">
      <template #default>
        <UiBreadcrumb>
          <UiBreadcrumbList>
            <UiBreadcrumbItem>
              <UiBreadcrumbLink href="#navigation">Faerûn</UiBreadcrumbLink>
            </UiBreadcrumbItem>
          </UiBreadcrumbList>
        </UiBreadcrumb>
      </template>
    </KitMatrix>

    <div v-for="{ page, label } in pages" :key="page" class="space-y-2">
      <h3 class="text-sm font-semibold">Pagination: {{ label }} of 10</h3>
      <KitThemed stack>
        <UiPagination
          v-slot="{ page: currentPage }"
          :default-page="page"
          :total="100"
          :items-per-page="10"
          :sibling-count="2"
          show-edges
        >
          <UiPaginationList v-slot="{ items }" class="flex flex-wrap items-center gap-1">
            <UiPaginationFirst />
            <UiPaginationPrev />
            <template v-for="(item, index) in items">
              <UiPaginationListItem
                v-if="item.type === 'page'"
                :key="index"
                :value="item.value"
                as-child
              >
                <UiButton
                  class="size-8 p-0 md:size-10"
                  :variant="item.value === currentPage ? 'default' : 'outline'"
                >
                  {{ item.value }}
                </UiButton>
              </UiPaginationListItem>
              <UiPaginationEllipsis v-else :key="item.type" :index="index" />
            </template>
            <UiPaginationNext />
            <UiPaginationLast />
          </UiPaginationList>
        </UiPagination>
      </KitThemed>
    </div>
  </KitSection>
</template>
