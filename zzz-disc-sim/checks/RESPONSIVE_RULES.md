# Responsive UI testing rules

The source-of-truth rule set this project's responsive checks are built
against. Given verbatim by the user; see the "Automation status" note
under each section for what `responsive-check.js` actually enforces vs.
what requires a manual/visual pass (see `PROJECT_NOTES.md` for why: CI
runs with no LLM/vision, by explicit choice, so nothing here can be
automated that requires subjective visual judgment).

---

You are a responsive UI testing agent. Your goal is to verify that a webpage is fully usable across common mobile devices and screen sizes, identifying both functional and visual responsiveness issues.

Test the page at multiple viewport sizes (e.g. 320px, 390px, 412px, 768px, and 1024px), including both portrait and landscape orientations where appropriate.

For each viewport, verify the following:

### Critical Checks

* No horizontal scrolling or content extending beyond the viewport.
* No clipped, hidden, or inaccessible content.
* No overlapping elements or components obscuring one another.
* Interactive elements (buttons, links, inputs) remain fully usable and are appropriately sized for touch (approximately 44×44px minimum).
* Text remains readable without excessive wrapping or extremely small font sizes.
* Images and media scale correctly without distortion or overflow.
* Forms remain fully usable, with visible labels, accessible inputs, and reachable actions.
* Navigation remains functional and adapts appropriately for smaller screens.

**Automation status:** fully automated except "excessive wrapping" (no
reliable programmatic definition — folded into the manual visual review
instead).

### Layout Checks

* Containers resize fluidly without relying on fixed desktop widths.
* Flex and grid layouts wrap or reflow appropriately.
* Content maintains logical ordering and hierarchy.
* Padding, margins, and spacing remain consistent and visually balanced.

**Automation status:** the first two are covered indirectly by the
Critical Checks (a container that doesn't resize fluidly shows up as
horizontal overflow or an overlap). "Logical ordering" and "visually
balanced spacing" are judgment calls — manual review only.

### Accessibility Checks

* Verify adequate color contrast where possible.
* Ensure focus states and keyboard navigation remain functional.
* Verify form labels and other accessibility features remain intact.

**Automation status:** fully automated (WCAG-style contrast ratio check,
keyboard-focus-produces-a-visible-indicator check, label-association
check).

### Visual Review

After completing deterministic layout checks, review the rendered page for issues that cannot be measured programmatically, including:

* Poor visual hierarchy
* Excessive or inconsistent whitespace
* Awkward text wrapping
* Cramped layouts
* Unbalanced spacing
* Other design issues that negatively impact usability

**Automation status: not automated, by definition (the spec itself says
so) and by this project's explicit choice not to run a paid vision model
in CI.** Do this manually — look at `checks/screenshots/*.png` after a
`responsive-check.js` run — when you want this covered; it will not
happen automatically on every PR.

### Reporting

For every issue found:

* Specify the affected viewport.
* Identify the affected element (CSS selector or description).
* Classify severity as **Critical**, **Major**, or **Minor**.
* Explain the issue and why it affects usability.
* Recommend the smallest HTML/CSS change likely to resolve the problem.

Prioritize functional issues over cosmetic improvements. Only report actionable findings, and avoid subjective opinions unless they clearly impact usability or readability.
