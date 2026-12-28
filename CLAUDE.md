## Design Taste
*Source: https://www.acnestudios.com/us/en/home, read with [taste-skill](https://github.com/senlindesign/taste-skill). The full reading is in `docs/design/`.*

The shop borrows the reasoning of that site. The name, colours, lettering, photos and words are Kladi's own.

### Tokens
All of them live in `src/app/globals.css`.
- Background `ground` #ffffff, photo tiles `tile` #f4f4f2, hairlines `line` #dcddd7
- Text `ink` #0f0f0c, `muted` #5f6258
- `green` #14613a: anything that can be tapped. `red` #b3301a: marked-down prices and errors. `gold` #e9b22c: the large name on the home page and nothing else
- Archivo. Body and headings 14px (15px on phones), one larger size of 20px for the answer a page exists to give. Form fields stay 16px so iPhones do not zoom
- Radius 0, no shadows, 48px header cells and buttons, page edge 12px (16px from 768px)
- Product tiles 3:4

### Directives
- Let photos carry the size. A heading differs from its text by capitals and position, not by scale.
- Tiles touch each other and the screen edge. Put `ProductGrid` outside `.wrap`.
- Give product names, links and the main button green. Leave prices, facts and headings in ink.
- Say one loud thing per site: the shop name across the home page photos. Leave the name out of the header there.
- Separate with a 1px `line`, not with boxes of colour.
- Keep every tap target at 44px or more, even though the text is small.

### Anti-patterns
- Cards with gutters, rounded corners or shadows
- Large bold section headings
- Green or gold as decoration
- Text under 13px
- Badges laid over product photos (the "Sold out" line is the only one)
