<script lang="ts" setup>
import type { FindMention } from "@/utils/text/richText"

/** Renders a description written with the editor. The only place that should use v-html */
const { html, mention } = defineProps<{
  html?: string | null
  mention?: FindMention
}>()

const safeHtml = computed(() =>
  mention ? richTextWithMentions(html, mention) : sanitizeRichText(html)
)

const root = useTemplateRef<HTMLElement>("root")
const isMentionPortrait = (element: EventTarget | null): element is HTMLImageElement =>
  element instanceof HTMLImageElement && element.matches(".character-mention > img")

function dropFailedPortrait({ target }: Event) {
  if (isMentionPortrait(target)) target.remove()
}

onMounted(() => {
  for (const image of root.value?.querySelectorAll("img") ?? []) {
    if (isMentionPortrait(image) && image.complete && image.naturalWidth === 0) image.remove()
  }
})
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -- sanitized by sanitizeRichText -->
  <div ref="root" @error.capture="dropFailedPortrait" v-html="safeHtml" />
</template>
