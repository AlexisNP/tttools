<script lang="ts" setup>
import { PhUser } from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"

const {
  image,
  alt = "",
  variant = "page"
} = defineProps<{
  image?: string | null
  alt?: string
  variant?: keyof typeof frames
}>()

const frames = {
  page: "aspect-4/5 w-full rounded-lg border",
  card: "h-full border-r rounded-l-[calc(var(--radius)-1px)]",
  row: "size-10 shrink-0 rounded-sm border",
  map: "size-16 shrink-0 rounded-md border",
  thumbnail: "size-8 shrink-0 rounded-sm border"
}

const portraitUrl = useCharacterPortraitUrl()
const src = computed(() => portraitUrl(image))

const hasFailed = ref(false)
const picture = useTemplateRef<HTMLImageElement>("picture")

onMounted(() => {
  if (picture.value?.complete && picture.value.naturalWidth === 0) hasFailed.value = true
})

watch(src, () => {
  hasFailed.value = false
})
</script>

<template>
  <span
    data-testid="character-portrait"
    :class="
      cn(
        'relative grid place-items-center overflow-hidden bg-muted text-muted-foreground',
        frames[variant]
      )
    "
  >
    <img
      v-if="src && !hasFailed"
      ref="picture"
      :key="src"
      :src
      :alt
      decoding="async"
      :loading="variant === 'page' ? 'eager' : 'lazy'"
      class="absolute inset-0 size-full object-cover object-top"
      @error="hasFailed = true"
    />
    <PhUser
      v-else
      :class="variant === 'thumbnail' ? 'size-4' : variant === 'row' ? 'size-5' : 'h-auto w-3/8'"
      data-testid="character-portrait-empty"
    />
  </span>
</template>
