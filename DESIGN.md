---
name: Этаж
description: A restrained university workspace for shared spaces and accountable responsibilities.
colors:
  warm-white: "#f5f5f2"
  ink: "#252a25"
  muted: "#62695f"
  secondary-ink: "#5c6852"
  surface: "#ffffff"
  border: "#e1e2db"
  row-rule: "#e8ebe2"
  gold: "#c6a45e"
  green: "#247858"
  red: "#b93838"
  warning-ink: "#77602b"
  focus: "#8e7136"
  sidebar-text: "#c5ccbe"
  sidebar-muted: "#b4beaa"
  nav-selected: "#454738"
  nav-selected-text: "#f2dfb6"
  filter-track: "#e8ebe2"
typography:
  display:
    fontFamily: '"Golos Text Variable", "Segoe UI", sans-serif'
    fontSize: "3.5rem"
    fontWeight: 450
    lineHeight: 1.12
    letterSpacing: "-0.04em"
  headline:
    fontFamily: '"Golos Text Variable", "Segoe UI", sans-serif'
    fontSize: "1.875rem"
    fontWeight: 550
    lineHeight: 1.2
    letterSpacing: "-0.03em"
  title:
    fontFamily: '"Golos Text Variable", "Segoe UI", sans-serif'
    fontSize: "1.0625rem"
    fontWeight: 550
    lineHeight: 1.4
    letterSpacing: "-0.02em"
  subheading:
    fontFamily: '"Golos Text Variable", "Segoe UI", sans-serif'
    fontSize: "1rem"
    fontWeight: 500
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
  button:
    fontFamily: '"Golos Text Variable", "Segoe UI", sans-serif'
    fontSize: "0.875rem"
    fontWeight: 450
    lineHeight: 1.4
rounded:
  selected: "5px"
  control: "6px"
  field: "7px"
  inset: "8px"
  compact-surface: "9px"
  surface: "10px"
  overlay: "12px"
spacing:
  tight: "4px"
  control: "8px"
  compact: "12px"
  regular: "16px"
  inset: "20px"
  section: "24px"
  panel: "25px"
  wide: "28px"
  workspace: "40px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "#50594c"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "11px 12px"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.surface}"
  navigation-item:
    textColor: "{colors.sidebar-text}"
    rounded: "{rounded.control}"
    padding: "11px 14px"
  navigation-item-active:
    backgroundColor: "{colors.nav-selected}"
    textColor: "{colors.nav-selected-text}"
    rounded: "{rounded.control}"
    padding: "11px 14px"
  status:
    textColor: "{colors.secondary-ink}"
  segmented-control:
    backgroundColor: "{colors.filter-track}"
    rounded: "{rounded.field}"
    padding: "4px"
---

# Design System: Этаж

## Overview

**Creative North Star: "The Residence Operations Ledger"**

Этаж is a calm university workspace with an architectural staircase mark. Warm paper, charcoal and muted gold retain the established identity; the locally bundled Golos Text gives Russian copy one consistent voice. The interface uses open rows, restrained headings and visible operational states.

White surfaces group related tasks without enclosing every record in a card. Rules, aligned numbers and short disclosures keep the workspace legible at staff density and on residents' phones. Native interface examples carry the public introduction; no raster imagery is needed. Motion explains selection, disclosure and changing information, with a restrained entrance on the public page.

**Key Characteristics:**

- Warm paper canvas and stable charcoal navigation.
- Muted gold staircase identity and restrained selection accents.
- Borderless white task groups, ruled records and softly squared controls.
- One local Cyrillic family with tabular operational figures.
- Explicit status labels, progressive disclosure and visible keyboard focus.

## Colors

Warm neutrals carry most content; gold identifies the product, while semantic green, brown and red explain operational states. Frontmatter values are normative; names below describe their use.

### Primary

- **Muted University Gold** (`gold`): staircase mark, navigation counts and selected details. Primary actions remain charcoal.

### Secondary

- **Verified Green** (`green`): success and positive point values, accompanied by labels or signed values.
- **Review Brown** (`warning-ink`): waiting, review, occupied states and contextual notices.
- **Accountability Red** (`red`): overdue, rejected and negative values.

