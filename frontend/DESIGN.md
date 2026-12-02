# Buby Solidale design and architecture

The six supplied compositions show a warm, local, food-first organization. Use cream paper, sculptural emerald and yellow silhouettes, and documentary photographs with a consistent uniform. Dense editorial sections sit inside generous side margins, with compact French navigation and open presentation on mobile.

## Design system

- Paper #faf8f0, ink #0b2725, evergreen #00573e, dark evergreen #003d2c, pale leaf #e5f1dc, sunshine #ffca08.
- Manrope variable for all text. Heavy, tightly set headings, small strong label text, and relaxed sentence case for paragraphs. Use outline pictograms, pill controls, softly rounded cards, and asymmetrical masks.
- Share the primary header, dropdowns, search and footer across all pages. Preserve the giant shapes behind hero photos, brush underline, yellow rays and the quiet green background accents.
- On narrower screens, stack hero and split content, retain meaningful imagery and let lists reflow into two or one columns. Use native dialogs, visible focus, and reduced-motion styles.
- Reveal the hero by layer, draw its underline, introduce slight scroll-driven image depth, animate progress from the left, and make changes to filters and dialogs clear.

## Homepage and planned routes

| Route | Composition | Imagery |
| --- | --- | --- |
| / | Large two-column hero, three metrics, mission band, distribution cycle, forest-backed impact, four weekly needs, volunteer CTA | hero, distribution, forest, produce, pantry, dairy, hygiene, team |
| /a-propos | Mission photo and three commitments, impact pill, values, team | about, seedling, team |
| /nos-actions | Low hero, five filter pills, six editorial cards, green recruitment band, impact and process | pair, hero, warehouse, distribution, workshop, sunset, seedling, team |
| /simpliquer | Two-button hero, volunteer metrics, reasons, four mission cards, sign-up steps and CTA | pair, team, van, warehouse, packing, distribution |
| /actualites | Low hero, filters, editorial feature carousel, article grid, pagination and newsletter band | news, harvest, hero, sunset, packing, workshop, pair, seedling |
| /contact | Hero, four contact methods, form beside map and office card, FAQ and support band | contact, office, hero, Torino locator illustration |

The root provides router and animation behavior. Standalone features own their content and local state. The shared layer provides typography and layout classes, image masks, icons, metrics, cards and dialog behavior. The homepage is the only implemented route. Contact and participation open email drafts from configurable organization details.

## Photo direction

Each named asset is an individual photograph. The generation brief calls for warm Torino daylight, plausible documentary subjects, deep emerald workwear and a small white three-petal heart where appropriate. Images are optimized locally under public/images. The map is code-drawn because the reference is an illustrative locator.
