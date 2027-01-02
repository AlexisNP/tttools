# DESIGN.md: Field almanac

This is the look of TTTools after the redesign. It comes from style tile 01, "Field almanac",
and its dark version, both edited by hand on the
[style tiles canvas](https://claude.ai/artifact/919szxm5AswZk9byUUbRPt). The brief and the
mood pictures are in `plans/ui-kit/`.

Nothing here is in the app yet. Every change reaches the app through the design kit first
(see [How a change lands](#how-a-change-lands)).

## The idea

TTTools is a working almanac for game masters and their tables. It should feel like a
surveyor's notebook kept on kraft paper: warm paper, brown-black ink, one green to act with,
and a red-letter mark for the present day.

The app has two registers, and they must not mix:

- **The front matter** (home, explore, world pages, empty states) may be expressive. It owns
  the paper grain, the sea-green ridge and its family of drawings, and the ruler of ages.
- **The tool** (the calendar, the sidebar, forms, dialogs) is plain paper with hairlines. No
  texture, no illustration. The events are the picture. One exception: the small previews of
  the landscape picker, in the world form.

Five rules decide most questions:

1. **Colour means something.** Sea-green is "do this". Terracotta is "now" or "you are
   here". Brick is "this destroys" or "this is wrong". Pigments are categories, and the arrows
   the GM coloured on a relationship map. No colour is used only to decorate.
2. **One memorable thing per page.** On the front page it is the ridge and the ruler, on Explore
   the constellations, on a world's page its header. On the calendar page there is none.
3. **Hierarchy comes from size and space,** not from weight, colour or boxes.
4. **Paper does not float.** Flat sheets with hairline edges. Only overlays (menus, popovers,
   dialogs) cast a shadow, because they really sit above the page.
5. **Words are plain.** Sentence case, active verbs, metadata written as a phrase
   ("Shared with 5 players"), never as a code.

## Colour

### Theme tokens

The names are the variables in `app/assets/theme.css`. Ratios are WCAG contrast against the
surface named in the last column.

| Token                      | Role                                              | Light                 | Dark                  | Contrast (light / dark)                |
| -------------------------- | ------------------------------------------------- | --------------------- | --------------------- | -------------------------------------- |
| `--background`             | Paper, the page                                   | `#F4EEE2`             | `#161B1E`             |                                        |
| `--card`, `--popover`      | Sheet: cards, calendar cells, overlays            | `#FBF7EF`             | `#1F262A`             |                                        |
| `--muted`, `--secondary`   | Kraft: sunk areas, hover fills, secondary buttons | `#E9E1D1`             | `#2A3236`             |                                        |
| `--foreground`             | Ink                                               | `#2B2620`             | `#EDE6D8`             | 13.0 / 14.0 on paper                   |
| `--muted-foreground`       | Faded ink: hints, labels, dates                   | `#6B6153`             | `#A9A397`             | 5.3 / 6.9 on paper, 4.7 / 5.2 on kraft |
| `--border`                 | Hairline: card edges, grid lines                  | `#D9CFBC`             | `#333C41`             | decoration only                        |
| `--input`                  | Field and control borders                         | `#8F836E`             | `#7A7468`             | 3.2 / 3.7 on paper (3:1 needed)        |
| `--primary`                | Sea-green: the main action                        | `#2F5D57`             | `#8FBDB3`             |                                        |
| `--primary-foreground`     | Text on sea-green                                 | `#F7F2E8`             | `#161B1E`             | 6.7 / 8.4                              |
| `--primary-strong`         | Sea-green text and links                          | `#2F5D57`             | `#8FBDB3`             | 6.4 / 7.4 on paper / sheet             |
| `--accent`, `--ring`       | Terracotta: today, focus ring, "you are here"     | `#A4532F`             | `#E0936B`             | 4.7 / 7.1 on paper                     |
| `--accent-strong`          | Terracotta text                                   | `#A4532F`             | `#E0936B`             | 4.7 / 7.1 on paper                     |
| `--destructive`            | Brick: delete, errors                             | `#9B2C22`             | `#F08A7A`             | 6.5 / 7.1 on paper                     |
| `--destructive-foreground` | Text on brick                                     | `#FBF7EF`             | `#161B1E`             | 7.1 / 7.1                              |
| `--destructive-muted`      | Brick tint: error callouts, brick text on it      | `#F3D9D3`             | `#4A2621`             | 5.6 / 5.4 with brick text              |
| `--success` (new pair)     | Done, saved                                       | `#D3E3DE` / `#1F5650` | `#1F3E3A` / `#C8E6DE` | tint / ink                             |
| `--warning` (new pair)     | Will be kept as orphans, unsaved                  | `#F1E1BF` / `#7A5312` | `#463718` / `#F3DFAE` | tint / ink                             |

Rules:

- **Faded ink never sits on a hover fill** darker than kraft: it drops under 4.5:1.
- **Terracotta is never a button, a link or a heading.** Its jobs are the "today" mark, the
  focus ring and the marker of the current item. Old almanacs print feast days in red ink;
  this is that red, and it means "now".
- **Brick and terracotta are close in hue.** Brick always comes with words or an icon (an
  error message, a trash icon). Terracotta is a mark or a ring, never text alone.
- `--popover-border` becomes `#CBBFA8` (light) and `#4A5258` (dark).
- The amber, mint and blue-grey hues of today's theme all go away.

### Event pigments

Event categories use a pale tint with ink of the same hue. The tile showed 8 of them. These
are the 20, worked out the same way in OKLCH:

- light tint at L 0.905, C 0.04;
- light ink at L 0.40, C 0.095;
- dark tint at L 0.33, C 0.045;
- dark ink at L 0.90, C 0.05.

Every pair is above 6.5:1. These are starting values, to be checked side by side in the kit.

| Colour  | Light tint | Light ink | Ratio | Dark tint | Dark ink  | Ratio |
| ------- | ---------- | --------- | ----- | --------- | --------- | ----- |
| red     | `#F9D6D2`  | `#72302D` | 7.2   | `#4A2C2A` | `#FED2CD` | 9.1   |
| orange  | `#F7D8CA`  | `#703513` | 7.1   | `#492E21` | `#FBD5C2` | 9.1   |
| amber   | `#F1DCC3`  | `#663D00` | 7.1   | `#44311A` | `#F3D9BA` | 9.1   |
| yellow  | `#E8E0C2`  | `#584600` | 6.9   | `#3D3519` | `#E8DEB9` | 9.0   |
| lime    | `#D9E5C8`  | `#3C5009` | 6.8   | `#30391F` | `#D6E4C1` | 9.1   |
| green   | `#CFE7D1`  | `#1B5528` | 6.7   | `#253C28` | `#C9E8CC` | 9.1   |
| emerald | `#C9E9D8`  | `#005738` | 6.7   | `#1E3D2F` | `#C1E9D5` | 9.0   |
| teal    | `#C3E9E3`  | `#00574E` | 6.5   | `#153D38` | `#BAE9E2` | 9.0   |
| cyan    | `#C2E8EE`  | `#005464` | 6.6   | `#143C42` | `#B9E8F0` | 9.0   |
| sky     | `#C7E5F7`  | `#004E73` | 6.8   | `#1C3949` | `#BFE4FB` | 9.1   |
| blue    | `#D1E0FB`  | `#2A467A` | 7.0   | `#29354D` | `#CCDFFF` | 9.1   |
| indigo  | `#DADDFB`  | `#3F4079` | 7.1   | `#31334C` | `#D7DBFF` | 9.1   |
| violet  | `#E1DBF8`  | `#4C3B75` | 7.2   | `#37314A` | `#E0D8FD` | 9.1   |
| purple  | `#E8D9F4`  | `#57376D` | 7.2   | `#3C2F47` | `#E8D5F7` | 9.0   |
| fuchsia | `#F0D7ED`  | `#633360` | 7.2   | `#432D40` | `#F2D3EE` | 9.1   |
| pink    | `#F7D5E1`  | `#6E2F4A` | 7.2   | `#482C36` | `#FAD1E0` | 9.0   |
| rose    | `#F9D5D8`  | `#712F3A` | 7.2   | `#4A2C2F` | `#FDD1D5` | 9.0   |
| black   | `#D5D0CC`  | `#322C28` | 9.0   | `#4C4742` | `#EFEAE6` | 7.7   |
| white   | `#FFFDF8`  | `#2B2620` | 14.7  | `#E1DED7` | `#161B1E` | 12.9  |
| none    | `#DFDEDB`  | `#504D47` | 6.3   | `#2F2D2A` | `#D4D0CB` | 8.9   |

Rules:

- A tint barely differs from the sheet (about 1.2:1), so the hue alone tells categories apart.
  The "white" tile needs a 1px `--input` border to show at all.
- **Faded ink on a coloured card** is its own ink mixed into its tint, 84% at rest and 90% on
  hover: the sheet's faded ink drops under 4.5:1 there.
- **White cards at night** are light sheets on a dark page: the text, links and buttons on them
  take the light theme's values (the second selector of `:root` in `theme.css`).
- **Hover** darkens the tint one step toward the ink: it never lightens it, and it keeps the
  ink. Today's hover mixes in the background and drops sky to 2.7:1.
- **Private events** keep today's dashed border, drawn in the ink colour on the sheet.
- **Arrows on relationship maps** take the ink of the colour the GM picked, and the name on the
  arrow becomes a tile with that tint and ink. A coloured arrow is 2px wide, and one without a
  colour is 1.5px wide in the page's ink.
- **Neighbour hues** are close: green and emerald, sky and blue, violet and purple, pink and
  rose. The kit's swatch row shows if a pair needs pulling apart.

## Type

| Role                      | Face                | Size / line height   | Notes                                       |
| ------------------------- | ------------------- | -------------------- | ------------------------------------------- |
| Display (front page only) | Bacasime Antique    | 62 / 1.02            | letter-spacing −0.02em                      |
| Page title                | Bacasime Antique    | 48 / 1.05            |                                             |
| Section title, month name | Bacasime Antique    | 24–28 / 1.15         |                                             |
| Card title                | Bacasime Antique    | 21–22 / 1.2          |                                             |
| Body                      | Zen Kaku Gothic New | 15 / 1.6             | forms, details, sidebar                     |
| Small                     | same sans           | 13 / 1.5             | captions, help text, the calendar's toolbar |
| Label, event tile         | same sans           | 12 / 1.4, weight 500 |                                             |

Rules:

- **Bacasime Antique has one weight.** Set `font-synthesis: none` so the browser never fakes
  a bold. The tiles asked for 300 and 600 and got fake weights; hierarchy comes from size.
- **The serif starts at 21 px.** Below that, use the sans.
- **Numbers that line up need a fixed width:** day numbers, years, durations and date maths.
  Zen Kaku Gothic New's Latin subset has no tabular figures (`tabular-nums` changes nothing:
  "1111" is 24px wide and "0000" 32px at 15px), so align such numbers with a fixed-width box
  or right alignment instead.
- **No all-caps, no tracked-out labels and no monospace.** The tiles' IBM Plex Mono capitals
  ("SHARED WITH 5 PLAYERS") become sans 12 px in faded ink, sentence case: "Shared with 5
  players". This is a change from the tile, to be validated in the kit.
- **Body lines stay under about 75 characters** (`max-width: 38rem` for 15 px text).
- **Bold inside a sentence** marks the one fact the reader needs, as on the front page: "It is
  the **14th of Brumelune, 1452**". Never one word of a headline in another colour or style.

### The fonts

- **Zen Kaku Gothic New** replaces the tile's Kozuka Gothic, an Adobe font that cannot be
  self-hosted. It is a Japanese gothic of the same family feel, on Google Fonts under the SIL
  Open Font License. The app uses weights 400, 500 and 700. Its stack is
  `"Zen Kaku Gothic New", system-ui, sans-serif`.
- **Bacasime Antique** has one weight, 400, also under the SIL Open Font License. Its stack is
  `"Bacasime Antique", Georgia, serif`.
- Both are self-hosted as woff2 in `public/fonts/`, only the `latin` and `latin-ext` subsets,
  with their licence files next to them. Nothing loads from Google at run time.
- The sizes above were set with Kozuka. Zen's Latin letters may read smaller: the kit's type
  specimen settles the final body size (15 or 16).

## Shape, space and edges

- **Radius by hierarchy, not one radius everywhere:**
  - 4px for controls (buttons, fields, toggles, event tiles);
  - 10px for sheets (cards, panels, dialogs);
  - 14px for front-page bands;
  - day numbers marked "today" are a circle.
- **Spacing on a 4px grid:**
  - 8 between a label and its field;
  - 16 between fields;
  - 24 inside a sheet and between sheets;
  - 32 between page sections;
  - page margins 56px on desktop, 16px on phones.
- **Edges are hairlines** (`--border`, 1px). The calendar grid draws its lines as a 1px gap
  over a `#E3DACA` / `#333C41` ground.
- **Elevation is for overlays only:** popovers, menus, dialogs and toasts get one warm shadow,
  `0 8px 24px -12px rgb(60 48 36 / 0.35)` in light and `rgb(0 0 0 / 0.6)` in dark. Cards
  never have shadows.
- **Dialogs and sheets dim the page** with one scrim (`--scrim`): ink at 40% in light, black at
  60% in dark.

## Texture and motifs

These belong to the front matter only. None of them goes in the calendar grid, the sidebar,
forms or dialogs, except the grain of callouts and the landscape picker (below).

**Grain:**

- A fine, still speckle: warm brown specks on light paper, cream specks on dark.
- It is a texture, not a pattern: about ±8/255 of brightness, like the kraft photo.
- Where it goes: the page ground, the front-page bands, and the grained cards (world,
  calendar and template cards on the home and explore pages).
- Callouts (`WarningNote`, both tones) and the moderators' card of reported content carry it
  wherever they sit, dialogs and forms included.
- Never under a field, an event tile or the calendar.
- It is drawn once as a small noise tile, not as an SVG filter per element.
- A tweak in the kit's theme editor sets its strength.

**The ridge:**

- Three layered sea-green mountain bands, fading into the paper at their foot.
- Light fills: `#DCE3DC`, `#B9CBC4`, `#7E9F98`. Dark fills: `#26302F`, `#34494A`,
  `#4F7570`.
- Used on:
  - the front-page hero;
  - the foot of empty states ("No events this month"), 72px high.
- It is the brand's one picture, and the drawings below are its family: the same colours, the
  same flat shapes. Use them as they are: no landscape outside this family, no stock art.

**The ridge's family** (`app/components/global/scene/`):

- Two more colours, for all of them: `--ridge-lit` (moon, tents, windows), `#FBF7EF` in light and
  `#8FBDB3` in dark; `--ridge-shade` (the shaded side of pines), `#2F5D57` and `#26302F`.
- **Card landscapes** (`SceneFoot`): pines, moon, standing stones, tide, dunes, camp, town. The GM
  picks one per world; the pines are the default.
  - They sit at the foot of world cards, and of the calendar cards of Explore. Not on the calendar
    cards of a world's page or a profile, where they would all be the same.
  - They keep their proportions. On a card wider than 512px they stay on the right and fade out on
    their left.
  - On a coloured card they take its colour: `multiply` in light and on white cards, `screen` on
    the others in dark.
- **Page headers** (`SceneBand`): the constellations on Explore, the world's landscape drawn wide on the
  page of a world without a banner. The band grows with its text, which never sits on the drawing.
- **Dividers** (`SceneDivider`): the line that climbs into the range on top of page footers, the
  phases of the moon between two worlds of a profile.
- **Icon pattern** (`ScenePattern`): the app's icons on kraft, behind the error page and what was
  not found. Text only sits on a plain sheet over it.
- **Link previews** (`public/images/previews/`): the wide landscapes, closer, for the picture apps show
  under a shared link. Always light. They are saved from the kit with `pnpm previews:build`.
- All are decorative, and hidden from screen readers.

**The ruler of ages:**

- A 1px ink line with 24 ticks, a longer tick every 6.
- Era names sit under it in sans 12px faded ink, with the year written as words around a
  number ("Founding of Vel, 612").
- "Today, 1452" is in terracotta, with a small square marker.
- It sits on the front page, over the foot of the ridge. It is the natural base for a future
  timeline view.

**The mark:**

- A circle holding a crescent, drawn in ink, next to "TTTools" in Bacasime Antique 20px.

## Components and states

The current file is `app/lib/interactive.ts`. These replace its colour roles: green hovers and
the amber ring become the ones below. Each state must also be readable without colour.

| Element                        | Rest                                              | Hover                                       | Pressed                 | Focus (keyboard)                | Disabled              |
| ------------------------------ | ------------------------------------------------- | ------------------------------------------- | ----------------------- | ------------------------------- | --------------------- |
| Primary button                 | sea-green fill, cream text                        | darker sea-green `#244A45`                  | `#1C3B37` and 1px lower | 2px terracotta ring, 2px offset | 50% opacity           |
| Outline button                 | ink 1px border, transparent                       | kraft fill                                  | darker kraft `#DED4C0`  | ring                            | 50% opacity           |
| Text button / link             | sea-green, underlined, offset 4px                 | ink colour                                  | —                       | ring                            | 50% opacity           |
| Character link in a text       | the text's colour, underlined, portrait first     | 2px underline                               | —                       | ring                            | —                     |
| Portrait that opens a menu     | hairline border                                   | 2px ink border, also while the menu is open | —                       | ring                            | —                     |
| Destructive                    | brick 1px border, brick text                      | brick fill, sheet text                      | darker brick            | ring                            | 50% opacity           |
| Field                          | `--input` border, `#FFFDF8` fill                  | border to ink                               | —                       | ring outside the border         | kraft fill, faded ink |
| Invalid field                  | 2px brick border, message below starting "Error:" | same                                        | —                       | ring                            | —                     |
| Toggle group / tabs            | ink-bordered strip                                | kraft fill                                  | —                       | ring                            | —                     |
| Selected (on, active, checked) | ink fill, cream text                              | ink stays                                   | —                       | ring                            | —                     |
| Menu item                      | transparent                                       | kraft fill (Reka's highlighted state)       | —                       | same as hover                   | 50% opacity           |
| Destructive menu item          | brick text                                        | brick fill, sheet text                      | —                       | same                            | 50% opacity           |
| Event tile                     | pigment tint, pigment ink                         | tint one step darker, underlined title      | —                       | ring                            | —                     |
| Day cell                       | sheet                                             | kraft fill on the "add" overlay             | —                       | ring inside the cell            | —                     |

Notes:

- **The selected state is ink, not green.** Green means "act". A chosen tab is a fact, so it
  is printed in ink, like the Month / Year / Timeline strip on the tile.
- **The announcement strip** at the top of every page is filled with sea-green, so that nobody
  misses it. It is the one place where green is not an action.
- **The "today" day number** is a terracotta circle with white text (light) or night text
  (dark), and carries `aria-current="date"`.
- **A list's "add" button sits on the right of its title,** never among the cards. It is an outline
  button, since a page can have several. An empty list has it in its sheet, under the sentence.
- **The pressed state is new.** The kit lists "Nothing looks pressed" as an incoherence; this
  settles it.
- **Error messages start with "Error:"** in text, so they don't rely on colour (RGAA 3.1 and
  WCAG 1.4.1).

## Motion

- **No entrance animations,** no hover lifts and no parallax.
- **Motion answers an action:** an overlay fades and scales from 98% in 120ms, and a toast
  slides 8px. All of it stops under `prefers-reduced-motion`.
- **One moment on the front page,** if any: the "Today" mark on the ruler can slide to its
  place once on load. Leave it out if the page already speaks without it.

## Writing

- Sentence case everywhere, buttons included.
- A button says what happens: "Save the calendar", "Create a calendar". The toast uses the same
  verb: "Calendar saved".
- No arrows appended to buttons or links. An arrow icon only marks a link that leaves the site.
- Metadata is a phrase: "Updated 2 days ago", not "UPDATED · 2D".
- Empty states say what to do next: "No events this month. Double-click a day to add one."

## What we leave out

The redesign must not read as a generated template. These are the traps closest to this
style, and the rule that avoids each:

| Trap                                                | Rule here                                                                                                                                        |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cream + serif + terracotta as a generic "warm" look | Terracotta has one meaning (now), and is never a button or a fill behind text. The serif is Bacasime Antique, not a high-contrast display serif. |
| Monospace capitals as data labels                   | Sans, sentence case, faded ink.                                                                                                                  |
| "A · B · C" meta strings and `[ BRACKETED ]` notes  | Phrases with commas. The tile already dropped them.                                                                                              |
| An eyebrow label above every heading                | A heading stands alone. A label only when it says something the heading doesn't.                                                                 |
| Identical rounded cards with the same grey shadow   | Flat sheets with hairlines, radius by hierarchy, shadows only on overlays.                                                                       |
| One accented word in a headline                     | No.                                                                                                                                              |
| Gradient washes, glass panels                       | None. The only "images" are the ridge and its family.                                                                                            |
| Numbered markers (01, 02, 03)                       | Only for real sequences, such as the steps of the calendar creation form.                                                                        |
| Fade-up on every section                            | No entrance motion.                                                                                                                              |

## How a change lands

1. **Kit first.** Every change to a token, component or motif is made where the design kit
   shows it (`/kit` in `pnpm dev`):
   - token values go into `app/assets/theme.css`, and are tried in the kit's theme editor
     before that;
   - a new piece (the ridge, the ruler, the grain, the pigments) gets its own specimen in
     `app/kit/sections/` before any page uses it.
2. **Validate, then roll out.** Each step takes `KIT_SCREENSHOTS=<group>-after` screenshots to
   compare with `.kit-screenshots/before/`. The user checks them in the kit. Pages are touched
   only after that.
3. **Order** (plan `plans/005-almanac-restyle.md`):
   1. tokens and fonts;
   2. actions;
   3. fields;
   4. overlays;
   5. the ridge, the ruler, the grain and the mark, in the kit only;
   6. navigation and app chrome;
   7. event pigments, tiles and the calendar grid;
   8. cards;
   9. the front page and the explore page;
   10. and 11. merging the ad-hoc patterns listed in `app/kit/incoherences.ts`.
4. **The kit's known issues go down, never up.** A restyle step that fixes a `known-issue`
   removes its marker and its `INCOHERENCES` entry.

## Settled in the kit

Both were open when this file was written; the restyle (plan 005) settled them in the kit.

- **Monospace labels: dropped.** Data labels are sans, in sentence case and faded ink (see
  Type). Monospace is left only where the text is a code: the hex value in the colour picker.
- **Pigments: kept as the 20 pairs above.** The kit shows every pigment as a plain and a
  private tile in both modes, with its contrast ratio, and its end-to-end test fails if one
  drops under 4.5:1. At night the white pigment's private tiles take its tint as their ink
  (`--private-color`), since its ink is the sheet's own colour.
