<script setup lang="ts">
import { PhLayout } from "@phosphor-icons/vue"
import {
  Breadcrumb,
  Heading,
  LanguageMenu,
  Navbar,
  NavbarMenuButton,
  ModerationSidebarLink,
  Sidebar,
  SidebarMenu,
  ThemeToggle
} from "#components"
import { cn } from "@/lib/utils"
import { focusRing, navLink, sidebarLink } from "@/lib/interactive"
import KitMatrix from "../components/KitMatrix.vue"
import KitPhoneFrame from "../components/KitPhoneFrame.vue"
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"

const levels = ["h0", "h1", "h2", "h3"] as const

/** Static copies of the links: on the kit's own page, no link of the app is the current one */
const linkRows = [
  { key: "link", label: "link", current: false },
  { key: "current", label: "current page", current: true }
]
const linkStates = ["default", "hover", "focus"]

const themeRows = [
  { key: "dark", label: "dark" },
  { key: "light", label: "light" },
  { key: "system", label: "system" }
] as const

const menuButtonRows = [
  { key: "closed", label: "closed" },
  { key: "open", label: "open" }
]

const themeSizes = ["icon-xs", "icon-sm", "icon"] as const

const moderationSummary = {
  openReports: 7,
  openReportItems: 4,
  waitingForReview: 3,
  reviewRequests: 2,
  hidden: 2
}

const crumbs = [
  { label: "Kit world", to: "/kit" },
  { label: "Gregorian calendar", to: "/kit" },
  { translateKey: "events", to: "/kit" },
  { translateKey: "orphans" }
]
</script>

<template>
  <KitSection
    id="chrome"
    title="App chrome"
    description="Headings, the page breadcrumb, the public pages' navbar with the mark, the theme toggle, the language menu and, on phones, its menu, and the sidebar. The current link is underlined in the navbar, and has an ink rule in the sidebar."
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
      <h3 class="text-sm font-semibold">Navbar on a phone (below 768 px), closed and open</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        The links and the dashboard button move into a panel that covers the page under the navbar.
        The burger turns into a cross while it is open.
      </p>
      <KitThemed>
        <div class="flex flex-wrap items-start gap-6">
          <KitPhoneFrame>
            <div class="overflow-hidden rounded-lg border">
              <Navbar />
            </div>
          </KitPhoneFrame>
          <KitPhoneFrame>
            <div
              class="relative h-[420px] overflow-hidden rounded-lg border"
              style="--navbar-viewport: 420px"
            >
              <Navbar :open="true" />
            </div>
          </KitPhoneFrame>
        </div>
      </KitThemed>
    </div>

    <KitMatrix
      :rows="menuButtonRows"
      :states="['default', 'hover', 'focus', 'active']"
      caption="Navbar menu button"
    >
      <template #default="{ row }">
        <NavbarMenuButton :open="row.key === 'open'" />
      </template>
    </KitMatrix>

    <KitMatrix
      :rows="[...themeRows]"
      :states="['default', 'hover', 'focus', 'active']"
      caption="Theme toggle (rows are the chosen theme; a click moves to the next one)"
    >
      <template #default="{ row }">
        <ThemeToggle :model-value="row.key" />
      </template>
    </KitMatrix>

    <KitMatrix
      :rows="[{ key: 'sizes', label: 'dark' }]"
      :states="[...themeSizes]"
      caption="Theme toggle sizes"
    >
      <template #default="{ state }">
        <ThemeToggle model-value="dark" :size="state as (typeof themeSizes)[number]" />
      </template>
    </KitMatrix>

    <KitMatrix
      :rows="[{ key: 'language', label: 'language' }]"
      :states="['default', 'hover', 'focus', 'active']"
      caption="Language menu (a choice changes the kit's language too)"
    >
      <template #default>
        <LanguageMenu />
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Footer (the public pages)</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        An ink line that climbs into the range; under it one line about the site and the navbar's
        links.
      </p>
      <KitThemed stack><PublicFooter /></KitThemed>
    </div>

    <KitMatrix :rows="linkRows" :states="linkStates" caption="Navbar link">
      <template #default="{ row }">
        <a
          href="#chrome"
          :aria-current="row.current ? 'page' : undefined"
          :class="cn('block p-1 text-sm', navLink, focusRing)"
        >
          Explore
        </a>
      </template>
    </KitMatrix>

    <KitMatrix :rows="linkRows" :states="[...linkStates, 'active']" caption="Sidebar menu link">
      <template #default="{ row }">
        <a
          href="#chrome"
          :aria-current="row.current ? 'page' : undefined"
          :class="
            cn(
              'flex h-8 w-40 items-center gap-1.5 rounded-r-sm px-2 text-sm',
              sidebarLink,
              focusRing
            )
          "
        >
          <PhLayout :size="18" />
          Projects
        </a>
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Sidebar, and its menu</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        Shown once, in the page's mode: it holds the sheet that phones open (from the calendar's
        menu above too). The sidebar itself is hidden below 768 px; its menu shows in it and in that
        sheet. Moderators also have "Moderation" and its pages, indented on a hairline under the
        shield (on the right: a copy for a moderator on the Reports page).
      </p>
      <div class="flex gap-8">
        <div class="relative flex h-[600px] rounded-lg border">
          <Sidebar />
        </div>
        <div class="w-48 rounded-lg border p-2">
          <SidebarMenu />
        </div>
        <div class="w-48 self-start rounded-lg border bg-card p-2">
          <menu class="flex min-w-32 flex-col gap-0.5" aria-label="Sidebar menu of a moderator">
            <li class="w-full">
              <a
                href="#chrome"
                :class="
                  cn(
                    'flex h-8 w-full items-center gap-1.5 rounded-r-sm px-2 text-sm',
                    sidebarLink,
                    focusRing
                  )
                "
              >
                <PhLayout :size="18" />
                Projects
              </a>
            </li>
            <ModerationSidebarLink :summary="moderationSummary" current="reports" />
            <ModerationSidebarLink :summary="moderationSummary" :expanded="false" />
          </menu>
        </div>
      </div>
    </div>
  </KitSection>
</template>
