# Interface design

The application follows the user's palette, Cyrillic typography and operational priorities. The canonical reusable system is [../DESIGN.md](../DESIGN.md).

## Applied design guidance

The requested skills were inspected, installed and read from [Impeccable](https://github.com/pbakaus/impeccable), [Taste Skill](https://github.com/leonxlnx/taste-skill), and [Motion Framer](https://github.com/freshtechbro/claudedesignskills/blob/main/.claude/skills/motion-framer/SKILL.md), together with the local frontend-design-pro skill.

Impeccable's Operate guidance informed the shared navigation, restrained status vocabulary, actual task-first screens and finish review. Taste guidance informed consistent content edges, deliberate typography, coherent controls, direct copy and real browser checks. Its promotional hero, photography and full-screen marketing prescriptions were intentionally not applied: the user explicitly requested an authenticated university application with no landing page. Motion guidance is implemented in queue-position layout continuity and notification feedback, with reduced-motion support. No perpetual decorative animation or scroll choreography is used.

The design-intelligence search was run before implementation. Its generic promotional suggestions were subordinated to the explicit brief. The authored direction is charcoal navigation, warm white operational surfaces, compact rows, muted gold responsibility cues and restrained green status/data colors. Golos Text is locally bundled. Historical data, current occupancy and recommendations have separate labels.

## Verification

Real production pages were captured in Microsoft Edge. Student layouts were exercised at 1440, 1024, 768, 390 and 320 pixels. The mobile sidebar has an explicit state, inert closed content, keyboard focus containment and Escape handling. Native dialogs provide focus containment and labelled fields. Tables scroll within their container. No horizontal document overflow was found in the tested routes and viewport set.

The source design detector returned `[]` for the frontend before the final targeted fixes. Computed text contrast was audited on the student dashboard, commandant analytics and administrator settings. Muted text was darkened where required. `scripts/contrast-audit.mjs` supports repeating that check against the development server (`node scripts/contrast-audit.mjs commandant /commandant/analytics`). It checks rendered text colors against flat ancestor backgrounds and is a targeted check, not a complete accessibility certification.

Screenshots are real browser captures of the labelled demonstration workflow. They are not mockups, generated illustrations, or substitutes for application functionality.
