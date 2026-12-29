<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import type { CalendarCharacter } from "@@/models/Characters"
import type { FindMention } from "@/utils/text/richText"

const OPEN_DELAY = 300
const CLOSE_DELAY = 200

defineOptions({ inheritAttrs: false })

const { html } = defineProps<{ html?: string | null }>()
const emit = defineEmits<{ "query:close-popover": [] }>()

const { findMentioned, characterLink } = useCalendar()
const portraitUrl = useCharacterPortraitUrl()

const findMention: FindMention = (shortId) => {
  const character = findMentioned(shortId)
  return (
    character && {
      name: character.name,
      to: characterLink(character),
      portrait: portraitUrl(character.portraitPath)
    }
  )
}

interface OpenedMention {
  anchor: HTMLAnchorElement
  character: CalendarCharacter
  byTouch: boolean
}

const area = useTemplateRef<ComponentPublicInstance>("area")
const opened = shallowRef<OpenedMention | null>(null)
const isOpen = ref(false)

let timer: ReturnType<typeof setTimeout> | undefined
let lastPointerType = ""
let isReturningFocus = false

function later(run: () => void, delay: number) {
  clearTimeout(timer)
  timer = setTimeout(run, delay)
}
onBeforeUnmount(() => clearTimeout(timer))

function open(anchor: HTMLAnchorElement, byTouch = false) {
  clearTimeout(timer)
  const character = findMentioned(anchor.dataset.character!)
  if (!character) return
  opened.value = { anchor, character, byTouch }
  isOpen.value = true
}

function close() {
  clearTimeout(timer)
  isOpen.value = false
}

const mentionOf = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLAnchorElement>("a.character-mention") : null
const isOpenOn = (link: HTMLAnchorElement) => isOpen.value && opened.value?.anchor === link

function handlePointerdown({ pointerType }: PointerEvent) {
  lastPointerType = pointerType
}

function handlePointerover({ target, pointerType }: PointerEvent) {
  const link = mentionOf(target)
  if (!link || pointerType === "touch") return
  if (isOpenOn(link)) clearTimeout(timer)
  else later(() => open(link), OPEN_DELAY)
}

function handlePointerout({ target, relatedTarget, pointerType }: PointerEvent) {
  const link = mentionOf(target)
  if (!link || pointerType === "touch" || link.contains(relatedTarget as Node | null)) return
  later(close, CLOSE_DELAY)
}

function handleCardHover(isOver: boolean) {
  if (isOver) clearTimeout(timer)
  else if (!opened.value?.byTouch) later(close, CLOSE_DELAY)
}

function handleFocusin({ target }: FocusEvent) {
  const link = mentionOf(target)
  if (link && !isReturningFocus && link.matches(":focus-visible")) open(link)
}

function handleFocusout({ target }: FocusEvent) {
  const link = mentionOf(target)
  if (link && isOpenOn(link) && !opened.value?.byTouch) close()
}

async function handleClick(event: MouseEvent) {
  const link = mentionOf(event.target)
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()

  const isTouch = event.detail > 0 && lastPointerType === "touch"
  if (isTouch && !isOpenOn(link)) return open(link, true)
  leave()
  await navigateTo(link.getAttribute("href"))
}

function leave() {
  close()
  emit("query:close-popover")
}

function handleInteractOutside(event: Event) {
  const link = mentionOf(event.target)
  if (link && area.value?.$el.contains(link)) event.preventDefault()
}

function returnFocus() {
  isReturningFocus = true
  opened.value?.anchor.focus({ preventScroll: true })
  isReturningFocus = false
}

watch(
  [() => html, () => opened.value && findMentioned(opened.value.character.shortId)],
  () => {
    if (isOpen.value && !opened.value?.anchor.isConnected) close()
  },
  { flush: "post" }
)
</script>

<template>
  <RichText
    v-bind="$attrs"
    ref="area"
    :html
    :mention="findMention"
    @pointerdown="handlePointerdown"
    @pointerover="handlePointerover"
    @pointerout="handlePointerout"
    @focusin="handleFocusin"
    @focusout="handleFocusout"
    @click="handleClick"
  />
  <LazyCharacterMentionPopover
    v-if="opened"
    :open="isOpen"
    :anchor="opened.anchor"
    :character="opened.character"
    :to="characterLink(opened.character)"
    :by-touch="opened.byTouch"
    @close="close"
    @hover="handleCardHover"
    @see="leave"
    @return-focus="returnFocus"
    @interact-outside="handleInteractOutside"
  />
</template>