### Neutral

- **Warm Paper** (`warm-white`): workspace and public-page canvas.
- **Charcoal** (`ink`): primary text, primary buttons and desktop navigation.
- **Muted Ink** (`muted`) and **Olive Secondary Ink** (`secondary-ink`): supporting copy on light surfaces.
- **Paper White** (`surface`): task groups, fields and selected filter options.
- **Structural Rule** (`border`) and **Row Rule** (`row-rule`): column separators and internal record divisions; not a complete border on every panel.
- **Sidebar Sage** (`sidebar-text`, `sidebar-muted`): navigation text and subordinate account information on charcoal.
- **Selected Olive** (`nav-selected`) and **Selected Cream** (`nav-selected-text`): active navigation plane and label.
- **Filter Track** (`filter-track`): quiet backing beneath segmented choices.
- **Focus Ochre** (`focus`): keyboard focus outline.

### Named Rules

**The Labeled State Rule.** Pair semantic color with an explicit status label, signed value or icon and text; a dot alone does not explain an operational state.

**The Gold Accent Rule.** Keep gold for identity, selection and responsibility emphasis; preserve charcoal as the primary action background.

## Typography

**Display Font:** Golos Text Variable, with Segoe UI and sans-serif fallbacks.

**Body Font:** The same locally bundled family, loaded through `@fontsource-variable/golos-text`.

**Character:** One Cyrillic-capable sans family provides compact headings, readable forms and calm operational copy. Moderate variable weights establish hierarchy without a second display face.

### Hierarchy

- **Display:** the public headline uses the display role. Responsive variants range through 3.125rem and 2.5rem to 2.625rem on phones; the mobile measure changes with the composition.
- **Headline:** the workspace page title uses the headline role, becoming 1.625rem on phones. A page has one clear title without a redundant description underneath.
- **Title:** white task-group headings use the title role; general section headings retain a 1.125rem variant and dialogs use 1.25rem.
- **Subheading:** local names use the subheading role, with compact row titles commonly 0.9375rem.
- **Body:** normal prose uses body; operational descriptions use compact-body. The public introduction uses a 36ch measure and line-height (1.85); longer method explanations stay within 80ch.
- **Label:** field labels and short supporting information use the label role. Status labels use 0.8125rem at weight 450. Smaller existing table and preview metadata is contextual, not a general body-text scale.
- **Button:** action labels use the button role with sentence case.

### Named Rules

**The Numeric Alignment Rule.** Use tabular numerals for times, counts, balances, statistics and tables so updates preserve alignment.

## Layout

The desktop shell has a fixed navigation rail (216px), a matching workspace offset and a sparse utility bar (64px). Main content is centered in a maximum width (1456px), with default padding (23px 40px 56px). Very wide screens increase horizontal padding to 56px; the 1180px breakpoint reduces it to 28px. The application stylesheet loads after the base stylesheet and owns these values.

Task layouts pair a flexible primary column with a smaller supporting column and gap (28px). At 1180px the gap becomes 22px; at 960px the task layouts stack. White groups use generous insets around ruled rows rather than repeating complete card borders. Typical section headers use padding (23px 25px 19px); rows and disclosures reuse this horizontal alignment. Spacing follows practical control, record and section rhythms rather than a strict ratio.

At 800px the rail becomes a labelled drawer (248px), the workspace loses its offset, the utility bar becomes 68px and main padding becomes 22px 24px 45px. At 620px the utility bar is 65px and main padding is 20px 18px 36px. Task order follows residents' immediate needs. Data tables become labelled two-column record groups; the hourly grid fits the available width.

Public surfaces use a centered container (1328px) with horizontal padding (48px). The current introduction pairs copy and a native product example; at 620px it becomes one column with 22px edges. Public feature choices become a three-column grid on phones. These are surface patterns, not a requirement for every future page.

## Elevation & Depth

Ordinary operational groups are flat: a white fill against warm paper provides separation, with no border or shadow. Internal rules separate records. The native public preview retains a thin outer border to describe the example window. Overlay elevation belongs to modal dialogs and transient feedback; segmented selection uses a white plane without a shadow.

