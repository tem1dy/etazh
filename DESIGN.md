---
name: HIVE DORM
description: A restrained university workspace for accountable residence operations.
colors:
  warm-white: "#f5f5f2"
  ink: "#252a25"
  muted: "#62695f"
  secondary-ink: "#5c6852"
  border: "#e1e2db"
  gold: "#c6a45e"
  green: "#247858"
  red: "#b93838"
  surface: "#ffffff"
  quiet-surface: "#f8f9f4"
  warning-ink: "#77602b"
  sidebar-muted: "#b4beaa"
  focus: "#8e7136"
  points-surface: "#303b2e"
typography:
  display:
    fontFamily: '"Golos Text Variable", "Segoe UI", sans-serif'
    fontSize: "3.5rem"
    fontWeight: 450
    lineHeight: 1.1
    letterSpacing: "-0.05em"
  headline:
    fontFamily: '"Golos Text Variable", "Segoe UI", sans-serif'
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.035em"
  title:
    fontFamily: '"Golos Text Variable", "Segoe UI", sans-serif'
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.02em"
  subheading:
    fontFamily: '"Golos Text Variable", "Segoe UI", sans-serif'
    fontSize: "1rem"
    fontWeight: 550
    lineHeight: 1.45
  body:
    fontFamily: '"Golos Text Variable", "Segoe UI", sans-serif'
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.65
  compact-body:
    fontFamily: '"Golos Text Variable", "Segoe UI", sans-serif'
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: '"Golos Text Variable", "Segoe UI", sans-serif'
    fontSize: "0.8125rem"
    fontWeight: 500
rounded:
  control: "7px"
  navigation: "6px"
  inset: "8px"
  feedback: "9px"
  surface: "12px"
spacing:
  tight: "4px"
  control: "8px"
  compact: "12px"
  regular: "16px"
  inset: "20px"
  section: "24px"
  wide: "28px"
  workspace: "40px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "#50594c"
    rounded: "{rounded.control}"
    padding: "8px 10px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "11px 12px"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.surface}"
  navigation-item:
    textColor: "#bac2b2"
    rounded: "{rounded.navigation}"
    padding: "11px 13px"
  navigation-item-active:
    backgroundColor: "#454738"
    textColor: "#f2dfb6"
    rounded: "{rounded.navigation}"
    padding: "11px 13px"
  status:
    textColor: "{colors.secondary-ink}"
  segmented-control:
    backgroundColor: "#e9ece2"
    rounded: "{rounded.control}"
    padding: "4px"
  points-feature:
    backgroundColor: "{colors.points-surface}"
    textColor: "#eff1e6"
    rounded: "{rounded.surface}"
    padding: "25px 24px 0"
---

# Design System: HIVE DORM

## Overview

**Creative North Star: "The Residence Operations Ledger"**

HIVE DORM is a calm, compact university workspace. Its warm paper canvas, charcoal navigation and restrained gold detail organize shared facilities, responsibilities and accountable decisions. The visual identity is pinned by the user's palette, Russian interface and locally bundled Golos Text.

The shipped system is code-led: ruled rows, tabular figures, outlined white surfaces and simple facility diagrams carry the information. Illustrations and decorative stock photography are absent. Desktop density supports staff work; the same components wrap and stack for residents using phones. Feedback follows an action or a changing queue rather than creating page-load spectacle.

**Key Characteristics:**
- Warm white canvas with a stable charcoal navigation rail.
- Gold reserved for identity, selection and responsibility points.
- Full thin borders, softly squared controls and compact ruled rows.
- Cyrillic typography and tabular numerical information.
- Explicit state labels and visible keyboard focus.

## Colors

Warm neutrals carry the interface; muted gold identifies the product, while green, red and brown communicate operational meaning.

### Primary
- **Muted University Gold** (`gold`): wordmark bars, notification counts, selected navigation details and PTS emphasis. It is an accent, not the default text color on white.

### Secondary
- **Verified Green** (`green`): positive point values and semantic success treatment, accompanied by words or signed values.
- **Review Brown** (`warning-ink`): waiting, review and occupied states.
- **Accountability Red** (`red`): overdue, rejected and negative point values.

