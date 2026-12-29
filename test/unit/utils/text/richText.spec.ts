import { describe, expect, it } from "vitest"
import type { MentionLink } from "~/utils/text/richText"
import { descriptionText, richTextWithMentions, sanitizeRichText } from "~/utils/text/richText"

describe("sanitizeRichText", () => {
  it("keeps what the editor writes", () => {
    const html = [
      "<h2>Founding</h2>",
      "<p>The <strong>first</strong> <em>stone</em>, <s>laid</s> <u>set</u> in <code>3209</code>.<br>Then:</p>",
      "<ul><li><p>one</p></li></ul>",
      '<ol start="3"><li><p>three</p></li></ol>',
      "<blockquote><p>Quoted</p></blockquote>",
      "<pre><code>code block</code></pre>",
      "<hr>",
      '<p><a href="https://example.com" target="_blank" rel="noopener noreferrer nofollow">a link</a></p>'
    ].join("")

    expect(sanitizeRichText(html)).toBe(html)
  })

  it("drops scripts and styles with their content", () => {
    expect(sanitizeRichText("<p>Hi</p><script>alert(1)</script><style>p{}</style>")).toBe(
      "<p>Hi</p>"
    )
  })

  it("drops event handlers, styles and classes", () => {
    expect(sanitizeRichText('<p onclick="alert(1)" style="color:red" class="x">Hi</p>')).toBe(
      "<p>Hi</p>"
    )
  })

  it("drops the tags the editor does not write, keeping their text", () => {
    expect(
      sanitizeRichText(
        '<img src="x" onerror="alert(1)"><iframe src="https://evil.test"></iframe><div>Kept</div>'
      )
    ).toBe("Kept")
  })

  it("empties links to scripts", () => {
    for (const href of ["javascript:alert(1)", " JavaScript:alert(1)", "data:text/html,<b>"]) {
      expect(sanitizeRichText(`<a href="${href}">x</a>`)).toBe("<a href>x</a>")
    }
  })

  it("gives an empty string for no description", () => {
    expect(sanitizeRichText(null)).toBe("")
    expect(sanitizeRichText(undefined)).toBe("")
  })
})

describe("richTextWithMentions", () => {
  const mention = (id: string, name: string) => `<span data-character="${id}">${name}</span>`
  const render = (html: string, link: Partial<MentionLink> = {}) =>
    richTextWithMentions(html, (shortId) =>
      shortId === "Hask0000002" ? { name: "Hask", to: "/characters/Hask0000002", ...link } : null
    )

  it("writes each mention as a link, with the character's current name", () => {
    expect(render(`<p>Ask <strong>${mention("Hask0000002", "Old name")}</strong>.</p>`)).toBe(
      '<p>Ask <strong><a class="character-mention" href="/characters/Hask0000002" data-character="Hask0000002">Hask</a></strong>.</p>'
    )
  })

  it("puts the portrait before the name", () => {
    expect(render(mention("Hask0000002", "Hask"), { portrait: "/a.webp" })).toContain(
      '<img src="/a.webp" alt="" decoding="async">Hask</a>'
    )
  })

  it("keeps the written name of a character that is not found", () => {
    expect(render(`<p>${mention("Gone0000003", "Nene &amp; co")}</p>`)).toBe("<p>Nene &amp; co</p>")
  })

  it("encodes what comes from the character", () => {
    const html = render(mention("Hask0000002", "x"), {
      name: '<img src=x onerror="alert(1)"> & co',
      to: '/x" onclick="alert(1)',
      portrait: '/x" onerror="alert(1)'
    })
    expect(html).toBe(
      '<a class="character-mention" href="/x&quot; onclick=&quot;alert(1)" data-character="Hask0000002"><img src="/x&quot; onerror=&quot;alert(1)" alt="" decoding="async">&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; co</a>'
    )
  })

  it("keeps a replacement pattern in a name as it is", () => {
    expect(render(mention("Hask0000002", "x"), { name: "$& $1" })).toContain(">$&amp; $1</a>")
  })

  it("cleans the rest as without mentions", () => {
    expect(
      render(
        '<p onclick="alert(1)">Hi<script>alert(1)</script></p><img src="x" onerror="alert(1)"><a class="character-mention" href="javascript:alert(1)">x</a>'
      )
    ).toBe("<p>Hi</p><a href>x</a>")
  })

  it.each([
    ["an id with a quote", `<span data-character='"onclick="a'>Hask</span>`],
    ["a script as an id", mention("javascript:alert(1)", "Hask")],
    ["a tag inside", mention("Hask0000002", "<b>Hask</b>")],
    ["a mention inside an attribute", `<a href="${mention("Hask0000002", "x")}">Hask</a>`]
  ])("makes no link of %s", (_, html) => expect(render(html)).not.toContain("character-mention"))

  it("gives an empty string for no description", () => {
    expect(render("")).toBe("")
  })
})

describe("descriptionText", () => {
  it("keeps the words on one line, apart between blocks and whole inside them", () => {
    expect(
      descriptionText(
        "<h2>Night</h2><p>The <strong>lan</strong>terns<br>burn.</p><ul><li>one</li></ul>"
      )
    ).toBe("Night The lanterns burn. one")
    expect(descriptionText("<p>Two\n  lines</p>")).toBe("Two lines")
  })

  it("decodes what the editor encodes, once", () => {
    expect(descriptionText("<p>1&nbsp;&lt; 2 &amp; 3 &gt; 2</p>")).toBe("1 < 2 & 3 > 2")
    expect(descriptionText("<p>&amp;lt;b&amp;gt;</p>")).toBe("&lt;b&gt;")
  })

  it("is empty without a description", () => {
    expect(descriptionText(null)).toBe("")
    expect(descriptionText("<p></p>")).toBe("")
  })
})
