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

## 4. Connect playback and the journal

[web/app.js](web/app.js) coordinates Live, History and Demo. Smart tour compresses quiet gaps and holds brief appearances. Peak activity pauses on the busiest visible crew.

[web/activity.js](web/activity.js) follows a gnome’s request, actions and results up to the replay cursor. Seeking backward must hide later outcomes.

## 5. Build and verify

The repository includes the illustrations, character sheets and rendered owl. [tools/rook.py](tools/rook.py) rebuilds the mechanical sprites in Blender. After editing web sources or artwork, rebuild the offline page and run the tests.

```sh
node tools/standalone.js
npm test
```

Verify Live with a local session, replay a parallel build in History, then open [daemonshire.html](daemonshire.html) without the server and check Demo.