### Neutral
- **Warm Paper** (`warm-white`): workspace canvas.
- **Charcoal** (`ink`): body text, primary buttons and desktop navigation background.
- **Muted Ink** (`muted`) and **Olive Secondary Ink** (`secondary-ink`): supporting copy on light surfaces. The final CSS intentionally darkens this text for legibility.
- **Paper White** (`surface`) and **Quiet Paper** (`quiet-surface`): panels and subdued table or floor rows.
- **Ruled Border** (`border`): panel edges, column separators and structural divisions.
- **Sidebar Sage** (`sidebar-muted`): subordinate navigation text on charcoal, using the final scoped override.
- **Focus Ochre** (`focus`): keyboard outline.
- **Deep Points Green** (`points-surface`): the large PTS summary surface.

### Named Rules

**The Labeled State Rule.** Color is paired with an explicit status label, signed value or icon and text; a dot alone does not explain an operational state.

**The Gold Accent Rule.** Keep gold for identity, selection and PTS emphasis; preserve charcoal as the primary action background.

## Typography

**Display Font:** Golos Text Variable, with Segoe UI and sans-serif fallbacks.
**Body Font:** The same locally bundled family, loaded through `@fontsource-variable/golos-text`.

**Character:** A single Cyrillic-capable sans family provides compact headings, clear forms and calm operational copy. Variable weights distinguish hierarchy without introducing a separate display face.

### Hierarchy
- **Display:** the prominent PTS numeral, using the frontmatter display role. This is a metric treatment, not a general page-title size; it becomes smaller on phones.
- **Headline:** page headings use the headline role; the narrow mobile heading is 1.625rem with a 1.25 line-height.
- **Title:** section headings use the title role. Dialog headings use a modest 1.25rem variant.
- **Subheading:** local headings use the subheading role, with compact row headings commonly 0.9375rem.
- **Body:** use the body role for normal prose; compact operational descriptions use the compact-body role. Explanatory fairness copy has an observed maximum width of 75ch.
- **Label:** short field and information labels use the label role. The implementation also contains 0.75rem metadata, table headings and status labels; that is an observed dense treatment, not a recommended body-text size.

### Named Rules

**The Numeric Alignment Rule.** Use tabular numerals for times, counts, balances, statistics and tables so updates preserve alignment.

## Layout

A fixed 232px desktop sidebar anchors a workspace with a matching left offset. The shallow top bar is 78px tall. Main content is centered inside a 1536px maximum-width box with 40px horizontal padding in the default desktop layout. Large screens use 48px; narrower desktop layouts reduce it to 28px and then 24px.

The normal dashboard pairs flexible task content with a 294px support column and 24px gaps. Its support column changes to 328px on very wide screens and 260px on narrower desktops. At 1050px the main dashboard becomes one column; support modules can share a row. Summary strips use three or four equal columns and thin internal rules. Facility cards use two columns when space permits.

At 800px the sidebar becomes a 248px drawer and the workspace loses its left offset. The mobile top bar is 66px tall; main horizontal padding becomes 22px, then 16px at 620px. At 620px summary strips become two columns and task, facility and analytics grids stack. Wide tables and the hourly heatmap retain local horizontal scrolling instead of forcing the entire page wider.

Spacing is a practical rhythm rather than a rigid mathematical scale: 8px control gaps, 12–16px compact groups, 20–24px panel insets and section gaps, then larger workspace margins. Rows use full-width rules and generous vertical hit areas rather than card nesting for every record.

## Elevation & Depth

Most surfaces are flat: a white fill, thin complete border and the paper canvas establish depth. Shadows are reserved for a selected segmented option, modal dialogs and transient feedback. There are no hard offset shadows or decorative glows.

### Shadow Vocabulary
- **Selected option** (`0 1px 3px #353f2710`): subtle separation inside a segmented control.
- **Modal** (`0 16px 80px #1e291d30`): a dialog above a dimmed backdrop.
- **Feedback** (`0 8px 30px #1b271b20`): a toast above the workspace.

### Named Rules

