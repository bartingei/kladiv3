## Design

The shop is the original Kladi site in `../src` (its colours, type, photos and layout) with neumorphic surfaces. The owner asked for both, so check new pages against it (`Home`, `Shop`, `Cart`, `Contact`, `Login`, `LandingPage`) and do not bring in another style.

- Tokens and shared classes are in `src/app/globals.css`, starting from the original values.
- Arial everywhere. Photo headings use Franklin Gothic or Arial Narrow, in capitals.
- Gold for the name, the navigation, page titles and prices. Green for adding to the cart and paying. Other buttons are grey with dark gold text. Indigo only for sending the contact form and the newsletter form.
- Neumorphism: the page and everything on it share one pale grey (`ground`). A light shadow above and a dark one below raise cards, panels and buttons (`raised`, `card`, `panel`, `chip`, `knob`, `option`, `btn`). Fields, photo wells, chosen options and pushed buttons are pressed in (`pressed`, `field`, `well`). Do not put white boxes or plain drop shadows on the page.
- Soft shadows alone are hard to see, so fields keep a visible edge, a chosen option gets a gold edge, and text on the grey uses `gold-dark`, `price` or `muted`, never `gold`.
- The soft shadows only work on the grey. On photos, dark areas and dialogs, use glass or flat surfaces (`on-dark` switches the buttons and fields).
- See-through black navigation bar, dark grey centred footer, dark fades over shop photos.
- Glass (`glass`, `glass-dark`, `glass-clear`) goes on the navigation bar, sheets, pop-ups, and things that sit on a photo. Not on plain pages.
- Icons come from `src/components/icons.tsx` (Font Awesome through react-icons, as on the original). Counts sit in a small round badge, never in brackets.
- Product photos are shown whole in a square.
- Different from the original on purpose: pale buttons are darker so their white text can be read, tap targets are at least 44px, and phones get a menu button because the links did not fit.
- The original's customer quotes, sales figures and team profiles are samples, so they are not in the shop. Do not add them unless the owner says they are real.