### Shadow Vocabulary

- **Modal** (`0 16px 80px #1e291d30`): a dialog above a dimmed backdrop.
- **Feedback** (`0 8px 30px #1b271b20`): transient toast above the workspace.

### Named Rules

**The Open Group Rule.** Group related operations with a white surface and internal rules; reserve shadows for temporary overlays.

## Shapes

Softly squared rectangles carry the system. Buttons and navigation use the control radius; fields retain the slightly softer field radius. Main white groups use the surface radius, smaller inset and summary groups use the inset or compact-surface radius, and dialogs use the overlay radius. Circles are reserved for avatars, small status dots and compact confirmation marks.

The brand uses three ascending solid architectural blocks, drawn as inline SVG. Preserve its staircase silhouette and gold color. Functional icons use consistent Lucide linework.

## Components

### Buttons

Compact actions with restrained feedback. Primary buttons use charcoal and white; secondary buttons use white, charcoal and a thin neutral border; ghost buttons use a transparent surface and quiet text. Default padding is 10px 16px, with minimum height (42px) and the control radius. Ghost actions use padding (8px 10px). Public and sign-in actions can grow to 48px.

Hover shifts the surface tone. The reusable React action also lifts by 1px and compresses to scale 0.98 on tap. Keyboard focus uses the focus color with an outline (2px) and offset (4px). Disabled actions fade to opacity 0.48 and use the disabled cursor.

### Chips

Operational status is text with a supporting dot, without a pill container. Use the semantic state label from the application and retain its words when the dot changes color. Passive status has no hover or click behavior.

### Cards / Containers

Task groups are borderless white surfaces with the surface radius. Section headers align to inset content and internal rules separate records. Avoid introducing a new card for every row. The public example is a distinct bordered window with a charcoal toolbar; keep its illustrative nature visible.

### Inputs / Fields

White fields have a thin neutral stroke, field radius, padding (11px 12px) and minimum height (44px). Their border darkens on hover; keyboard focus uses the shared outline. Fields have visible labels, quiet help and a subdued disabled surface. Textareas resize vertically and start at 96px. Sign-in fields use 48px height and body-size text.

### Navigation

The dark rail uses compact icon-and-text links with minimum height (44px), control radius and padding (11px 14px). Active navigation puts selected cream text above a selected olive plane; this plane moves between destinations in 180ms. Hover uses a slightly lighter charcoal. On mobile, the rail becomes a modal drawer with close control, focus containment, Escape dismissal and focus return.

### Segmented choices and disclosures

Segmented choices sit on the filter track with a white selected plane and no selection shadow. The current option remains legible even when no animated indicator is present. Secondary records and explanations use a full-width disclosure row with a bottom rule and explicit expanded state. Its body animates height and opacity (180ms); keep the next useful action visible.

### Data records and changing values

Desktop tables use tabular figures, a quiet header and ruled rows. Phone rows expose their field labels in a two-column record group. Balances animate from their previous value over 450ms rather than counting up on every mount. Route changes use a short opacity/position transition (140ms). Respect the application's user reduced-motion setting and the CSS reduced-motion override.

## Do's and Don'ts

### Do:

- **Do** retain warm paper, charcoal, muted gold and the staircase identity.
- **Do** use local Golos Text for Russian copy and tabular figures for numerical information.
- **Do** group related tasks in open white surfaces with ruled records.
- **Do** pair semantic colors with explicit labels and preserve visible keyboard focus.
- **Do** keep primary actions visible and put secondary history or explanation behind disclosures.
- **Do** adapt records, task order and controls to phone widths and respect reduced motion.

### Don't:

- **Don't** give every record its own card or every ordinary group an overlay shadow.
- **Don't** use gold as the default small text color on white or for every primary action.
- **Don't** replace the established Cyrillic family or staircase silhouette with a generic brand treatment.
- **Don't** extend preview-only small metadata into normal operational copy.
- **Don't** communicate availability, verification or failure through color alone.
- **Don't** add stock imagery to the current native-interface visual language.
