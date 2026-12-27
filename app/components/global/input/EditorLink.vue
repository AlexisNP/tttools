<script lang="ts" setup>
import type { Editor } from "@tiptap/vue-3"
import { PhLink } from "@phosphor-icons/vue"
import { PopoverAnchor } from "reka-ui"
import { isLinkAddress } from "@/lib/editor"
import { pressedFill } from "@/lib/interactive"

const { editor } = defineProps<{ editor: Editor }>()

const id = useId()
const open = ref(false)
const address = ref("")
const onLink = ref(false)
const invalid = ref(false)
const applied = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  onLink.value = editor.isActive("link")
  address.value = onLink.value ? editor.getAttributes("link").href : ""
  invalid.value = false
  applied.value = false
})

function close() {
  applied.value = true
  open.value = false
}

function save() {
  const href = address.value.trim()
  invalid.value = !isLinkAddress(href)
  if (invalid.value) {
    document.getElementById(id)?.focus()
    return
  }

  if (onLink.value) {
    editor.chain().extendMarkRange("link").setLink({ href }).run()
  } else if (editor.state.selection.empty) {
    editor
      .chain()
      .insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] })
      .run()
  } else {
    editor.chain().setLink({ href }).run()
  }
  close()
}

function remove() {
  editor.chain().extendMarkRange("link").unsetLink().run()
  close()
}

function focusEditor(event: Event) {
  if (!applied.value) return
  event.preventDefault()
  editor.commands.focus()
}
</script>

<template>
  <UiPopover v-model:open="open">
    <PopoverAnchor>
      <UiTooltipProvider :delay-duration="250">
        <UiTooltip>
          <UiTooltipTrigger as-child>
            <UiPopoverTrigger as-child>
              <UiButton
                type="button"
                variant="secondary"
                :class="['size-7 rounded-s-none', pressedFill]"
                size="icon"
                :aria-pressed="editor.isActive('link')"
                :aria-label="$t('editor.link')"
              >
                <PhLink weight="bold" />
              </UiButton>
            </UiPopoverTrigger>
          </UiTooltipTrigger>
          <UiTooltipContent>
            <p>
              {{ $t("editor.link") }}
            </p>
          </UiTooltipContent>
        </UiTooltip>
      </UiTooltipProvider>
    </PopoverAnchor>

    <UiPopoverContent
      side="top"
      align="start"
      :collision-padding="16"
      data-testid="editor-link"
      @close-auto-focus="focusEditor"
    >
      <form class="grid gap-2" novalidate @submit.prevent="save">
        <UiLabel :for="id">{{ $t("editor.linkAddress") }}</UiLabel>
        <UiInput
          :id
          v-model="address"
          inputmode="url"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          :aria-invalid="invalid || undefined"
          :aria-describedby="invalid ? `${id}-error` : undefined"
          data-testid="editor-link-address"
        />
        <FieldError v-if="invalid" :id="`${id}-error`" data-testid="editor-link-error">
          {{ $t("editor.linkInvalid") }}
        </FieldError>
        <div class="flex flex-wrap gap-2 pt-1">
          <UiButton type="submit" size="xs" data-testid="editor-link-save">
            {{ $t("editor.linkSave") }}
          </UiButton>
          <UiButton
            v-if="onLink"
            type="button"
            variant="destructive"
            size="xs"
            data-testid="editor-link-remove"
            @click="remove"
          >
            {{ $t("editor.linkRemove") }}
          </UiButton>
        </div>
      </form>
    </UiPopoverContent>
  </UiPopover>
</template>
