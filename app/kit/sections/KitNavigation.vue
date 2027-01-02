<script setup lang="ts">
import { PhCaretRight, PhDownloadSimple, PhTrash } from "@phosphor-icons/vue"
import {
  ListBulkBar,
  ListCategoryHeader,
  ListPagination,
  ListSearchField,
  ListSelectAll,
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
import { currentPageFill } from "@/lib/interactive"
import KitMatrix from "../components/KitMatrix.vue"
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"

const linkRow = [{ key: "link", label: "breadcrumb link" }]
/** As the search modal shows its results: 10 a page */
const pages = [
  { page: 1, label: "First page" },
  { page: 5, label: "A middle page" }
]
const listPage = ref(2)
const search = ref("")
const allSelected = ref<boolean | "indeterminate">("indeterminate")
const categories = [
  { id: 1, name: "crew", color: "sky" as const },
  { id: 2, name: "forgers", color: "violet" as const, hidden: true },
  null
]
</script>

<template>
  <KitSection
    id="navigation"
    title="Navigation"
    description="Breadcrumbs (the page header), pagination (the search modal, the lists) and the parts of a list: search, selection, category headers."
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
                <UiButton :class="['size-8 p-0 md:size-10', currentPageFill]" variant="outline">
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

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Pagination of a list (the events and characters pages)</h3>
      <KitThemed stack>
        <ListPagination v-model:page="listPage" :total="230" :page-size="50" />
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Search, selection and category headers of a list</h3>
      <KitThemed stack>
        <div class="grid gap-4">
          <ListSearchField v-model="search" kind="characters" label="Search characters" />
          <ListSelectAll
            v-model="allSelected"
            kind="characters"
            label="Select all"
            count-text="12 characters"
          />
          <ListCategoryHeader
            v-for="category in categories"
            :key="category?.id ?? 'none'"
            :category
            none-text="No category"
            count-text="4 characters"
            private-text="Private category"
          />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Selection bar of a list, at the bottom of the window</h3>
      <KitThemed v-slot="{ theme }" stack>
        <ListBulkBar
          kind="characters"
          :region-label="`Edit several characters, ${theme}`"
          selected-text="3 characters selected"
          clear-text="Clear the selection"
          edit-text="Edit 3 characters"
        />
        <ListBulkBar
          kind="characters"
          :region-label="`Edit or export several characters, ${theme}`"
          selected-text="3 characters selected"
          clear-text="Clear the selection"
          edit-text="Edit 3 characters"
        >
          <template #actions>
            <UiButton type="button" variant="outline" class="gap-1.5 max-md:flex-auto">
              <PhDownloadSimple size="16" aria-hidden="true" />
              Export
            </UiButton>
          </template>
        </ListBulkBar>
        <ListBulkBar
          kind="events"
          :region-label="`Edit or delete several events, ${theme}`"
          selected-text="3 events selected"
          clear-text="Clear the selection"
          edit-text="Edit 3 events"
          edit-short-text="Edit"
        >
          <template #actions>
            <UiButton type="button" variant="destructive" class="gap-1.5 max-md:flex-auto">
              <PhTrash size="16" aria-hidden="true" />
              Delete
            </UiButton>
          </template>
        </ListBulkBar>
      </KitThemed>
    </div>
  </KitSection>
</template>
