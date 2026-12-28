## Design

The shop is the original Kladi site, from the `src` folder of the Kladi 2.0 repository (its colours, type, photos and layout). The owner tried neumorphic surfaces and asked to go back to the original style, so do not bring them back. Check new pages against it (`Home`, `Shop`, `Cart`, `Contact`, `Login`, `LandingPage`).

- Tokens and shared classes are in `src/app/globals.css`, starting from the original values.
- Figtree everywhere (`src/app/fonts`, the owner asked for a better font than the original Arial). Only photo headings are in capitals. All text needs a contrast of at least 4.5 to 1.
- All items are on one page, `/`, straight under a short photo heading. There is no separate welcome page, and `/shop` without filters goes to `/`. `/shop?...` and `/shop/<category>` only show searches and filters, without page numbers. Do not bring back "View more".
- The logo opens the items (`LogoLink`), not the top of the page.
- Colours: a product keeps one photo per colour in `colourImages`. Only colours in stock can be picked, and picking one changes the photo.
- Checkout follows Jumia (delivery details, then payment, with the summary beside them) and has its own quiet header. There are no pickup stations: the map works but says they are coming soon. Never show made-up stations.
- Sign-up and login: a photo beside the form, Google first, then email.
- The logo is `Logo` in `src/components/logo.tsx`: the name in rounded lines, with a clothes hanger for the A. The browser tab icon (`src/app/icon.svg`) is the hanger alone.
- The header (search bar, Account and Help lists, a row of departments that open lists on hover) and the footer (link columns) follow Jumia's layout, at the owner's request. The lists come from `src/lib/menu.ts` and only offer what is in stock. On phones they are in the menu sheet.
- Footer contacts and social icons come from `src/config/shop.ts` and stay hidden until they are set. Do not make up links or addresses.
- Gold for the name, the navigation, page titles and prices. Green for adding to the cart and paying. Other buttons are dark gold with white text, and choices like the categories are grey until chosen. Indigo only for sending the contact form and the newsletter form.
- White pages. White cards and panels with a simple drop shadow (`card`, `panel`). Fields and options have a visible edge, and a chosen option gets a gold edge. Text on white uses `gold-dark`, `price` or `muted`, never `gold`.
- See-through black header with gold links, dark grey footer, dark fades over shop photos.
- Glass (`glass-dark`, `glass`, `glass-clear`) goes on the header, sheets, pop-ups, and things that sit on a photo. Not on plain pages.
- Icons come from `src/components/icons.tsx` (Font Awesome through react-icons, as on the original). Counts sit in a small round badge, never in brackets.
- Product photos are shown whole in a square.
- Different from the original on purpose: pale buttons are darker so their white text can be read, tap targets are at least 44px, and phones get a menu button because the links did not fit.
- The original's customer quotes, sales figures and team profiles are samples, so they are not in the shop. Do not add them unless the owner says they are real.
