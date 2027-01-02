export default defineI18nConfig(() => ({
  legacy: false,
  availableLocales: ["fr", "en"],
  fallbackLocale: "fr",
  messages: {
    en: {
      head: {
        title: "Fantasy calendars for TTRPGs",
        description:
          "Create calendars for your tabletop RPG worlds, with their own months, moons, seasons and eras."
      },
      error: {
        default: {
          title: "An error occurred",
          descriptionMain: "An error occurred while loading the page.",
          descriptionSub: "Try again later or contact the administrator."
        },
        card: {
          content: "This could not be loaded. Reload the page to try again."
        },
        notFound: {
          title: "Page not found",
          descriptionMain: "The page you're looking for doesn't exist.",
          descriptionSub: "It may have been deleted or moved."
        },
        unknownServer: {
          title: "Internal server error",
          descriptionMain: "An error occurred while loading the page.",
          descriptionSub: "Try again later or contact the administrator."
        }
      },
      ui: {
        action: {
          back: "Back",
          cancel: "Cancel",
          save: "Save",
          delete: "Delete",
          edit: "Edit",
          close: "Close",
          clearDate: "Clear the date",
          retry: "Try again"
        },
        announcement: {
          label: "Announcement",
          close: "Close the announcement"
        },
        breadcrumb: {
          label: "Breadcrumb",
          more: "More"
        },
        field: {
          // Starts every field error, so the error does not rest on its colour alone
          errorPrefix: "Error:"
        },
        colors: {
          label: "Colour",
          selectOne: "Select a colour",
          none: "No colour",
          red: "Red",
          orange: "Orange",
          amber: "Amber",
          yellow: "Yellow",
          lime: "Lime",
          green: "Green",
          emerald: "Emerald",
          teal: "Teal",
          cyan: "Cyan",
          sky: "Sky",
          blue: "Blue",
          indigo: "Indigo",
          violet: "Violet",
          purple: "Purple",
          fuchsia: "Fuchsia",
          pink: "Pink",
          rose: "Rose",
          black: "Black",
          white: "White"
        },
        contentState: {
          label: "Visibility",
          selectOne: "Choose who can see it",
          published: "Public",
          draft: "Private",
          archived: "Archived",
          help: {
            world: {
              published:
                "Anyone can see this world, with the calendars and characters you make public in it.",
              draft:
                "Only you can see this world, its calendars and its characters, public ones included.",
              archived: "Only you can see this archived world, its calendars and its characters."
            },
            calendar: {
              published:
                "Anyone with the link can open it, and your profile shows it. Its world must be public too.",
              draft: "Only you can see this calendar.",
              archived: "Only you can see this archived calendar."
            }
          }
        },
        greeting: "Connected as {user}",
        anonymousGreeting: "Preferences",
        backToProfile: "Back to profile",
        backToHome: "Back to home",
        // useMagicKeys matches the key's position: ":" on French keyboards, "." on English ones
        searchShortcut: { label: "CTRL + .", keys: "Control+." },
        emailLogin: {
          title: "Log in with email",
          description: "We'll send you a magic link. Locally, open it from the mail catcher.",
          placeholder: "you@example.com",
          submit: "Send link",
          sent: "Link sent. Check your inbox."
        },
        markHome: "TTTools home",
        navbar: {
          openMenu: "Open the menu",
          closeMenu: "Close the menu",
          menu: "Menu"
        },
        dashboard: "Dashboard",
        sidebarMenu: {
          profile: "Profile",
          projects: "Projects",
          appearance: "Appearance",
          language: "Language",
          account: "Account",
          login: "Log in",
          loginEmail: "Log in with email",
          logout: "Log out",
          about: "About",
          toggle: "Menu",
          label: "Sidebar"
        },
        dark: "Dark",
        light: "Light",
        system: "System"
      },
      common: {
        title: "Title",
        createdAt: "Created {createdAt}",
        updatedAt: "Last updated {updatedAt}"
      },
      editor: {
        bold: "Bold",
        italic: "Italic",
        strike: "Strikethrough",
        link: "Link",
        linkAddress: "Link address",
        linkSave: "Save the link",
        linkRemove: "Remove the link",
        linkInvalid: "write an address that starts with https:// or /.",
        ulist: "Bullet list",
        olist: "Numbered list",
        quote: "Quote",
        noFormat: "Remove formatting",
        h2: "Heading 2",
        h3: "Heading 3",
        h4: "Heading 4",
        undo: "Undo",
        redo: "Redo"
      },
      entity: {
        category: {
          nameSingular: "Category",
          namePlural: "Categories",
          search: "Search categories",
          notFoundAny: "No categories found.",
          private: "Private category",
          hidden: "Hidden from visitors",
          hiddenHere: "Hidden category",
          hideOne: "Hide {category} from visitors",
          showOne: "Show {category} to visitors",
          add: "Add",
          removeOne: "Remove {category}",
          bulk: {
            hint: "Tick a category to add it to all of them, untick it to remove it. A dash means only some have it, and nothing changes.",
            part: "{count} of {total}"
          },
          form: {
            description:
              "Categories sort the calendar's events by colour. Only game masters see the events of a hidden category.",
            newLabel: "New event category:",
            namePlaceholder: "Event category name",
            name: "Category name",
            add: "Add a category",
            deleteOne: "Delete {name}",
            toggle: "Show or hide the options of {name}",
            unnamed: "Unnamed category",
            isHidden: "Hidden from viewers",
            hiddenLabel: "Hide category from viewers",
            hiddenHint:
              "Viewers see neither the category nor its events. If you hide it on an event, they see the event without it.",
            empty: "No categories.",
            full: "A calendar has at most {max} categories.",
            invalidFields: "Each category needs a name of {max} characters at most.",
            issues: {
              same_name: "{category} has the same name as another category.",
              same_id: "{category} appears twice."
            }
          }
        },
        isLoading: "Loading…",
        addDescription: "Add a description",
        editOne: 'Edit "{entity}"',
        deleteOne: 'Delete "{entity}"',
        advancedSearch: {
          title: "Search",
          subtitle: "Search through calendar and world data",
          older: "Older",
          newer: "Newer",
          showCategories: "Show the categories",
          eventsOnly: "Events only",
          ctaPlaceholder: "Search an event"
        },
        world: {
          nameSingular: "World",
          namePlural: "Worlds",
          backToMy: "Back to projects",
          backToSingle: "Back to {world}",
          addSingle: "Add a world",
          empty: "You have no worlds yet. A world holds your calendars and your characters.",
          editSingle: "Edit world",
          notFound: "World not found",
          notFoundDescription: "The link is not valid, or the world has been deleted or archived.",
          loadError: "Your worlds could not be loaded.",
          backToList: "Go back to worlds",
          createDialog: {
            title: "Create a world",
            subtitle: "A world holds your characters and your calendars.",
            full: "You have as many worlds as an account can have. Delete one to create another.",
            saveError: "The world could not be created. Try again."
          },
          descriptionTooLong:
            "The description is longer than {max} characters, formatting included.",
          editDialog: {
            title: "Edit world",
            subtitle: "Update world data",
            tabs: {
              general: {
                title: "General"
              },
              appearance: {
                title: "Appearance"
              }
            },
            saveError: "The world could not be saved."
          },
          deleteDialog: {
            title: "Delete this world?",
            subtitle: "This world and everything in it will be deleted permanently."
          },
          updatedToast: {
            title: 'The world "{world}" was updated.'
          },
          deletedToast: {
            title: 'The world "{world}" was deleted.'
          },
          scene: {
            label: "Landscape",
            help: "Drawn on the world's card, and on its calendars in Explore.",
            pines: "Pines",
            moon: "Moon",
            stones: "Standing stones",
            tide: "Tide",
            dunes: "Dunes",
            camp: "Camp",
            town: "Town"
          },
          banner: {
            label: "Banner",
            choose: "Choose an image",
            replace: "Replace the image",
            remove: "Remove the banner",
            hint: "JPEG, PNG or WebP. Shrunk to 1920 px.",
            empty: "No banner",
            preparing: "Preparing the image…",
            errors: {
              unreadable: "This file is not an image the browser can read.",
              missing: "Choose an image.",
              wrong_type: "The banner must be a WebP, JPEG or PNG image.",
              too_large: "The banner must be 3 MB at most."
            }
          }
        },
        calendar: {
          nameSingular: "Calendar",
          namePlural: "Calendars",
          namePublicPlural: "Calendars",
          addSingle: "Add a calendar",
          empty: "This world has no calendars yet. Start from a template or a blank calendar.",
          noPublic: "This world has no public calendars.",
          notFound: "Calendar not found",
          notFoundDescription:
            "The link is not valid, or the calendar has been deleted or archived.",
          backToList: "Go back to calendars",
          isLoading: "Loading the calendar…",
          hasXEvent: "{count} available event",
          hasXEvents: "{count} available events",
          editCalendar: "Edit the calendar",
          seeOptions: "Calendar options",
          periodNav: "Calendar navigation",
          actions: "Actions on {name}",
          delete: "Delete the calendar",
          main: {
            badge: "Main calendar",
            hint: "The main calendar is the one this world's inhabitants use every day.",
            make: "Make it the main calendar",
            done: '"{calendar}" is now the main calendar.',
            error: "The main calendar could not be changed. Try again.",
            onDelete: 'This is the world\'s main calendar. "{calendar}" will replace it.'
          },
          export: {
            as: "Export ({format})",
            error: "The file could not be made. Try again.",
            brokenLeftOut:
              "{count} event to fix will not be exported. | {count} events to fix will not be exported."
          },
          optionsDialog: {
            display: "Display",
            viewType: "Display mode",
            export: "Export",
            exportDescription:
              "Download the calendar with its events, categories, moons, eras and seasons, to import it into another world.",
            withoutPrivate: "Without private content",
            withoutPrivateHint:
              "Leaves out hidden events, hidden categories with their events, and hidden moons, so that you can share the copy with your players.",
            characterDates: {
              title: "Characters' dates",
              hint: "The yearly view never marks birthdays. This browser remembers your choice for this calendar.",
              all: "All",
              lifespan: "Births and deaths",
              none: "None"
            },
            eventAges: "Show ages in events",
            eventAgesHint:
              "Each event shows how old your pinned characters were. This browser remembers your choice for this calendar.",
            hideMoons: "Hide the moons",
            hideMoonsHint:
              "Removes the moon phases from the days. This browser remembers your choice for this calendar.",
            guestPreview: "Preview as a guest",
            guestPreviewHint:
              "See the calendar as visitors do, without hidden events, categories, characters and moons. The preview stops when you leave the calendar."
          },
          guestPreview: {
            notice: "Guest preview. Hidden events, categories, characters and moons are left out.",
            stop: "Stop the preview"
          },
          events: {
            title: "Events",
            open: "Manage events",
            openToFix: "Manage events, {count} event to fix | Manage events, {count} events to fix",
            toFix:
              "{count} event has dates that need fixing. They no longer exist, or no longer fit together. | {count} events have dates that need fixing. They no longer exist, or no longer fit together.",
            seeToFix: "See this event | See these events",
            search: "Search events",
            allCategories: "All categories",
            noCategory: "No category",
            hiddenCategory: "Hidden category",
            visibility: "Visibility",
            anyVisibility: "Public and hidden",
            count: "{count} event | {count} events",
            countOf: "{count} of {total} events",
            order: "Order of the events",
            byCategory: "By category",
            byDate: "By date",
            expandAll: "Expand all",
            collapseAll: "Collapse all",
            noMatch: "No event matches these filters.",
            empty: "This calendar has no events yet.",
            selectAll: "Select all",
            selectOne: "Select {event}",
            selected: "{count} event selected | {count} events selected",
            clear: "Clear the selection",
            bulk: {
              region: "Edit several events",
              title: "Edit {count} event | Edit {count} events",
              hint: "Only the fields you change are saved. The rest of each event stays the same.",
              keep: "Leave as is",
              change: "Change",
              remove: "Remove",
              place: "Place",
              newPlace: "New place",
              replacesPlaces:
                "{count} of these events already has a place. It will be replaced. | {count} of these events already have a place. It will be replaced.",
              removesPlaces:
                "{count} event will lose its place. | {count} events will lose their place.",
              staysHidden:
                "{count} event will stay hidden, because one of its categories is hidden. | {count} events will stay hidden, because one of their categories is hidden.",
              done: "{count} event was updated. | {count} events were updated.",
              error: "No event was changed. Reload the page and try again.",
              dates: "Dates",
              later: "Later",
              earlier: "Earlier",
              amountError: "A whole number from 1 to {max}.",
              first: "First event: {event}",
              last: "Last event: {event}",
              becomes: "{before} becomes {after}",
              fitted:
                "{count} event falls on a day that does not exist there. It will go to the nearest day. | {count} events fall on a day that does not exist there. They will go to the nearest day.",
              cannotMove:
                "This event cannot be moved there. Uncheck it, or fix its dates: | These events cannot be moved there. Uncheck them, or fix their dates:",
              others: "and {count} other | and {count} others",
              delete: {
                title: "Delete {count} event | Delete {count} events",
                text: "This cannot be undone.",
                repeats:
                  "{count} of them repeats. Every occurrence will be deleted. | {count} of them repeat. Every occurrence will be deleted.",
                done: "{count} event was deleted. | {count} events were deleted.",
                error: "No event was deleted. Reload the page and try again."
              }
            }
          },
          orphans: {
            title: "Orphaned events",
            intro:
              "{count} event's dates no longer exist in this calendar. It is kept, but not shown. Move it to a date that exists, or delete it. | {count} events' dates no longer exist in this calendar. They are kept, but not shown. Move them to dates that exist, or delete them.",
            brokenIntro:
              "{count} event's dates still exist, but no longer fit together. It is still on the calendar, but cannot be saved until it is fixed. | {count} events' dates still exist, but no longer fit together. They are still on the calendar, but cannot be saved until they are fixed.",
            tabs: {
              orphaned: "Orphaned events ({count})",
              broken: "Events to fix ({count})"
            },
            empty: "No orphaned events. Every event is on a date of the calendar.",
            emptyOrphans: "No orphaned events.",
            emptyBroken: "No events to fix.",
            back: "Back to the calendar",
            wasOn: "Was on {date}",
            wasFromTo: "Was from {startDate} to {endDate}",
            isOn: "On {date}",
            reasons: {
              month_out_of_year: "Its month was deleted.",
              after_year_end: "An era ends the year before this day.",
              day_out_of_month: "This day no longer exists in its month."
            },
            move: "Move",
            fix: "Fix",
            delete: "Delete"
          },
          sidebar: {
            label: "Date tools",
            open: "Open the date tools",
            copyUrl: "Copy URL",
            copied: "Link to {date} copied",
            copyError: "The link could not be copied",
            draftHint: "Only you can open this link until the calendar and its world are public.",
            jumpToDate: "Jump to date",
            today: "Today",
            year: "Year",
            month: "Month",
            day: "Day",
            dayNumber: "Day {day}",
            previousDay: "Previous day",
            nextDay: "Next day",
            fromCurrent: "From the current date",
            start: "Starting date",
            operation: "Operation",
            add: "Add",
            subtract: "Subtract",
            amount: "Amount",
            unit: "Unit",
            units: {
              days: "day | days",
              weeks: "week | weeks",
              months: "month | months",
              years: "year | years"
            },
            amountError: "A whole number, up to {max}.",
            result: "Result",
            jumpToResult: "Jump to result",
            useAsDate: "Use as date",
            tabs: {
              date: "Date",
              math: "Relative math",
              ages: "Ages"
            }
          },
          date: {
            start: "Start date",
            end: "End date",
            afterTomorrow: "In 2 days",
            tomorrow: "Tomorrow",
            today: "Today",
            yesterday: "Yesterday",
            beforeYesterday: "2 days ago",
            fromTo: "From {startDate} to {endDate}",
            while: "During {duration}",
            duration: {
              days: "{count} day | {count} days",
              months: "{count} month | {count} months",
              years: "{count} year | {count} years",
              yearsAndMonths: "{years} and {months}"
            },
            xDaysNext: "In {days} days",
            xMonthsNext: "In {months} month(s)",
            xYearsNext: "In {years} year(s)",
            xYearsAndMonthsNext: "In {years} year(s) and {months} month(s)",
            xDaysNextCompact: "{days} days",
            xMonthsNextCompact: "{months} month(s)",
            xYearsNextCompact: "{years} year(s)",
            xYearsAndMonthsNextCompact: "{years} year(s) and {months} month(s)",
            xDaysAgo: "{days} days ago",
            xMonthsAgo: "{months} month(s) ago",
            xYearsAgo: "{years} year(s) ago",
            xYearsAndMonthsAgo: "{years} year(s) and {months} month(s) ago",
            xDaysAgoCompact: "{days} days",
            xMonthsAgoCompact: "{months} month(s)",
            xYearsAgoCompact: "{years} year(s)",
            xYearsAndMonthsAgoCompact: "{years} year(s) and {months} month(s)"
          },
          event: {
            nameSingular: "Event",
            namePlural: "Events",
            addSingle: "Add an event",
            addSingleDescription: "This will add the event to the calendar",
            newEvent: "New event",
            actions: "Event actions",
            title: "Event title",
            description: "Event description",
            isStart: "Start",
            isEnd: "End",
            gotoStart: "Go to the start of this event",
            gotoEnd: "Go to the end of this event",
            repeat: {
              day: "Every day | Every {count} days",
              month: "Every month | Every {count} months",
              year: "Every year | Every {count} years",
              times: "once | {count} times",
              until: "until {date}",
              occurrence: "Occurrence {number}",
              occurrenceOf: "Occurrence {number} of {total}",
              first: "First",
              gotoFirst: "Go to the first occurrence of this event",
              form: {
                every: "Repeat every",
                unitLabel: "Repeat",
                none: "Does not repeat",
                units: {
                  day: "day | days",
                  month: "month | months",
                  year: "year | years"
                },
                endLabel: "Repeat ends",
                never: "Forever",
                until: "Until",
                count: "A number of times",
                times: "time | times",
                preview: "Dates: {dates}"
              }
            },
            isHidden: "Hidden",
            isPublic: "Public",
            hiddenLabel: "Hide this event",
            hiddenTooltip: "This event is visible only to game masters.",
            hiddenByCategoryTooltip:
              "This event is visible only to game masters, because its category {categories} is hidden. | This event is visible only to game masters, because its categories {categories} are hidden.",
            categoriesHelp: "The eye hides a category from visitors, for this event only.",
            colour: "Colour",
            fullCategories: "An event has at most {max} categories.",
            makesPrivate:
              "{categories} is hidden, so only you will see this event. Close its eye to show the event without it. | {categories} are hidden, so only you will see this event. Close the eye on each one to show the event without them.",
            addLocation: "Add a place",
            oneOtherEvent: "1 other",
            multipleOtherEvents: "{count} others",
            prevEvent: "Previous event",
            nextEvent: "Next event",
            noPrevEvent: "No earlier event",
            noNextEvent: "No later event",
            patterns: {
              title: "Between 3 and 120 characters.",
              description: "2400 characters max.",
              location: "Between 3 and 160 characters."
            },
            editDialog: {
              title: "Edit event",
              subtitle: "Update event data",
              seriesNote: "This event repeats. Changes apply to every occurrence."
            },
            updatedToast: {
              title: 'Event "{event}" was updated.'
            },
            full: "This calendar has as many events as it can hold. Delete one to add another.",
            editErrors: {
              toastTitle: "The event was not updated",
              title_too_big: "Title should be less than 120 characters long.",
              description_too_big: "Description should be less than 2400 characters long.",
              location_too_big: "Location should be less than 160 characters long.",
              startDate_month_out_of_year: "The start month does not exist in this calendar.",
              startDate_day_out_of_month: "The start day does not exist in that month.",
              endDate_month_out_of_year: "The end month does not exist in this calendar.",
              endDate_day_out_of_month: "The end day does not exist in that month.",
              endDate_before_start: "The end date is before the start date.",
              repeatUntil_month_out_of_year:
                "The repeat's last month does not exist in this calendar.",
              repeatUntil_day_out_of_month: "The repeat's last day does not exist in that month.",
              startDate_after_year_end:
                "The start day does not exist, because an era ends that year early.",
              endDate_after_year_end:
                "The end day does not exist, because an era ends that year early.",
              repeatUntil_after_year_end:
                "The repeat's last day does not exist, because an era ends that year early.",
              repeatUntil_before_start: "The repeat ends before the event starts.",
              repeat_longer_than_interval:
                "The event lasts longer than the time between two repeats.",
              repeat_monthly_on_extra_days: "Days outside the months cannot repeat monthly.",
              categoryIds_unknown_category:
                "One of these categories was deleted. Reload the page to choose again.",
              repeat_too_small: "The repeat interval and number of times must be at least 1.",
              repeat_too_big: "The repeat interval and number of times must be at most 1000.",
              repeat_custom: "A repeat ends on a date or after a number of times, not both.",
              unknown: "Something went wrong. Try again in a moment."
            },
            deleteDialog: {
              title: "Delete this event",
              subtitle: "This event will be deleted permanently.",
              relationships:
                "Its relationships with characters and its places on maps will be deleted too. | Their relationships with characters and their places on maps will be deleted too.",
              seriesNote: "This event repeats. Every occurrence will be deleted."
            },
            deletedToast: {
              title: 'The event "{event}" was deleted.'
            }
          },
          error: {
            cannotFindAny: "Your calendars could not be loaded."
          },
          explore: {
            label: "List on Explore",
            hint: "Explore shows it to everyone once a moderator approves it."
          },
          actionDialog: {
            tabs: {
              general: {
                title: "General"
              },
              months: {
                title: "Months"
              },
              seasons: {
                title: "Seasons"
              },
              today: {
                title: "Today"
              },
              leapDays: {
                title: "Leap days"
              },
              weeks: {
                title: "Weeks"
              },
              eras: {
                title: "Eras"
              },
              categories: {
                title: "Categories"
              },
              moons: {
                title: "Moons"
              }
            }
          },
          createDialog: {
            title: "Create a calendar",
            full: "This world has as many calendars as it can hold. Delete one to create another."
          },
          templatesDialog: {
            title: "New calendar",
            description:
              "Start from a blank calendar, a calendar file, or a template with a few sample events. You can edit everything afterwards.",
            search: "Search a template",
            blank: "Blank calendar",
            blankDescription: "Set up everything yourself.",
            importFile: "Import from a file",
            importDescription: "Drop the file of a calendar exported from this app, or pick it.",
            importing: "Importing the calendar…",
            months: "no months | {count} month | {count} months",
            weeks: "{count}-day weeks",
            noWeeks: "no weeks",
            moons: "no moons | {count} moon | {count} moons",
            empty: 'No template matches "{query}".',
            creating: "Creating the calendar…",
            createError: "The calendar could not be created. Try again."
          },
          import: {
            reading: "Reading the file…",
            checking: "Checking the calendar…",
            creating:
              "Creating the calendar… | Creating the calendar and its event… | Creating the calendar and its {count} events…",
            done: "Calendar imported",
            opening: '"{name}" is ready. Opening it…',
            failed: "The calendar could not be imported",
            problems: {
              not_calendar_file: "This file is not a calendar exported from this app.",
              too_large: "This file is too large to be a calendar.",
              newer_version:
                "This file comes from a newer version of the app. Reload the page, then try again.",
              invalid_calendar: "The calendar in this file has a problem: {where}.",
              more: "And {count} other problem. | And {count} other problems.",
              unknown: "Something went wrong. Try again."
            },
            sections: {
              calendar: "the calendar",
              name: "its name",
              today: "its current date",
              weeks: "its weeks",
              months: "month {number}",
              monthsList: "its months",
              leapRules: "leap rule {number}",
              leapRulesList: "its leap rules",
              seasons: "season {number}",
              seasonsList: "its seasons",
              eras: "era {number}",
              erasList: "its eras",
              categories: "category {number}",
              categoriesList: "its categories",
              moons: "moon {number}",
              moonsList: "its moons",
              events: "event {number}",
              eventTitled: 'event {number} "{title}"',
              eventsList: "its events"
            }
          },
          updateDialog: {
            title: "Edit the calendar",
            loadError: "The calendar could not be loaded. Try again.",
            eventsError:
              "The calendar's events could not be loaded. This form cannot list the ones your changes would affect.",
            stranded:
              "{count} event falls on a day that would no longer exist. It will be kept, but you will need to move it: | {count} events fall on days that would no longer exist. They will be kept, but you will need to move them:",
            strandedMore: "and {count} more",
            broken:
              "{count} event's dates would no longer fit together. It will stay on the calendar, but you will need to fix it: | {count} events' dates would no longer fit together. They will stay on the calendar, but you will need to fix them:",
            monthHasEvents:
              "{month} holds events. They will be kept as orphaned events, which you can move or delete.",
            orphansHint: "You will find them under Manage events, on the Orphaned events page.",
            monthHasToday: "Today is in {month}. Change today before removing this month.",
            categoryEvents: "Deleted categories are taken off their events:",
            categoryEventCount: "{category}: {count} event | {category}: {count} events",
            saveError:
              "The calendar could not be saved. Check its months, leap days, eras, categories and moons."
          },
          deleteDialog: {
            title: "Delete this calendar?",
            subtitle: "This calendar and its events will be deleted permanently.",
            relationships:
              "The events' relationships with characters and their places on maps will be deleted too."
          },
          deletedToast: {
            title: 'Calendar "{calendar}" was deleted.'
          },
          decades: {
            nextSingular: "Next decade",
            prevSingular: "Last decade"
          },
          years: {
            nameSingular: "Year",
            viewTitle: "Year {year}",
            displayMode: "Yearly",
            nextSingular: "Next year",
            prevSingular: "Last year",
            leapYear: "Leap year · {days} days",
            shortYear: "Year cut short by an era · {days} days"
          },
          months: {
            nameSingular: "Month",
            displayMode: "Monthly",
            nextSingular: "Next month",
            prevSingular: "Last month",
            inputName: "Month's name",
            daysNb: "Number of days",
            add: "Add this month",
            daysNameSingular: "Day",
            daysMaybePlural: "day(s)",
            available: "Months available",
            none: "No months for now",
            noneAvailable: "No months available",
            chooseOne: "Choose a month",
            deleteOne: "Remove {month} from this calendar",
            outsideWeek: "Days outside the week",
            extraDays: "Days outside the months",
            kind: "Kind of {month}",
            newKind: "Kind of the new month",
            kindMonth: "Month",
            kindExtra: "Extra days",
            kindHint:
              "A month has 12 to {max} days. Extra days, such as festivals or days between months, have 0 to 11. With 0, they only exist in the years when a leap rule gives them days.",
            outsideWeekShort: "Outside the week",
            needsRegular: "A calendar needs at least one month that is not extra days.",
            leapDay: "Leap day, only in some years",
            full: "A calendar has at most {max} months."
          },
          weeks: {
            description:
              "Name the days of the week, in order. A week can start in one month or year and end in the next. The month view shows one week per row. Leave the list empty for a calendar without weeks.",
            inputName: "Weekday name",
            add: "Add this weekday",
            move: "Move {weekday}",
            rename: "Rename {weekday}",
            deleteOne: "Remove {weekday} from the week",
            none: "No weeks for now",
            tooShort: "A week needs at least {min} days.",
            full: "A week has at most {max} days.",
            todayIs: "Today's weekday",
            todayHint: "Today is {today}. Every other date's weekday follows from this one."
          },
          leapRules: {
            description:
              "Leap rules add days to a month, or remove some, every few years. Rules on the same month add up. For a Gregorian February, add 1 day every 4 years, remove 1 every 100 years and add 1 every 400 years.",
            add: "Add a leap rule",
            deleteOne: "Remove this leap rule",
            month: "Month changed by this rule",
            days: "Days added (negative to remove some)",
            every: "Every how many years",
            year: "One of the years it applies to",
            daysUnit: "day(s)",
            everyText: "every",
            yearsText: "years, including year",
            none: "No leap days. Every year has the same length.",
            full: "A calendar has at most {max} leap rules.",
            invalid: "Days: -31 to 31 (not 0). Every: 1 to 10000 years.",
            tooShort: "These rules leave {month} too short in some years.",
            previewTitle: "Next leap years",
            previewYear: "{year}: {days} days",
            previewNone: "No leap year in the next {years} years.",
            average: "On average, {days} days a year."
          },
          seasons: {
            description:
              "Each season starts on a day of a month and lasts until the next one starts, even past the end of the year.",
            add: "Add a season",
            deleteOne: "Remove {name}",
            name: "Season name",
            namePlaceholder: "Season name",
            newLabel: "New season:",
            toggle: "Show or hide the options of {name}",
            startDay: "Start day of the season",
            startMonth: "Month the season starts in",
            startsOn: "Starts on",
            dayTaken: "{season} starts on this day",
            empty: "No seasons.",
            full: "A calendar has at most {max} seasons.",
            invalidName: "Each season needs a name of {max} characters at most.",
            sameDay: "Two seasons start on {date}. Only one can start on a given day.",
            dayOutOfMonth: "{season} starts on day {day}, but {month} has {days} days at most.",
            unnamed: "Unnamed season",
            previewTitle: "Dates of each season",
            previewSeason: "{name}: {start} to {end}",
            current: "Season: {season}",
            then: "then {season} from day {day}",
            starts: "{season} starts"
          },
          eras: {
            current: "Era: {eras}",
            none: "no era",
            label: "Era",
            plainYears: "No era (plain years)",
            yearIs: "That is year {year}",
            starts: "{era} starts",
            ends: "{era} ends",
            endsYear: "{era} ends, and the year with it",
            description:
              'An era is a period of the calendar\'s history. Its years are shown with its acronym, as in "210 AL". They continue the count of the era before, or start again from 1. Dates here use plain years, without eras.',
            add: "Add an era",
            deleteOne: "Remove {name}",
            name: "Era name",
            namePlaceholder: "Era name",
            newLabel: "New era:",
            toggle: "Show or hide the options of {name}",
            unnamed: "Unnamed era",
            acronym: "Acronym",
            startsOn: "Starts on",
            endsOn: "Ends on",
            startOf: "Start of {era}",
            endOf: "End of {era}",
            dateMonth: "Month",
            noDaysThatYear: "No days in this month in {year}.",
            noEnd: "Still going on",
            addEnd: "Set an end",
            removeEnd: "Remove the end",
            resetYears: "Counts its years from 1",
            endsYearLabel: "Ends its year early",
            endsYearHint: "The days after its end, that year, never happen.",
            empty: "No eras.",
            full: "A calendar has at most {max} eras.",
            invalidFields:
              "Each era needs a name of 64 characters at most, an acronym of 8 at most, and whole days and years.",
            removedMonth:
              "An era starts or ends in {month}. Change the era before removing the month.",
            issues: {
              day_out_of_month: "{era} has a date on a day its month does not have that year.",
              end_before_start: "{era} ends before it starts.",
              overlap: "{era} starts before the era before it ends.",
              missing_end: "{era} needs an end, because another era starts after it.",
              ends_year_without_end: "{era} needs an end to end its year early.",
              in_removed_days:
                "{era} starts on a day removed by the era before, which ends its year early.",
              same_acronym: "{era} has the same acronym as another era."
            },
            previewTitle: "Years of each era",
            previewEra: "{acronym}: {start} to {end}, years {from} to {to}.",
            previewOpen: "{acronym}: from {start}, years {from} onward.",
            previewEndsYear: "The rest of year {year} never happens.",
            todayRemoved: "Today falls on a day an era removes by ending its year early."
          },
          moons: {
            phaseOf: "{moon}: {phase}",
            privatePhaseOf: "{moon} (private): {phase}",
            description:
              "Each moon goes through its phases, from new moon to full moon and back, over its cycle. The month view shows them on every day.",
            add: "Add a moon",
            deleteOne: "Remove {name}",
            name: "Moon name",
            namePlaceholder: "Moon name",
            newLabel: "Moon to add:",
            toggle: "Show or hide the options of {name}",
            unnamed: "Unnamed moon",
            isHidden: "Hidden from viewers",
            cycle: "Cycle",
            daysUnit: "days",
            shift: "Shift",
            shiftHint:
              "How many days into its cycle the moon is on day 1 of the first month of year 0. With 0, it is a new moon.",
            rounding: "Phase shown",
            roundingHint:
              "A moon's place in its cycle goes from 0 (new moon) to 8 (the next new moon). The full moon is at 4. The place is rounded to the phase shown.",
            roundings: {
              floor: "Round down (3.7 becomes 3)",
              round: "Round to the nearest (3.5 becomes 4)",
              ceil: "Round up (3.2 becomes 4)"
            },
            color: "Moon colour",
            colorOf: "Colour of {moon}",
            shadowColor: "Shadow colour",
            shadowColorOf: "Shadow colour of {moon}",
            hiddenLabel: "Hide the moon from viewers",
            hiddenHint: "Only game masters see it.",
            empty: "No moons.",
            full: "A calendar has at most {max} moons.",
            invalidFields:
              "Each moon needs a name of {max} characters at most, a cycle of 1 to {cycleMax} days with 2 decimals at most, and a whole shift.",
            issues: {
              same_name: "{moon} has the same name as another moon."
            },
            previewTitle: "From today on",
            nextFull: "Next full moon: {date}",
            noFull: "With this cycle, the full moon is never shown.",
            phases: {
              new: "new moon",
              waxingCrescent: "waxing crescent",
              firstQuarter: "first quarter",
              waxingGibbous: "waxing gibbous",
              full: "full moon",
              waningGibbous: "waning gibbous",
              lastQuarter: "last quarter",
              waningCrescent: "waning crescent"
            }
          }
        },
        map: {
          namePlural: "Relationship maps",
          new: "New map",
          noneInWorld:
            "This world has no maps yet. A map shows the relationships between your characters.",
          create: "Create the map",
          edit: "Edit the map",
          name: "Map name",
          details: "Name and visibility",
          detailsError: "The map could not be saved. Try again.",
          actions: "Actions for this map",
          hidden: "Only I can see this map",
          private: "Private",
          public: "Public",
          publicLater: "Public once {world} is public",
          items: "{count} item | {count} items",
          empty: "This map is empty. Add the characters and the events it is about.",
          add: "Add to the map",
          addHelp: "Characters and their categories, or events from your calendars.",
          addChosen: "Add | Add {count} item | Add {count} items",
          charactersOnMap: "All the characters and categories of this world are on the map.",
          eventsOnMap: "All the events of this world are on the map.",
          full: "A map has {max} items at most.",
          tooMany: "A world has {max} maps at most.",
          listError: "Your maps could not be loaded.",
          nothing: "There is nothing to see on this map yet.",
          own: "This is your map, as everyone sees it.",
          onMaps: "On the map {maps} | On the maps {maps}",
          hint: "Drag a character's + to another one, or to an event, to link them.",
          link: "Link {name}",
          arrow: "{described} is {name} to {other}",
          arrowToEvent: '{described}, {name} during "{other}"',
          arrowsError: "The arrows could not be loaded. Reload the page.",
          none: "{name} has no relationship with what is on this map.",
          remove: "Remove from the map",
          removeHint: "Their relationships stay.",
          see: "See the character",
          seeOnCalendar: "See on the calendar",
          fixDate: "Fix the date",
          lostDate: "This date no longer exists in the calendar. Visitors do not see this event.",
          repeats: "Repeats",
          categoryNote:
            "A character can have a relationship with this category, but not the other way round.",
          eventNote:
            "A character can have a relationship with this event, but not the other way round.",
          autoSave: "Moves are saved automatically.",
          saving: "Saving",
          saved: "Saved",
          failed: "Not saved",
          saveError: "The places could not be saved.",
          zoomIn: "Zoom in",
          zoomOut: "Zoom out",
          fit: "See everything",
          overview: "Overview",
          overviewLabel: "Overview of the map",
          arrange: "Arrange",
          undo: "Undo",
          undoArrange: "Undo the arrangement",
          delete: "Delete the map",
          deleteText:
            '"{name}" will be deleted. The characters, the events and their relationships stay. You cannot undo this.',
          deleted: '"{name}" was deleted.',
          image: {
            download: "Download as an image",
            title: "Download the map as an image",
            text: "A PNG file, with the whole map.",
            preview: "Preview of the image",
            drawing: "Drawing the image…",
            error: "The image could not be made.",
            nothing: "Visitors see nothing on this map.",
            content: "On the image",
            visitors: "What visitors see",
            everything: "Everything",
            leftOut: "{list} is not on it. | {list} are not on it.",
            alsoShown: "The image also shows {list}. Keep it to yourself.",
            characters: "{count} private character | {count} private characters",
            categories: "{count} private category | {count} private categories",
            events: "{count} private event | {count} private events",
            lostEvents:
              "{count} event whose date no longer exists | {count} events whose dates no longer exist",
            relationships: "{count} hidden relationship | {count} hidden relationships",
            background: "Background",
            smallText: "The map is very spread out, so the text on the image is small.",
            arrangeFirst: "Arrange the map to bring everything closer.",
            submit: "Download"
          },
          notFound: "Map not found",
          notFoundText: "It does not exist, or its author has not made it public."
        },
        character: {
          birthDate: "Date of birth",
          deathDate: "Date of death",
          nameSingular: "Character",
          namePlural: "Characters",
          private: "Private",
          privateByCategory: "Private, because one of its categories is private",
          public: "Public",
          publicLater: "Public once {world} is public",
          publicHelp: "Anyone with the link can see this character, as long as {world} is public.",
          privateHelp: "Only you can see this character.",
          name: "Name",
          pronouns: "Pronouns",
          pronounsHelp: "In several languages: en:she/her, fr:elle.",
          summary: "Summary",
          summaryHelp: "One line, shown under the name and on the cards.",
          category: {
            none: "No category",
            first: "Create categories to group your characters, by family or by crew for example.",
            help: "The eye hides a category from visitors, for this character only. Categories are created and edited on the Characters page.",
            fullCharacter: "A character has at most {max} categories.",
            makesPrivate:
              "{categories} is private, so only you will see this character. Close its eye to show the character without it. | {categories} are private, so only you will see this character. Close the eye on each one to show the character without them.",
            saved: "The categories were saved.",
            saveError: "The categories could not be saved. Try again.",
            loadError: "The categories could not be loaded.",
            lost: "These deleted categories will be removed from their characters, with the relationships towards them:",
            lostCount: "{category}: {count} character | {category}: {count} characters",
            form: {
              description:
                "Each character of {world} can have up to {max} categories. Only you see the characters of a private category, unless it is hidden on them.",
              newLabel: "New category",
              namePlaceholder: "Category name",
              name: "Category name",
              add: "Add a category",
              deleteOne: "Delete {name}",
              toggle: "Show or hide the options of {name}",
              unnamed: "Unnamed category",
              isHidden: "Private",
              hiddenLabel: "Make the category private",
              hiddenHint:
                "Visitors see neither the category nor its characters. If you hide it on a character, they see the character without it.",
              empty: "No categories.",
              full: "A world has at most {max} categories.",
              invalidFields: "Each category needs a name of {max} characters at most.",
              issues: {
                same_name: "{category} has the same name as another category.",
                same_id: "{category} appears twice."
              }
            }
          },
          new: "New character",
          newShort: "New",
          empty: "This world has no characters yet. You only need a name to create one.",
          create: "Create the character",
          created: "{name} was created.",
          sectionsLater: "You can write their sections once the character is created.",
          edit: "Edit the character",
          actions: "Actions for {name}",
          editTitle: "Edit {name}",
          editHelp: "Name, portrait, pronouns, category, visibility, dates and wiki link.",
          saved: "{name} was saved.",
          saveError: "The character could not be saved. Try again.",
          delete: "Delete the character",
          deleteText:
            "{name}, their portrait, their sections and every relationship with them will be deleted. You cannot undo this.",
          deleted: "{name} was deleted.",
          deleteError: "The deletion did not work. Try again.",
          copyLink: "Copy link",
          linkCopied: "Link copied",
          copyError: "The link could not be copied.",
          byAuthor: "By {author}, in {world}",
          own: "This is your character's page, as everyone sees it.",
          showAll: "Show all {count} characters",
          showAllError: "The characters could not be loaded. Try again.",
          notFound: "Character not found",
          notFoundText: "It does not exist, or its author has not made it public.",
          born: "Born",
          died: "Died",
          age: "Age",
          ageYears: "{count} year | {count} years",
          ageAtDeath: "{count} at death",
          bornIn: "Born in {year}",
          diedIn: "Died in {year}",
          lived: "{birth} to {death}",
          wiki: "Wiki link",
          wikiPage: "Wiki page",
          wikiError: "The link must start with http:// or https://.",
          portrait: {
            alt: "Portrait of {name}",
            add: "Add a portrait",
            change: "Change the portrait",
            changeShort: "Change",
            remove: "Remove the portrait",
            preparing: "Preparing the image…",
            saveError: "The character was saved, but not its portrait. Try again.",
            errors: {
              unreadable: "This file is not an image the browser can read.",
              missing: "Choose an image.",
              wrong_type: "The portrait must be a WebP, JPEG or PNG image.",
              too_large: "The portrait must be 1 MB at most."
            }
          },
          dates: {
            calendar: "Calendar of the dates",
            changedCalendar:
              "Only the years were kept: the months are not the same in this calendar.",
            choose: "Choose a date",
            year: "Year",
            yearOnly: "Year only",
            hide: "Hide it from visitors",
            onCalendar: {
              both: "Both dates show on the calendar, with a birthday every year.",
              birth: "The birth shows on the calendar, with a birthday every year.",
              death: "The death shows on the calendar."
            },
            hideHelp: "Visitors are not told that a date is hidden.",
            hidden: "Hidden from visitors",
            deathFirst: "The death is before the birth.",
            in: "Dates in the {calendar}"
          },
          onCalendar: {
            birth: "{name}, birth",
            birthday: "{name}, {age}",
            birthdayOf: "Birthday",
            death: "{name}, death",
            kind: {
              birth: "Birth",
              birthday: "Birthday",
              birthdayAge: "Birthday, {count} year | Birthday, {count} years",
              death: "Death",
              deathAge: "Death, aged {count}"
            },
            private: "Private character",
            see: "See the character",
            goToBirth: "Go to the birth",
            goToDeath: "Go to the death"
          },
          mention: {
            add: "Link a character",
            loading: "Loading the characters.",
            found: "{count} character | {count} characters",
            loadError: "the characters could not be loaded.",
            privateNote: "Visitors read the name, without a link to the page.",
            hint: "Type {'@'} to link a character.",
            editorError: "the editor could not be loaded. The description stays as it is."
          },
          ages: {
            on: "Ages on",
            search: "Find a character",
            none: "No character has this name.",
            showMore: "Show more",
            pin: "Pin {name}",
            either: "{first} or {second}",
            underOne: "Under 1",
            birthYearOnly: "Birth year only",
            unknownBirth: "Birth date unknown",
            unborn: "Not born yet",
            bornThisYear: "Born this year",
            died: {
              on: "Died at {age}, on {date}",
              in: "Died at {age}, in {date}",
              thisYear: "Died this year, at {age}"
            },
            diedUnderOne: {
              on: "Died before turning 1, on {date}",
              in: "Died before turning 1, in {date}",
              thisYear: "Died this year, before turning 1"
            },
            hiddenBirth: "Birth hidden from visitors",
            hiddenDeath: "Death hidden from visitors",
            duringEvent: "Ages at the time",
            seeAll: "See all ages",
            change: "{first} → {last}",
            spokenChange: "{first}, then {last}",
            bornDuringEvent: "Born during the event"
          },
          section: {
            add: "Add a section",
            title: "Section title",
            text: "Section text",
            actions: "Actions for {title}",
            private: "Only I can see this section",
            isPrivate: "Private, only you see it",
            makePrivate: "Make private",
            makePublic: "Make public",
            up: "Move up",
            down: "Move down",
            delete: "Delete the section",
            deleteText: '"{title}" and its text will be deleted. You cannot undo this.',
            empty:
              "Nothing written yet. Add a first section: how they look, what they want, what nobody knows.",
            ideas: "Or start with one of these",
            idea: {
              appearance: "Appearance",
              personality: "Personality",
              story: "Story",
              secrets: "Secrets"
            },
            unsaved: "You are writing in another section. Save it or cancel first.",
            tooLong: "The text is longer than {max} characters, formatting included.",
            full: "A character has {max} sections at most.",
            saveError: "The section could not be saved. Try again.",
            moveError: "The section could not be moved. Reload the page.",
            leave: {
              title: "Leave without saving?",
              text: "The section you are writing is not saved. Its changes will be lost.",
              stay: "Keep writing",
              leave: "Leave the page"
            }
          },
          relationship: {
            title: "Relationships",
            empty: "Who matters to {name}? Add a character, a category or an event.",
            add: "Add a relationship",
            editTitle: "Edit the relationship",
            actions: "Actions for the relationship with {name}",
            hidden: "Hidden from visitors",
            hide: "Hide from visitors",
            show: "Show to visitors",
            targetCharacter: "Private character",
            targetCategory: "Private category",
            targetEvent: "Private event",
            lostDate: "{date}, no longer in the calendar",
            tabs: { characters: "Characters ({count})", events: "Events ({count})" },
            full: "A character has {max} relationships at most.",
            delete: "Delete the relationship",
            deleteText: '"{name}", towards {target}, will be deleted. You cannot undo this.',
            deleteEventText: '"{name}", during "{target}", will be deleted. You cannot undo this.',
            saveError: "The relationship could not be saved. Try again.",
            form: {
              help: "Choose a character, a category or an event, then say what links it to {name}.",
              target: "Character, category or event",
              search: "Search",
              none: "Nothing has this name.",
              noEvents: "This world has no events to choose from. Add some to {calendars}.",
              itsCalendars: "its calendars",
              loadError: "the characters could not be loaded.",
              eventsLoadError: "the events could not be loaded.",
              change: "Change",
              privateCharacter:
                "This character is private, so only you will see this relationship.",
              privateCategory: "This category is private, so only you will see this relationship.",
              privateEvent:
                "Visitors do not see this event, so they will not see this relationship.",
              isTo: "To {source}, {target} is",
              isIn: "To {target}, {source} is",
              isDuring: 'During "{target}", {source} is',
              exampleTo: "For example: sister, mentor, rival.",
              exampleIn: "For example: supporter, treasurer, sworn enemy.",
              exampleDuring: "For example: wounded, witness, organiser.",
              color: "Colour on maps",
              hideHint: "Nothing tells them that a relationship is hidden."
            }
          },
          files: {
            menu: "Import or export",
            import: "Import characters",
            exportAll: "Export all characters",
            export: "Export"
          },
          import: {
            text: "The characters in the file are added to those of {world}.",
            choose: "Choose a file or drop it here",
            chooseHint: "A characters file exported from TTTools.",
            reading: "Reading the file…",
            change: "Change",
            loadError: "This world's characters could not be loaded.",
            quoted: '"{name}"',
            count: "{count} character | {count} characters",
            withPortraits: ", with a portrait | , {count} of them with a portrait",
            public: "{count} public | {count} public",
            private: "{count} private | {count} private",
            publicAndPrivate: "{shown} and {kept}.",
            onlyPublic: "Public. | All public.",
            onlyPrivate: "Private. | All private.",
            visible:
              "Visitors will see this character at once. | Visitors will see the public ones at once.",
            newCategories:
              "{count} category to create: {names} | {count} categories to create: {names}",
            onCalendar: "Dates placed on {names}",
            yearsOnly:
              "{count} character will keep only the year of their dates. | {count} characters will keep only the year of their dates.",
            noCalendar:
              "This world does not have the calendar {names}. | This world does not have the calendars {names}.",
            noSuchDay:
              "This world's calendar does not have these days. | This world's calendars do not have these days.",
            nothing:
              "The character in this file is already here. | All the characters in this file are already here.",
            skipPresent:
              "Do not import the character already here | Do not import the {count} already here",
            skipPresentHint: "A character in this world already has the same name.",
            allPrivate: "Import as private",
            allPrivateHint:
              "You can make this character public later. | You can make them public later, several at a time.",
            submit: "Import {count} character | Import {count} characters",
            submitNone: "Import",
            creating: "Creating the character… | Creating the {count} characters…",
            portraits: "Sending portraits, {done} of {total}",
            keepOpen:
              "The character is created. Keep this page open until the portrait is sent. | The {count} characters are created. Keep this page open until the portraits are sent.",
            done: "{count} character imported | {count} characters imported",
            failedPortraits:
              "{count} portrait could not be added. You can add it from the character's page. | {count} portraits could not be added. You can add them from each character's page.",
            problems: {
              not_characters_file: "This file does not hold characters exported from TTTools.",
              calendar_file: "This file holds a calendar. Import it from the page of a world.",
              too_large: "This file is too large to import.",
              newer_version:
                "This file comes from a newer version of TTTools. Reload the page, then try again.",
              invalid_categories: "The categories in this file have a problem.",
              invalid_calendars: "The calendars in this file have a problem.",
              invalid_character: "{who} has a problem: {where}.",
              invalid_details: "{who} has a problem.",
              named: 'Character {number}, "{name}",',
              unnamed: "Character {number}",
              more: "And {count} other problem. | And {count} other problems.",
              none: "No character was imported.",
              world_full: "A world has at most {max} characters.",
              categories_full: "A world has at most {max} character categories.",
              world_changed:
                "This world has changed in the meantime. Check the numbers above, then try again.",
              unknown: "The characters could not be imported. Try again."
            },
            parts: {
              name: "its name",
              pronouns: "its pronouns",
              description: "its summary",
              dates: "its dates",
              wiki: "its link",
              portrait: "its portrait",
              categories: "its categories",
              categoriesItem: "its category {number}",
              sections: "its sections",
              sectionsItem: "its section {number}",
              sectionTooLong: "its section {number} is too long",
              relationships: "its relationships",
              relationshipsItem: "its relationship {number}"
            }
          },
          export: {
            title: "Export {count} character | Export {count} characters",
            text: "Keep them on your computer, or import them into another world.",
            withoutPrivate: "Without private content",
            withoutPrivateHint:
              "Leaves out private characters. For the others, leaves out the dates, sections, relationships and categories hidden from visitors.",
            partial: "Relationships with characters that are not in the file are not exported.",
            events: "Relationships with events are not exported.",
            partialAndEvents:
              "Relationships with events, or with characters that are not in the file, are not exported.",
            nothing:
              "This character is private. There is nothing to export. | All these characters are private. There is nothing to export.",
            zip: "With portraits (.zip)",
            json: "Text only (.json)",
            done: "File saved.",
            error: "The file could not be made. Try again.",
            tooLarge:
              "This file is too large to import. To import your characters, export them in several parts.",
            skipped:
              "{count} portrait could not be read and is not in the file. | {count} portraits could not be read and are not in the file."
          },
          list: {
            seeAll: "See all {count} characters",
            search: "Search characters",
            anyVisibility: "Public and private",
            order: "Order of the characters",
            byName: "By name",
            byEdit: "Last edited",
            byCategory: "By category",
            allCategories: "All categories",
            selectAll: "Select all",
            selectOne: "Select {name}",
            selected: "{count} character selected | {count} characters selected",
            clear: "Clear the selection",
            bulk: {
              region: "Edit several characters",
              title: "Edit {count} character | Edit {count} characters",
              hint: "Only the fields you change are saved. The rest of each character stays the same.",
              keep: "Leave as is",
              staysPrivate:
                "{count} character will stay private, because one of its categories is private. | {count} characters will stay private, because one of their categories is private.",
              done: "{count} character was updated. | {count} characters were updated.",
              error: "No character was changed. Reload the page and try again."
            },
            loadOneError: "This character could not be loaded. Try again.",
            count: "{count} character | {count} characters",
            countOf: "{count} of {total} characters",
            noMatch: "No character matches these filters.",
            empty: "This world has no characters yet.",
            error: "Your characters could not be loaded."
          }
        }
      },
      account: {
        title: "Account settings",
        signedInAs: "Signed in as {email}",
        publicName: {
          title: "Your public profile",
          text: "This name is shown on your public calendars and characters, and on your profile, which lists them all. Your e-mail address and your Google name are never shown.",
          label: "Public name",
          hint: '2 to 40 characters. Leave it empty to stay "an unnamed author".',
          save: "Save",
          saved: "Public name saved.",
          see: "See my profile",
          errors: {
            name_length: "Use 2 to 40 characters.",
            name_at: "Choose a name without \"{'@'}\", because everyone will see it.",
            name_removed: "A moderator removed this name. Choose another one."
          },
          removed:
            "A moderator removed your public name because it went against the {rules}. Choose another one."
        },
        delete: {
          title: "Delete your account",
          intro:
            "Your account closes as soon as you confirm, and is erased {days} days later. You can restore it until then.",
          now: {
            title: "As soon as you confirm",
            hidden:
              "Nobody else can see your worlds, calendars and characters. Links you shared stop working.",
            signIn:
              "You can still sign in, but only to restore your account or download your data. Signing in does not cancel the deletion."
          },
          later: {
            title: "After {days} days",
            intro: "This is erased and cannot be recovered:",
            identity: "your e-mail address, name and sign-in history",
            reports: "reports and moderators' decisions about your content and account"
          },
          stays: {
            title: "What stays",
            reports: "Reports you sent that moderators have not handled yet, without your name.",
            copies: "Copies other people already made of your public calendars.",
            backups: "The site's backups for 14 more days, and its server logs for up to 30 days.",
            google: "TTTools in the list of apps linked to your Google account. You can {link}.",
            googleLink: "remove it there",
            privacy: "How your data is handled"
          },
          action: "Delete my account"
        },
        dialog: {
          title: "Delete your account?",
          text: "It closes now and is erased on {date}. You can restore it until then."
        },
        closed: {
          title: "Your account is closed",
          text: "It is erased on {date}. Until then, only you can see your content.",
          erased: "What is erased on {date}"
        },
        restore: {
          action: "Restore my account",
          done: "Account restored. Your public worlds, calendars and characters are visible again.",
          doneBanned: "Account restored."
        },
        failed: "This could not be done. Try again in a few minutes.",
        banned: {
          title: {
            until: "Your account is banned until {date}",
            definitive: "Your account is banned"
          },
          text: {
            until:
              "Until then, only you can see your worlds, calendars and characters, and you cannot create or edit anything.",
            definitive:
              "Only you can see your worlds, calendars and characters, and you cannot create or edit anything. This ban has no end date."
          },
          why: "Why",
          rules: "This goes against the {rules}.",
          still: "You can still download your data, delete your content or delete your account.",
          appeal: "Do you disagree? Write to {email}.",
          subject: "Appeal of a ban",
          refused: {
            title: "Not saved",
            text: "Your account is banned. See your account settings."
          }
        },
        count: {
          worlds: "1 world | {n} worlds",
          calendars: "1 calendar | {n} calendars",
          events: "1 event | {n} events",
          characters: "1 character | {n} characters",
          banners: "1 banner image | {n} banner images",
          portraits: "1 portrait | {n} portraits"
        },
        export: {
          title: "Your data",
          text: "Download everything TTTools stores about you in one ZIP file: account details, sign-in history, worlds, characters, calendars, events, banners and portraits, private content included. Each calendar, and the characters of each world, are also saved as files you can import again.",
          action: "Download my data",
          done: "Data downloaded",
          skipped: "These files could not be read and are missing: {files}",
          skippedPortrait: "{file} (portrait: {name})",
          failed: "Your data could not be downloaded. Try again in a few minutes.",
          readme: {
            title: "This is everything TTTools stores about you, as of {date}.",
            data: "data.json: your account, sign-in history, worlds, characters, calendars and events, the reports you sent, and the moderators' decisions about your content and account.",
            calendars: "calendars: each calendar as a file you can import into a TTTools world.",
            banners: "banners: the images of your worlds.",
            characters:
              "characters: the characters of each world, with their portraits, as a file you can import into a TTTools world.",
            reports:
              "If someone reported your content or your account, their report is not in this file, to protect them."
          }
        }
      },
      admin: {
        title: "Moderation",
        sectionsLabel: "Moderation pages",
        sections: {
          overview: "Overview",
          reports: "Reports",
          validation: "Validation",
          hidden: "Taken down",
          accounts: "Accounts",
          history: "History",
          announcement: "Announcement"
        },
        sectionsNav: "Moderation sections",
        time: {
          today: "Today at {time}",
          yesterday: "Yesterday at {time}"
        },
        times: {
          once: "once",
          twice: "twice",
          many: "{count} times"
        },
        reasonTimes: "{reason}, {times}",
        kinds: {
          world: "World",
          calendar: "Calendar",
          event: "Event",
          character: "Character",
          account: "Account"
        },
        items: {
          world: 'the world "{name}"',
          calendar: 'the calendar "{name}"',
          event: 'the event "{name}"',
          character: 'the character "{name}"',
          account: 'the account "{name}"'
        },
        deletedItems: {
          world: "a deleted world",
          calendar: "a deleted calendar",
          event: "a deleted event",
          character: "a deleted character",
          account: "a deleted account"
        },
        history: {
          someone: "A moderator",
          approve: "{actor} approved {item}. It is now listed on Explore.",
          reject: "{actor} turned down {item}.",
          hide: "{actor} hid {item}.",
          restore: "{actor} restored {item}.",
          dismiss: "{actor} dismissed the reports on {item}.",
          remove_name: '{actor} removed the public name of the account "{name}".',
          ban: {
            until: "{actor} banned {item} until {date}, for {reasons}.",
            definitive: "{actor} banned {item} for good, for {reasons}."
          },
          unban: "{actor} lifted the ban on {item}.",
          request_review: "The owner of {item} asked for a new review."
        },
        context: {
          event: "In {calendar}, world {world}",
          calendar: "Calendar of the world {world}",
          character: "Character of the world {world}",
          deleted: "Deleted by its owner"
        },
        overview: {
          reports: "Reports",
          allReports: "All reports",
          noReports: "No report is open.",
          eventIn: "Event in {calendar}",
          calendarIn: "Calendar of the world {world}",
          characterIn: "Character of the world {world}",
          reportedMeta: "Reported {times}, last {when}.",
          latest: "Latest actions",
          fullHistory: "Full history",
          noActions: "Nothing was decided yet."
        },
        reports: {
          statusLabel: "Status",
          statuses: {
            open: "Open",
            resolved: "Resolved",
            dismissed: "Dismissed",
            all: "All"
          },
          reportCount: "no report | 1 report | {count} reports",
          openReportCount: "no open report | 1 open report | {count} open reports",
          itemCount: "no item | 1 item | {count} items",
          summary: "{reports} on {items}",
          table: "Reported items",
          columns: {
            item: "Reported item",
            type: "Type",
            reasons: "Reasons",
            waiting: "Waiting since",
            status: "Status"
          },
          filterType: "Filter by type",
          filterReason: "Filter by reason",
          filterAll: "Filter the reports",
          filter: "Filter",
          searchType: "Search a type",
          searchReason: "Search a reason",
          searchAll: "Search a type or a reason",
          noMatch: "Nothing found.",
          types: "Types",
          typesPlural: {
            world: "Worlds",
            calendar: "Calendars",
            event: "Events",
            character: "Characters",
            account: "Accounts"
          },
          empty: "No report here."
        },
        days: {
          today: "Today",
          yesterday: "Yesterday"
        },
        validation: {
          intro:
            "Anyone with the link can open a public calendar. If its owner lists it on Explore, it waits here until you approve it.",
          requests: "Review requests, {count}",
          noRequests: "No owner is waiting for a new review.",
          requestColumns: {
            item: "Item",
            why: "Why it was hidden",
            request: "Request"
          },
          hiddenBy: "Hidden by {name} on {date}.",
          hiddenOn: "Hidden on {date}.",
          rejectedBy: "Not listed by {name} on {date}.",
          rejectedOn: "Not listed on {date}.",
          editedSince: "Edited since then",
          waiting: {
            title: "Waiting for review, {count}",
            none: "No calendar is waiting for review.",
            date: "Created"
          },
          edited: {
            title: "Edited since review, {count}",
            intro: "Still on Explore. Check what changed, then approve them again.",
            none: "No approved calendar was edited since its review.",
            date: "Reviewed"
          },
          calendarColumns: {
            calendar: "Calendar",
            world: "World and owner",
            events: "Public events",
            notes: "Notes"
          },
          worldBy: "{world}, by {owner}",
          notes: {
            world: "World reported {times}",
            calendar: "Calendar reported {times}",
            events: "no event reported | 1 event reported | {count} events reported"
          },
          context: {
            calendar: "Calendar of the world {world}",
            event: "Event in {calendar}",
            character: "Character of the world {world}"
          }
        },
        calendar: {
          published: "Created {when} by {owner}.",
          world: "Its world",
          reported: {
            world: "This world was reported {times}: {reasons}.",
            calendar: "This calendar was reported {times}: {reasons}.",
            events:
              "no event of this calendar is reported | 1 event of this calendar is reported. | {count} events of this calendar are reported."
          },
          seeReports: "See the reports",
          theCalendar: "The calendar",
          months: "no month | 1 month | {count} months",
          weeks: "weeks of {count} days",
          seasons: "no season | 1 season | {count} seasons",
          moons: "no moon | 1 moon | {count} moons",
          eras: "no era | 1 era | {count} eras",
          today: "Today in this world is {date}.",
          open: "Open it as a visitor sees it",
          events: "Latest public events",
          noEvents: "No public event yet.",
          approve: "Approve and list on Explore",
          approveHint:
            'Approves its world too. It stays listed after later edits, and the queue then shows "Edited since review".',
          approved: "Listed on Explore since {date}.",
          editedSinceReview: "Edited since its review.",
          rejected: "Not listed since {date}.",
          ownerUnlisted: "Its owner does not list it on Explore.",
          noteHint: "Needed for the two actions below. {count} of {max} characters.",
          noteHintHide: "Write a note to hide it. {count} of {max} characters.",
          reject: "Don't list it",
          explain:
            "If it is not listed, its link still works for its players. If it is hidden, only its owner sees it."
        },
        hidden: {
          intro:
            "Hidden from everyone but their owner. Restoring puts an item back as it was before.",
          table: "Hidden items",
          columns: {
            item: "Item",
            note: "Note to the owner",
            hidden: "Hidden",
            action: "Action"
          },
          context: {
            world:
              "World of {owner}, without calendar | World of {owner}, with its calendar | World of {owner}, with its {count} calendars",
            calendar: "Calendar of the world {world}",
            event: "Event in {calendar}",
            character: "Character of the world {world}"
          },
          by: "{date}, by {name}",
          requested: "Review requested {when}",
          restore: "Restore",
          restoreLabel: "Restore {name}",
          noNote: "No note.",
          empty: "Nothing is hidden."
        },
        historyPage: {
          older: "Show older actions",
          empty: "Nothing was decided yet."
        },
        accounts: {
          intro:
            "Every account, banned ones first. Search a name or an e-mail address to find one.",
          statusLabel: "Status",
          statuses: {
            all: "All",
            banned: "Banned"
          },
          search: "Name or e-mail address (3 characters at least)",
          table: "Accounts",
          columns: {
            account: "Account",
            reasons: "Banned for",
            until: "Until",
            note: "Note to the person",
            since: "Since"
          },
          noName: "No public name",
          notBanned: "Not banned",
          untilDate: "Until {date}",
          sinceDate: "Since {date}",
          empty: "No account is banned.",
          noMatch: "No account matches."
        },
        account: {
          see: "See the account",
          seeProfile: "See the profile",
          reports: "Reports on this account, {count}",
          contentReports: "Reports on their content, {count}",
          content: "Worlds, calendars, characters and maps",
          private:
            "Private worlds, calendars and characters are not listed here, unless they were reported. Private maps are never listed.",
          someCharacters: "Characters, {shown} of {count}",
          hidden: "Hidden",
          dismiss: "Dismiss the reports",
          dismissHint: "Closes them and leaves the account as it is.",
          removeName: "Remove their public name",
          removeNameHint:
            'They become "an unnamed author", are told why, and can choose another name.',
          removeNameReports: "The reports on the account close as resolved.",
          nameWas: 'The name was "{name}".',
          status: {
            free: "Not banned.",
            until: "Banned until {date}. Everything below is hidden from everyone but its owner.",
            definitive: "Banned for good. Everything below is hidden from everyone but its owner."
          },
          banned: {
            title: "Banned",
            why: "Why",
            until: "Until",
            since: "Since",
            note: "Note"
          },
          reasons: "Reasons",
          reasonsHint: "One or several. The person reads them.",
          reasonRequired: "Choose a reason.",
          groups: {
            respect: "Between people",
            hate: "Hate",
            content: "Content",
            spam: "Advertising"
          },
          duration: "Duration",
          durationHint: "Counted from now if you change it. Otherwise the ban keeps its dates.",
          durationRequired: "Choose a duration.",
          days: "1 day | {count} days",
          definitive: "Definitive",
          note: "Note to the person",
          noteHint:
            "They read it on their account page. Optional for spam alone. {count} of {max} characters.",
          noteRequired: "Write a note. They read it on their account page.",
          ban: "Ban",
          change: "Change the ban",
          lift: "Lift the ban",
          explain:
            "Hides all their content and stops them from posting. They are told why and how to appeal. Reports on their content stay open.",
          confirm: {
            title: "Ban {name} for good?",
            text: "This ban has no end date. Nobody else sees their content any more, and only an admin can lift it.",
            read: "They read these reasons and your note on their account page.",
            back: "Back",
            ban: "Ban for good"
          },
          less: "Less than a ban",
          staff: "Moderators cannot be banned. Remove their role first.",
          staffBanned:
            "This account was given a role during its ban. Lift the ban to let it post again.",
          adminsOnly: "Only an admin can change or lift a definitive ban.",
          own: "This is your account. Another moderator has to decide about it.",
          done: {
            dismiss: "Reports dismissed.",
            remove_name: "Public name removed.",
            ban: "Banned.",
            change: "Ban changed.",
            unban: "Ban lifted."
          },
          errors: {
            account_not_found: "This account no longer exists.",
            no_public_name: "This account no longer has a public name.",
            no_open_report: "No report is open on this account any more.",
            own_account: "Another moderator has to decide about your account.",
            staff_account: "Moderators cannot be banned. Remove their role first.",
            not_banned: "This account is not banned any more.",
            duration_not_allowed: "A temporary ban lasts 1 to 90 days.",
            admins_only: "Only an admin can ban for good, or change or lift a definitive ban."
          }
        },
        announcement: {
          intro:
            "A short message at the top of every page, for visitors and for people with an account. Anyone can close it.",
          current: "Shown now",
          none: "No announcement is shown.",
          french: "French",
          english: "English",
          shownUntil: "Published on {from}. Shown until {to}.",
          shownForever: "Published on {from}. Shown until an admin removes it.",
          remove: "Remove the announcement",
          new: "New announcement",
          hint: 'Give the time of day, not a delay. "In two hours" is wrong once the announcement has been up for a while.',
          textFr: "Text in French",
          textEn: "Text in English",
          count: "{count} of {max} characters.",
          duration: "How long it stays",
          hours: "{count} hour | {count} hours",
          days: "{count} day | {count} days",
          untilRemoved: "Until an admin removes it",
          replaces: "It will replace the announcement shown now.",
          publish: "Publish the announcement",
          done: {
            publish: "Announcement published",
            remove: "Announcement removed"
          },
          errors: {
            title: "The announcement was not changed",
            text_required: "write the announcement in this language.",
            too_long: "the text is longer than {max} characters."
          }
        },
        detail: {
          intro: {
            event: "An event of the calendar {calendar}, in the world {world}, owned by {owner}.",
            calendar: "A calendar of the world {world}, owned by {owner}.",
            character: "A character of the world {world}, owned by {owner}.",
            world: "A world owned by {owner}."
          },
          unknownOwner: "a deleted account",
          reportedSince: "Reported {times}, first {when}.",
          goToReview: "Go to the decision",
          whatReported: "What was reported",
          content: "The content",
          version: "Version",
          first: "When first reported",
          now: "Now",
          copied: "Copied on {date}.",
          unchanged: {
            event: "The event has not changed since.",
            calendar: "The calendar has not changed since.",
            character: "The character has not changed since.",
            world: "The world has not changed since."
          },
          changed: {
            event: "The event changed since.",
            calendar: "The calendar changed since.",
            character: "The character changed since.",
            world: "The world changed since."
          },
          deleted: {
            event: "The event no longer exists. Its owner deleted it.",
            calendar: "The calendar no longer exists. Its owner deleted it.",
            character: "The character no longer exists. Its owner deleted it.",
            world: "The world no longer exists. Its owner deleted it."
          },
          inWorld: "In the world {world}",
          pronouns: "Pronouns: {pronouns}",
          born: "Born: {date}",
          died: "Died: {date}",
          relationship: "{target}: {name}",
          portraitNow: 'Reports do not keep the portrait. The one shown today is under "Now".',
          wiki: "Wiki link: {url}",
          reports: "Reports, {count}",
          by: "by {name}, {date}",
          history: "History",
          noHistory: {
            event: "Nothing was decided on this event yet.",
            calendar: "Nothing was decided on this calendar yet.",
            character: "Nothing was decided on this character yet.",
            world: "Nothing was decided on this world yet.",
            account: "Nothing was decided on this account or its content yet."
          },
          review: "Review",
          otherDecision: "The page is up to date.",
          note: "Note to the owner",
          noteHint: "Needed to hide. The owner reads it. {count} of {max} characters.",
          hide: {
            event: "Hide the event",
            calendar: "Hide the calendar",
            character: "Hide the character",
            world: "Hide the world"
          },
          restore: {
            event: "Restore the event",
            calendar: "Restore the calendar",
            character: "Restore the character",
            world: "Restore the world"
          },
          dismiss: "Dismiss the reports",
          explain: {
            event:
              "Hiding closes the open reports as resolved. Dismissing closes them and leaves the event as it is.",
            calendar:
              "Hiding closes the open reports as resolved. Dismissing closes them and leaves the calendar as it is.",
            character:
              "Hiding closes the open reports as resolved. Dismissing closes them and leaves the character as it is.",
            world:
              "Hiding closes the open reports as resolved. Dismissing closes them and leaves the world as it is."
          },
          hiddenSince:
            "Hidden since {date}. Restoring shows it again to everyone who could see it.",
          noOpen: "No report is open.",
          bigger: "Bigger than one event?",
          reviewCalendar: "Review the calendar {name}",
          done: {
            hide: "Hidden. The owner reads your note.",
            restore: "Restored.",
            dismiss: "Reports dismissed.",
            approve: "Approved and listed on Explore.",
            reject: "Not listed. The owner reads your note."
          },
          errors: {
            title: "The decision was not saved",
            note_required: "Write a note. The owner reads it.",
            too_long: "Keep the note under 500 characters.",
            target_not_found: "This content no longer exists.",
            unknown: "Something went wrong. Try again in a moment."
          }
        }
      },
      moderationNotice: {
        hidden: {
          world: "This world is hidden by moderation",
          calendar: "This calendar is hidden by moderation",
          character: "This character is hidden by moderation",
          event: "Hidden by moderation"
        },
        onlyYou: {
          world: "Only you can see it and everything in it.",
          calendar: "Only you can see it.",
          character: "Only you can see it."
        },
        notListed: {
          title: "Not listed on Explore",
          text: "Its link still works for your players."
        },
        note: "The moderator's note:",
        whatToDo: "Fix what the note asks, then ask for a new review.",
        request: "Request a new review",
        requestedOn: "Review requested on {date}",
        waiting: "A moderator will answer here.",
        linkHint: "Hidden by moderation. Only you can open this link.",
        explore: {
          title: "Explore",
          waiting:
            "Waiting for review. Your players can already open it. It appears on Explore once a moderator approves it.",
          listed: "Listed on Explore.",
          listedSince: "Listed on Explore since {date}.",
          notListed: "This calendar is not listed. Edit it to list it."
        },
        errors: {
          title: "The review was not requested",
          target_not_found: "This content no longer exists.",
          review_already_requested:
            "You already asked for a new review. Reload the page to see it.",
          review_not_needed: "A moderator has already answered. Reload the page to see it.",
          unknown: "Something went wrong. Try again in a moment."
        }
      },
      profile: {
        unnamed: "an unnamed author",
        unnamedTitle: "Unnamed author",
        by: "By {author}",
        counts: "{list} and {last}.",
        empty: "Nothing public yet.",
        report: "Report this account",
        own: "This is your profile, as everyone sees it.",
        change: "Change my public name",
        notFound: {
          title: "Profile not found",
          text: "The link is wrong, or this person has nothing public.",
          link: "Go to Explore"
        }
      },
      report: {
        title: {
          event: "Report this event",
          calendar: "Report this calendar",
          character: "Report this character",
          world: "Report this world",
          account: "Report this account"
        },
        eventIn: "{name}, in {calendar}",
        loading: "Loading",
        reason: "What is wrong?",
        which: "{group}: which one?",
        groups: {
          respect: "Insults, harassment or threats",
          hate: "Hate or discrimination",
          content: "Shocking, private or illegal content",
          spam: "Spam or advertising",
          other: "Something else"
        },
        reasons: {
          insults: "Insults",
          harassment: "Harassment",
          threats: "Threats",
          impersonation: "Impersonation",
          racism: "Racism",
          antisemitism: "Antisemitism",
          homophobia: "Homophobia",
          transphobia: "Transphobia",
          misogyny: "Misogyny",
          extremism: "Praise of Nazism or terrorism",
          hateful: "Other discrimination",
          sexual: "Sexual content",
          violent: "Violent content",
          personal_data: "Personal data",
          copyright: "Someone else's work",
          illegal: "Illegal content",
          spam: "Spam",
          other: "Something else"
        },
        reasonsInline: {
          insults: "insults",
          harassment: "harassment",
          threats: "threats",
          impersonation: "impersonation",
          racism: "racism",
          antisemitism: "antisemitism",
          homophobia: "homophobia",
          transphobia: "transphobia",
          misogyny: "misogyny",
          extremism: "praise of Nazism or terrorism",
          hateful: "other discrimination",
          sexual: "sexual content",
          violent: "violent content",
          personal_data: "personal data",
          copyright: "someone else's work",
          illegal: "illegal content",
          spam: "spam",
          other: "another reason"
        },
        details: "Details, if you want",
        detailsHint: 'Needed when you pick "Something else".',
        issues: {
          reason_required: "Choose what it is exactly.",
          details_required: "Tell us what is wrong and we'll review the content.",
          too_long: "Keep the details under 1000 characters."
        },
        anonymous:
          "The person you report is not told who you are. The {rules} say what is not allowed.",
        rules: "rules of the site",
        send: "Send the report",
        sent: {
          title: "Report sent",
          text: "Thank you. A moderator will look at it."
        },
        errors: {
          title: "The report was not sent",
          report_target_not_found: "This content no longer exists or is no longer public.",
          report_own_content: "You cannot report your own content.",
          account: {
            report_target_not_found: "This account no longer exists or is no longer public.",
            report_own_content: "You cannot report yourself."
          },
          unknown: "Something went wrong. Try again in a moment."
        },
        already: {
          title: {
            event: "You already reported this event",
            calendar: "You already reported this calendar",
            character: "You already reported this character",
            world: "You already reported this world",
            account: "You already reported this account"
          },
          when: "You reported it on {date}, for {reason}.",
          text: "A moderator will look at it. You do not need to send it again."
        },
        signedOut: {
          title: "Sign in to report",
          text: "Only signed-in people can send reports, so that we can stop anyone who sends too many. You can also write to us at the address of the {notice}.",
          signIn: "Sign in"
        },
        limit: {
          title: "You sent 10 reports today",
          text: "You can send more tomorrow. If this one cannot wait, write to us at the address of the {notice}."
        },
        legalNotice: "legal notice",
        entry: {
          title: "Something wrong here?",
          calendar: "Report the calendar",
          world: "Report its world",
          event: "Report the event",
          character: "Report the character",
          short: "Report",
          author: "Report its author",
          authorTitle: "Author",
          authorText: "{calendar} is a calendar by {author}."
        }
      },
      pages: {
        home: {
          h1: "Keep track of time in your worlds.",
          sample: "It is the {date}, and the moon is waxing gibbous on The Shattered Coast.",
          sampleDate: "14th of Brumelune, 1452",
          tagline:
            "Create a calendar for your tabletop setting or your story. Add your own months, eras, seasons and lunar cycles, then share it with your players or readers.",
          explore: "Browse shared calendars",
          rulerCaption: "A sample timeline of an imagined world",
          eras: {
            ash: "Age of ash, year 0",
            vel: "Founding of Vel, 612",
            winter: "The long winter, 1103"
          },
          today: "Today, 1452"
        },
        explore: {
          menuLabel: "Explore",
          title: "Explore worlds",
          intro: "Calendars other people share with everyone.",
          empty:
            "No calendar is listed yet. Make one of yours public and list it on Explore to see it here."
        },
        profile: {
          title: "Projects by {user}",
          metaTitle: "Projects"
        },
        about: {
          title: "About this app",
          metaTitle: "About this app",
          menuLabel: "About"
        },
        privacy: {
          title: "Privacy policy",
          menuLabel: "Privacy"
        },
        rules: {
          title: "Rules",
          menuLabel: "Rules"
        }
      },
      footer: {
        line: "TTTools, calendars for imagined worlds",
        nav: "Footer links"
      },
      breadcrumbs: {
        home: "Home",
        explore: "Explore",
        profile: "Projects",
        world: "World",
        calendar: "Calendar",
        events: "Events",
        orphans: "Orphans",
        characters: "Characters"
      }
    },
    fr: {
      head: {
        title: "Calendriers fantasy pour JDR",
        description:
          "Créez des calendriers pour vos univers de jeu de rôle, avec leurs propres mois, lunes, saisons et ères."
      },
      error: {
        default: {
          title: "Une erreur est survenue",
          descriptionMain: "Une erreur est survenue lors du chargement de la page.",
          descriptionSub: "Réessayez plus tard ou contactez l'administrateur."
        },
        card: {
          content: "Le chargement a échoué. Rechargez la page pour réessayer."
        },
        notFound: {
          title: "Page introuvable",
          descriptionMain: "La page que vous cherchez n'existe pas.",
          descriptionSub: "Elle a peut-être été supprimée ou déplacée."
        },
        unknownServer: {
          title: "Une erreur du serveur est survenue",
          descriptionMain: "Une erreur est survenue lors du chargement de la page.",
          descriptionSub: "Réessayez plus tard ou contactez l'administrateur."
        }
      },
      ui: {
        action: {
          back: "Retour",
          cancel: "Annuler",
          save: "Sauvegarder",
          delete: "Supprimer",
          edit: "Modifier",
          close: "Fermer",
          clearDate: "Effacer la date",
          retry: "Réessayer"
        },
        announcement: {
          label: "Annonce",
          close: "Fermer l'annonce"
        },
        breadcrumb: {
          label: "Fil d'Ariane",
          more: "Plus"
        },
        field: {
          errorPrefix: "Erreur :"
        },
        colors: {
          label: "Couleur",
          selectOne: "Sélectionner une couleur",
          none: "Aucune couleur",
          red: "Rouge",
          orange: "Orange",
          amber: "Ambre",
          yellow: "Jaune",
          lime: "Citron",
          green: "Vert",
          emerald: "Émeraude",
          teal: "Turquoise",
          cyan: "Cyan",
          sky: "Bleu clair",
          blue: "Bleu",
          indigo: "Indigo",
          violet: "Violet",
          purple: "Pourpre",
          fuchsia: "Fuchsia",
          pink: "Rose",
          rose: "Magenta",
          black: "Noir",
          white: "Blanc"
        },
        contentState: {
          label: "Visibilité",
          selectOne: "Choisissez qui peut le voir",
          published: "Public",
          draft: "Privé",
          archived: "Archivé",
          help: {
            world: {
              published:
                "Tout le monde peut voir ce monde, avec les calendriers et les personnages que vous y rendez publics.",
              draft:
                "Vous seul pouvez voir ce monde, ses calendriers et ses personnages, même publics.",
              archived:
                "Vous seul pouvez voir ce monde archivé, ses calendriers et ses personnages."
            },
            calendar: {
              published:
                "Toute personne qui a le lien peut l'ouvrir, et votre profil l'affiche. Son monde doit aussi être public.",
              draft: "Vous seul pouvez voir ce calendrier.",
              archived: "Vous seul pouvez voir ce calendrier archivé."
            }
          }
        },
        greeting: "Connecté en tant que {user}",
        anonymousGreeting: "Préférences",
        backToProfile: "Retour au profil",
        backToHome: "Retourner à l'accueil",
        searchShortcut: { label: "CTRL + :", keys: "Control+:" },
        emailLogin: {
          title: "Connexion par e-mail",
          description:
            "Nous allons vous envoyer un lien magique. En local, ouvrez-le depuis le récepteur de mails.",
          placeholder: "vous@exemple.fr",
          submit: "Envoyer le lien",
          sent: "Lien envoyé. Vérifiez votre boîte mail."
        },
        markHome: "TTTools, accueil",
        navbar: {
          openMenu: "Ouvrir le menu",
          closeMenu: "Fermer le menu",
          menu: "Menu"
        },
        dashboard: "Tableau de bord",
        sidebarMenu: {
          profile: "Profil",
          projects: "Projets",
          appearance: "Apparence",
          language: "Langue",
          account: "Compte",
          login: "Connexion",
          loginEmail: "Connexion par e-mail",
          logout: "Déconnexion",
          about: "À propos",
          toggle: "Menu",
          label: "Barre latérale"
        },
        dark: "Sombre",
        light: "Clair",
        system: "Système"
      },
      common: {
        title: "Titre",
        createdAt: "Créé le {createdAt}",
        updatedAt: "Dernière modification le {updatedAt}"
      },
      editor: {
        bold: "Gras",
        italic: "Italique",
        strike: "Barré",
        link: "Lien",
        linkAddress: "Adresse du lien",
        linkSave: "Enregistrer le lien",
        linkRemove: "Retirer le lien",
        linkInvalid: "écrivez une adresse qui commence par https:// ou /.",
        ulist: "Liste à puces",
        olist: "Liste numérotée",
        quote: "Citation",
        noFormat: "Effacer le formatage",
        h2: "Titre 2",
        h3: "Titre 3",
        h4: "Titre 4",
        undo: "Annuler",
        redo: "Rétablir"
      },
      entity: {
        category: {
          nameSingular: "Catégorie",
          namePlural: "Catégories",
          search: "Rechercher les catégories",
          notFoundAny: "Aucune catégorie trouvée.",
          private: "Catégorie privée",
          hidden: "Cachée aux visiteurs",
          hiddenHere: "Catégorie cachée",
          hideOne: "Cacher {category} aux visiteurs",
          showOne: "Montrer {category} aux visiteurs",
          add: "Ajouter",
          removeOne: "Retirer {category}",
          bulk: {
            hint: "Cochez pour ajouter la catégorie à tous, décochez pour la retirer. Un tiret\u00a0: seuls certains l'ont, et rien ne change.",
            part: "{count} sur {total}"
          },
          form: {
            description:
              "Les catégories classent les évènements du calendrier par couleur. Seuls les maîtres du jeu voient les évènements d'une catégorie privée.",
            newLabel: "Nouvelle catégorie d'évènements :",
            namePlaceholder: "Nom de la catégorie",
            name: "Nom de la catégorie",
            add: "Ajouter une catégorie",
            deleteOne: "Supprimer {name}",
            toggle: "Afficher ou masquer les options de {name}",
            unnamed: "Catégorie sans nom",
            isHidden: "Masquée aux lecteurs",
            hiddenLabel: "Rendre la catégorie privée",
            hiddenHint:
              "Les lecteurs ne voient ni la catégorie ni ses évènements. Si vous la cachez sur un évènement, ils voient l'évènement sans elle.",
            empty: "Aucune catégorie.",
            full: "Un calendrier a au plus {max} catégories.",
            invalidFields: "Chaque catégorie a besoin d'un nom de {max} caractères au plus.",
            issues: {
              same_name: "{category} a le même nom qu'une autre catégorie.",
              same_id: "{category} apparaît deux fois."
            }
          }
        },
        isLoading: "Chargement…",
        addDescription: "Ajouter une description",
        editOne: 'Modifier "{entity}"',
        deleteOne: 'Supprimer "{entity}"',
        advancedSearch: {
          title: "Rechercher",
          subtitle: "Rechercher les données disponibles sur le calendrier",
          older: "Plus ancien",
          newer: "Plus récent",
          showCategories: "Afficher les catégories",
          eventsOnly: "Uniquement les évènements",
          ctaPlaceholder: "Rechercher un évènement"
        },
        world: {
          nameSingular: "Monde",
          namePlural: "Mondes",
          backToMy: "Retourner à Projets",
          backToSingle: "Retourner sur {world}",
          addSingle: "Ajouter un monde",
          empty:
            "Vous n'avez pas encore de monde. Un monde contient vos calendriers et vos personnages.",
          editSingle: "Modifier le monde",
          notFound: "Aucun monde trouvé",
          notFoundDescription: "Le lien n'est pas valide, ou le monde a été supprimé ou archivé.",
          loadError: "Vos mondes n'ont pas pu être chargés.",
          backToList: "Retourner aux mondes",
          createDialog: {
            title: "Créer un monde",
            subtitle: "Un monde contient vos personnages et vos calendriers.",
            full: "Vous avez autant de mondes qu'un compte peut en avoir. Supprimez-en un pour en créer un autre.",
            saveError: "Le monde n'a pas pu être créé. Réessayez."
          },
          descriptionTooLong: "La description dépasse {max} caractères, mise en forme comprise.",
          editDialog: {
            title: "Modifier le monde",
            subtitle: "Mettre à jour les données du monde",
            tabs: {
              general: {
                title: "Général"
              },
              appearance: {
                title: "Apparence"
              }
            },
            saveError: "Le monde n'a pas pu être enregistré."
          },
          deleteDialog: {
            title: "Supprimer ce monde ?",
            subtitle: "Ce monde et tout ce qu'il contient seront supprimés définitivement."
          },
          updatedToast: {
            title: 'Le monde "{world}" a été modifié.'
          },
          deletedToast: {
            title: 'Le monde "{world}" a été supprimé.'
          },
          scene: {
            label: "Paysage",
            help: "Dessiné sur la carte du monde, et sur ses calendriers dans Explorer.",
            pines: "Pins",
            moon: "Lune",
            stones: "Pierres dressées",
            tide: "Marée",
            dunes: "Dunes",
            camp: "Campement",
            town: "Bourg"
          },
          banner: {
            label: "Bannière",
            choose: "Choisir une image",
            replace: "Remplacer l'image",
            remove: "Retirer la bannière",
            hint: "JPEG, PNG ou WebP. Réduite à 1920 px.",
            empty: "Aucune bannière",
            preparing: "Préparation de l'image…",
            errors: {
              unreadable: "Ce fichier n'est pas une image lisible par le navigateur.",
              missing: "Choisissez une image.",
              wrong_type: "La bannière doit être une image WebP, JPEG ou PNG.",
              too_large: "La bannière doit faire 3 Mo au plus."
            }
          }
        },
        calendar: {
          nameSingular: "Calendrier",
          namePlural: "Calendriers",
          namePublicPlural: "Calendriers",
          addSingle: "Ajouter un calendrier",
          empty:
            "Ce monde n'a pas encore de calendrier. Partez d'un modèle ou d'un calendrier vierge.",
          noPublic: "Ce monde n'a pas de calendrier public.",
          notFound: "Aucun calendrier trouvé",
          notFoundDescription:
            "Le lien n'est pas valide, ou le calendrier a été supprimé ou archivé.",
          backToList: "Retourner aux calendriers",
          isLoading: "Chargement du calendrier…",
          hasXEvent: "{count} évènement disponible",
          hasXEvents: "{count} évènements disponibles",
          editCalendar: "Modifier le calendrier",
          seeOptions: "Options du calendrier",
          periodNav: "Navigation du calendrier",
          actions: "Actions sur {name}",
          delete: "Supprimer le calendrier",
          main: {
            badge: "Calendrier principal",
            hint: "Le calendrier principal est celui que les habitants de ce monde utilisent au quotidien.",
            make: "En faire le calendrier principal",
            done: '"{calendar}" est maintenant le calendrier principal.',
            error: "Le calendrier principal n'a pas pu être changé. Réessayez.",
            onDelete: 'C\'est le calendrier principal du monde. "{calendar}" le remplacera.'
          },
          export: {
            as: "Exporter ({format})",
            error: "Le fichier n'a pas pu être créé. Réessayez.",
            brokenLeftOut:
              "{count} évènement à corriger ne sera pas exporté. | {count} évènements à corriger ne seront pas exportés."
          },
          optionsDialog: {
            display: "Affichage",
            viewType: "Mode d'affichage",
            export: "Exporter",
            exportDescription:
              "Téléchargez le calendrier avec ses évènements, catégories, lunes, ères et saisons, pour l'importer dans un autre monde.",
            withoutPrivate: "Sans le contenu privé",
            withoutPrivateHint:
              "Laisse de côté les évènements privés, les catégories privées avec leurs évènements, et les lunes privées, pour que vous puissiez partager la copie avec vos joueurs.",
            characterDates: {
              title: "Dates des personnages",
              hint: "La vue annuelle ne signale jamais les anniversaires. Ce navigateur retient votre choix pour ce calendrier.",
              all: "Toutes",
              lifespan: "Naissances et décès",
              none: "Aucune"
            },
            eventAges: "Afficher les âges dans les évènements",
            eventAgesHint:
              "Chaque évènement indique l'âge de vos personnages épinglés. Ce navigateur retient votre choix pour ce calendrier.",
            hideMoons: "Masquer les lunes",
            hideMoonsHint:
              "Retire les phases des lunes de l'affichage des jours. Ce navigateur retient votre choix pour ce calendrier.",
            guestPreview: "Aperçu invité",
            guestPreviewHint:
              "Voyez le calendrier comme vos visiteurs, sans les évènements, catégories, personnages et lunes privés. L'aperçu s'arrête quand vous quittez le calendrier."
          },
          guestPreview: {
            notice:
              "Aperçu invité. Les évènements, catégories, personnages et lunes privés sont masqués.",
            stop: "Arrêter l'aperçu"
          },
          events: {
            title: "Évènements",
            open: "Gérer les évènements",
            openToFix:
              "Gérer les évènements, {count} évènement à corriger | Gérer les évènements, {count} évènements à corriger",
            toFix:
              "{count} évènement a des dates à corriger. Elles n'existent plus, ou ne vont plus ensemble. | {count} évènements ont des dates à corriger. Elles n'existent plus, ou ne vont plus ensemble.",
            seeToFix: "Voir cet évènement | Voir ces évènements",
            search: "Rechercher un évènement",
            allCategories: "Toutes les catégories",
            noCategory: "Sans catégorie",
            hiddenCategory: "Catégorie privée",
            visibility: "Visibilité",
            anyVisibility: "Publics et privés",
            count: "{count} évènement | {count} évènements",
            countOf: "{count} évènement sur {total} | {count} évènements sur {total}",
            order: "Ordre des évènements",
            byCategory: "Par catégorie",
            byDate: "Par date",
            expandAll: "Tout déplier",
            collapseAll: "Tout replier",
            noMatch: "Aucun évènement ne correspond à ces filtres.",
            empty: "Ce calendrier n'a pas encore d'évènement.",
            selectAll: "Tout sélectionner",
            selectOne: "Sélectionner {event}",
            selected: "{count} évènement sélectionné | {count} évènements sélectionnés",
            clear: "Vider la sélection",
            bulk: {
              region: "Modifier plusieurs évènements",
              title: "Modifier {count} évènement | Modifier {count} évènements",
              hint: "Seuls les champs que vous changez sont enregistrés. Le reste de chaque évènement ne change pas.",
              keep: "Ne pas changer",
              change: "Changer",
              remove: "Retirer",
              place: "Lieu",
              newPlace: "Nouveau lieu",
              replacesPlaces:
                "{count} de ces évènements a déjà un lieu. Il sera remplacé. | {count} de ces évènements ont déjà un lieu. Il sera remplacé.",
              removesPlaces:
                "{count} évènement perdra son lieu. | {count} évènements perdront leur lieu.",
              staysHidden:
                "{count} évènement restera privé, car une de ses catégories est privée. | {count} évènements resteront privés, car une de leurs catégories est privée.",
              done: "{count} évènement a été modifié. | {count} évènements ont été modifiés.",
              error: "Aucun évènement n'a été modifié. Rechargez la page et réessayez.",
              dates: "Dates",
              later: "Plus tard",
              earlier: "Plus tôt",
              amountError: "Un nombre entier de 1 à {max}.",
              first: "Premier évènement : {event}",
              last: "Dernier évènement : {event}",
              becomes: "{before} devient {after}",
              fitted:
                "{count} évènement tombe un jour qui n'existe pas à cette date. Il ira au jour le plus proche. | {count} évènements tombent un jour qui n'existe pas à cette date. Ils iront au jour le plus proche.",
              cannotMove:
                "Cet évènement ne peut pas être déplacé à cette date. Décochez-le, ou corrigez ses dates : | Ces évènements ne peuvent pas être déplacés à cette date. Décochez-les, ou corrigez leurs dates :",
              others: "et {count} autre | et {count} autres",
              delete: {
                title: "Supprimer {count} évènement | Supprimer {count} évènements",
                text: "Cette action est définitive.",
                repeats:
                  "{count} d'entre eux se répète. Toutes ses occurrences seront supprimées. | {count} d'entre eux se répètent. Toutes leurs occurrences seront supprimées.",
                done: "{count} évènement a été supprimé. | {count} évènements ont été supprimés.",
                error: "Aucun évènement n'a été supprimé. Rechargez la page et réessayez."
              }
            }
          },
          orphans: {
            title: "Évènements orphelins",
            intro:
              "Les dates de {count} évènement n'existent plus dans ce calendrier. Il est conservé, mais pas affiché. Déplacez-le à une date qui existe, ou supprimez-le. | Les dates de {count} évènements n'existent plus dans ce calendrier. Ils sont conservés, mais pas affichés. Déplacez-les à des dates qui existent, ou supprimez-les.",
            brokenIntro:
              "Les dates de {count} évènement existent toujours, mais ne vont plus ensemble. Il reste sur le calendrier, mais ne peut pas être enregistré avant d'être corrigé. | Les dates de {count} évènements existent toujours, mais ne vont plus ensemble. Ils restent sur le calendrier, mais ne peuvent pas être enregistrés avant d'être corrigés.",
            tabs: {
              orphaned: "Évènements orphelins ({count})",
              broken: "Évènements à corriger ({count})"
            },
            empty:
              "Aucun évènement orphelin. Tous les évènements tombent à une date du calendrier.",
            emptyOrphans: "Aucun évènement orphelin.",
            emptyBroken: "Aucun évènement à corriger.",
            back: "Retour au calendrier",
            wasOn: "Était le {date}",
            wasFromTo: "Était du {startDate} au {endDate}",
            isOn: "Le {date}",
            reasons: {
              month_out_of_year: "Son mois a été supprimé.",
              after_year_end: "Une ère termine l'année avant ce jour.",
              day_out_of_month: "Ce jour n'existe plus dans son mois."
            },
            move: "Déplacer",
            fix: "Corriger",
            delete: "Supprimer"
          },
          sidebar: {
            label: "Outils de date",
            open: "Ouvrir les outils de date",
            copyUrl: "Copier l'URL",
            copied: "Lien vers le {date} copié",
            copyError: "Le lien n'a pas pu être copié",
            draftHint:
              "Vous seul pouvez ouvrir ce lien tant que le calendrier et son monde ne sont pas publics.",
            jumpToDate: "Aller à la date",
            today: "Aujourd'hui",
            year: "Année",
            month: "Mois",
            day: "Jour",
            dayNumber: "Jour {day}",
            previousDay: "Jour précédent",
            nextDay: "Jour suivant",
            fromCurrent: "Depuis la date du jour",
            start: "Date de départ",
            operation: "Opération",
            add: "Ajouter",
            subtract: "Retirer",
            amount: "Nombre",
            unit: "Unité",
            units: {
              days: "jour | jours",
              weeks: "semaine | semaines",
              months: "mois | mois",
              years: "année | années"
            },
            amountError: "Un nombre entier, jusqu'à {max}.",
            result: "Résultat",
            jumpToResult: "Aller au résultat",
            useAsDate: "Utiliser comme date",
            tabs: {
              date: "Date",
              math: "Calculs",
              ages: "Âges"
            }
          },
          date: {
            start: "Date de début",
            end: "Date de fin",
            afterTomorrow: "Après-demain",
            tomorrow: "Demain",
            today: "Aujourd'hui",
            yesterday: "Hier",
            beforeYesterday: "Avant-hier",
            fromTo: "Du {startDate} au {endDate}",
            while: "Pendant {duration}",
            duration: {
              days: "{count} jour | {count} jours",
              months: "{count} mois | {count} mois",
              years: "{count} an | {count} ans",
              yearsAndMonths: "{years} et {months}"
            },
            xDaysNext: "Dans {days} jours",
            xMonthsNext: "Dans {months} mois",
            xYearsNext: "Dans {years} an(s)",
            xYearsAndMonthsNext: "Dans {years} an(s) et {months} mois",
            xDaysNextCompact: "{days} jours",
            xMonthsNextCompact: "{months} mois",
            xYearsNextCompact: "{years} an(s)",
            xYearsAndMonthsNextCompact: "{years} an(s) et {months} mois",
            xDaysAgo: "Il y a {days} jours",
            xMonthsAgo: "Il y a {months} mois",
            xYearsAgo: "Il y a {years} an(s)",
            xYearsAndMonthsAgo: "Il y a {years} an(s) et {months} mois",
            xDaysAgoCompact: "{days} jours",
            xMonthsAgoCompact: "{months} mois",
            xYearsAgoCompact: "{years} an(s)",
            xYearsAndMonthsAgoCompact: "{years} an(s) et {months} mois"
          },
          event: {
            nameSingular: "Évènement",
            namePlural: "Évènements",
            addSingle: "Ajouter un évènement",
            addSingleDescription: "L'évènement sera ajouté au calendrier en cours",
            newEvent: "Nouvel évènement",
            actions: "Actions de l'évènement",
            title: "Titre de l'évènement",
            description: "Description de l'évènement",
            isStart: "Début",
            isEnd: "Fin",
            gotoStart: "Aller au début de l'évènement",
            gotoEnd: "Aller à la fin de l'évènement",
            repeat: {
              day: "Tous les jours | Tous les {count} jours",
              month: "Tous les mois | Tous les {count} mois",
              year: "Tous les ans | Tous les {count} ans",
              times: "une fois | {count} fois",
              until: "jusqu'au {date}",
              occurrence: "Occurrence {number}",
              occurrenceOf: "Occurrence {number} sur {total}",
              first: "Première",
              gotoFirst: "Aller à la première occurrence de l'évènement",
              form: {
                every: "Répéter tous les",
                unitLabel: "Répétition",
                none: "Ne se répète pas",
                units: {
                  day: "jour | jours",
                  month: "mois | mois",
                  year: "an | ans"
                },
                endLabel: "Fin de la répétition",
                never: "Pour toujours",
                until: "Jusqu'au",
                count: "Un nombre de fois",
                times: "fois | fois",
                preview: "Dates : {dates}"
              }
            },
            isHidden: "Privé",
            isPublic: "Public",
            hiddenLabel: "Rendre l'évènement privé",
            hiddenTooltip: "Cet évènement est uniquement visible pour les maîtres du jeu.",
            hiddenByCategoryTooltip:
              "Cet évènement est uniquement visible pour les maîtres du jeu, car sa catégorie {categories} est privée. | Cet évènement est uniquement visible pour les maîtres du jeu, car ses catégories {categories} sont privées.",
            categoriesHelp:
              "L'œil cache une catégorie aux visiteurs, pour cet évènement seulement.",
            colour: "Couleur",
            fullCategories: "Un évènement a au plus {max} catégories.",
            makesPrivate:
              "{categories} est une catégorie privée\u00a0: vous seul verrez cet évènement. Fermez son œil pour montrer l'évènement sans elle. | {categories} sont des catégories privées\u00a0: vous seul verrez cet évènement. Fermez leur œil pour montrer l'évènement sans elles.",
            addLocation: "Ajouter un endroit",
            oneOtherEvent: "1 autre",
            multipleOtherEvents: "{count} autres",
            prevEvent: "Évènement précédent",
            nextEvent: "Évènement suivant",
            noPrevEvent: "Aucun évènement plus tôt",
            noNextEvent: "Aucun évènement plus tard",
            patterns: {
              title: "Entre 3 et 120 caractères.",
              description: "Maximum 2400 caractères.",
              location: "Entre 3 et 160 caractères."
            },
            editDialog: {
              title: "Modifier l'évènement",
              subtitle: "Mettre à jour les données de l'évènement",
              seriesNote:
                "Cet évènement se répète. Les modifications s'appliquent à toutes ses occurrences."
            },
            updatedToast: {
              title: 'L\'évènement "{event}" a été modifié.'
            },
            full: "Ce calendrier a autant d'évènements qu'il peut en contenir. Supprimez-en un pour en ajouter un autre.",
            editErrors: {
              toastTitle: "L'évènement n'a pas été modifié",
              title_too_big: "Le titre doit être inférieur à 120 caractères.",
              description_too_big: "La description doit être inférieure à 2400 caractères.",
              location_too_big: "La localisation doit être inférieure à 160 caractères.",
              startDate_month_out_of_year: "Le mois de début n'existe pas dans ce calendrier.",
              startDate_day_out_of_month: "Le jour de début n'existe pas dans ce mois.",
              endDate_month_out_of_year: "Le mois de fin n'existe pas dans ce calendrier.",
              endDate_day_out_of_month: "Le jour de fin n'existe pas dans ce mois.",
              endDate_before_start: "La date de fin est avant la date de début.",
              repeatUntil_month_out_of_year:
                "Le mois de fin de la répétition n'existe pas dans ce calendrier.",
              repeatUntil_day_out_of_month:
                "Le jour de fin de la répétition n'existe pas dans ce mois.",
              startDate_after_year_end:
                "Le jour de début n'existe pas, car une ère termine cette année plus tôt.",
              endDate_after_year_end:
                "Le jour de fin n'existe pas, car une ère termine cette année plus tôt.",
              repeatUntil_after_year_end:
                "Le jour de fin de la répétition n'existe pas, car une ère termine cette année plus tôt.",
              repeatUntil_before_start: "La répétition se termine avant le début de l'évènement.",
              repeat_longer_than_interval:
                "L'évènement dure plus longtemps que l'intervalle entre deux répétitions.",
              repeat_monthly_on_extra_days:
                "Les jours hors des mois ne peuvent pas se répéter tous les mois.",
              categoryIds_unknown_category:
                "Une de ces catégories a été supprimée. Rechargez la page pour choisir à nouveau.",
              repeat_too_small:
                "L'intervalle et le nombre de répétitions doivent être d'au moins 1.",
              repeat_too_big:
                "L'intervalle et le nombre de répétitions ne peuvent pas dépasser 1000.",
              repeat_custom:
                "Une répétition se termine à une date ou après un nombre de fois, pas les deux.",
              unknown: "Une erreur est survenue. Réessayez dans un moment."
            },
            deleteDialog: {
              title: "Supprimer l'évènement",
              subtitle: "Cet évènement sera supprimé définitivement.",
              relationships:
                "Ses relations avec des personnages et ses places sur les cartes seront aussi supprimées. | Leurs relations avec des personnages et leurs places sur les cartes seront aussi supprimées.",
              seriesNote: "Cet évènement se répète. Toutes ses occurrences seront supprimées."
            },
            deletedToast: {
              title: 'L\'évènement "{event}" a été supprimé.'
            }
          },
          error: {
            cannotFindAny: "Vos calendriers n'ont pas pu être chargés."
          },
          explore: {
            label: "Lister dans Explorer",
            hint: "Explorer le montre à tout le monde une fois approuvé par un modérateur."
          },
          actionDialog: {
            tabs: {
              general: {
                title: "Général"
              },
              months: {
                title: "Mois de l'année"
              },
              seasons: {
                title: "Saisons"
              },
              today: {
                title: "Aujourd'hui"
              },
              leapDays: {
                title: "Bissextiles"
              },
              weeks: {
                title: "Semaines"
              },
              eras: {
                title: "Ères"
              },
              categories: {
                title: "Catégories"
              },
              moons: {
                title: "Lunes"
              }
            }
          },
          createDialog: {
            title: "Créer un calendrier",
            full: "Ce monde a autant de calendriers qu'il peut en contenir. Supprimez-en un pour en créer un autre."
          },
          templatesDialog: {
            title: "Nouveau calendrier",
            description:
              "Partez d'un calendrier vierge, d'un fichier de calendrier, ou d'un modèle avec quelques évènements d'exemple. Vous pourrez tout modifier ensuite.",
            search: "Rechercher un modèle",
            blank: "Calendrier vierge",
            blankDescription: "Configurez tout vous-même.",
            importFile: "Importer un fichier",
            importDescription:
              "Déposez le fichier d'un calendrier exporté depuis cette application, ou choisissez-le.",
            importing: "Import du calendrier…",
            months: "aucun mois | {count} mois | {count} mois",
            weeks: "semaines de {count} jours",
            noWeeks: "sans semaines",
            moons: "aucune lune | {count} lune | {count} lunes",
            empty: "Aucun modèle ne correspond à « {query} ».",
            creating: "Création du calendrier…",
            createError: "Le calendrier n'a pas pu être créé. Réessayez."
          },
          import: {
            reading: "Lecture du fichier…",
            checking: "Vérification du calendrier…",
            creating:
              "Création du calendrier… | Création du calendrier et de son évènement… | Création du calendrier et de ses {count} évènements…",
            done: "Calendrier importé",
            opening: "« {name} » est prêt. Ouverture…",
            failed: "Le calendrier n'a pas pu être importé",
            problems: {
              not_calendar_file:
                "Ce fichier n'est pas un calendrier exporté depuis cette application.",
              too_large: "Ce fichier est trop volumineux pour être un calendrier.",
              newer_version:
                "Ce fichier vient d'une version plus récente de l'application. Rechargez la page, puis réessayez.",
              invalid_calendar: "Le calendrier de ce fichier pose problème : {where}.",
              more: "Et {count} autre problème. | Et {count} autres problèmes.",
              unknown: "Une erreur est survenue. Réessayez."
            },
            sections: {
              calendar: "le calendrier",
              name: "son nom",
              today: "sa date du jour",
              weeks: "ses semaines",
              months: "le mois {number}",
              monthsList: "ses mois",
              leapRules: "la règle bissextile {number}",
              leapRulesList: "ses règles bissextiles",
              seasons: "la saison {number}",
              seasonsList: "ses saisons",
              eras: "l'ère {number}",
              erasList: "ses ères",
              categories: "la catégorie {number}",
              categoriesList: "ses catégories",
              moons: "la lune {number}",
              moonsList: "ses lunes",
              events: "l'évènement {number}",
              eventTitled: "l'évènement {number} « {title} »",
              eventsList: "ses évènements"
            }
          },
          updateDialog: {
            title: "Modifier le calendrier",
            loadError: "Le calendrier n'a pas pu être chargé. Réessayez.",
            eventsError:
              "Les évènements du calendrier n'ont pas pu être chargés. Ce formulaire ne peut pas lister ceux que vos modifications toucheraient.",
            stranded:
              "{count} évènement tombe un jour qui n'existerait plus. Il sera conservé, mais il faudra le déplacer : | {count} évènements tombent des jours qui n'existeraient plus. Ils seront conservés, mais il faudra les déplacer :",
            strandedMore: "et {count} de plus",
            broken:
              "Les dates de {count} évènement n'iraient plus ensemble. Il restera sur le calendrier, mais il faudra le corriger : | Les dates de {count} évènements n'iraient plus ensemble. Ils resteront sur le calendrier, mais il faudra les corriger :",
            monthHasEvents:
              "{month} contient des évènements. Ils seront conservés comme évènements orphelins, que vous pourrez déplacer ou supprimer.",
            orphansHint:
              "Vous les retrouverez dans Gérer les évènements, sur la page Évènements orphelins.",
            monthHasToday: "La date du jour est en {month}. Changez-la avant de retirer ce mois.",
            categoryEvents: "Les catégories supprimées sont retirées de leurs évènements :",
            categoryEventCount: "{category} : {count} évènement | {category} : {count} évènements",
            saveError:
              "Le calendrier n'a pas pu être enregistré. Vérifiez ses mois, ses jours bissextiles, ses ères, ses catégories et ses lunes."
          },
          deleteDialog: {
            title: "Supprimer ce calendrier ?",
            subtitle: "Ce calendrier et ses évènements seront supprimés définitivement.",
            relationships:
              "Les relations des évènements avec des personnages et leurs places sur les cartes seront aussi supprimées."
          },
          deletedToast: {
            title: 'Le calendrier "{calendar}" a été supprimé.'
          },
          decades: {
            nextSingular: "Décennie suivante",
            prevSingular: "Décennie précédente"
          },
          years: {
            nameSingular: "Année",
            viewTitle: "Année {year}",
            displayMode: "Annuel",
            nextSingular: "Année suivante",
            prevSingular: "Année précédente",
            leapYear: "Année bissextile · {days} jours",
            shortYear: "Année écourtée par une ère · {days} jours"
          },
          months: {
            nameSingular: "Mois",
            displayMode: "Mensuel",
            nextSingular: "Mois suivant",
            prevSingular: "Mois précédent",
            inputName: "Nom du mois",
            daysNb: "Nombre de jours",
            add: "Ajouter ce mois",
            daysNameSingular: "Jour",
            daysMaybePlural: "jour(s)",
            available: "Mois disponibles",
            none: "Aucun mois pour l'instant",
            noneAvailable: "Aucun mois disponible",
            chooseOne: "Choisir un mois",
            deleteOne: "Supprimer {month} du calendrier",
            outsideWeek: "Jours hors de la semaine",
            extraDays: "Jours hors des mois",
            kind: "Type de {month}",
            newKind: "Type du nouveau mois",
            kindMonth: "Mois",
            kindExtra: "Jours hors mois",
            kindHint:
              "Un mois compte de 12 à {max} jours. Les jours hors mois, comme les fêtes ou les jours entre deux mois, en comptent de 0 à 11. Avec 0, ils n'existent que les années où une règle bissextile leur donne des jours.",
            outsideWeekShort: "Hors de la semaine",
            needsRegular:
              "Un calendrier a besoin d'au moins un mois qui ne soit pas des jours hors mois.",
            leapDay: "Jour bissextile, seulement certaines années",
            full: "Un calendrier a {max} mois au plus."
          },
          weeks: {
            description:
              "Nommez les jours de la semaine, dans l'ordre. Une semaine peut être à cheval sur deux mois ou deux années. La vue mensuelle montre une semaine par ligne. Laissez la liste vide pour un calendrier sans semaines.",
            inputName: "Nom du jour",
            add: "Ajouter ce jour",
            move: "Déplacer {weekday}",
            rename: "Renommer {weekday}",
            deleteOne: "Retirer {weekday} de la semaine",
            none: "Aucune semaine pour l'instant",
            tooShort: "Une semaine compte au moins {min} jours.",
            full: "Une semaine compte au plus {max} jours.",
            todayIs: "Jour de la semaine d'aujourd'hui",
            todayHint:
              "Aujourd'hui, c'est le {today}. Le jour de la semaine de toutes les autres dates en découle."
          },
          leapRules: {
            description:
              "Les règles bissextiles ajoutent des jours à un mois, ou en retirent, à intervalle de plusieurs années. Les règles d'un même mois s'additionnent. Pour un février grégorien, ajoutez 1 jour tous les 4 ans, retirez-en 1 tous les 100 ans et ajoutez-en 1 tous les 400 ans.",
            add: "Ajouter une règle bissextile",
            deleteOne: "Retirer cette règle bissextile",
            month: "Mois modifié par cette règle",
            days: "Jours ajoutés (négatif pour en retirer)",
            every: "Tous les combien d'années",
            year: "Une des années où elle s'applique",
            daysUnit: "jour(s)",
            everyText: "tous les",
            yearsText: "ans, dont l'année",
            none: "Pas de jours bissextiles. Toutes les années ont la même durée.",
            full: "Un calendrier a au plus {max} règles bissextiles.",
            invalid: "Jours : de -31 à 31 (pas 0). Tous les : de 1 à 10000 ans.",
            tooShort: "Ces règles rendent {month} trop court certaines années.",
            previewTitle: "Prochaines années bissextiles",
            previewYear: "{year} : {days} jours",
            previewNone: "Aucune année bissextile dans les {years} prochaines années.",
            average: "En moyenne, {days} jours par an."
          },
          seasons: {
            description:
              "Chaque saison commence un jour d'un mois et dure jusqu'au début de la suivante, même après la fin de l'année.",
            add: "Ajouter une saison",
            deleteOne: "Retirer {name}",
            name: "Nom de la saison",
            namePlaceholder: "Nom de la saison",
            newLabel: "Nouvelle saison :",
            toggle: "Afficher ou masquer les options de {name}",
            startDay: "Premier jour de la saison",
            startMonth: "Mois où commence la saison",
            startsOn: "Commence le",
            dayTaken: "{season} commence ce jour-là",
            empty: "Pas de saisons.",
            full: "Un calendrier a au plus {max} saisons.",
            invalidName: "Chaque saison a un nom de {max} caractères au plus.",
            sameDay: "Deux saisons commencent le {date}. Une seule peut commencer un jour donné.",
            dayOutOfMonth: "{season} commence le {day}, mais {month} a {days} jours au plus.",
            unnamed: "Saison sans nom",
            previewTitle: "Dates de chaque saison",
            previewSeason: "{name} : du {start} au {end}",
            current: "Saison : {season}",
            then: "puis {season} à partir du {day}",
            starts: "{season} commence"
          },
          eras: {
            current: "Ère : {eras}",
            none: "aucune ère",
            label: "Ère",
            plainYears: "Sans ère (années brutes)",
            yearIs: "Soit l'an {year}",
            starts: "{era} commence",
            ends: "{era} se termine",
            endsYear: "{era} se termine, et l'année avec elle",
            description:
              "Une ère est une période de l'histoire du calendrier. Ses années s'affichent avec son acronyme, comme « 210 AL ». Elles suivent le compte de l'ère précédente, ou repartent de 1. Les dates se saisissent ici en années brutes, sans ère.",
            add: "Ajouter une ère",
            deleteOne: "Supprimer {name}",
            name: "Nom de l'ère",
            namePlaceholder: "Nom de l'ère",
            newLabel: "Nouvelle ère :",
            toggle: "Afficher ou masquer les options de {name}",
            unnamed: "Ère sans nom",
            acronym: "Acronyme",
            startsOn: "Commence le",
            endsOn: "Se termine le",
            startOf: "Début de {era}",
            endOf: "Fin de {era}",
            dateMonth: "Mois",
            noDaysThatYear: "Aucun jour dans ce mois en {year}.",
            noEnd: "Toujours en cours",
            addEnd: "Fixer une fin",
            removeEnd: "Retirer la fin",
            resetYears: "Réinitialise le compte des années",
            endsYearLabel: "Termine l'année prématurément",
            endsYearHint: "Les jours qui suivent sa fin, cette année-là, n'ont jamais lieu.",
            empty: "Aucune ère.",
            full: "Un calendrier a au plus {max} ères.",
            invalidFields:
              "Chaque ère a besoin d'un nom de 64 caractères au plus, d'un acronyme de 8 au plus, et de jours et d'années entiers.",
            removedMonth:
              "Une ère commence ou se termine en {month}. Modifiez l'ère avant de retirer le mois.",
            issues: {
              day_out_of_month:
                "{era} a une date qui tombe un jour que son mois n'a pas cette année-là.",
              end_before_start: "{era} se termine avant de commencer.",
              overlap: "{era} commence avant la fin de l'ère précédente.",
              missing_end: "{era} a besoin d'une fin, car une autre ère commence après elle.",
              ends_year_without_end:
                "{era} a besoin d'une fin pour terminer son année prématurément.",
              in_removed_days:
                "{era} commence un jour retiré par l'ère précédente, qui termine son année prématurément.",
              same_acronym: "{era} a le même acronyme qu'une autre ère."
            },
            previewTitle: "Années de chaque ère",
            previewEra: "{acronym} : du {start} au {end}, années {from} à {to}.",
            previewOpen: "{acronym} : à partir du {start}, années {from} et suivantes.",
            previewEndsYear: "La fin de l'année {year} n'a jamais lieu.",
            todayRemoved: "La date du jour tombe un jour qu'une ère retire en terminant son année."
          },
          moons: {
            phaseOf: "{moon} : {phase}",
            privatePhaseOf: "{moon} (privée) : {phase}",
            description:
              "Chaque lune passe par ses phases, de la nouvelle lune à la pleine lune et retour, au fil de son cycle. La vue mensuelle les affiche chaque jour.",
            add: "Ajouter une lune",
            deleteOne: "Supprimer {name}",
            name: "Nom de la lune",
            namePlaceholder: "Nom de la lune",
            newLabel: "Lune à ajouter :",
            toggle: "Afficher ou masquer les options de {name}",
            unnamed: "Lune sans nom",
            isHidden: "Privée",
            cycle: "Cycle",
            daysUnit: "jours",
            shift: "Décalage",
            shiftHint:
              "Combien de jours de son cycle la lune a parcourus le 1er jour du premier mois de l'an 0. Avec 0, c'est une nouvelle lune.",
            rounding: "Phase affichée",
            roundingHint:
              "La position d'une lune dans son cycle va de 0 (nouvelle lune) à 8 (la nouvelle lune suivante). La pleine lune est à 4. La position s'arrondit à la phase affichée.",
            roundings: {
              floor: "Arrondi inférieur (3,7 donne 3)",
              round: "Arrondi au plus proche (3,5 donne 4)",
              ceil: "Arrondi supérieur (3,2 donne 4)"
            },
            color: "Couleur de la lune",
            colorOf: "Couleur de {moon}",
            shadowColor: "Couleur de l'ombre",
            shadowColorOf: "Couleur de l'ombre de {moon}",
            hiddenLabel: "Rendre la lune privée",
            hiddenHint: "Seuls les maîtres du jeu la voient.",
            empty: "Aucune lune.",
            full: "Un calendrier a au plus {max} lunes.",
            invalidFields:
              "Chaque lune a besoin d'un nom de {max} caractères au plus, d'un cycle de 1 à {cycleMax} jours avec 2 décimales au plus, et d'un décalage entier.",
            issues: {
              same_name: "{moon} porte le même nom qu'une autre lune."
            },
            previewTitle: "À partir d'aujourd'hui",
            nextFull: "Prochaine pleine lune : {date}",
            noFull: "Avec ce cycle, la pleine lune n'est jamais affichée.",
            phases: {
              new: "nouvelle lune",
              waxingCrescent: "premier croissant",
              firstQuarter: "premier quartier",
              waxingGibbous: "gibbeuse croissante",
              full: "pleine lune",
              waningGibbous: "gibbeuse décroissante",
              lastQuarter: "dernier quartier",
              waningCrescent: "dernier croissant"
            }
          }
        },
        map: {
          namePlural: "Cartes des relations",
          new: "Nouvelle carte",
          noneInWorld:
            "Ce monde n'a pas encore de carte. Une carte montre les relations entre vos personnages.",
          create: "Créer la carte",
          edit: "Modifier la carte",
          name: "Nom de la carte",
          details: "Nom et visibilité",
          detailsError: "La carte n'a pas pu être enregistrée. Réessayez.",
          actions: "Actions pour cette carte",
          hidden: "Moi seul vois cette carte",
          private: "Privée",
          public: "Publique",
          publicLater: "Publique dès que {world} le sera",
          items: "{count} élément | {count} éléments",
          empty: "Cette carte est vide. Ajoutez les personnages et les évènements dont elle parle.",
          add: "Ajouter à la carte",
          addHelp: "Des personnages et leurs catégories, ou des évènements de vos calendriers.",
          addChosen: "Ajouter | Ajouter {count} élément | Ajouter {count} éléments",
          charactersOnMap:
            "Tous les personnages et toutes les catégories de ce monde sont sur la carte.",
          eventsOnMap: "Tous les évènements de ce monde sont sur la carte.",
          full: "Une carte a {max} éléments au plus.",
          tooMany: "Un monde a {max} cartes au plus.",
          listError: "Vos cartes n'ont pas pu être chargées.",
          nothing: "Il n'y a encore rien à voir sur cette carte.",
          own: "Voici votre carte, telle que tout le monde la voit.",
          onMaps: "Sur la carte {maps} | Sur les cartes {maps}",
          hint: "Tirez le + d'un personnage jusqu'à un autre, ou jusqu'à un évènement, pour les lier.",
          link: "Lier {name}",
          arrow: "{described}, {name} de {other}",
          arrowToEvent: "{described}, {name} lors de «\u00a0{other}\u00a0»",
          arrowsError: "Les flèches n'ont pas pu être chargées. Rechargez la page.",
          none: "{name} n'a pas de relation avec ce qui est sur cette carte.",
          remove: "Retirer de la carte",
          removeHint: "Ses relations restent.",
          see: "Voir le personnage",
          seeOnCalendar: "Voir sur le calendrier",
          fixDate: "Corriger la date",
          lostDate:
            "Cette date n'existe plus dans le calendrier. Les visiteurs ne voient pas cet évènement.",
          repeats: "Se répète",
          categoryNote:
            "Un personnage peut avoir une relation avec cette catégorie, mais pas l'inverse.",
          eventNote:
            "Un personnage peut avoir une relation avec cet évènement, mais pas l'inverse.",
          autoSave: "Les déplacements sont enregistrés tout seuls.",
          saving: "Enregistrement",
          saved: "Enregistré",
          failed: "Non enregistré",
          saveError: "Les positions n'ont pas pu être enregistrées.",
          zoomIn: "Zoomer",
          zoomOut: "Dézoomer",
          fit: "Tout voir",
          overview: "Vue d'ensemble",
          overviewLabel: "Vue d'ensemble de la carte",
          arrange: "Ranger",
          undo: "Annuler",
          undoArrange: "Annuler le rangement",
          delete: "Supprimer la carte",
          deleteText:
            "« {name} » sera supprimée. Les personnages, les évènements et leurs relations restent. Cette action est définitive.",
          deleted: "« {name} » a été supprimée.",
          image: {
            download: "Télécharger en image",
            title: "Télécharger la carte en image",
            text: "Un fichier PNG, avec toute la carte.",
            preview: "Aperçu de l'image",
            drawing: "Dessin de l'image…",
            error: "L'image n'a pas pu être créée.",
            nothing: "Les visiteurs ne voient rien sur cette carte.",
            content: "Sur l'image",
            visitors: "Ce que voient les visiteurs",
            everything: "Tout",
            leftOut: "{list} n'y est pas. | {list} n'y sont pas.",
            alsoShown: "L'image montre aussi {list}. Gardez-la pour vous.",
            characters: "{count} personnage privé | {count} personnages privés",
            categories: "{count} catégorie privée | {count} catégories privées",
            events: "{count} évènement privé | {count} évènements privés",
            lostEvents:
              "{count} évènement dont la date n'existe plus | {count} évènements dont la date n'existe plus",
            relationships: "{count} relation cachée | {count} relations cachées",
            background: "Fond",
            smallText: "La carte est très étalée, donc le texte de l'image est petit.",
            arrangeFirst: "Rangez la carte pour tout rapprocher.",
            submit: "Télécharger"
          },
          notFound: "Carte introuvable",
          notFoundText: "Elle n'existe pas, ou son auteur ne l'a pas rendue publique."
        },
        character: {
          birthDate: "Date de naissance",
          deathDate: "Date de décès",
          nameSingular: "Personnage",
          namePlural: "Personnages",
          private: "Privé",
          privateByCategory: "Privé, car une de ses catégories est privée",
          public: "Public",
          publicLater: "Public dès que {world} le sera",
          publicHelp:
            "Toute personne qui a le lien voit ce personnage, tant que {world} est public.",
          privateHelp: "Vous seul voyez ce personnage.",
          name: "Nom",
          pronouns: "Pronoms",
          pronounsHelp: "En plusieurs langues\u00a0: en:she/her, fr:elle.",
          summary: "Résumé",
          summaryHelp: "Une ligne, affichée sous le nom et sur les cartes.",
          category: {
            none: "Sans catégorie",
            first:
              "Créez des catégories pour ranger vos personnages, par famille ou par équipage par exemple.",
            help: "L'œil cache une catégorie aux visiteurs, pour ce personnage seulement. Les catégories se créent et se modifient sur la page Personnages.",
            fullCharacter: "Un personnage a au plus {max} catégories.",
            makesPrivate:
              "{categories} est une catégorie privée\u00a0: vous seul verrez ce personnage. Fermez son œil pour montrer le personnage sans elle. | {categories} sont des catégories privées\u00a0: vous seul verrez ce personnage. Fermez leur œil pour montrer le personnage sans elles.",
            saved: "Les catégories ont été enregistrées.",
            saveError: "Les catégories n'ont pas pu être enregistrées. Réessayez.",
            loadError: "Les catégories n'ont pas pu être chargées.",
            lost: "Ces catégories supprimées seront retirées de leurs personnages, avec les relations envers elles\u00a0:",
            lostCount:
              "{category}\u00a0: {count} personnage | {category}\u00a0: {count} personnages",
            form: {
              description:
                "Chaque personnage de {world} peut avoir jusqu'à {max} catégories. Vous seul voyez les personnages d'une catégorie privée, sauf si elle est cachée sur eux.",
              newLabel: "Nouvelle catégorie",
              namePlaceholder: "Nom de la catégorie",
              name: "Nom de la catégorie",
              add: "Ajouter une catégorie",
              deleteOne: "Supprimer {name}",
              toggle: "Afficher ou masquer les options de {name}",
              unnamed: "Catégorie sans nom",
              isHidden: "Privée",
              hiddenLabel: "Rendre la catégorie privée",
              hiddenHint:
                "Les visiteurs ne voient ni la catégorie ni ses personnages. Si vous la cachez sur un personnage, ils voient le personnage sans elle.",
              empty: "Aucune catégorie.",
              full: "Un monde a au plus {max} catégories.",
              invalidFields: "Chaque catégorie a besoin d'un nom de {max} caractères au plus.",
              issues: {
                same_name: "{category} a le même nom qu'une autre catégorie.",
                same_id: "{category} apparaît deux fois."
              }
            }
          },
          new: "Nouveau personnage",
          newShort: "Nouveau",
          empty: "Ce monde n'a pas encore de personnage. Un nom suffit pour en créer un.",
          create: "Créer le personnage",
          created: "{name} a été créé.",
          sectionsLater: "Vous écrirez ses sections une fois le personnage créé.",
          edit: "Modifier le personnage",
          actions: "Actions pour {name}",
          editTitle: "Modifier {name}",
          editHelp: "Nom, portrait, pronoms, catégorie, visibilité, dates et lien du wiki.",
          saved: "{name} a été enregistré.",
          saveError: "Le personnage n'a pas pu être enregistré. Réessayez.",
          delete: "Supprimer le personnage",
          deleteText:
            "{name}, son portrait, ses sections et toutes ses relations, dans les deux sens, seront supprimés. Cette action est définitive.",
          deleted: "{name} a été supprimé.",
          deleteError: "La suppression n'a pas fonctionné. Réessayez.",
          copyLink: "Copier le lien",
          linkCopied: "Lien copié",
          copyError: "Le lien n'a pas pu être copié.",
          byAuthor: "Par {author}, dans {world}",
          own: "Voici la page de votre personnage, telle que tout le monde la voit.",
          showAll: "Afficher les {count} personnages",
          showAllError: "Les personnages n'ont pas pu être chargés. Réessayez.",
          notFound: "Personnage introuvable",
          notFoundText: "Il n'existe pas, ou son auteur ne l'a pas rendu public.",
          born: "Naissance",
          died: "Décès",
          age: "Âge",
          ageYears: "{count} an | {count} ans",
          ageAtDeath: "{count} an au décès | {count} ans au décès",
          bornIn: "Naissance en {year}",
          diedIn: "Décès en {year}",
          lived: "De {birth} à {death}",
          wiki: "Lien du wiki",
          wikiPage: "Page du wiki",
          wikiError: "Le lien doit commencer par http:// ou https://.",
          portrait: {
            alt: "Portrait de {name}",
            add: "Ajouter un portrait",
            change: "Changer le portrait",
            changeShort: "Changer",
            remove: "Retirer le portrait",
            preparing: "Préparation de l'image…",
            saveError: "Le personnage a été enregistré, mais pas son portrait. Réessayez.",
            errors: {
              unreadable: "Ce fichier n'est pas une image lisible par le navigateur.",
              missing: "Choisissez une image.",
              wrong_type: "Le portrait doit être une image WebP, JPEG ou PNG.",
              too_large: "Le portrait doit faire 1 Mo au plus."
            }
          },
          dates: {
            calendar: "Calendrier des dates",
            changedCalendar:
              "Seules les années ont été gardées : les mois ne sont pas les mêmes dans ce calendrier.",
            choose: "Choisir une date",
            year: "Année",
            yearOnly: "Année seule",
            hide: "La cacher aux visiteurs",
            onCalendar: {
              both: "Les deux dates apparaissent dans le calendrier, avec un anniversaire chaque année.",
              birth: "La naissance apparaît dans le calendrier, avec un anniversaire chaque année.",
              death: "Le décès apparaît dans le calendrier."
            },
            hideHelp: "Rien n'indique aux visiteurs qu'une date est cachée.",
            hidden: "Cachée aux visiteurs",
            deathFirst: "Le décès est avant la naissance.",
            in: "Dates du calendrier {calendar}"
          },
          onCalendar: {
            birth: "{name}, naissance",
            birthday: "{name}, {age}",
            birthdayOf: "Anniversaire",
            death: "{name}, décès",
            kind: {
              birth: "Naissance",
              birthday: "Anniversaire",
              birthdayAge: "Anniversaire, {count} an | Anniversaire, {count} ans",
              death: "Décès",
              deathAge: "Décès, à {count} an | Décès, à {count} ans"
            },
            private: "Personnage privé",
            see: "Voir le personnage",
            goToBirth: "Aller à la naissance",
            goToDeath: "Aller au décès"
          },
          mention: {
            add: "Lier un personnage",
            loading: "Chargement des personnages.",
            found: "{count} personnage | {count} personnages",
            loadError: "les personnages n'ont pas pu être chargés.",
            privateNote: "Les visiteurs lisent son nom, sans lien vers sa page.",
            hint: "Tapez {'@'} pour lier un personnage.",
            editorError: "l'éditeur n'a pas pu être chargé. La description reste telle quelle."
          },
          ages: {
            on: "Âges à cette date",
            search: "Rechercher un personnage",
            none: "Aucun personnage ne porte ce nom.",
            showMore: "Voir plus",
            pin: "Épingler {name}",
            either: "{first} ou {second}",
            underOne: "Moins d'un an",
            birthYearOnly: "Année de naissance seule",
            unknownBirth: "Date de naissance inconnue",
            unborn: "Naissance à venir",
            bornThisYear: "Naissance cette année",
            died: {
              on: "Décès à {age} an, le {date} | Décès à {age} ans, le {date}",
              in: "Décès à {age} an, en {date} | Décès à {age} ans, en {date}",
              thisYear: "Décès cette année, à {age} an | Décès cette année, à {age} ans"
            },
            diedUnderOne: {
              on: "Décès avant 1 an, le {date}",
              in: "Décès avant 1 an, en {date}",
              thisYear: "Décès cette année, avant 1 an"
            },
            hiddenBirth: "Naissance cachée aux visiteurs",
            hiddenDeath: "Décès caché aux visiteurs",
            duringEvent: "Âges à ce moment",
            seeAll: "Voir tous les âges",
            change: "{first} → {last}",
            spokenChange: "{first}, puis {last}",
            bornDuringEvent: "Naissance pendant l'évènement"
          },
          section: {
            add: "Ajouter une section",
            title: "Titre de la section",
            text: "Texte de la section",
            actions: "Actions pour {title}",
            private: "Visible par moi seul",
            isPrivate: "Privée, vous seul la voyez",
            makePrivate: "Rendre privée",
            makePublic: "Rendre publique",
            up: "Monter",
            down: "Descendre",
            delete: "Supprimer la section",
            deleteText: "« {title} » et son texte seront supprimés. Cette action est définitive.",
            empty:
              "Rien d'écrit pour l'instant. Ajoutez une première section : son allure, ses envies, ses secrets.",
            ideas: "Ou commencez par l'une de celles-ci",
            idea: {
              appearance: "Apparence",
              personality: "Caractère",
              story: "Histoire",
              secrets: "Secrets"
            },
            unsaved: "Vous écrivez dans une autre section. Enregistrez-la ou annulez d'abord.",
            tooLong: "Le texte dépasse {max} caractères, mise en forme comprise.",
            full: "Un personnage a {max} sections au plus.",
            saveError: "La section n'a pas pu être enregistrée. Réessayez.",
            moveError: "La section n'a pas pu être déplacée. Rechargez la page.",
            leave: {
              title: "Quitter sans enregistrer ?",
              text: "La section que vous écrivez n'est pas enregistrée. Ses modifications seront perdues.",
              stay: "Continuer à écrire",
              leave: "Quitter la page"
            }
          },
          relationship: {
            title: "Relations",
            empty:
              "Qui compte pour {name}\u00a0? Ajoutez un personnage, une catégorie ou un évènement.",
            add: "Ajouter une relation",
            editTitle: "Modifier la relation",
            actions: "Actions pour la relation avec {name}",
            hidden: "Cachée aux visiteurs",
            hide: "Cacher aux visiteurs",
            show: "Montrer aux visiteurs",
            targetCharacter: "Personnage privé",
            targetCategory: "Catégorie privée",
            targetEvent: "Évènement privé",
            lostDate: "{date}, absente du calendrier",
            tabs: { characters: "Personnages ({count})", events: "Évènements ({count})" },
            full: "Un personnage a {max} relations au plus.",
            delete: "Supprimer la relation",
            deleteText: "« {name} », envers {target}, sera supprimée. Cette action est définitive.",
            deleteEventText:
              "« {name} », lors de « {target} », sera supprimée. Cette action est définitive.",
            saveError: "La relation n'a pas pu être enregistrée. Réessayez.",
            form: {
              help: "Choisissez un personnage, une catégorie ou un évènement, puis dites ce qui le lie à {name}.",
              target: "Personnage, catégorie ou évènement",
              search: "Rechercher",
              none: "Rien ne porte ce nom.",
              noEvents: "Ce monde n'a pas d'évènement à choisir. Ajoutez-en dans {calendars}.",
              itsCalendars: "ses calendriers",
              loadError: "les personnages n'ont pas pu être chargés.",
              eventsLoadError: "les évènements n'ont pas pu être chargés.",
              change: "Changer",
              privateCharacter: "Ce personnage est privé, donc vous seul verrez cette relation.",
              privateCategory: "Cette catégorie est privée, donc vous seul verrez cette relation.",
              privateEvent:
                "Les visiteurs ne voient pas cet évènement, donc ils ne verront pas cette relation.",
              isTo: "Pour {source}, {target} est",
              isIn: "Pour {target}, {source} est",
              isDuring: "Lors de «\u00a0{target}\u00a0», {source} est",
              exampleTo: "Par exemple\u00a0: sœur, mentor, rivale.",
              exampleIn: "Par exemple\u00a0: sympathisante, trésorière, ennemie jurée.",
              exampleDuring: "Par exemple\u00a0: blessée, témoin, organisatrice.",
              color: "Couleur sur les cartes",
              hideHint: "Rien ne leur dit qu'une relation est cachée."
            }
          },
          files: {
            menu: "Importer ou exporter",
            import: "Importer des personnages",
            exportAll: "Exporter tous les personnages",
            export: "Exporter"
          },
          import: {
            text: "Les personnages du fichier s'ajoutent à ceux de {world}.",
            choose: "Choisir un fichier ou le déposer ici",
            chooseHint: "Un fichier de personnages exporté depuis TTTools.",
            reading: "Lecture du fichier…",
            change: "Changer",
            loadError: "Les personnages de ce monde n'ont pas pu être chargés.",
            quoted: "«\u00a0{name}\u00a0»",
            count: "{count} personnage | {count} personnages",
            withPortraits: ", avec un portrait | , dont {count} avec un portrait",
            public: "{count} public | {count} publics",
            private: "{count} privé | {count} privés",
            publicAndPrivate: "{shown} et {kept}.",
            onlyPublic: "Public. | Tous publics.",
            onlyPrivate: "Privé. | Tous privés.",
            visible:
              "Les visiteurs verront aussitôt ce personnage. | Les visiteurs verront aussitôt les publics.",
            newCategories:
              "{count} catégorie à créer\u00a0: {names} | {count} catégories à créer\u00a0: {names}",
            onCalendar: "Dates placées sur {names}",
            yearsOnly:
              "{count} personnage ne gardera que l'année de ses dates. | {count} personnages ne garderont que l'année de leurs dates.",
            noCalendar:
              "Ce monde n'a pas le calendrier {names}. | Ce monde n'a pas les calendriers {names}.",
            noSuchDay:
              "Le calendrier de ce monde n'a pas ces jours. | Les calendriers de ce monde n'ont pas ces jours.",
            nothing:
              "Le personnage de ce fichier est déjà présent. | Tous les personnages de ce fichier sont déjà présents.",
            skipPresent:
              "Ne pas importer le personnage déjà présent | Ne pas importer les {count} déjà présents",
            skipPresentHint: "Un personnage de ce monde porte déjà le même nom.",
            allPrivate: "Importer en privé",
            allPrivateHint:
              "Vous pourrez ensuite rendre ce personnage public. | Vous pourrez ensuite les rendre publics, plusieurs à la fois.",
            submit: "Importer {count} personnage | Importer {count} personnages",
            submitNone: "Importer",
            creating: "Création du personnage… | Création des {count} personnages…",
            portraits: "Envoi des portraits, {done} sur {total}",
            keepOpen:
              "Le personnage est créé. Gardez cette page ouverte jusqu'à la fin de l'envoi. | Les {count} personnages sont créés. Gardez cette page ouverte jusqu'à la fin de l'envoi.",
            done: "{count} personnage importé | {count} personnages importés",
            failedPortraits:
              "{count} portrait n'a pas pu être ajouté. Vous pouvez l'ajouter depuis la page du personnage. | {count} portraits n'ont pas pu être ajoutés. Vous pouvez les ajouter depuis la page de chaque personnage.",
            problems: {
              not_characters_file:
                "Ce fichier ne contient pas de personnages exportés depuis TTTools.",
              calendar_file:
                "Ce fichier contient un calendrier. Importez-le depuis la page d'un monde.",
              too_large: "Ce fichier est trop lourd pour être importé.",
              newer_version:
                "Ce fichier vient d'une version plus récente de TTTools. Rechargez la page, puis réessayez.",
              invalid_categories: "Les catégories de ce fichier posent problème.",
              invalid_calendars: "Les calendriers de ce fichier posent problème.",
              invalid_character: "{who} pose problème\u00a0: {where}.",
              invalid_details: "{who} pose problème.",
              named: "Le personnage {number}, «\u00a0{name}\u00a0»,",
              unnamed: "Le personnage {number}",
              more: "Et {count} autre problème. | Et {count} autres problèmes.",
              none: "Aucun personnage n'a été importé.",
              world_full: "Un monde a au plus {max} personnages.",
              categories_full: "Un monde a au plus {max} catégories de personnages.",
              world_changed:
                "Ce monde a changé entre-temps. Vérifiez les nombres ci-dessus, puis réessayez.",
              unknown: "Les personnages n'ont pas pu être importés. Réessayez."
            },
            parts: {
              name: "son nom",
              pronouns: "ses pronoms",
              description: "son résumé",
              dates: "ses dates",
              wiki: "son lien",
              portrait: "son portrait",
              categories: "ses catégories",
              categoriesItem: "sa catégorie {number}",
              sections: "ses sections",
              sectionsItem: "sa section {number}",
              sectionTooLong: "sa section {number} est trop longue",
              relationships: "ses relations",
              relationshipsItem: "sa relation {number}"
            }
          },
          export: {
            title: "Exporter {count} personnage | Exporter {count} personnages",
            text: "Gardez-les sur votre ordinateur, ou importez-les dans un autre monde.",
            withoutPrivate: "Sans le contenu privé",
            withoutPrivateHint:
              "Laisse de côté les personnages privés. Pour les autres, laisse de côté les dates, sections, relations et catégories cachées aux visiteurs.",
            partial: "Les relations avec des personnages absents du fichier ne sont pas exportées.",
            events: "Les relations avec des évènements ne sont pas exportées.",
            partialAndEvents:
              "Les relations avec des évènements ou avec des personnages absents du fichier ne sont pas exportées.",
            nothing:
              "Ce personnage est privé. Il n'y a rien à exporter. | Tous ces personnages sont privés. Il n'y a rien à exporter.",
            zip: "Avec les portraits (.zip)",
            json: "Texte seul (.json)",
            done: "Fichier enregistré.",
            error: "Le fichier n'a pas pu être créé. Réessayez.",
            tooLarge:
              "Ce fichier est trop lourd pour être importé. Pour importer vos personnages, exportez-les en plusieurs fois.",
            skipped:
              "{count} portrait n'a pas pu être lu et n'est pas dans le fichier. | {count} portraits n'ont pas pu être lus et ne sont pas dans le fichier."
          },
          list: {
            seeAll: "Voir les {count} personnages",
            search: "Rechercher un personnage",
            anyVisibility: "Publics et privés",
            order: "Ordre des personnages",
            byName: "Par nom",
            byEdit: "Derniers modifiés",
            byCategory: "Par catégorie",
            allCategories: "Toutes les catégories",
            selectAll: "Tout sélectionner",
            selectOne: "Sélectionner {name}",
            selected: "{count} personnage sélectionné | {count} personnages sélectionnés",
            clear: "Vider la sélection",
            bulk: {
              region: "Modifier plusieurs personnages",
              title: "Modifier {count} personnage | Modifier {count} personnages",
              hint: "Seuls les champs que vous changez sont enregistrés. Le reste de chaque personnage ne change pas.",
              keep: "Ne pas changer",
              staysPrivate:
                "{count} personnage restera privé, car une de ses catégories est privée. | {count} personnages resteront privés, car une de leurs catégories est privée.",
              done: "{count} personnage a été modifié. | {count} personnages ont été modifiés.",
              error: "Aucun personnage n'a été modifié. Rechargez la page et réessayez."
            },
            loadOneError: "Ce personnage n'a pas pu être chargé. Réessayez.",
            count: "{count} personnage | {count} personnages",
            countOf: "{count} personnage sur {total} | {count} personnages sur {total}",
            noMatch: "Aucun personnage ne correspond à ces filtres.",
            empty: "Ce monde n'a pas encore de personnage.",
            error: "Vos personnages n'ont pas pu être chargés."
          }
        }
      },
      account: {
        title: "Paramètres du compte",
        signedInAs: "Connecté avec {email}",
        publicName: {
          title: "Votre profil public",
          text: "Ce nom apparaît sur vos calendriers et personnages publics, et sur votre profil, qui les liste tous. Votre adresse e-mail et votre nom Google n'y sont jamais.",
          label: "Nom public",
          hint: "De 2 à 40 caractères. Laissez vide pour rester «\u00a0un auteur anonyme\u00a0».",
          save: "Enregistrer",
          saved: "Nom public enregistré.",
          see: "Voir mon profil",
          errors: {
            name_length: "Utilisez de 2 à 40 caractères.",
            name_at: "Choisissez un nom sans «\u00a0{'@'}\u00a0», car tout le monde le verra.",
            name_removed: "Un modérateur a retiré ce nom. Choisissez-en un autre."
          },
          removed:
            "Un modérateur a retiré votre nom public, car il était contraire aux {rules}. Choisissez-en un autre."
        },
        delete: {
          title: "Supprimer votre compte",
          intro:
            "Votre compte est fermé dès que vous confirmez, puis effacé {days} jours plus tard. Vous pouvez le restaurer d'ici là.",
          now: {
            title: "Dès que vous confirmez",
            hidden:
              "Plus personne d'autre ne voit vos mondes, vos calendriers et vos personnages. Les liens que vous avez partagés ne fonctionnent plus.",
            signIn:
              "Vous pouvez encore vous connecter, mais uniquement pour restaurer votre compte ou télécharger vos données. Vous connecter n'annule pas la suppression."
          },
          later: {
            title: "Au bout de {days} jours",
            intro: "Ceci est effacé et ne peut pas être récupéré :",
            identity: "votre adresse e-mail, votre nom et votre historique de connexion",
            reports:
              "les signalements et les décisions des modérateurs sur votre contenu et votre compte"
          },
          stays: {
            title: "Ce qui reste",
            reports:
              "Les signalements que vous avez envoyés et que les modérateurs n'ont pas encore traités, sans votre nom.",
            copies: "Les copies que d'autres personnes ont déjà faites de vos calendriers publics.",
            backups:
              "Les sauvegardes du site pendant 14 jours de plus, et ses journaux de serveur pendant 30 jours au plus.",
            google:
              "TTTools dans la liste des applications liées à votre compte Google. Vous pouvez {link}.",
            googleLink: "l'y retirer",
            privacy: "Comment vos données sont traitées"
          },
          action: "Supprimer mon compte"
        },
        dialog: {
          title: "Supprimer votre compte ?",
          text: "Il est fermé maintenant et sera effacé le {date}. Vous pouvez le restaurer d'ici là."
        },
        closed: {
          title: "Votre compte est fermé",
          text: "Il sera effacé le {date}. D'ici là, vous seul·e voyez votre contenu.",
          erased: "Ce qui sera effacé le {date}"
        },
        restore: {
          action: "Restaurer mon compte",
          done: "Compte restauré. Vos mondes, calendriers et personnages publics sont de nouveau visibles.",
          doneBanned: "Compte restauré."
        },
        failed: "L'opération a échoué. Réessayez dans quelques minutes.",
        banned: {
          title: {
            until: "Votre compte est banni jusqu'au {date}",
            definitive: "Votre compte est banni"
          },
          text: {
            until:
              "D'ici là, vous seul·e voyez vos mondes, vos calendriers et vos personnages, et vous ne pouvez rien créer ni modifier.",
            definitive:
              "Vous seul·e voyez vos mondes, vos calendriers et vos personnages, et vous ne pouvez rien créer ni modifier. Ce bannissement n'a pas de date de fin."
          },
          why: "Pourquoi",
          rules: "C'est contraire aux {rules}.",
          still:
            "Vous pouvez toujours télécharger vos données, supprimer votre contenu ou supprimer votre compte.",
          appeal: "Vous n'êtes pas d'accord\u00a0? Écrivez à {email}.",
          subject: "Contestation d'un bannissement",
          refused: {
            title: "Non enregistré",
            text: "Votre compte est banni. Consultez les paramètres de votre compte."
          }
        },
        count: {
          worlds: "1 monde | {n} mondes",
          calendars: "1 calendrier | {n} calendriers",
          events: "1 évènement | {n} évènements",
          characters: "1 personnage | {n} personnages",
          banners: "1 image de bannière | {n} images de bannière",
          portraits: "1 portrait | {n} portraits"
        },
        export: {
          title: "Vos données",
          text: "Téléchargez tout ce que TTTools conserve sur vous dans un fichier ZIP : informations du compte, historique de connexion, mondes, personnages, calendriers, évènements, bannières et portraits, contenu privé compris. Chaque calendrier et les personnages de chaque monde sont aussi enregistrés dans des fichiers que vous pourrez réimporter.",
          action: "Télécharger mes données",
          done: "Données téléchargées",
          skipped: "Ces fichiers n'ont pas pu être lus et manquent : {files}",
          skippedPortrait: "{file} (portrait : {name})",
          failed: "Vos données n'ont pas pu être téléchargées. Réessayez dans quelques minutes.",
          readme: {
            title: "Voici tout ce que TTTools conserve sur vous, au {date}.",
            data: "data.json : votre compte, votre historique de connexion, vos mondes, personnages, calendriers et évènements, les signalements que vous avez envoyés et les décisions des modérateurs sur votre contenu et votre compte.",
            calendars:
              "calendars : chaque calendrier dans un fichier que vous pouvez importer dans un monde TTTools.",
            banners: "banners : les images de vos mondes.",
            characters:
              "characters : les personnages de chaque monde, avec leurs portraits, dans un fichier que vous pouvez importer dans un monde TTTools.",
            reports:
              "Si quelqu'un a signalé votre contenu ou votre compte, son signalement n'est pas dans ce fichier, pour le protéger."
          }
        }
      },
      admin: {
        title: "Modération",
        sectionsLabel: "Pages de modération",
        sections: {
          overview: "Vue d'ensemble",
          reports: "Signalements",
          validation: "Validation",
          hidden: "Retirés",
          accounts: "Comptes",
          history: "Historique",
          announcement: "Annonce"
        },
        sectionsNav: "Sections de la modération",
        time: {
          today: "Aujourd'hui à {time}",
          yesterday: "Hier à {time}"
        },
        times: {
          once: "une fois",
          twice: "deux fois",
          many: "{count} fois"
        },
        reasonTimes: "{reason}, {times}",
        kinds: {
          world: "Monde",
          calendar: "Calendrier",
          event: "Évènement",
          character: "Personnage",
          account: "Compte"
        },
        items: {
          world: "le monde « {name} »",
          calendar: "le calendrier « {name} »",
          event: "l'évènement « {name} »",
          character: "le personnage « {name} »",
          account: "le compte « {name} »"
        },
        deletedItems: {
          world: "un monde supprimé",
          calendar: "un calendrier supprimé",
          event: "un évènement supprimé",
          character: "un personnage supprimé",
          account: "un compte supprimé"
        },
        history: {
          someone: "Un modérateur",
          approve: "{actor} a approuvé {item}. Il apparaît maintenant dans Explorer.",
          reject: "{actor} a refusé {item}.",
          hide: "{actor} a masqué {item}.",
          restore: "{actor} a rétabli {item}.",
          dismiss: "{actor} a classé les signalements sur {item}.",
          remove_name: "{actor} a retiré le nom public du compte « {name} ».",
          ban: {
            until: "{actor} a banni {item} jusqu'au {date}. Motifs\u00a0: {reasons}.",
            definitive: "{actor} a banni {item} définitivement. Motifs\u00a0: {reasons}."
          },
          unban: "{actor} a débanni {item}.",
          request_review: "Le propriétaire de {item} a demandé une nouvelle vérification."
        },
        context: {
          event: "Dans {calendar}, monde {world}",
          calendar: "Calendrier du monde {world}",
          character: "Personnage du monde {world}",
          deleted: "Supprimé par son propriétaire"
        },
        overview: {
          reports: "Signalements",
          allReports: "Tous les signalements",
          noReports: "Aucun signalement ouvert.",
          eventIn: "Évènement dans {calendar}",
          calendarIn: "Calendrier du monde {world}",
          characterIn: "Personnage du monde {world}",
          reportedMeta: "Signalé {times}, dernièrement {when}.",
          latest: "Dernières décisions",
          fullHistory: "Tout l'historique",
          noActions: "Rien n'a encore été décidé."
        },
        reports: {
          statusLabel: "État",
          statuses: {
            open: "Ouverts",
            resolved: "Résolus",
            dismissed: "Classés",
            all: "Tous"
          },
          reportCount: "aucun signalement | 1 signalement | {count} signalements",
          openReportCount:
            "aucun signalement ouvert | 1 signalement ouvert | {count} signalements ouverts",
          itemCount: "aucun contenu | 1 contenu | {count} contenus",
          summary: "{reports} sur {items}",
          table: "Contenus signalés",
          columns: {
            item: "Contenu signalé",
            type: "Type",
            reasons: "Motifs",
            waiting: "En attente depuis",
            status: "État"
          },
          filterType: "Filtrer par type",
          filterReason: "Filtrer par motif",
          filterAll: "Filtrer les signalements",
          filter: "Filtrer",
          searchType: "Chercher un type",
          searchReason: "Chercher un motif",
          searchAll: "Chercher un type ou un motif",
          noMatch: "Aucun résultat.",
          types: "Types",
          typesPlural: {
            world: "Mondes",
            calendar: "Calendriers",
            event: "Évènements",
            character: "Personnages",
            account: "Comptes"
          },
          empty: "Aucun signalement ici."
        },
        days: {
          today: "Aujourd'hui",
          yesterday: "Hier"
        },
        validation: {
          intro:
            "Toute personne qui a le lien peut ouvrir un calendrier public. Si son propriétaire le liste dans Explorer, il attend ici votre approbation.",
          requests: "Demandes de vérification, {count}",
          noRequests: "Aucun propriétaire n'attend de nouvelle vérification.",
          requestColumns: {
            item: "Contenu",
            why: "Pourquoi il a été masqué",
            request: "Demande"
          },
          hiddenBy: "Masqué par {name} le {date}.",
          hiddenOn: "Masqué le {date}.",
          rejectedBy: "Non listé par {name} le {date}.",
          rejectedOn: "Non listé le {date}.",
          editedSince: "Modifié depuis",
          waiting: {
            title: "En attente de vérification, {count}",
            none: "Aucun calendrier n'attend de vérification.",
            date: "Créé"
          },
          edited: {
            title: "Modifiés depuis la vérification, {count}",
            intro:
              "Toujours dans Explorer. Vérifiez ce qui a changé, puis approuvez-les à nouveau.",
            none: "Aucun calendrier approuvé n'a été modifié depuis sa vérification.",
            date: "Vérifié"
          },
          calendarColumns: {
            calendar: "Calendrier",
            world: "Monde et propriétaire",
            events: "Évènements publics",
            notes: "Remarques"
          },
          worldBy: "{world}, de {owner}",
          notes: {
            world: "Monde signalé {times}",
            calendar: "Calendrier signalé {times}",
            events: "aucun évènement signalé | 1 évènement signalé | {count} évènements signalés"
          },
          context: {
            calendar: "Calendrier du monde {world}",
            event: "Évènement de {calendar}",
            character: "Personnage du monde {world}"
          }
        },
        calendar: {
          published: "Créé {when} par {owner}.",
          world: "Son monde",
          reported: {
            world: "Ce monde a été signalé {times} : {reasons}.",
            calendar: "Ce calendrier a été signalé {times} : {reasons}.",
            events:
              "aucun évènement de ce calendrier n'est signalé | 1 évènement de ce calendrier est signalé. | {count} évènements de ce calendrier sont signalés."
          },
          seeReports: "Voir les signalements",
          theCalendar: "Le calendrier",
          months: "aucun mois | 1 mois | {count} mois",
          weeks: "des semaines de {count} jours",
          seasons: "aucune saison | 1 saison | {count} saisons",
          moons: "aucune lune | 1 lune | {count} lunes",
          eras: "aucune ère | 1 ère | {count} ères",
          today: "Aujourd'hui, dans ce monde, nous sommes le {date}.",
          open: "L'ouvrir comme un visiteur le voit",
          events: "Derniers évènements publics",
          noEvents: "Aucun évènement public pour l'instant.",
          approve: "Approuver et lister dans Explorer",
          approveHint:
            "Approuve aussi son monde. Il reste listé après les modifications suivantes, et la file affiche alors « Modifié depuis la vérification ».",
          approved: "Listé dans Explorer depuis le {date}.",
          editedSinceReview: "Modifié depuis sa vérification.",
          rejected: "Non listé depuis le {date}.",
          ownerUnlisted: "Son propriétaire ne le liste pas dans Explorer.",
          noteHint: "Nécessaire pour les deux actions ci-dessous. {count} caractères sur {max}.",
          noteHintHide: "Écrivez une note pour le masquer. {count} caractères sur {max}.",
          reject: "Ne pas le lister",
          explain:
            "S'il n'est pas listé, son lien marche toujours pour ses joueurs. S'il est masqué, seul son propriétaire le voit."
        },
        hidden: {
          intro:
            "Masqués pour tous sauf leur propriétaire. Rétablir remet un contenu tel qu'il était avant.",
          table: "Contenus masqués",
          columns: {
            item: "Contenu",
            note: "Note au propriétaire",
            hidden: "Masqué",
            action: "Action"
          },
          context: {
            world:
              "Monde de {owner}, sans calendrier | Monde de {owner}, avec son calendrier | Monde de {owner}, avec ses {count} calendriers",
            calendar: "Calendrier du monde {world}",
            event: "Évènement de {calendar}",
            character: "Personnage du monde {world}"
          },
          by: "{date}, par {name}",
          requested: "Vérification demandée {when}",
          restore: "Rétablir",
          restoreLabel: "Rétablir {name}",
          noNote: "Aucune note.",
          empty: "Rien n'est masqué."
        },
        historyPage: {
          older: "Afficher les actions plus anciennes",
          empty: "Rien n'a encore été décidé."
        },
        accounts: {
          intro:
            "Tous les comptes, les bannis en premier. Cherchez un nom ou une adresse e-mail pour en trouver un.",
          statusLabel: "État",
          statuses: {
            all: "Tous",
            banned: "Bannis"
          },
          search: "Nom ou adresse e-mail (3 caractères au moins)",
          table: "Comptes",
          columns: {
            account: "Compte",
            reasons: "Banni pour",
            until: "Jusqu'au",
            note: "Note à la personne",
            since: "Depuis le"
          },
          noName: "Sans nom public",
          notBanned: "Non banni",
          untilDate: "Jusqu'au {date}",
          sinceDate: "Depuis le {date}",
          empty: "Aucun compte n'est banni.",
          noMatch: "Aucun compte ne correspond."
        },
        account: {
          see: "Voir le compte",
          seeProfile: "Voir le profil",
          reports: "Signalements sur ce compte, {count}",
          contentReports: "Signalements sur son contenu, {count}",
          content: "Mondes, calendriers, personnages et cartes",
          private:
            "Les mondes, calendriers et personnages privés n'apparaissent pas ici, sauf s'ils ont été signalés. Les cartes privées n'apparaissent jamais.",
          someCharacters: "Personnages, {shown} sur {count}",
          hidden: "Masqué",
          dismiss: "Classer les signalements",
          dismissHint: "Les clôt et laisse le compte tel quel.",
          removeName: "Retirer son nom public",
          removeNameHint:
            "Cette personne devient «\u00a0un auteur anonyme\u00a0», sait pourquoi et peut choisir un autre nom.",
          removeNameReports: "Les signalements sur le compte sont clos comme résolus.",
          nameWas: "Le nom était «\u00a0{name}\u00a0».",
          status: {
            free: "Non banni.",
            until:
              "Banni jusqu'au {date}. Tout ce qui suit est masqué, sauf pour son propriétaire.",
            definitive:
              "Banni définitivement. Tout ce qui suit est masqué, sauf pour son propriétaire."
          },
          banned: {
            title: "Banni",
            why: "Pourquoi",
            until: "Jusqu'au",
            since: "Depuis le",
            note: "Note"
          },
          reasons: "Motifs",
          reasonsHint: "Un ou plusieurs. La personne les lit.",
          reasonRequired: "Choisissez un motif.",
          groups: {
            respect: "Entre personnes",
            hate: "Haine",
            content: "Contenu",
            spam: "Publicité"
          },
          duration: "Durée",
          durationHint:
            "À compter de maintenant si vous la changez. Sinon, le bannissement garde ses dates.",
          durationRequired: "Choisissez une durée.",
          days: "1 jour | {count} jours",
          definitive: "Définitif",
          note: "Note à la personne",
          noteHint:
            "La personne la lit sur la page de son compte. Facultative si le seul motif est le spam. {count} caractères sur {max}.",
          noteRequired: "Écrivez une note. La personne la lit sur la page de son compte.",
          ban: "Bannir",
          change: "Modifier le bannissement",
          lift: "Lever le bannissement",
          explain:
            "Masque tout son contenu et l'empêche de publier. La personne sait pourquoi et comment contester. Les signalements sur son contenu restent ouverts.",
          confirm: {
            title: "Bannir {name} définitivement\u00a0?",
            text: "Ce bannissement n'a pas de date de fin. Plus personne d'autre ne voit son contenu, et seul un administrateur peut le lever.",
            read: "La personne lit ces motifs et votre note sur la page de son compte.",
            back: "Retour",
            ban: "Bannir définitivement"
          },
          less: "Moins qu'un bannissement",
          staff: "Un modérateur ne peut pas être banni. Retirez-lui d'abord son rôle.",
          staffBanned:
            "Ce compte a reçu un rôle pendant son bannissement. Levez le bannissement pour qu'il puisse publier de nouveau.",
          adminsOnly: "Seul un administrateur peut modifier ou lever un bannissement définitif.",
          own: "C'est votre compte. Un autre modérateur doit en décider.",
          done: {
            dismiss: "Signalements classés.",
            remove_name: "Nom public retiré.",
            ban: "Compte banni.",
            change: "Bannissement modifié.",
            unban: "Bannissement levé."
          },
          errors: {
            account_not_found: "Ce compte n'existe plus.",
            no_public_name: "Ce compte n'a plus de nom public.",
            no_open_report: "Plus aucun signalement n'est ouvert sur ce compte.",
            own_account: "Un autre modérateur doit décider pour votre compte.",
            staff_account: "Un modérateur ne peut pas être banni. Retirez-lui d'abord son rôle.",
            not_banned: "Ce compte n'est plus banni.",
            duration_not_allowed: "Un bannissement temporaire dure de 1 à 90 jours.",
            admins_only:
              "Seul un administrateur peut bannir définitivement, ou modifier ou lever un bannissement définitif."
          }
        },
        announcement: {
          intro:
            "Un court message en haut de toutes les pages, pour les visiteurs comme pour les comptes. Chacun peut le fermer.",
          current: "Affichée en ce moment",
          none: "Aucune annonce n'est affichée.",
          french: "Français",
          english: "Anglais",
          shownUntil: "Publiée le {from}. Affichée jusqu'au {to}.",
          shownForever: "Publiée le {from}. Affichée jusqu'à son retrait.",
          remove: "Retirer l'annonce",
          new: "Nouvelle annonce",
          hint: "Donnez l'heure plutôt qu'un délai. « Dans deux heures » devient faux dès que l'annonce est affichée depuis un moment.",
          textFr: "Texte en français",
          textEn: "Texte en anglais",
          count: "{count} caractères sur {max}.",
          duration: "Durée d'affichage",
          hours: "{count} heure | {count} heures",
          days: "{count} jour | {count} jours",
          untilRemoved: "Jusqu'à son retrait",
          replaces: "Elle remplacera l'annonce affichée en ce moment.",
          publish: "Publier l'annonce",
          done: {
            publish: "Annonce publiée",
            remove: "Annonce retirée"
          },
          errors: {
            title: "L'annonce n'a pas été modifiée",
            text_required: "écrivez l'annonce dans cette langue.",
            too_long: "le texte dépasse {max} caractères."
          }
        },
        detail: {
          intro: {
            event:
              "Un évènement du calendrier {calendar}, dans le monde {world}, appartenant à {owner}.",
            calendar: "Un calendrier du monde {world}, appartenant à {owner}.",
            character: "Un personnage du monde {world}, appartenant à {owner}.",
            world: "Un monde appartenant à {owner}."
          },
          unknownOwner: "un compte supprimé",
          reportedSince: "Signalé {times}, la première fois {when}.",
          goToReview: "Aller à la décision",
          whatReported: "Ce qui a été signalé",
          content: "Le contenu",
          version: "Version",
          first: "Au premier signalement",
          now: "Maintenant",
          copied: "Copié le {date}.",
          unchanged: {
            event: "L'évènement n'a pas changé depuis.",
            calendar: "Le calendrier n'a pas changé depuis.",
            character: "Le personnage n'a pas changé depuis.",
            world: "Le monde n'a pas changé depuis."
          },
          changed: {
            event: "L'évènement a changé depuis.",
            calendar: "Le calendrier a changé depuis.",
            character: "Le personnage a changé depuis.",
            world: "Le monde a changé depuis."
          },
          deleted: {
            event: "L'évènement n'existe plus. Son propriétaire l'a supprimé.",
            calendar: "Le calendrier n'existe plus. Son propriétaire l'a supprimé.",
            character: "Le personnage n'existe plus. Son propriétaire l'a supprimé.",
            world: "Le monde n'existe plus. Son propriétaire l'a supprimé."
          },
          inWorld: "Dans le monde {world}",
          pronouns: "Pronoms\u00a0: {pronouns}",
          born: "Naissance\u00a0: {date}",
          died: "Décès\u00a0: {date}",
          relationship: "{target}\u00a0: {name}",
          portraitNow:
            "Les signalements ne gardent pas le portrait. Celui d'aujourd'hui est dans «\u00a0Maintenant\u00a0».",
          wiki: "Lien wiki : {url}",
          reports: "Signalements, {count}",
          by: "par {name}, {date}",
          history: "Historique",
          noHistory: {
            event: "Rien n'a encore été décidé sur cet évènement.",
            calendar: "Rien n'a encore été décidé sur ce calendrier.",
            character: "Rien n'a encore été décidé sur ce personnage.",
            world: "Rien n'a encore été décidé sur ce monde.",
            account: "Rien n'a encore été décidé sur ce compte ni sur son contenu."
          },
          review: "Décision",
          otherDecision: "La page est à jour.",
          note: "Note au propriétaire",
          noteHint:
            "Obligatoire pour masquer. Le propriétaire la lit. {count} sur {max} caractères.",
          hide: {
            event: "Masquer l'évènement",
            calendar: "Masquer le calendrier",
            character: "Masquer le personnage",
            world: "Masquer le monde"
          },
          restore: {
            event: "Rétablir l'évènement",
            calendar: "Rétablir le calendrier",
            character: "Rétablir le personnage",
            world: "Rétablir le monde"
          },
          dismiss: "Classer les signalements",
          explain: {
            event:
              "Masquer clôt les signalements ouverts comme résolus. Classer les clôt et laisse l'évènement tel quel.",
            calendar:
              "Masquer clôt les signalements ouverts comme résolus. Classer les clôt et laisse le calendrier tel quel.",
            character:
              "Masquer clôt les signalements ouverts comme résolus. Classer les clôt et laisse le personnage tel quel.",
            world:
              "Masquer clôt les signalements ouverts comme résolus. Classer les clôt et laisse le monde tel quel."
          },
          hiddenSince:
            "Masqué depuis le {date}. Le rétablir le montre à nouveau à tous ceux qui pouvaient le voir.",
          noOpen: "Aucun signalement n'est ouvert.",
          bigger: "Plus grave qu'un évènement ?",
          reviewCalendar: "Examiner le calendrier {name}",
          done: {
            hide: "Masqué. Le propriétaire lit votre note.",
            restore: "Rétabli.",
            dismiss: "Signalements classés.",
            approve: "Approuvé et listé dans Explorer.",
            reject: "Non listé. Le propriétaire lit votre note."
          },
          errors: {
            title: "La décision n'a pas été enregistrée",
            note_required: "Écrivez une note. Le propriétaire la lit.",
            too_long: "La note doit faire 500 caractères au plus.",
            target_not_found: "Ce contenu n'existe plus.",
            unknown: "Une erreur est survenue. Réessayez dans un moment."
          }
        }
      },
      moderationNotice: {
        hidden: {
          world: "Ce monde est masqué par la modération",
          calendar: "Ce calendrier est masqué par la modération",
          character: "Ce personnage est masqué par la modération",
          event: "Masqué par la modération"
        },
        onlyYou: {
          world: "Vous seul pouvez le voir, ainsi que tout son contenu.",
          calendar: "Vous seul pouvez le voir.",
          character: "Vous seul pouvez le voir."
        },
        notListed: {
          title: "Non listé dans Explorer",
          text: "Son lien fonctionne toujours pour vos joueurs."
        },
        note: "La note du modérateur :",
        whatToDo: "Corrigez ce que demande la note, puis demandez une nouvelle vérification.",
        request: "Demander une nouvelle vérification",
        requestedOn: "Vérification demandée le {date}",
        waiting: "Un modérateur vous répondra ici.",
        linkHint: "Masqué par la modération. Vous seul pouvez ouvrir ce lien.",
        explore: {
          title: "Explorer",
          waiting:
            "En attente de vérification. Vos joueurs peuvent déjà l'ouvrir. Il apparaîtra dans Explorer une fois approuvé par un modérateur.",
          listed: "Listé dans Explorer.",
          listedSince: "Listé dans Explorer depuis le {date}.",
          notListed: "Ce calendrier n'est pas listé. Modifiez-le pour le lister."
        },
        errors: {
          title: "La vérification n'a pas été demandée",
          target_not_found: "Ce contenu n'existe plus.",
          review_already_requested:
            "Vous avez déjà demandé une nouvelle vérification. Rechargez la page pour la voir.",
          review_not_needed:
            "Un modérateur a déjà répondu. Rechargez la page pour voir sa réponse.",
          unknown: "Une erreur est survenue. Réessayez dans un moment."
        }
      },
      profile: {
        unnamed: "un auteur anonyme",
        unnamedTitle: "Auteur anonyme",
        by: "Par {author}",
        counts: "{list} et {last}.",
        empty: "Rien de public pour l'instant.",
        report: "Signaler ce compte",
        own: "Voici votre profil, tel que tout le monde le voit.",
        change: "Changer mon nom public",
        notFound: {
          title: "Profil introuvable",
          text: "Le lien est erroné, ou cette personne n'a rien de public.",
          link: "Aller à Explorer"
        }
      },
      report: {
        title: {
          event: "Signaler cet évènement",
          calendar: "Signaler ce calendrier",
          character: "Signaler ce personnage",
          world: "Signaler ce monde",
          account: "Signaler ce compte"
        },
        eventIn: "{name}, dans {calendar}",
        loading: "Chargement",
        reason: "Quel est le problème ?",
        which: "{group} : de quoi s'agit-il ?",
        groups: {
          respect: "Insultes, harcèlement ou menaces",
          hate: "Haine ou discrimination",
          content: "Contenu choquant, privé ou illégal",
          spam: "Spam ou publicité",
          other: "Autre chose"
        },
        reasons: {
          insults: "Insultes",
          harassment: "Harcèlement",
          threats: "Menaces",
          impersonation: "Usurpation d'identité",
          racism: "Racisme",
          antisemitism: "Antisémitisme",
          homophobia: "Homophobie",
          transphobia: "Transphobie",
          misogyny: "Misogynie",
          extremism: "Apologie du nazisme ou du terrorisme",
          hateful: "Autre discrimination",
          sexual: "Contenu sexuel",
          violent: "Contenu violent",
          personal_data: "Données personnelles",
          copyright: "L'œuvre de quelqu'un d'autre",
          illegal: "Contenu illégal",
          spam: "Spam",
          other: "Autre chose"
        },
        reasonsInline: {
          insults: "insultes",
          harassment: "harcèlement",
          threats: "menaces",
          impersonation: "usurpation d'identité",
          racism: "racisme",
          antisemitism: "antisémitisme",
          homophobia: "homophobie",
          transphobia: "transphobie",
          misogyny: "misogynie",
          extremism: "apologie du nazisme ou du terrorisme",
          hateful: "autre discrimination",
          sexual: "contenu sexuel",
          violent: "contenu violent",
          personal_data: "données personnelles",
          copyright: "l'œuvre de quelqu'un d'autre",
          illegal: "contenu illégal",
          spam: "spam",
          other: "une autre raison"
        },
        details: "Précisions, si vous le souhaitez",
        detailsHint: "Obligatoires si vous choisissez « Autre chose ».",
        issues: {
          reason_required: "Précisez de quoi il s'agit.",
          details_required: "Dites-nous ce qui ne va pas, et nous examinerons le contenu.",
          too_long: "Les précisions doivent faire 1000 caractères au plus."
        },
        anonymous:
          "La personne que vous signalez ne sait pas qui vous êtes. Les {rules} disent ce qui n'est pas permis.",
        rules: "règles du site",
        send: "Envoyer le signalement",
        sent: {
          title: "Signalement envoyé",
          text: "Merci. Un modérateur va l'examiner."
        },
        errors: {
          title: "Le signalement n'a pas été envoyé",
          report_target_not_found: "Ce contenu n'existe plus ou n'est plus public.",
          report_own_content: "Vous ne pouvez pas signaler votre propre contenu.",
          account: {
            report_target_not_found: "Ce compte n'existe plus ou n'est plus public.",
            report_own_content: "Vous ne pouvez pas vous signaler vous-même."
          },
          unknown: "Une erreur est survenue. Réessayez dans un moment."
        },
        already: {
          title: {
            event: "Vous avez déjà signalé cet évènement",
            calendar: "Vous avez déjà signalé ce calendrier",
            character: "Vous avez déjà signalé ce personnage",
            world: "Vous avez déjà signalé ce monde",
            account: "Vous avez déjà signalé ce compte"
          },
          when: "Vous l'avez signalé le {date}, pour {reason}.",
          text: "Un modérateur va l'examiner. Inutile de l'envoyer à nouveau."
        },
        signedOut: {
          title: "Connectez-vous pour signaler",
          text: "Seules les personnes connectées peuvent envoyer des signalements, pour que nous puissions arrêter celles qui en envoient trop. Vous pouvez aussi nous écrire à l'adresse des {notice}.",
          signIn: "Se connecter"
        },
        limit: {
          title: "Vous avez envoyé 10 signalements aujourd'hui",
          text: "Vous pourrez en envoyer d'autres demain. Si celui-ci ne peut pas attendre, écrivez-nous à l'adresse des {notice}."
        },
        legalNotice: "mentions légales",
        entry: {
          title: "Un problème ici ?",
          calendar: "Signaler le calendrier",
          world: "Signaler son monde",
          event: "Signaler l'évènement",
          character: "Signaler le personnage",
          short: "Signaler",
          author: "Signaler son auteur",
          authorTitle: "Auteur",
          authorText: "{calendar} est un calendrier créé par {author}."
        }
      },
      pages: {
        home: {
          h1: "Suivez le temps qui passe dans vos univers.",
          sample: "Nous sommes le {date}, et la lune est gibbeuse croissante sur la Côte Brisée.",
          sampleDate: "14 Brumelune 1452",
          tagline:
            "Créez un calendrier pour votre univers de jeu de rôle ou votre histoire. Ajoutez vos mois, vos ères, vos saisons et vos cycles lunaires, puis partagez-le avec vos joueurs ou vos lecteurs.",
          explore: "Parcourir les calendriers partagés",
          rulerCaption: "Exemple de chronologie d'un monde imaginaire",
          eras: {
            ash: "Âge de cendre, an 0",
            vel: "Fondation de Vel, 612",
            winter: "Le long hiver, 1103"
          },
          today: "Aujourd'hui, 1452"
        },
        explore: {
          menuLabel: "Explorer",
          title: "Explorer les mondes",
          intro: "Des calendriers que d'autres personnes partagent avec tout le monde.",
          empty:
            "Aucun calendrier n'est encore listé. Rendez l'un des vôtres public et listez-le dans Explorer pour le voir ici."
        },
        profile: {
          title: "Projets de {user}",
          metaTitle: "Projets"
        },
        about: {
          title: "À propos",
          metaTitle: "À propos",
          menuLabel: "À propos"
        },
        privacy: {
          title: "Politique de confidentialité",
          menuLabel: "Confidentialité"
        },
        rules: {
          title: "Règles",
          menuLabel: "Règles"
        }
      },
      footer: {
        line: "TTTools, des calendriers pour mondes imaginaires",
        nav: "Liens du pied de page"
      },
      breadcrumbs: {
        home: "Accueil",
        explore: "Explorer",
        profile: "Projets",
        world: "Monde",
        calendar: "Calendrier",
        events: "Évènements",
        orphans: "Orphelins",
        characters: "Personnages"
      }
    }
  }
}))
