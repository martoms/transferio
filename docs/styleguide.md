# Interface and code conventions

## Design direction

A quiet, practical workspace with generous spacing, flat neutral surfaces and a single teal accent. The live QR and transfer history are the main visual elements. Keep the QR dark on a light surface in every mode.

Lead with “Send text and files between devices.” Keep the full QR visible alongside the headline at standard size. The custom desktop illustration repeats the same landscape on two screens. On narrow screens it gives way to pairing controls. Keep the two-arrow favicon in `public/favicon.svg` aligned with the header mark.

| Role | Light | Dark |
| --- | --- | --- |
| Canvas | `#F7FAF9` | `#0E1716` |
| Text | `#132421` | `#ECF6F4` |
| Secondary text | `#465B57` | `#AABFBB` |
| Accent | `#0F766E` | `#5EEAD4` |
| Control border | `#6E837E` | `#78908B` |

Use semantic Tailwind CSS variables and shadcn/ui primitives. System follows OS settings. Explicit Light and Dark selections persist locally and take precedence. Keep text at least 16 CSS pixels for body copy. Provide 44-pixel touch targets, 48 on coarse pointers. Honor reduced motion.

Switch button text and backgrounds with the canvas in a single paint. A color fade between light and dark can pass through unreadable intermediate shades.

## Accessibility

Target WCAG 2.2 AA. Support a keyboard-only alternative to scanning and dragging, including pasting invitation codes. Use visible labels, unclipped focus outlines and contextual live regions. Keep error recovery beside the affected control. Do not announce each countdown tick or progress increment.

Check both themes at 320 CSS pixels, 200% text enlargement and 400% zoom. Measure text and control contrast, then check keyboard navigation, reduced motion and screen-reader behavior on the rendered application.

## Code

The composer opens on Files. Place the drop zone and Choose files together with an immediate-send notice. Text preserves its draft across tab changes. Keep active offers above the composer. Put the total count on History and separate counts on the two tabs inside the dismissible right sheet. Keep pending messages retryable and render peer text in wrapping plain-text blocks.

Show the checked Auto-accept transfers checkbox during verification and beneath the composer. Offer explicit accept and decline controls in manual mode. Open closed History on new receipts. Keep the current tab if already open. Make file rows keyboard accessible and restore focus after closing a preview. Escape closes only the topmost dialog. Distinguish Saved from a requested browser download. Show received media previews when decodable and use type icons otherwise. Isolate filenames, expose full names on hover and focus, and wrap them on narrow screens. Keep progress labeled and avoid announcing each increment.

Use TypeScript for browser and protocol code. Prefer named arrow functions, small modules and explicit boundaries between UI, transport and persistence. Omit semicolons unless required to avoid parsing ambiguity. Render peer strings as text and validate message shapes before updating UI.

The browser uses locally bundled Inter, Lucide icons, Tailwind and semantic tokens in `src/style.css`. The local shadcn-style Button uses Radix Slot and class variants. Use native controls and dialogs with accessible names. Keep focus visible and status updates in the persistent live region.

The desktop invitation puts the QR and timer beside code and link actions. The panel stacks on narrow screens. Keep the pairing number in two groups of four, visually distinct from the two groups of three used for verification. Count down visually and announce one warning per expiry window.

Keep the input for joining another device mounted when the local invitation expires. Preserve keyboard focus during extension and verification. Communicate unavailability with `aria-disabled` and guard the action itself. Keep the extension limit visible when reached.

Give the joining device the confirmation control. Show digits and a cancel option on the host. Keep Start over separate from Disconnect and confirm before clearing local content.

Run `pnpm lint` for JavaScript and TypeScript, `pnpm typecheck` for strict TypeScript and `pnpm format:check` for Prettier. Use `pnpm format` to apply the shared formatting rules, then review the diff. Prettier uses single quotes, a 100-column target and LF endings.
