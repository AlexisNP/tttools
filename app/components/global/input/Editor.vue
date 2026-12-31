<script lang="ts" setup>
import { useEditor, EditorContent, type Content, type Editor, type Extensions } from "@tiptap/vue-3"
import {
  PhArrowUDownRight,
  PhArrowUUpLeft,
  PhListBullets,
  PhListNumbers,
  PhQuotes,
  PhTextB,
  PhTextHFour,
  PhTextHThree,
  PhTextHTwo,
  PhTextItalic,
  PhTextStrikethrough,
  PhTextTSlash
} from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"
import { editorExtensions } from "@/lib/editor"
import { pressedFill, underlineField, underlineFocusWithin } from "@/lib/interactive"

const props = defineProps<{
  disableInlines?: boolean
  disableBlocks?: boolean
  disableHeadings?: boolean
  links?: boolean
  singleParagraph?: boolean
  labelledby?: string
  describedby?: string
  invalid?: boolean
  extensions?: Extensions
  textAttributes?: Record<string, string>
}>()

defineSlots<{ tools?(props: { editor: Editor }): unknown }>()

const model = defineModel<Content>()

const attributes = computed(() => {
  const named = props.labelledby || props.describedby || props.invalid !== undefined
  return {
    // The text area is styled as the descriptions are shown, from _content.css
    class: cn("content wrap-anywhere!", props.singleParagraph && "min-h-16!"),
    ...(named ? { role: "textbox", "aria-multiline": String(!props.singleParagraph) } : {}),
    ...(props.labelledby ? { "aria-labelledby": props.labelledby } : {}),
    ...(props.describedby ? { "aria-describedby": props.describedby } : {}),
    ...(props.invalid ? { "aria-invalid": "true" } : {}),
    ...props.textAttributes
  }
})

const editor = useEditor({
  content: model.value as Content,
  extensions: [...editorExtensions(props), ...(props.extensions ?? [])],
  editorProps: { attributes: attributes.value },

  onUpdate: ({ editor }) => {
    model.value = editor.getHTML()
  }
})

watch(attributes, (value) => {
  editor.value?.setOptions({ editorProps: { attributes: value } })
})

function clearFormatting() {
  editor.value?.chain().focus().unsetAllMarks().run()
  editor.value?.chain().focus().clearNodes().run()
}
</script>

