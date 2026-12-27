import { describe, expect, it } from "vitest"
import { descriptionText, sanitizeRichText } from "~/utils/richText"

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
