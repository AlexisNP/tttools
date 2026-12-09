<script lang="ts" setup>
import { cn } from "@/lib/utils"
import { WORLD_BANNER_BUCKET } from "@@/models/World"

/**
 * A world's banner: the top of the world page, or the header of the world card. The image fades
 * out at the bottom with a mask, not a gradient overlay, so it blends into whatever is behind
 * it (the page, a card's tint or hover colour, dark mode) without knowing that colour. It fades
 * in once loaded, when the user allows motion. It is decorative: the world's name is next to it.
 */
const props = defineProps<{
  /** Path in the `world-banners` bucket */
  path: string
  variant: "page" | "card"
}>()

const supabase = useSupabaseClient()
// Built from the path (no request): the storage URL differs between local and production
const src = computed(
  () => supabase.storage.from(WORLD_BANNER_BUCKET).getPublicUrl(props.path).data.publicUrl
)

const isLoaded = ref(false)
/** A missing file (deleted, or a failed save) shows nothing rather than a broken image */
const hasFailed = ref(false)
const image = useTemplateRef<HTMLImageElement>("image")

// The world page is rendered on the server: the image can finish loading before Vue hydrates
// and listens to `load`, which then never comes and would leave it invisible
onMounted(() => {
  if (image.value?.complete && image.value.naturalWidth > 0) isLoaded.value = true
})

// A new banner fades in again
watch(
  () => props.path,
  () => {
    isLoaded.value = false
    hasFailed.value = false
  }
)
</script>

<template>
  <div
    v-if="!hasFailed"
    data-testid="world-banner"
    :class="
      cn(
        'overflow-hidden pointer-events-none',
        variant === 'card' ? 'h-28 sm:h-32 rounded-t-lg' : 'h-26 sm:h-34 md:h-46'
      )
    "
  >
    <img
      ref="image"
      :key="path"
      :src
      alt=""
      decoding="async"
      :loading="variant === 'card' ? 'lazy' : 'eager'"
      :fetchpriority="variant === 'page' ? 'high' : 'auto'"
      :class="
        cn(
          'size-full object-cover mask-b-from-10% opacity-0 motion-safe:transition-opacity motion-safe:duration-700',
          { 'opacity-75 max-sm:opacity-25': isLoaded }
        )
      "
      @load="isLoaded = true"
      @error="hasFailed = true"
    />
  </div>
</template>
