# Buby Solidale

French-language food rescue website for Torino. The current Angular 22 application uses standalone components, OnPush change detection, strict TypeScript and template checking.

## Run locally

Use Node 22.22.3+, 24.15+, or 26+ on a supported Angular branch.

```sh
npm ci
npm start
npm run build
npm test -- --watch=false
```

## Source layout

```text
src/
  app/
    core/{config,models,services,tokens}/
    layouts/public-layout/components/
    shared/{components,ui}/
    features/home/{components,data,models,pages}/
    app.component.ts
    app.config.ts
    app.routes.ts
  styles/{abstracts,animations,base,layout,ui}/
  styles.scss
public/{images,media}/
```

- **Core** holds organization configuration, navigation, dependency injection tokens and the dialog service. It has no dependency on UI or features.
- **Public layout** owns the shared shell, sticky header, footer, search and site navigation. Its outlet hosts routed pages. The header uses one navigation component for both desktop and mobile.
- **Shared** holds feature-independent UI primitives and the reusable dialog renderer. A component belongs here when multiple areas can use it without importing a feature.
- **Home** owns its lazy route, composed page, sections, carousel state, editorial data and feature models. The data modules provide the typed source for the demo metrics and collection quantities. Replace them through a feature-level data service if a live API is added.
- **Styles** centralize brand values, shared breakpoints, motion, base styles and reusable classes. Keep screen-specific SCSS beside its component. Public assets keep their stable URLs.

## Icons and design tokens

Use `<app-icon name="vegetables" size="lg" />` with a name from `src/app/shared/ui/app-icon/icon-registry.ts`. The available sizes are `xs`, `sm`, `md`, `lg`, and `xl`. The default inherits the surrounding text size. Icons are decorative by default. Give icon-only buttons accessible names and use the icon’s `label` input when an icon conveys information on its own.

Business illustrations use OpenMoji. Controls and social marks use Tabler Icons. The browser requests individual, same-origin SVG symbols as needed. The Angular component emits ordinary SVG markup and requires no Iconify runtime, network API, or browser-only initialization.

The local SVGs come from `@iconify-json/openmoji@1.2.34` and `@iconify-json/tabler@1.2.48`. To sync after changing the registry, unpack the pinned tarballs into `<data>/openmoji/package` and `<data>/tabler/package`, then run `node scripts/sync-icons.mjs <data>` with the project’s supported Node version. Only registered SVGs belong in `public/icons`. Use the original color artwork and keep its [license credits](public/icons/credits.html).

Use CSS custom properties from `src/styles/abstracts/_tokens.scss` and import shared SCSS breakpoints from `src/styles/abstracts/_breakpoints.scss`. Keep one-off layout values with their component.

## Add a page or component

1. Place a new page under `features/<feature>/pages/<page>/`, with its own `<feature>.routes.ts`. Add a lazy child in `app.routes.ts` under the public layout, before the wildcard.
2. Set the route title. The homepage description and theme color are in `src/index.html`. Keep that initial metadata for the homepage and add route-specific metadata when adding pages.
3. Put section components in `features/<feature>/components/<component>/`. Use `<name>.component.ts`, `<name>.component.html` and `<name>.component.scss` where styling is needed. Place behavior tests alongside the component or service.
4. Compose the page from its components. Import shared UI directly. Keep each feature’s models and data within that feature.

Angular restores scroll and handles section fragments. Unmatched URLs retain the existing redirect to the homepage.

Organization and contact details are in `src/app/core/config/organization.config.ts`. Contribution, volunteer and partnership actions prepare email drafts. Live submission and official social profiles still require supplied integrations.

[Angular style guide](https://angular.dev/style-guide) · [Angular routing guide](https://angular.dev/guide/routing/define-routes)
