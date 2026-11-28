import withNuxt from "./.nuxt/eslint.config.mjs"

// Formatting (quotes, indentation, spacing) is owned by Prettier — see .prettierrc.json.
// ESLint only checks code quality, so the two never fight.
export default withNuxt({
  rules: {
    "vue/multi-word-component-names": "off",
    "no-unused-vars": "warn",
    // Prettier writes void elements as <input />; accept either form
    "vue/html-self-closing": ["warn", { html: { void: "any" } }]
  }
})
