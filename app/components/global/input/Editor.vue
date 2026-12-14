<script lang="ts" setup>
import { useEditor, EditorContent, type Content } from "@tiptap/vue-3"
import StarterKit from "@tiptap/starter-kit"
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

const props = defineProps<{
  disableInlines?: boolean
  disableBlocks?: boolean
  disableHeadings?: boolean
}>()

const model = defineModel<Content>()

const editor = useEditor({
  content: model.value as Content,
  extensions: [StarterKit],

  onUpdate: ({ editor }) => {
    model.value = editor.getHTML()
  }
})

function clearFormatting() {
  editor.value?.chain().focus().unsetAllMarks().run()
  editor.value?.chain().focus().clearNodes().run()
}
</script>

<template>
  <div v-if="editor">
    <!-- Toolbar. Icon-only buttons -->
    <div class="flex gap-1.5">
      <!-- Heading styles -->
      <div v-if="!props.disableHeadings" class="flex">
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                :disabled="!editor.can().chain().focus().toggleHeading({ level: 2 }).run()"
                :variant="editor.isActive('heading', { level: 2 }) ? 'default' : 'secondary'"
                class="size-7 rounded-e-none"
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
                :disabled="!editor.can().chain().focus().toggleHeading({ level: 3 }).run()"
                :variant="editor.isActive('heading', { level: 3 }) ? 'default' : 'secondary'"
                class="size-7 rounded-none"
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
                :disabled="!editor.can().chain().focus().toggleHeading({ level: 4 }).run()"
                :variant="editor.isActive('heading', { level: 4 }) ? 'default' : 'secondary'"
                class="size-7 rounded-s-none"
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
                :disabled="!editor.can().chain().focus().toggleBold().run()"
                :variant="editor.isActive('bold') ? 'default' : 'secondary'"
                class="size-7 rounded-e-none"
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
                :disabled="!editor.can().chain().focus().toggleItalic().run()"
                :variant="editor.isActive('italic') ? 'default' : 'secondary'"
                class="size-7 rounded-none"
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
                :disabled="!editor.can().chain().focus().toggleStrike().run()"
                :variant="editor.isActive('strike') ? 'default' : 'secondary'"
                class="size-7 rounded-s-none"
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
      </div>

      <!-- Block styles -->
      <div v-if="!props.disableBlocks" class="flex">
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                :variant="editor.isActive('bulletList') ? 'default' : 'secondary'"
                class="size-7 rounded-e-none"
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
                :variant="editor.isActive('orderedList') ? 'default' : 'secondary'"
                class="size-7 rounded-none"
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
                :variant="editor.isActive('blockquote') ? 'default' : 'secondary'"
                class="size-7 rounded-s-none"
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

    <EditorContent
      :editor
      class="overflow-y-auto md:text-sm border-b bg-transparent focus-within:outline-hidden hover:not-focus-within:border-primary focus-within:border-ring invalid:border-destructive"
    />
  </div>
</template>

<style lang="scss">
.tiptap,
.content-editor {
  /* List styles */
  ul,
  ol {
    padding: 0 1rem;
    margin: 1.25rem 1rem 1.25rem 0.4rem;

    li p {
      margin-top: 0.25em;
      margin-bottom: 0.25em;
    }
  }

  > * + * {
    margin-top: 0.5em;
  }

  ul {
    list-style-type: disc;
  }

  ol {
    list-style-type: decimal;
  }

  /* Heading styles */
  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    line-height: 1.1;
    text-wrap: pretty;
  }

  h1 {
    font-size: 1.4rem;
  }

  h2 {
    font-size: 1.2rem;
  }

  h3 {
    font-size: 1.1rem;
  }

  h4,
  h5,
  h6 {
    font-size: 1rem;
  }

  /* Code and preformatted text styles */
  code {
    background-color: var(--purple-light);
    border-radius: 0.4rem;
    color: var(--black);
    font-size: 0.85rem;
    padding: 0.25em 0.3em;
  }

  pre {
    background: var(--black);
    border-radius: 0.5rem;
    color: var(--white);
    font-family: "JetBrainsMono", monospace;
    margin: 1.5rem 0;
    padding: 0.75rem 1rem;

    code {
      background: none;
      color: inherit;
      font-size: 0.8rem;
      padding: 0;
    }
  }

  blockquote {
    border-left: 3px solid var(--gray-3);
    margin: 1.5rem 0;
    padding-left: 1rem;
  }

  hr {
    border: none;
    border-top: 1px solid var(--gray-2);
    margin: 2rem 0;
  }
}

/* Basic editor styles */
.tiptap {
  padding-block: 0.75rem;
  min-height: 7rem;
  max-height: 12rem;
  overflow-y: auto;

  :first-child {
    margin-top: 0;
  }
}
</style>
