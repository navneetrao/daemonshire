# Daemonshire build plan

Daemonshire turns local coding sessions into a four-room tower. The scene shows who is working. The journal explains what each agent did.

## 1. Read local activity

[server.js](server.js) serves the app on loopback. [feeds.js](feeds.js) resolves provider folders and saves local preferences. [live.js](live.js) reads newly appended JSONL records and waits for incomplete lines to finish.

For History, index events by local calendar day and stream the selected range. Keep the current replay intact if an import exceeds its limits.

## 2. Normalize events

[web/parse.js](web/parse.js) maps Claude Code messages and Codex records to a shared event format. Match tool results to calls within each session. Preserve recorded timestamps, identify sub-agents and retain only the details the user enabled.

[workspace.js](workspace.js) reads Work Mode file metadata and optional helper markers. Keep estimated file groups separate from identified agents.

## 3. Animate the tower

[web/tower.js](web/tower.js) draws the scene on Canvas. A gnome keeps its number and lens color as it moves between rooms.

| Room | Activity |
| --- | --- |
| Observatory | Requests, file reads and research |
| Forge | Edits and failures |
| Alchemy Lab | Commands and tests |
| Skyport | Delegation, messages and replies |

Give each room five benches. Group overflow in the journal. Let waiting gnomes sleep and wake when input arrives. At ten active agents across both providers, offer separate Claude Code and Codex views.

## 4. Render the same activity in two tower views

Offer **3D Tower** by default and **2D Tower** as the only other view. Both use the same four paintings, character sheets, worker assignments and replay clock. Switching views keeps the selected session and playback position.

[web/diorama.js](web/diorama.js) projects the walls, floors, balconies and workers through a shared camera. [web/interiors.js](web/interiors.js) places parts of the paintings at different depths. The Observatory telescope stands on a stepped platform, the Skyport airship moves against the skyline, the Forge clock projects from the chimney and the Alchemy Lab vessel sits in front of its pipework. Limit rotation so the painted layers stay aligned.

Use a grounded fantasy RPG setting for the 3D view: individually projected stone slabs and timber planks, a stepped masonry foundation, cutaway ceiling joists and chain-hung lanterns. Give each room solid furnishings, including book tables, cargo chests, barrels, an anvil and potion bottles. Project their shadows onto the floors, with cool ambient light and warm local lantern pools. Keep these visual changes within the 3D renderer and retain Live startup, the two-option view menu and automatic idle animations.

Fit the tower between the controls. Collapse the compact journal when it would shrink the scene. In 3D, let users focus a room by clicking its background, fill the window, zoom up to 300% and pan. Apply the same camera transform to clicks on workers, medals and grouped sessions. Respect reduced motion during camera transitions and idle animations.

## 5. Connect playback and the journal

[web/app.js](web/app.js) coordinates Live, History and Demo. Smart tour compresses quiet gaps and holds brief appearances. Peak activity pauses on the busiest visible crew.

[web/activity.js](web/activity.js) follows a gnome’s request, actions and results up to the replay cursor. Seeking backward must hide later outcomes.

## 6. Build and verify

The repository includes the illustrations, character sheets and rendered owl. [tools/rook.py](tools/rook.py) rebuilds the mechanical sprites in Blender. After editing web sources or artwork, rebuild the offline page and run the tests.

```sh
node tools/standalone.js
npm test
```

[test/diorama.test.js](test/diorama.test.js) checks projection, parallax, selection and the offline assets. Keep both camera modules in the local server and standalone bundle.

Before release, check the following in the dashboard.

- Verify Live with a local session and replay a parallel build in History.
- Open [daemonshire.html](daemonshire.html) offline, pause Demo and switch between the two tower views. Confirm the timestamp and journal stay in sync.
- Rotate in both directions, focus each room and click a gnome after zooming and panning. Check full-window mode, the narrow layout and reduced motion.
