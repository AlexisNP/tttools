<script setup lang="ts">
import { PhTrash } from "@phosphor-icons/vue"
import {
  UiAccordion,
  UiAccordionContent,
  UiAccordionHeader,
  UiAccordionItem,
  UiAccordionTrigger,
  UiButton,
  UiInput,
  UiTabs,
  UiTabsContent,
  UiTabsList,
  UiTabsTrigger
} from "#components"
import KitMatrix from "../components/KitMatrix.vue"
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"

const triggerRow = [{ key: "trigger", label: "trigger" }]
const accordionRows = [
  { key: "closed", label: "closed" },
  { key: "open", label: "open" }
]
const eras = ["Age of Dawn", "Age of Kings"]
</script>

<template>
  <KitSection
    id="disclosure"
    title="Disclosure"
    description="Tabs (ink when active) and accordions (the eras, seasons, moons and categories lists)."
  >
    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Tabs (live)</h3>
      <KitThemed>
        <UiTabs default-value="general" class="w-full max-w-md">
          <UiTabsList>
            <UiTabsTrigger value="general">General</UiTabsTrigger>
            <UiTabsTrigger value="months">Months</UiTabsTrigger>
            <UiTabsTrigger value="moons" disabled>Moons (disabled)</UiTabsTrigger>
          </UiTabsList>
          <UiTabsContent value="general" class="p-2 text-sm">General settings.</UiTabsContent>
          <UiTabsContent value="months" class="p-2 text-sm">The months.</UiTabsContent>
        </UiTabs>
      </KitThemed>
    </div>

    <KitMatrix
      :rows="triggerRow"
      :states="['default', 'active', 'hover', 'active+hover', 'focus', 'disabled']"
      caption="Tab trigger"
    >
      <template #default="{ has }">
        <UiTabs :default-value="has('active') ? 'events' : 'other'">
          <UiTabsList>
            <UiTabsTrigger value="events" :disabled="has('disabled')">Events</UiTabsTrigger>
          </UiTabsList>
        </UiTabs>
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Accordion (live, as the accordion lists build it)</h3>
      <KitThemed>
        <UiAccordion
          type="multiple"
          :default-value="[eras[1]!]"
          class="max-w-xl divide-y divide-border rounded-md border border-border"
        >
          <UiAccordionItem v-for="era in eras" :key="era" :value="era" class="p-2">
            <UiAccordionHeader>
              <UiAccordionTrigger>
                <span class="sr-only">Show the options of {{ era }}</span>
              </UiAccordionTrigger>
              <UiInput :model-value="era" :aria-label="`Name of ${era}`" class="h-9 flex-1" />
              <UiButton
                variant="destructive"
                size="icon"
                class="size-9 shrink-0"
                :aria-label="`Delete ${era}`"
              >
                <PhTrash size="18" />
              </UiButton>
            </UiAccordionHeader>
            <UiAccordionContent class="px-1 pt-3 pb-1 text-sm sm:pl-10">
              The era's options.
            </UiAccordionContent>
          </UiAccordionItem>
        </UiAccordion>
      </KitThemed>
    </div>

    <KitMatrix
      :rows="accordionRows"
      :states="['default', 'hover', 'focus', 'active', 'disabled']"
      caption="Accordion trigger"
    >
      <template #default="{ row, has }">
        <UiAccordion type="single" :default-value="row.key === 'open' ? 'item' : undefined">
          <UiAccordionItem value="item" :disabled="has('disabled')">
            <UiAccordionHeader>
              <UiAccordionTrigger>
                <span class="sr-only">Show the options</span>
              </UiAccordionTrigger>
            </UiAccordionHeader>
          </UiAccordionItem>
        </UiAccordion>
      </template>
    </KitMatrix>
  </KitSection>
</template>
