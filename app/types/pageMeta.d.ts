declare module "#app" {
  interface PageMeta {
    /**
     * On a calendar's page, the sidebar holds the calendar's date tools: this names which of
     * the calendar's ids the route's `id` param is (see `CalendarSidebarPanel`)
     */
    calendarSidebar?: "shortId" | "id"
    publicFooter?: boolean
  }
}

export {}