<template>
  <div v-if="editor">
    <!-- Toolbar. Icon-only buttons -->
    <div class="flex flex-wrap gap-1.5">
      <!-- Heading styles -->
      <div v-if="!props.disableHeadings && !props.singleParagraph" class="flex">
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                type="button"
                :disabled="!editor.can().chain().focus().toggleHeading({ level: 2 }).run()"
                variant="secondary"
                :class="['size-7 rounded-e-none', pressedFill]"
                size="icon"
                :aria-pressed="editor.isActive('heading', { level: 2 })"
                :aria-label="$t('editor.h2')"
                @click.prevent="editor.chain().focus().toggleHeading({ level: 2 }).run()"
              >
                <PhTextHTwo weight="bold" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>
                {{ $t("editor.h2") }}
              </p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>

        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                type="button"
                :disabled="!editor.can().chain().focus().toggleHeading({ level: 3 }).run()"
                variant="secondary"
                :class="['size-7 rounded-none', pressedFill]"
                size="icon"
                :aria-pressed="editor.isActive('heading', { level: 3 })"
                :aria-label="$t('editor.h3')"
                @click.prevent="editor.chain().focus().toggleHeading({ level: 3 }).run()"
              >
                <PhTextHThree weight="bold" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>
                {{ $t("editor.h3") }}
              </p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>

        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                type="button"
                :disabled="!editor.can().chain().focus().toggleHeading({ level: 4 }).run()"
                variant="secondary"
                :class="['size-7 rounded-s-none', pressedFill]"
                size="icon"
                :aria-pressed="editor.isActive('heading', { level: 4 })"
                :aria-label="$t('editor.h4')"
                @click.prevent="editor.chain().focus().toggleHeading({ level: 4 }).run()"
              >
                <PhTextHFour weight="bold" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>
                {{ $t("editor.h4") }}
              </p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>
      </div>

      <!-- Inline styles -->
      <div v-if="!props.disableInlines" class="flex">
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                type="button"
                :disabled="!editor.can().chain().focus().toggleBold().run()"
                variant="secondary"
                :class="['size-7 rounded-e-none', pressedFill]"
                size="icon"
                :aria-pressed="editor.isActive('bold')"
                :aria-label="$t('editor.bold')"
                @click.prevent="editor.chain().focus().toggleBold().run()"
              >
                <PhTextB weight="bold" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>
                {{ $t("editor.bold") }}
              </p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>

        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                type="button"
                :disabled="!editor.can().chain().focus().toggleItalic().run()"
                variant="secondary"
                :class="['size-7 rounded-none', pressedFill]"
                size="icon"
                :aria-pressed="editor.isActive('italic')"
                :aria-label="$t('editor.italic')"
                @click.prevent="editor.chain().focus().toggleItalic().run()"
              >
                <PhTextItalic weight="bold" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>
                {{ $t("editor.italic") }}
              </p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>

        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                type="button"
                :disabled="!editor.can().chain().focus().toggleStrike().run()"
                variant="secondary"
                :class="['size-7', props.links ? 'rounded-none' : 'rounded-s-none', pressedFill]"
                size="icon"
                :aria-pressed="editor.isActive('strike')"
                :aria-label="$t('editor.strike')"
                @click.prevent="editor.chain().focus().toggleStrike().run()"
              >
                <PhTextStrikethrough weight="bold" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>
                {{ $t("editor.strike") }}
              </p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>

        <InputEditorLink v-if="props.links" :editor />
      </div>

      <slot name="tools" :editor />

      <!-- Block styles -->
      <div v-if="!props.disableBlocks && !props.singleParagraph" class="flex">
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                type="button"
                variant="secondary"
                :class="['size-7 rounded-e-none', pressedFill]"
                size="icon"
                :aria-pressed="editor.isActive('bulletList')"
                :aria-label="$t('editor.ulist')"
                @click.prevent="editor.chain().focus().toggleBulletList().run()"
              >
                <PhListBullets weight="bold" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>
                {{ $t("editor.ulist") }}
              </p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>

        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                type="button"
                variant="secondary"
                :class="['size-7 rounded-none', pressedFill]"
                size="icon"
                :aria-pressed="editor.isActive('orderedList')"
                :aria-label="$t('editor.olist')"
                @click.prevent="editor.chain().focus().toggleOrderedList().run()"
              >
                <PhListNumbers weight="bold" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>
                {{ $t("editor.olist") }}
              </p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>

        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                type="button"
                variant="secondary"
                :class="['size-7 rounded-s-none', pressedFill]"
                size="icon"
                :aria-pressed="editor.isActive('blockquote')"
                :aria-label="$t('editor.quote')"
                @click.prevent="editor.chain().focus().toggleBlockquote().run()"
              >
                <PhQuotes weight="fill" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>
                {{ $t("editor.quote") }}
              </p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>
      </div>

      <div class="flex">
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                type="button"
                variant="secondary"
                class="size-7 rounded-e-none"
                size="icon"
                :aria-label="$t('editor.noFormat')"
                @click.prevent="clearFormatting"
              >
                <PhTextTSlash weight="bold" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>
                {{ $t("editor.noFormat") }}
              </p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>

        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                type="button"
                :disabled="!editor.can().chain().focus().undo().run()"
                variant="secondary"
                class="size-7 rounded-none"
                size="icon"
                :aria-label="$t('editor.undo')"
                @click.prevent="editor.chain().focus().undo().run()"
              >
                <PhArrowUUpLeft weight="bold" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>
                {{ $t("editor.undo") }}
              </p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>

        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                type="button"
                :disabled="!editor.can().chain().focus().redo().run()"
                variant="secondary"
                class="size-7 rounded-s-none"
                size="icon"
                :aria-label="$t('editor.redo')"
                @click.prevent="editor.chain().focus().redo().run()"
              >
                <PhArrowUDownRight weight="bold" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>
                {{ $t("editor.redo") }}
              </p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>
      </div>
    </div>

    <EditorContent :editor :class="cn('md:text-sm', underlineField, underlineFocusWithin)" />
  </div>
</template>
