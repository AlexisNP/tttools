<script setup lang="ts">
import type { BreadcrumbItem } from "~/components/global/Breadcrumb.vue"

const {
  title,
  crumbs = [],
  sections = true
} = defineProps<{
  title: string
  crumbs?: BreadcrumbItem[]
  sections?: boolean
}>()

const { t } = useI18n()

const root = computed<BreadcrumbItem>(() => ({ label: t("admin.title"), to: "/admin" }))
</script>

<template>
  <header class="grid gap-4">
    <Breadcrumb :root :items="crumbs" />
    <Heading level="h1" class="max-w-4xl" data-testid="moderation-title">
      <span class="min-w-0 wrap-anywhere">{{ title }}</span>
    </Heading>
    <slot />
    <ModerationSectionNav v-if="sections" />
    <slot name="after" />
  </header>
</template>
