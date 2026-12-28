## Design

The shop looks like the original Kladi site in `../src`. The owner asked for that look, so check new pages against it (`Home`, `Shop`, `Cart`, `Contact`, `Login`, `LandingPage`) and do not bring in another style.

- Tokens and shared classes are in `src/app/globals.css`, with the original values.
- Arial everywhere. Photo headings use Franklin Gothic or Arial Narrow, in capitals.
- Gold for the name, the navigation, page titles and prices. Green for adding to the cart and paying. Dark gold for other buttons. Indigo only for sending the contact form and the newsletter form.
- White pages, see-through black navigation bar, dark grey centred footer, dark fades over shop photos.
- Glass (`glass`, `glass-dark`, `glass-clear`) goes on the navigation bar, sheets, pop-ups, and things that sit on a photo. Plain pages stay plain white.
- Icons come from `src/components/icons.tsx` (Font Awesome through react-icons, as on the original). Counts sit in a small round badge, never in brackets.
- White cards with rounded corners and soft shadows. Product photos are shown whole in a square.
- Different from the original on purpose: pale buttons are darker so their white text can be read, tap targets are at least 44px, and phones get a menu button because the links did not fit.
- The original's customer quotes, sales figures and team profiles are samples, so they are not in the shop. Do not add them unless the owner says they are real.
