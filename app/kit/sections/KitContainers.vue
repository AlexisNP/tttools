<script setup lang="ts">
import { PhUser } from "@phosphor-icons/vue"
import {
  UiAvatar,
  UiAvatarFallback,
  UiAvatarImage,
  UiButton,
  UiCard,
  UiCardContent,
  UiCardFooter,
  UiCardHeader,
  UiCardTitle
} from "#components"
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"

/** A drawn portrait: the kit makes no request outside the app */
const portrait = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#7c3aed"/><circle cx="20" cy="15" r="7" fill="#fde68a"/><rect x="9" y="25" width="22" height="15" rx="7" fill="#fde68a"/></svg>'
)}`

const sizes = ["sm", "base", "lg"] as const
const shapes = ["circle", "square"] as const
</script>

<template>
  <KitSection id="containers" title="Containers" description="Cards and avatars.">
    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Card</h3>
      <KitThemed>
        <UiCard class="max-w-sm">
          <UiCardHeader>
            <UiCardTitle>Harptos</UiCardTitle>
          </UiCardHeader>
          <UiCardContent class="text-sm text-muted-foreground">
            12 months of 30 days and 5 festivals.
          </UiCardContent>
          <UiCardFooter class="gap-2">
            <UiButton size="sm">Open</UiButton>
            <UiButton size="sm" variant="outline">Edit</UiButton>
          </UiCardFooter>
        </UiCard>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Avatar (image, then fallback)</h3>
      <KitThemed>
        <div class="space-y-3">
          <div v-for="shape in shapes" :key="shape" class="flex flex-wrap items-center gap-4">
            <span class="w-14 text-xs text-muted-foreground">{{ shape }}</span>
            <template v-for="size in sizes" :key="size">
              <UiAvatar :size="size" :shape="shape">
                <UiAvatarImage :src="portrait" alt="" />
                <UiAvatarFallback><PhUser weight="fill" /></UiAvatarFallback>
              </UiAvatar>
              <UiAvatar :size="size" :shape="shape">
                <UiAvatarFallback><PhUser weight="fill" /></UiAvatarFallback>
              </UiAvatar>
            </template>
          </div>
          <div class="flex items-center gap-2">
            <span class="w-14 text-xs text-muted-foreground">sidebar</span>
            <UiAvatar size="sm" class="shrink-0 rounded-sm ring-[.2rem] ring-primary">
              <UiAvatarImage :src="portrait" alt="" />
              <UiAvatarFallback><PhUser size="16" weight="fill" /></UiAvatarFallback>
            </UiAvatar>
            <span class="text-xs">Alexandra (as in the sidebar's account menu)</span>
          </div>
        </div>
      </KitThemed>
    </div>
  </KitSection>
</template>
