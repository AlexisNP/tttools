export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook("render:html", (html) => {
    html.head = html.head.map((chunk) =>
      chunk.replaceAll('<link rel="modulepreload"', '<link rel="modulepreload" fetchpriority="low"')
    )
  })
})
