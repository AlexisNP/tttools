import { Mark, Node, type Extensions } from "@tiptap/vue-3"
import { Fragment, Slice, type Node as ContentNode } from "@tiptap/pm/model"
import { Plugin } from "@tiptap/pm/state"
import StarterKit, { type StarterKitOptions } from "@tiptap/starter-kit"

const LINK_ADDRESSES = [/^https?:\/\/[^\s/\\]\S*$/i, /^mailto:\S+$/i, /^\/(?![/\\])\S*$/]

export function isLinkAddress(address: string): boolean {
  return LINK_ADDRESSES.some((pattern) => pattern.test(address))
}

function joinParagraphs(slice: Slice): Slice {
  const inline: ContentNode[] = []
  slice.content.descendants((node) => {
    if (!node.isTextblock) return !node.isInline
    if (node.childCount && inline.length) inline.push(node.type.schema.text(" "))
    inline.push(...node.children)
    return false
  })
  return inline.length ? new Slice(Fragment.fromArray(inline), 0, 0) : slice
}

const SingleParagraph = Node.create({
  name: "doc",
  topNode: true,
  content: "paragraph",
  addProseMirrorPlugins: () => [new Plugin({ props: { transformPasted: joinParagraphs } })]
})

const SINGLE_PARAGRAPH_OPTIONS: Partial<StarterKitOptions> = {
  document: false,
  heading: false,
  bulletList: false,
  orderedList: false,
  listItem: false,
  listKeymap: false,
  blockquote: false,
  codeBlock: false,
  code: false,
  hardBreak: false,
  horizontalRule: false,
  underline: false,
  trailingNode: false
}

const LINK_OPTIONS: Partial<StarterKitOptions> = {
  link: {
    openOnClick: false,
    autolink: false,
    defaultProtocol: "https",
    isAllowedUri: isLinkAddress
  }
}

const StarterKitWithLinks = StarterKit.extend({
  addExtensions() {
    return (this.parent?.() ?? []).map((extension) =>
      extension instanceof Mark && extension.name === "link"
        ? extension.extend({
            renderHTML(props) {
              const ownPage = props.HTMLAttributes.href?.startsWith("/")
              return this.parent!({
                ...props,
                HTMLAttributes: {
                  ...props.HTMLAttributes,
                  target: ownPage ? null : "_blank",
                  rel: ownPage ? null : "noopener noreferrer nofollow"
                }
              })
            }
          })
        : extension
    )
  }
})

export function editorExtensions({
  links,
  singleParagraph
}: {
  links?: boolean
  singleParagraph?: boolean
}): Extensions {
  const kit = links ? StarterKitWithLinks : StarterKit
  return [
    kit.configure({
      ...(links ? LINK_OPTIONS : {}),
      ...(singleParagraph ? SINGLE_PARAGRAPH_OPTIONS : {})
    }),
    ...(singleParagraph ? [SingleParagraph] : [])
  ]
}
