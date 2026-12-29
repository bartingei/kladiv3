## Design

The shop is the original Kladi site, from the `src` folder of the Kladi 2.0 repository (its colours, type, photos and layout) with neumorphic surfaces. The owner asked for both, so check new pages against it (`Home`, `Shop`, `Cart`, `Contact`, `Login`, `LandingPage`) and do not bring in another style.

- Tokens and shared classes are in `src/app/globals.css`, starting from the original values.
- Figtree everywhere (`src/app/fonts`, the owner asked for a better font than the original Arial). Only photo headings are in capitals. All text needs a contrast of at least 4.5 to 1.
- All items are on one page: the home page lists everything in stock and `/shop` has no page numbers. Do not bring back "View more".
- Colours: a product keeps one photo per colour in `colourImages`. Only colours in stock can be picked, and picking one changes the photo.
- Checkout follows Jumia (delivery details, then payment, with the summary beside them) and has its own quiet header. There are no pickup stations: the map works but says they are coming soon. Never show made-up stations. The customer picks a county and that sets the delivery option and fee (`src/lib/delivery.ts`); do not let them pick the fee.
- Paystack takes M-Pesa (a prompt on the phone) and cards (its own page). An order is paid only after `verifyPaystackPayment` asks Paystack. A test shop only uses `sk_test_` keys and shows the test number and card at checkout; the real shop only uses `sk_live_` keys.
- Sign-up and login: a photo beside the form, Google first, then email.
- The logo is `Logo` in `src/components/logo.tsx`: the name in rounded lines, with a clothes hanger for the A. The browser tab icon (`src/app/icon.svg`) is the hanger alone.
- The header (search bar, Account and Help lists, a row of departments that open lists on hover) and the footer (link columns) follow Jumia's layout, at the owner's request. The lists come from `src/lib/menu.ts` and only offer what is in stock. On phones they are in the menu sheet.
- Footer contacts and social icons come from `src/config/shop.ts` and stay hidden until they are set. The test shop shows samples there, on the owner's request (`samples` in the same file): always marked as samples, never a number, address or link that could belong to someone, and never on the real shop.
- Gold for the name, the navigation, page titles and prices. Green for the main button of a page (adding to the cart, paying, sending a message). Other buttons are grey with dark gold text. Indigo only for the focus ring.
- Neumorphism: the page and everything on it share one pale grey (`ground`). A light shadow above and a dark one below raise cards, panels and buttons (`raised`, `card`, `panel`, `chip`, `knob`, `option`, `btn`). Fields, photo wells, chosen options and pushed buttons are pressed in (`pressed`, `field`, `well`). Do not put white boxes or plain drop shadows on the page.
- Soft shadows alone are hard to see, so fields keep a visible edge, a chosen option gets a gold edge, and text on the grey uses `gold-dark`, `price` or `muted`, never `gold`.
- The soft shadows only work on the grey. On photos, dark areas and dialogs, use glass or flat surfaces (`on-dark` switches the buttons and fields).
- The contact page sits on the store photo, because the owner found it too plain on the grey.
- Frosted light header, dark grey footer, dark fades over shop photos.
- Glass (`glass`, `glass-light`, `glass-clear`) goes on the header, sheets, pop-ups, and things that sit on a photo. Not on plain pages.
- Icons come from `src/components/icons.tsx` (Font Awesome through react-icons, as on the original). Counts sit in a small round badge, never in brackets.
- Admin charts (`src/components/admin/charts.tsx` and `figures.tsx`): the owner does not want one kind of bar for everything, so pick the form that fits the question. Sales are gold, profit is green, buying cost is grey, and a category keeps its colour. The `chart-` colours were checked for colour blindness in their order, on the grey. Put names and amounts next to the marks.
- A buying cost can be an estimate (`costEstimated`). Always say so where it shows.
- Admin pages and actions call `requireAdmin` (the owner) or, only for daily work, `requireStaff`. Never show a buying cost, profit, supplier or total to staff, and leave anything that gives money back to the owner. `tests/owner.test.ts` lists what staff may do and fails when a new action is open to them.
- Buying stock is a purchase from a supplier, not an expense: profit already takes off the cost of each sold piece.
- Reviews and comments (`src/components/feedback.tsx`): anyone with an account can write, and an admin checks them before they show. "Bought this" only goes on reviews with a paid order behind them. Ratings of a whole order are only for the shop.
- Product photos are shown whole in a square.
- Different from the original on purpose: pale buttons are darker so their white text can be read, tap targets are at least 44px, and phones get a menu button because the links did not fit.
- The original's customer quotes, sales figures and team profiles are samples, so they are not in the shop. Do not add them unless the owner says they are real.

## Speed

- Lists that are the same for everyone come from `src/lib/cached.ts`. Anything that changes a product, its stock or a banner has to call `revalidatePath("/", "layout")`, or shoppers see the old list.
- The big shop photos are the `Photo` component, never a CSS background, so they load first at the top of a page and only when needed further down.
- Links to products in a list are `ProductLink`, which loads a page ahead only when someone points at it or touches it.
- Fix a slow query before keeping its result. Never ask the database once per product, option or order line: join, group, or send one update for all rows (`options` in `src/lib/catalogue.ts`, `moveStock` in `src/lib/orders.ts`). `tests/queries.test.ts` fails when the number of queries grows with the list.
