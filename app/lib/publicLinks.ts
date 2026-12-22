/** The public pages, in the navbar and the footer of the public layout. */
export const publicLinks = [
  { to: "/", label: "breadcrumbs.home" },
  { to: "/explore", label: "pages.explore.menuLabel" },
  { to: "/about", label: "pages.about.menuLabel" }
] as const

export const footerLinks = [
  ...publicLinks,
  { to: "/rules", label: "pages.rules.menuLabel" },
  { to: "/privacy", label: "pages.privacy.menuLabel" }
] as const
