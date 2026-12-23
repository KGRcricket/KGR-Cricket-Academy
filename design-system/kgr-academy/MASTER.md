# KGR Academy design rules

Who uses it: academy staff, parents and students, mostly on phones, many not confident with software.
The one rule: **someone opening a page for the first time should know what to press.**

## Words

Use everyday words. Use the same word everywhere.

| Say | Not |
|---|---|
| Still due / Fees due | Outstanding, arrears, balance |
| Fee, To pay | Payable, fee record |
| Received | Collected |
| Not paid / Part paid / Paid | Unpaid / partial |
| Cancel, Cancelled | Void, voided |
| Create fees | Generate fees |
| Take payment | Record payment |
| Received / Given / Sold / Used / Correction | Stock in / issue / sale / usage / adjustment |
| Stock history, Activity log | Movements, audit log |

Database columns and function names keep their original terms; only what people read changes.

## Colour (`src/app/globals.css`)

| Role | Value |
|---|---|
| Brand / main button | `#1b46a8` cricket blue, white text |
| Page / cards | `#f4f6fb` / `#ffffff` |
| Text / quiet text | `#14203a` / `#515c75` |
| Ball red | `#cf3a26`, the "due" marker only |
| Logo | `public/logo.svg` through `BrandMark`; never recolour it or show it under 48px high (the browser tab is the exception) |

Green = paid, amber = part paid or needs attention, red = money owed or an error. Always with a word, never colour alone.
Light theme only.

## Type and size

- Mukta everywhere. Plain, open digits (no slashed zeros) because most of what people read here is money. Also covers Hindi.
- Reading text 17px, supporting text 16px, nothing below 14px (Mukta runs small for its size).
- Buttons, inputs and menu rows are 44px tall (40px for buttons inside tables).

## One frame and home page per role

| Role | Frame (`src/components/shell`, `src/app/portal`) | Home page is for |
|---|---|---|
| Admin | Dark side menu, grouped into Money, Academy and Control | Totals, approvals, who took money today, latest activity |
| Staff | Slim icon menu; "Find a student" and "Take payment" on every page | Serving the person at the desk |
| View only | Same slim menu with a "View only" label, reports first, no buttons that change anything | Reading and downloading |
| Student | Menu along the top (bottom on phones), photo player card | What do I owe, and where is my receipt |

- Menus live in `shell/menu.ts`. Hiding a link is not security: pages and actions still check the role themselves.
- Navy (`--navy`) is the admin menu and the player card. Gold (`--gold`) is for counts and the current student tab, never for money.
- Fee months on the student home page are cricket balls, six to an over: green paid, amber part paid, red not paid. Always with the word under the ball.

## Attendance

- Present is green with a tick, absent is red with a cross, always with the word (or P / A in the register, with a key above it).
- There are two sessions, Morning and Evening. A student is in one or both, and each session is marked on its own. The session switch comes first on
  every attendance page; Morning opens until 2 pm, then Evening. In a calendar for both sessions, left is morning and right is evening.
- "Not marked" is grey: it means nobody marked that day, not that the student was absent.
- Marks are saved together with one button. The bar at the bottom shows how many are not saved yet.

## Student photos

- Always a circle, next to the name. No photo: initials in lists, a dashed "Add photo" circle where it can be added.
- `StudentAvatar` shows a photo; `StudentPhotoButton` also lets the student or staff change it. Photos are private: never use them on `/welcome`.

## Layout

- Phone: the role's everyday pages in a bottom bar, the rest under "More". Students is always in the bar.
- Names, emails and amounts can be long: test with a 45-letter name and an email as the name, at 360, 768, 1280 and 1680 px. Names wrap to two
  lines; only the academy and account name in a menu may end in "…". Use `minmax(0,1fr)`, not `1fr`, beside text.
- Cards side by side keep their own height when their content differs a lot; no stretched, empty cards.
- Light and dark both come from the tokens in `globals.css`; dark follows the device unless changed with `ThemeSwitch`. Use tokens or the
  red / emerald / amber shades already there (they change with the mode), never fixed white or grey. Receipts stay white (`paper`).
- Inner pages start with a Back button that names where it goes (`BackLink`).
- Every save, update or cancel ends with a toast that names what changed ("Batting Gloves updated."). If the action opens another page, use `FlashMessage`.
- Loading pages show `LogoLoader` (the logo flipping), not grey boxes.
- Lists use `DataTable`. Where the list has under 56rem of room (phones, tablets) each row becomes a card; mark its heading column with `meta: { cardTitle: true }`.
  Lists people open all day (Students, Fees) use `listItem` instead: one short row with the name, ID, status and what is due. Tapping it opens the full details.
- On phones the list comes before the download buttons, and `FilterBar` turns filter buttons into small menus.
- Keep lists to about five columns. Put second-level facts under the main one, or on the detail page. Downloads keep every column.
- One filled (blue) button per area: the thing people most often came to do.
- No emoji as icons. Icon-only buttons only where the meaning is universal (close, previous, next).
