<script setup lang="ts">
import { Breadcrumb, Heading, Navbar, Sidebar, SidebarMenu } from "#components"
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"

const levels = ["h0", "h1", "h2", "h3"] as const

const crumbs = [
  { label: "Kit world", to: "/kit" },
  { label: "Gregorian calendar", to: "/kit" },
  { translateKey: "orphans" }
]
</script>

<template>
  <KitSection
    id="chrome"
    title="App chrome"
    description="Headings, the page breadcrumb, the public pages' navbar, and the sidebar."
  >
    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Heading, at each level</h3>
      <KitThemed>
        <div class="space-y-2">
          <Heading v-for="level in levels" :key="level" :level="level">
            {{ level }}: Gregorian calendar
          </Heading>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Breadcrumb (the page header)</h3>
      <KitThemed><Breadcrumb :items="crumbs" /></KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Navbar (the public pages)</h3>
      <KitThemed stack><Navbar /></KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Sidebar, and its menu</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        Shown once, in the page's mode: it holds the sheet that phones open (from the calendar's
        menu above too). The sidebar itself is hidden below 768 px; its menu only shows in that
        sheet.
      </p>
      <div class="flex gap-8">
        <div class="relative flex h-[600px] rounded-lg border">
          <Sidebar />
        </div>
        <div class="w-48 rounded-lg border p-2">
          <SidebarMenu />
        </div>
      </div>
    </div>
  </KitSection>
</template>
