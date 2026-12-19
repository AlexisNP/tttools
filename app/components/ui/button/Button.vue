<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { Primitive, type PrimitiveProps } from "reka-ui"
import { type ButtonVariants, buttonVariants } from "."
import { cn } from "@/lib/utils"

interface Props extends PrimitiveProps {
  variant?: ButtonVariants["variant"]
  size?: ButtonVariants["size"]
  class?: HTMLAttributes["class"]
  searchSlash?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  as: "button"
})
</script>

<template>
  <Primitive
    :as="as"
    :as-child="asChild"
    :class="cn(buttonVariants({ variant, size }), props.class, 'group')"
    :aria-keyshortcuts="props.searchSlash ? $t('ui.searchShortcut.keys') : undefined"
  >
    <slot />

    <span
      v-if="props.searchSlash"
      class="ml-1 grid h-4 place-items-center rounded-sm border border-current/50 p-1 text-[0.7em] leading-none font-semibold"
    >
      <kbd class="-mt-0.5">{{ $t("ui.searchShortcut.label") }}</kbd>
    </span>
  </Primitive>
</template>
