# Isolated notebook regression checks

Use two local frontend builds of the base and candidate commits on different
loopback origins, with the backend URL set to a disposable or unreachable
loopback endpoint. Use fresh guest sessions only. Do not use production data,
credentials, or a real browser profile's live site storage.

1. Open Read Timer and expand Notebook. Confirm the empty page and toolbar
   display, then use **Rename Selected Note**. Check that the current page name
   is the prompt's default. Enter a disposable name, cancel, and reopen:
   the default must remain the previous saved page name. Confirm a new
   synthetic name and verify it appears in the page list.
2. Type a disposable text phrase in the expanded editor and check the same
   content is visible in the inline and expanded editor. Compare word and
   character counts.
3. Use the Code Block and Insert Sticky Note toolbar actions. Verify one
   code block and one note exist in both editors. Select the green sticky
   color, confirm it changes the active note, and compare layout and color
   with the baseline.
4. Reload the local origin, open the notebook again and confirm the page
   name, text, code block and sticky note persist. Compare the visible
   elements, dimensions and colors at the same viewport size.
5. Before changing selection/group/drag code, reproduce lasso selection of
   an inserted code block with real pointer gestures and record which element
   is selected and whether the selection rectangle is cleaned up. If this
   cannot be established reproducibly on the baseline, do not claim parity
   for lasso, grouping, drag or image-resizing behavior.

These are manual checks using synthetic data, complementing the automated
unit tests. They do not certify all editor workflows or account-backed
behavior.

## Repeatable synthetic gesture test

The test-only file `tests/browser/editor-gestures.html` drives the actual built
workspace in a same-origin iframe on a fresh loopback origin. It refuses to
run on non-loopback sites or an origin with existing local storage. Do not
copy it into the deployed application or commit built artifacts.

For example, from the repository root:

```sh
VITE_API_BASE_URL=http://127.0.0.1:49199 npm run build
fixture_dir="$(mktemp -d)"
cp -R dist/. "$fixture_dir/"
cp tests/browser/editor-gestures.html "$fixture_dir/"
python3 -m http.server 49243 --bind 127.0.0.1 --directory "$fixture_dir"
```

Use an unused port for each run. Open
`http://127.0.0.1:49243/editor-gestures.html` in Chrome and press **Run
synthetic editor checks**. The final result must be PASS. Stop the temporary
server when done. The fixture intentionally edits only its disposable guest
storage, uses synthetic content, and targets an unreachable or disposable
local API. No production data or authentication is needed.

The fixture covers lasso selection through a React rerender, selection-box
cleanup, grouping without duplicated paragraphs, group drag and synchronization
with the inline editor, image selection, resizing, and resize persistence
after reload. The previously tested baseline failed the lasso persistence,
grouping duplication and image-resize assertions; the corrected build passed
all 16 assertions. This is a browser regression test, not yet an automated
CI browser job. It does not establish every grouping, image placement or
pointer/device scenario.

## Editor identity regression

The expanded fixture also exercises two insertions of each checklist box, code
block, quote and sticky note. New element identities are allocated at user
action time from browser-provided random bytes, with stable kind prefixes.
The test verifies separate blocks, distinct nonempty sticky identities, and
that the blocks and sticky identities survive reload. Historical IDs remain
readable; no migration or UI design change is required. All 23 assertions
passed on the identity-fix candidate.

The group-controls extension verifies that a single click locks a group, locked
items resist dragging, lock state survives reload, a single click unlocks the
restored group, and ungrouping does not duplicate or lose paragraphs. Both
the identity-checkpoint baseline and the delegated-handler candidate passed
these checks. The complete candidate passed all 28 checks. Group interactions
now use the existing editor delegation rather than duplicate native handlers
attached to restored DOM nodes.

The search extension verifies two case-insensitive matches via browser CSS
highlights, single replacement, replacement of remaining matches, and reload
persistence. Search operations depend only on their DOM inputs and now have
a stable module-level identity. The candidate passed all 32 browser checks.

The prompt-context extension confirms cancellation resets the prompt and a
confirmed synthetic rename changes the displayed notebook title and persists
after reload. The provider and consumer hook now reside in distinct modules
sharing one context instance; the full candidate passed all 35 browser checks.
This does not validate every prompt option or account-backed operation.

## Image geometry and formatting regression

The extended fixture compares the visible resize outline to the selected
image after a preset, placement change and pointer drag; exercises above,
below and inline positioning; selects a second image and resizes it without
changing the first; closes the overlay; and checks persistence. The baseline
failed outline synchronization after the medium preset and above placement,
plus second-image selection and resizing. Those four checks pass on the
corrected build. Images remain owned by the contentEditable DOM while the
React overlay uses immutable measured geometry. Equivalent empty-class
attributes no longer trigger needless replacement of editor nodes. A single
document selection listener owns range capture; tests validate keyboard- and
mouse-selected bold/italic formatting after reload. All 49 browser checks
passed on the final candidate; touch gestures, every browser, and concurrent
external notebook edits have not been exhaustively tested.
