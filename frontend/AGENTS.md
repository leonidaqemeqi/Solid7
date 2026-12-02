# Buby Solidale — Engineering Instructions

## Mandatory skills

Use the installed Angular Developer, Angular New App, Modern Web Guidance, Frontend Design, ImageGen, Playwright, and Web Design Guidelines skills whenever relevant.

Read their SKILL.md instructions before implementing related tasks.

## Angular architecture

- Follow official Angular architectural recommendations.
- Use standalone components and lazy-loaded feature routes.
- Use TypeScript strict mode.
- Organize code by business feature.
- Separate UI, business logic, and data access.
- Use Signals for appropriate local and derived state.
- Use RxJS for asynchronous streams.
- Use typed Reactive Forms.
- Keep components focused and maintainable.
- Avoid unnecessary dependencies and overengineering.
- Never combine all website pages into one massive component.

## Project conventions

- Name standalone view classes `<Name>Component` and place each in its own folder with `<name>.component.ts` and an external `<name>.component.html`. Use colocated SCSS where the view needs its own styles. Colocate behavior tests with the component or service they cover.
- The root bootstraps the router. The public layout owns the shell and child outlet, while features own their lazy routes, composed pages, components, models and data.
- Keep organization and navigation configuration in `core/config`. Store injection tokens, services and application contracts in the corresponding `core` folders.
- Shared UI must be independent of features. Keep site-specific header, footer and navigation controls in the public layout. Reuse the same navigation markup across responsive layouts.
- Keep feature data typed and separate from components. Add a data service when a real I/O boundary is needed.
- Keep design tokens and breakpoint definitions in `src/styles/abstracts`. Import global style modules through `src/styles.scss`. Preserve existing public asset URLs when moving code.
- Add routes before the wildcard and supply a page title. Retain the existing anchor scroll, scroll restoration and motion preferences.

## Design fidelity

The six files inside design-references are the visual source of truth.

Preserve their colors, typography, section composition, spacing, organic shapes, imagery, visual hierarchy, header, and footer.

Do not redesign the website.

Do not produce generic AI-generated interfaces.

Do not replace organic photographs with basic rectangular layouts.

## Image generation

Create an inventory of all photographic assets required by the six reference designs.

Use ImageGen when available to generate individual professional photographs.

Maintain consistent branding, green volunteer uniforms, warm natural sunlight, realistic environments, and documentary-style photography.

Generate individual assets, not complete website screenshots.

Store optimized assets locally inside public/images.

Never use broken image URLs or unrelated placeholders.

## Motion design

Implement meaningful, refined animations:

- Hero image reveals.
- Staggered heading animations.
- SVG underline animations.
- Subtle parallax.
- Animated statistics.
- Interactive cards.
- Smooth page transitions.
- Animated progress bars.
- Accessible dropdowns and dialogs.

Prefer native modern web capabilities where supported.

Respect reduced-motion preferences.

## Mandatory visual verification

Do not consider a page completed immediately after writing its code.

Start the application and open it in a real browser using Playwright or an available browser tool.

Capture desktop, tablet, and mobile screenshots.

Compare each implementation screenshot against its corresponding reference image.

Inspect typography, composition, colors, spacing, photographs, buttons, organic shapes, and section dimensions.

Correct visual discrepancies and repeat the verification.

## Quality gates

Before declaring completion:

- Run the production build.
- Run automated tests.
- Check every route.
- Verify every interactive component.
- Inspect browser console errors.
- Test mobile navigation.
- Check accessibility.
- Check for horizontal overflow.
- Verify image loading.
- Document unavailable integrations.

Do not claim that a build or test passed unless it was actually executed successfully.

The final result must meet the quality standards of a professional digital agency.


## Token and Execution Efficiency

- Minimize unnecessary token consumption.
- Read only files relevant to the current task.
- Do not repeatedly analyze the entire repository.
- Activate only the skills necessary for the requested task.
- Do not rewrite working components.
- Make targeted changes instead of full refactoring.
- Reuse existing generated images and assets.
- Do not regenerate existing documentation.
- Avoid lengthy explanations and repetitive planning.
- Run targeted tests for modified components.
- Do not repeat successful tests unnecessarily.
- Run full production builds only when required.
- Preserve the existing architecture and design system.
- Prioritize code quality while minimizing unnecessary tool calls.
- Report changes concisely.


## Large Desktop Responsive Design

Never optimize a page exclusively for the
narrow embedded preview.

All pages must remain visually balanced at
mobile, tablet, laptop, desktop and ultrawide
viewport sizes.

Use controlled maximum container widths,
fluid spacing, bounded typography and
responsive image proportions.

Prevent excessive stretching, image cropping
and inconsistent horizontal alignment.
