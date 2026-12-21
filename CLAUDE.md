# metalix-web — frontend

Frontend of **Metalix (Металикс)**, a shop for metal (dye-sublimation) prints with a 3D gallery hall.
The backend lives in the sibling repo `../metalix-be` (see its CLAUDE.md). The two are separate git repos.

## Target stack (the whole app)

| Layer | Choice |
|---|---|
| Frontend | React + TypeScript + Vite + Tailwind CSS |
| Hosting | Cloudflare Worker with static assets (`metalix-web`; not Pages) |
| Backend | Cloudflare Workers + Hono + TypeScript (`../metalix-be`) |
| Database | Cloudflare D1 (SQLite), accessed with Drizzle ORM |
| File storage | Cloudflare R2 |
| Auth | Firebase Authentication (Google + Apple) |
| Validation | Zod |
| API | REST |

## Current state vs. target — read this first

The repo only partly matches the target stack. Do not migrate existing code unless asked.

- Existing code is **plain JavaScript/JSX**. **New code is TypeScript** (`.ts`/`.tsx`): `tsconfig.json` has
  `allowJs` (JS is not type-checked), so TS files can import the JS ones and vice versa.
- Styling is **plain CSS** with CSS variables (`src/styles/*.css`, `src/shop/styles/*.css`), not Tailwind yet.
- Hosting: the Cloudflare Worker `metalix-web` (`wrangler.jsonc`, static assets, SPA fallback) serves `metalix.mn` and
  `www.metalix.mn` (attached in the dashboard). `npm run deploy:preview` uploads to
  `https://preview-metalix-web.ambuuk.workers.dev` without changing the live site; `npm run deploy` replaces the live site
  (ask the user first). Builds take their settings from `.env.production` (live backend), `npm run dev` from `.env.local`.
  `vercel.json` is a leftover.
  A push to `main` on GitHub also builds the site on Cloudflare, with npm 10.9.2. `@emnapi/core` and `@emnapi/runtime` are in
  `devDependencies` only for that: npm 11 leaves them out of the lock file otherwise, and npm 10's `npm ci` then fails. Keep them.
  `public/_headers` sets the security headers for every page (no framing, HSTS, nosniff); Cloudflare applies them.
