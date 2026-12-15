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
      class="h-4 p-1 ml-1 grid place-items-center text-[0.7em] leading-none font-semibold text-slate-600 bg-slate-100 border-slate-300 border rounded-[3px] shadow-xs group-hover:text-slate-700 group-hover:bg-slate-200 group-hover:border-slate-400 transition-colors"
    >
      <kbd class="-mt-0.5">{{ $t("ui.searchShortcut.label") }}</kbd>
    </span>
  </Primitive>
</template>