**The Ruled Surface Rule.** Use tonal separation and a complete thin border for ordinary panels; reserve elevation for selection and temporary overlays.

## Shapes

Panels and dialogs use the surface radius; buttons and fields share the control radius. Navigation is slightly squarer, inset facility cards gently rounded, and feedback uses its own intermediate radius. Borders are predominantly 1px and continuous. Status dots and avatars are circular; compact counts and facility windows use smaller corners.

The wordmark's H is drawn with three gold CSS bars. Facility and floor diagrams derive their geometry from real zone records. Browser screenshots in `docs/screenshots` are evidence files, not shipping illustration assets.

## Components

### Buttons

Quiet, firm actions with a consistent rectangular silhouette.
- **Shape:** shared control radius; the normal button has a 42px minimum height, 0.875rem text, weight 500 and 8px icon gap.
- **Primary:** charcoal with white text, using the frontmatter padding; hover changes to a lighter charcoal.
- **Secondary:** white with charcoal text and a thin olive-gray border; hover adds a pale paper tint.
- **Ghost:** transparent with subdued ink and tighter padding; hover adds a pale fill.
- **Focus / active / disabled:** a visible 2px ochre outline with 4px offset, a 1px downward active movement, and reduced opacity with an unavailable cursor. Controls inherit the 160ms color and background feedback.

### Status labels

Small operational text with a five-pixel dot. Available and unknown states use readable muted ink; overdue and rejected use red; waiting, review and occupied use brown. Color does not replace the label. Status labels are not pill-shaped action buttons.

### Cards / Containers

White panels with complete thin borders, the surface radius and no resting shadow. Common headings use 24px horizontal insets, with 21px top and 18px bottom padding. Ruled record lists continue within the same panel rather than introducing a new card for each row.

### Inputs / Fields

White fields use a thin olive-gray border, shared control radius, 44px minimum height and the frontmatter padding. Hover darkens the border; keyboard focus uses the shared ochre outline. Dialog fields use 0.875rem text. Labels sit above the field and help text below it; errors appear in a visible alert. Disabled controls receive a muted paper fill. Textareas resize vertically with a 96px minimum height.

### Navigation

The charcoal rail uses compact 0.875rem links, line icons, a 44px minimum row height and a shared navigation radius. Hover adds a darker tonal surface; the active route gains a muted olive background with pale gold text and icon accents. Gold unread counts remain distinct. On mobile the closed drawer is inert; the open drawer traps focus, supports Escape, dims the page and returns focus to the menu control.

### Segmented controls

A pale olive track surrounds slightly squarer transparent options. The selected option becomes white with a minimal selected-option shadow and darker text. Short text labels remain legible; selection does not rely on the shadow alone.

### PTS summary

A deep green surface contrasts with paper panels. A large tabular points numeral, restrained gold details, explanatory copy and ruled links give balances enough emphasis without changing the general typography or introducing decorative imagery.

### Motion and feedback

CSS hover and input transitions take 160ms; the mobile drawer moves over 200ms with ease. Queue rows use Motion position continuity, and toasts enter and leave through opacity and a short vertical offset. The application uses `MotionConfig reducedMotion="user"`; the CSS reduced-motion query also shortens animations and transitions to 0.01ms. There is no page-load choreography.

## Do's and Don'ts

### Do:
- **Do** retain the pinned warm paper, charcoal and muted gold identity.
- **Do** use the locally bundled Golos Text family for Cyrillic copy and tabular figures for numerical information.
- **Do** pair semantic colors with explicit labels and preserve visible keyboard focus.
- **Do** use full thin panel borders and ruled rows to organize dense operational information.
- **Do** stack task layouts and confine wide-data scrolling to the relevant table or heatmap.
- **Do** respect reduced-motion preferences and keep feedback attached to an action or changing state.

### Don't:
- **Don't** use gold as the default small text color on white or as the background for every primary action.
- **Don't** replace operational data with decorative photography, gradients or marketing hero compositions.
- **Don't** propagate tiny metadata styling into normal body copy.
- **Don't** give every ordinary panel an overlay shadow.
- **Don't** communicate availability, verification or failure through color alone.
