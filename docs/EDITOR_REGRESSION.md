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
