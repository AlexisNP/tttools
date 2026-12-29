<script lang="ts" setup>
import { PhAt } from "@phosphor-icons/vue"
import type { Editor } from "@tiptap/vue-3"
import { PopoverAnchor } from "reka-ui"
import type { CalendarCharacter } from "@@/models/Characters"
import {
  characterMention,
  closeMention,
  startMention,
  type CharacterSuggestion
} from "@/lib/characterMention"
import type { MentionListStatus } from "./MentionList.vue"

defineOptions({ inheritAttrs: false })

const { load, nameOf } = defineProps<{
  load: () => Promise<CalendarCharacter[]>
  nameOf?: (shortId: string) => string | undefined
}>()
const model = defineModel<string | null>()

const { t, locale } = useI18n()
const id = useId()
const root = useTemplateRef<HTMLElement>("root")

const characters = shallowRef<CalendarCharacter[]>([])
const status = ref<MentionListStatus>()
const suggestion = shallowRef<CharacterSuggestion | null>(null)
const activeIndex = ref(0)

const query = computed(() => suggestion.value?.query ?? "")
const rows = computed(() => mentionRows(characters.value, query.value, locale.value))
const hasRows = computed(
  () => suggestion.value !== null && status.value === "ready" && rows.value.length > 0
)

async function loadCharacters() {
  if (status.value === "loading" || status.value === "ready") return
  status.value = "loading"
  const { data, error } = await tryCatch(load())
  characters.value = data ?? []
  status.value = error ? "error" : "ready"
}

function close() {
  if (suggestion.value) closeMention(suggestion.value.editor)
}

function choose({ shortId, name }: CalendarCharacter) {
  suggestion.value?.command({ id: shortId, label: name })
}

function moveBy(step: number) {
  const count = rows.value.length
  activeIndex.value = (activeIndex.value + step + count) % count
}

function handleKeyDown(event: KeyboardEvent): boolean {
  if (event.key === "Escape") {
    event.stopPropagation()
    return true
  }
  if (event.key === "Enter" && status.value === "error") {
    loadCharacters()
    return true
  }
  if (!hasRows.value) return false

  if (event.key === "ArrowDown") moveBy(1)
  else if (event.key === "ArrowUp") moveBy(-1)
  else if (event.key === "Enter") choose(rows.value[activeIndex.value]!)
  else return false
  return true
}

const extensions = [
  characterMention({
    nameOf,
    render: () => ({
      onStart: (props) => {
        suggestion.value = props
        loadCharacters()
      },
      onUpdate: (props) => {
        suggestion.value = props
      },
      onExit: () => {
        suggestion.value = null
      },
      onKeyDown: ({ event }) => handleKeyDown(event)
    })
  })
]

watch(rows, () => {
  activeIndex.value = 0
})

watch([query, status], () => {
  if (status.value === "ready" && !rows.value.length && /\s/.test(query.value)) close()
})

function handleButton(editor: Editor) {
  if (suggestion.value) editor.commands.focus()
  else startMention(editor)
}

const isOutside = (target: EventTarget | null) => !root.value?.contains(target as Node | null)

function handleFocusout({ relatedTarget }: FocusEvent) {
  if (isOutside(relatedTarget)) close()
}

function handlePointerDownOutside(event: Event) {
  if (!isOutside(event.target)) event.preventDefault()
}

const reference = computed(() => {
  const shown = suggestion.value
  if (!shown) return undefined
  let lastRect = new DOMRect()
  return {
    contextElement: shown.editor.view.dom,
    getBoundingClientRect: () => (lastRect = shown.clientRect?.() ?? lastRect)
  }
})

const textAttributes = computed<Record<string, string>>(() => ({
  "aria-autocomplete": "list",
  ...(hasRows.value
    ? { "aria-controls": id, "aria-activedescendant": `${id}-${activeIndex.value}` }
    : {})
}))

const spoken = computed(() => {
  if (!suggestion.value) return ""
  if (status.value === "loading") return t("entity.character.mention.loading")
  if (status.value === "error") {
    return `${t("ui.field.errorPrefix")} ${t("entity.character.mention.loadError")}`
  }
  const count = rows.value.length
  return count
    ? t("entity.character.mention.found", { count }, count)
    : t("entity.character.ages.none")
})
</script>

<template>
  <div ref="root" @focusout="handleFocusout">
    <InputEditor v-bind="$attrs" v-model="model" :extensions :text-attributes="textAttributes">
      <template #tools="{ editor }">
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                type="button"
                variant="secondary"
                class="size-7"
                size="icon"
                :aria-label="$t('entity.character.mention.add')"
                data-testid="editor-mention"
                @click="handleButton(editor)"
              >
                <PhAt weight="bold" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>{{ $t("entity.character.mention.add") }}</p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>
      </template>
    </InputEditor>
    <p class="sr-only" role="status" data-testid="mention-status">{{ spoken }}</p>

    <UiPopover :open="suggestion !== null" @update:open="(isOpen) => !isOpen && close()">
      <PopoverAnchor :reference class="hidden" />
      <UiPopoverContent
        class="max-h-(--reka-popover-content-available-height) w-76 max-w-[calc(100vw-25px)] overflow-y-auto p-1"
        side="bottom"
        align="start"
        :side-offset="6"
        :collision-padding="12.5"
        :aria-label="$t('entity.character.mention.add')"
        @open-auto-focus.prevent
        @close-auto-focus.prevent
        @focus-outside.prevent
        @pointer-down-outside="handlePointerDownOutside"
      >
        <CalendarInputMentionList
          :id
          :status="status ?? 'loading'"
          :characters="rows"
          :query
          :active-index="activeIndex"
          @choose="choose"
          @highlight="activeIndex = $event"
          @retry="loadCharacters"
        />
      </UiPopoverContent>
    </UiPopover>
  </div>
</template>
