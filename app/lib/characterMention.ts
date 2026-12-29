import type { Editor } from "@tiptap/vue-3"
import type { ResolvedPos } from "@tiptap/pm/model"
import { PluginKey } from "@tiptap/pm/state"
import { Mention, type MentionNodeAttrs } from "@tiptap/extension-mention"
import {
  exitSuggestion,
  type SuggestionMatch,
  type SuggestionOptions,
  type SuggestionProps
} from "@tiptap/suggestion"
import { isMentionId } from "#shared/utils/mentions"

export type CharacterSuggestion = SuggestionProps

export interface CharacterMentionOptions {
  render?: SuggestionOptions["render"]
  nameOf?: (shortId: string) => string | undefined
}

const suggestionKey = new PluginKey("characterMention")
const TYPED_MENTION = /(?:^|[\s'’(«])@((?!\s)[^@]*)$/
const ALLOWED_BEFORE = /(?:^|[\s'’(«])$/

const textBefore = ({ parent, parentOffset }: ResolvedPos) =>
  parent.textBetween(0, parentOffset, undefined, "\ufffc")

function findTypedMention({ $position }: { $position: ResolvedPos }): SuggestionMatch {
  const query = TYPED_MENTION.exec(textBefore($position))?.[1]
  if (query === undefined) return null
  const text = `@${query}`
  return { range: { from: $position.pos - text.length, to: $position.pos }, query, text }
}

export function characterMention({ render, nameOf }: CharacterMentionOptions = {}) {
  return Mention.extend({
    selectable: true,

    addAttributes() {
      return {
        id: {
          default: null,
          parseHTML: (element: HTMLElement) => element.getAttribute("data-character"),
          renderHTML: ({ id }: MentionNodeAttrs) => ({ "data-character": id })
        },
        label: {
          default: "",
          parseHTML: (element: HTMLElement) =>
            nameOf?.(element.getAttribute("data-character")!) ?? element.textContent,
          renderHTML: () => ({})
        }
      }
    },

    parseHTML() {
      return [
        {
          tag: "span[data-character]",
          getAttrs: (element: HTMLElement) =>
            isMentionId(element.getAttribute("data-character")) && null
        }
      ]
    },

    renderHTML({ node, HTMLAttributes }) {
      return ["span", HTMLAttributes, node.attrs.label]
    },

    renderText({ node }) {
      return node.attrs.label
    }
  }).configure({
    deleteTriggerWithBackspace: true,
    suggestion: {
      pluginKey: suggestionKey,
      allowSpaces: true,
      findSuggestionMatch: findTypedMention,
      render
    }
  })
}

export function startMention(editor: Editor) {
  const { $to } = editor.state.selection
  const text = ALLOWED_BEFORE.test(textBefore($to)) ? "@" : " @"
  editor.chain().focus().setTextSelection($to.pos).insertContent({ type: "text", text }).run()
}

export function closeMention(editor: CharacterSuggestion["editor"]) {
  exitSuggestion(editor.view, suggestionKey)
}