- The cart is client-side (`src/shop/cart.js`, localStorage `metalix-cart-4`; lines are `kind: 'print'` (slug) or
  `'custom'` (an uploaded photo's `uploadId` + image); `mount` is a `MOUNTS` key). Copy and fixed options are hard-coded
  in `src/data/content.js` and `src/shop/data/content.js` / `sizes.js` (sizes and prices; the backend has its own copy
  in `src/lib/pricing.ts` and prices every order itself: change both).
- **Prints and categories come from the backend** (D1, images in R2), never from files here. Both use
  `createRemoteStore` (`src/lib/remote-store.ts`): one shared copy per page load, fetched when first used, refetched
  when the tab returns after 60 s, `status` `loading` | `ready` | `error` (a failed refresh keeps the last data).
  Always handle `loading`/`error` (`components/LoadStatus.jsx` shows both, with a retry button).
  - `src/shop/data/products.ts`: `usePrints()` → `prints` (in display order), `find(id)`, `retry()`. `GET /api/products`
    is mapped by `toPrint()` to the shape every page and the hall use: `id` (= product slug, `/prints/<id>`), `name`,
    `size` (default size), `cats` (category/sub-category slugs; a print can have several), `art` `{ src, w, h }`
    (R2 URL and px), `wide`, and card layout (`rot`, a tilt derived from the slug, `w`, `h`).
    `OWN_PICTURE` (`/prints/custom`, upload your own) is not a product and stays in `content.js`.
  - `src/shop/data/categories.ts`: `useCategories()` → `categories` (each with `subCategories`), `find(slug)`,
    `groupOf(slug)`, `inCategory(print, slug)` (a top-level category includes its sub-categories), `retry()`.
  - To add or change prints or categories, change the database (admin API; locally `npm run db:seed:local` in
    `../metalix-be` loads the starting prints), not the frontend.
  - The 3D hall waits for the prints, then builds once from that list (a background refresh doesn't rebuild it).
    No prints → `.hall.empty`; prints failed → `.hall.failed` with a retry.
  - Images come from `https://cdn.metalix.mn` (the R2 bucket's custom domain; local dev uses the same bucket) with
    CORS `*`, which the hall needs for WebGL textures. Keep that if the image host changes.

When the migration happens: Tailwind replaces new styling (keep existing CSS working until a page is ported).

## Commands

```bash
npm run dev       # Vite dev server on http://localhost:5173 (launch config: "metalix-dev")
npm run build     # production build to dist/
npm run lint      # ESLint (flat config; typescript-eslint for .ts/.tsx)
npm run typecheck # tsc --noEmit
npm run preview   # serve the built dist/
```

There is no test runner yet. `npm run lint` reports 2 old unused-import errors in `src/App.jsx` that
predate the TS work.

Env: copy `.env.example` to `.env.local` (gitignored). `VITE_API_URL` points at the Worker (`http://localhost:8787`
locally); `VITE_FIREBASE_*` is the Firebase web app config (public values, not secrets). The backend's CORS
allow-list includes `http://localhost:5173` only, so run the dev server on that port.

## Layout

- `index.html` → `src/shop/main.jsx` — **the live app**. React Router (`react-router` v8, `createBrowserRouter`).
  Routes are defined in `src/shop/main.jsx`; paths come from `ROUTES` in `src/shop/data/content.js`
  (`/` gallery, `/about`, `/ai`, `/account`, `/prints`, `/prints/:id`, `/admin`). Old `*.html` URLs redirect to the new routes.
  - `src/shop/pages/` — route pages; `src/shop/components/` — shop UI.
  - `src/shop/gallery/hall.js` — the three.js 3D hall (three and `@types/three` pinned at 0.160.0).
  - `components/Showcase.tsx` + `gallery/showcase.ts` (camera, piece, gestures) + `gallery/rooms.ts` (furniture) — the
    product page's 3D showcase, loaded on demand. **Everything is life-size in metres**: metal prints hang on a wall
    above a console table (or stand on it with the `stand` mount), the mouse pad lies on a desk; the camera distance of
    the room view is the same for every size, so sizes can be compared. Rooms are built in code (no model/photo files).
    The print's picture is unlit (exact colours); only the gloss/shadow layers react to light. It draws only while
    something moves.
  - Smooth scrolling uses `lenis`.
- `old-home/index.html` → `src/main.jsx` → `src/App.jsx` + `src/components/` — the first landing page, still built
  as its own entry (see `vite.config.js` `rolldownOptions.input`). `src/shop/pages/About.jsx` reuses `App`, so
  changes to `src/App.jsx`/`src/components/` affect the About page too.
- `lanterns/` — standalone static experiment (CDN three.js); not part of the Vite build.
- `src/styles/styles.css` — shared design tokens and fonts, imported by both entries.
- **List ⇄ detail zoom** (`src/shop/transitions.ts`, CSS under "LIST ⇄ DETAIL ZOOM" in `shop.css`): opening a print
  from a `ProductCard` runs a View Transition (`<Link viewTransition>`); the card's `.product-plate` and the
  showcase's `.viewer-stand-in` share `view-transition-name: print-zoom` **only while** `useZoomingTo(href)` is true
  (names must be unique on a page). The stand-in is a plain picture placed exactly where the 3D piece is when seen
  face-on (`FRONT_FILL` in `showcase.ts` = `FILL` in `Showcase.tsx`, stage 4:5: change together); it also shows until
  the 3D is drawn and where WebGL is missing. The scene is held face-on (`flat`) during the zoom, then steps back.
  The "Буцах" button turns the plate face-on, then `navigate(-1)`; React Router replays the transition in reverse
  for history steps (browser Back too). `html[data-zoom="in"|"out"]` picks the page zoom direction. Pass
  `zoom={false}` to cards shown on a print's own page (two plates would share the name and the transition is
  skipped). `RouterProvider` comes from `react-router/dom`. Off under `prefers-reduced-motion`.
  The 3D hall (`pages/Gallery.jsx`) is a WebGL canvas with no DOM element per print, so on open it asks
  `hall.printRect()` (projects the close-up print's corners to screen px) and lays a stand-in `<img class="hall-zoom-stand">`
  there that carries `print-zoom`; `rememberHallZoom()` keeps that rect so coming back (`/#<id>` reopens the hall on
  that print) shows the stand-in at the same spot until the hall is drawn, then fades it. Only reused when the
  window size is unchanged.

## Sizes

`src/shop/data/sizes.js` `SIZES`: A5…A2 (`kind: 'plate'`, metal) and `MOUSEPAD` (`kind: 'pad'`, "Хулганы дэвсгэр",
45 × 40 cm, cloth on rubber, 30 000₮). Never show `k` to customers: use `name`, `sizeText`, `choiceText`. A mouse pad has
no mount (always `none`; `hasMount(k)`), always lies wide, crops the picture to 45:40, and has
its own product-page words (`PAD_COPY` in `content.js`). On metal a print keeps its picture's own proportions.
Mounts (`MOUNTS` in `content.js`): `wall` "Хананд тогтоох бэхэлгээ" and `stand` "Ширээний тавиур" (a wooden stand). Each
size's `mounts` lists what it is sold with, default first: A5/A4 both, A3/A2 wall only. The backend enforces the same
list (`MOUNTS_FOR` in its `db/schema.ts`): change both together.
Direction (`SHAPES`: `tall` "Босоо" | `wide` "Хэвтээ") is the customer's choice on the product page ("Байрлал"), starting as the picture lies;
a mouse pad is always `wide`. Turned against its picture, a print becomes the size's plain sheet and the picture is cropped to fill it:
`crop` (0–100, set with `components/CropPicker.tsx`) says which part is kept, like CSS `object-position` (`cropStyle`). The showcase, cart
thumbnails and order pages all show that part, and the admin's order page says which px to print (`cropNote`). Cart lines and orders carry both.
Thickness is `thick` (cm) in `SIZES`: A5/A4 0.7, A3 0.95, A2 1.15; the specs panel (`panelsFor`) shows it. The showcase draws metal at half
of it (`PLATE_THINNING` in `Showcase.tsx`, the owner's choice), the mouse pad at its real thickness.
In the showcase a print hangs almost flat on the wall (`WALL_GAP` 1 mm): a wider gap makes it look thicker than it is.
The About page's price cards (`TIERS` in `src/data/content.js`) are built from `SIZES`; only their descriptions are there.
Their buttons open `/prints?size=<k>` (`printsInSizeUrl`): the list names the size and every print opens in it.
A new size needs: `SIZES`, `TIER_COPY`, the backend's `PRINT_SIZES` + `PRICES`, and a migration for the `order_items` size CHECK.

## Checkout and orders

- `/checkout` (`pages/Checkout.tsx`): the cart's lines (qty/remove), phone (8 digits, +976 shown), delivery type
  (Хүргэлтээр 10 000₮ with address + optional note, or Очиж авах: no fee, no address; its card shows the shop
  address, and choosing it shows `components/PickupMap.tsx`: `CONTACT.address` + the Google Maps embed in `PICKUP_MAP`), and the boxed price summary
  (`components/OrderSummary.tsx`) on the right (below on narrow screens). Needs sign-in (inline Google/Apple buttons;
  the cart and the form draft in sessionStorage survive). Phone/address are prefilled from the customer's last order.
  Sends a `requestId` (kept across retries of the same checkout) and the shown total as `expectedTotal`; refused
  lines (`items_unavailable` / `upload_not_found`) are marked. On success: cart cleared → `/orders/<id>` with a thank-you.
- `/orders/:id` (`pages/Order.tsx`): one of the customer's orders; `/account` lists them (`components/MyOrders.tsx`).
- Own photos (only on `/prints/custom`; print pages have no upload box): checked in the browser (`lib/image-check.ts`), uploaded
  when added to the cart (`POST /api/uploads`, needs sign-in; asked inline), once per chosen file.
  A customer keeps at most 20; `/account` (`components/MyPhotos.tsx`) shows them all with the count and deletes them
  (also from the cart, `removeUploadLines`). AI images have their own list there and don't count.
- `src/shop/data/orders.ts`: API calls, Zod shapes, status/delivery labels, Mongolian error messages.
- `lib/dates.ts` `formatDate`: browsers have no Mongolian date data, so dates are written out by hand.
- Payment: QPay. After checkout the order page opens on `components/PaymentPanel.tsx` (shown while `paidAt` is null
  and the order isn't cancelled): it asks the backend for the order's QPay invoice, shows the QR code (base64 PNG) and,
  on touch devices only, QPay's bank-app links; it polls `/payment/check` every 4 s while the tab is visible (15 min),
  plus a "Төлбөр шалгах" button. Paid → thank-you note, badges "Баталгаажсан · Төлөгдсөн". Admin lists show Төлсөн/Төлөөгүй.

## AI images (`/ai`, "AI-р зургаа янзлах")

`pages/Ai.tsx`: pick a built-in prompt (from `GET /api/ai/prompts`, with an example picture each) → add its photos (1–3) →
shape → pay 5 000₮ → make one image. `data/ai.ts` has the API calls, Zod shapes and messages.
- The prompts, their hidden text and the price live in the backend (`src/lib/ai-prompts.ts`, `pricing.ts`), never here.
- Photos are shrunk to ≤3072 px JPEGs (`lib/shrink-photo.ts`) and uploaded **before** paying; choices and uploads are kept
  in sessionStorage (`metalix-ai-draft`), since paying on a phone may reload the page.
- `credit` = a paid, unused invoice. A failed or refused try gives it back. The page polls the image until done or failed;
  the backend finishes it even if the page is closed.
- The finished image is an `uploads` record: "Хэвлүүлэх" opens `/prints/custom` with it in router state (`{ upload }`), and
  it is ordered as a `custom` line. All of a customer's images: `/ai` and `/account` (`MyAiImages.tsx`, `AiImageGrid.tsx`).
- Admins see and download everyone's at `/admin/ai` (`admin/AiImages.tsx`). `lib/download.ts` fetches the file first,
  because the CDN is another origin.
- `components/QPayPanel.tsx` is the QR/polling panel, shared with orders (`PaymentPanel.tsx`).
- The header has two buttons (`AI_EDIT`, `ORDER_OWN` in `content.js`); at 1241–1440 px everything only just fits, so check
  1280 px as an admin after any header change.

## Admin panel (`/admin`)

`src/admin/` (TypeScript): `AdminLayout.tsx` (guard + page frame + `AdminNav.tsx` tabs), `OrderList.tsx`
(`/admin/orders`: newest first, `?status=` tabs with counts, `?page=`), `OrderDetail.tsx` (`/admin/orders/:id`: customer,
delivery, full-size print images, status change), `ProductList.tsx` (`/admin`: compact table of every
product, drafts too; filters `?cat=` (a top-level category includes its subs; `-` = uncategorised), `?status=`
(`live`|`draft`), `?sort=` (`updated`|`name`), `?page=` (50 a page); all products are fetched (API pages of 200) and
filtered in the browser; `list-address.ts` brings the editor back to the same filtered view), `ProductEditor.tsx` (`/admin/products/new`, `/admin/products/:id`), `ImageField.tsx`, `CategoryPicker.tsx`,
`api.ts` (typed `/api/admin/*` client), `messages.ts` (Mongolian error text by API code), `slug.ts`
(Mongolian Cyrillic → Latin slug suggestion), `admin.css`.
- Routes are `lazy` in `main.jsx`: the admin code and CSS are separate chunks that visitors never download.
- Access: signed out → `/account?next=…`; signed in without `role: 'admin'` → the normal 404; the header's
  "Админ" nav link shows only for admins (`ShopHeader.jsx`). All of that is UI only: **the backend checks the admin
  role on every `/api/admin` call** (and `metalix-be/test/admin-guard.test.ts` proves it for every route).
- Saving a product: create as draft (or PATCH only changed fields) → upload the image (raw file body,
  `api(..., { body: file, timeoutMs })`) → publish (`isActive: true`) last, since the backend refuses a live product
  without an image. A failed step leaves a saved draft and the page switches to editing it, so retrying never makes
  a duplicate. After any change it calls `refreshPrints()` so the shop shows it at once.
- Client checks mirror the backend (JPEG/PNG/WebP, ≤20 MB, 200–12000 px, slug rule) but are only for quick feedback.
- Making someone an admin: SQL only (`UPDATE users SET role = 'admin' WHERE email = …` via
  `wrangler d1 execute DB --local|--remote`); remote changes need the user's go-ahead.

## Conventions

- UI copy is **Mongolian** (`<html lang="mn">`). Keep new user-facing text in Mongolian unless told otherwise.
- `CONTACT` in `src/shop/data/content.js` has the real `address` and `email` (no phone yet). `SOCIAL` holds the Facebook and Instagram links (`components/SocialLinks.tsx`).
- Function components + hooks only. Match the existing file's style (2-space indent, single quotes in shop code).

## Auth (Firebase → metalix-be)

Firebase is the identity provider only; app data (users, orders, products) lives in D1 behind the API. Flow:
1. User clicks *Continue with Google / Apple* on `/account` (`src/shop/pages/Account.tsx`, `components/AuthButtons.tsx`).
2. Firebase signs them in with a popup (falls back to redirect where popups can't open).
3. `src/auth/AuthProvider.tsx` sends `POST /api/auth/session` with the ID token; the backend creates/updates the D1
   user and returns it (with `role`). Apple's name (only given on first sign-in, never in the token) goes in the body.
4. On later visits Firebase restores the session and the provider loads the user with `GET /api/auth/me`.
The app counts as signed in only after the backend answers; if it refuses (401/403), Firebase is signed out too.

- `src/lib/firebase.ts` — lazy `getFirebaseAuth()`; a missing config breaks only sign-in, not the shop.
- `src/lib/api.ts` — `api(path, { schema, method, body })`: adds `Authorization: Bearer <ID token>`, retries once
  with a refreshed token on 401, 15 s timeout, validates the response with Zod, throws `ApiError` (`status`, `code`).
  **Use it for every backend call.** `auth: false` for public endpoints.
- `src/auth/context.ts` — `useAuth()`: `status` (`loading` | `signed-out` | `signed-in` | `error`), `user`, `error`
  (Mongolian message), `pending`, `signIn('google' | 'apple')`, `signOut()`, `retry()`.
- `src/auth/schemas.ts` mirrors the backend's `publicUserSchema` (`../metalix-be/src/schemas/user.ts`): change both together.
- `src/auth/messages.ts` maps Firebase and API error codes to user-facing Mongolian text.
- Admin UI must still rely on the backend's role check; `user.role` on the client is for display only.
- Images/uploads go to R2 through the backend, never directly from the client with long-lived credentials.

Firebase console setup needed: enable the Google and Apple providers, and add every domain the site is served from
(localhost, the Pages domain, custom domain) under Authentication → Settings → Authorized domains. Apple also needs an
Apple Developer Services ID and key configured in the Apple provider.
