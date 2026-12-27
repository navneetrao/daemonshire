# Daemonshire build plan

Daemonshire turns local coding sessions into a four-room tower. The scene shows who is working. The journal explains what each agent did.

Updated December 26, 2026. The design below reflects the implemented 3D tower and the [v2 screenshot used in the README](web/demo.png). Preserve this baseline when extending the scene.

## 1. Read local activity

[server.js](server.js) serves the app on loopback. [feeds.js](feeds.js) resolves provider folders and saves local preferences. [live.js](live.js) reads newly appended JSONL records and waits for incomplete lines to finish.

For History, index events by local calendar day and stream the selected range. Keep the current replay intact if an import exceeds its limits.

## 2. Normalize events

[web/parse.js](web/parse.js) maps Claude Code messages and Codex records to a shared event format. Match tool results to calls within each session. Preserve recorded timestamps, identify sub-agents and retain only the details the user enabled.

[workspace.js](workspace.js) reads Work Mode file metadata and optional helper markers. Keep estimated file groups separate from identified agents.

## 3. Animate the tower

[web/tower.js](web/tower.js) coordinates the scene, assigns workers and composites the rendered tower onto the main canvas. A gnome keeps its identity, number, appearance and lens color as it moves between rooms.

| Position | Room | Activity |
| --- | --- | --- |
| Upper left | Skyport | Delegation, messages and replies |
| Lower left | Forge | Edits and failures |
| Upper right | Observatory | Requests, file reads and research |
| Lower right | Alchemy Lab | Commands and tests |

Each room has five workstations. Group overflow in the journal. Let waiting gnomes sleep and wake when input arrives. At ten active agents across both providers, offer separate Claude Code and Codex views. Keep the same physical room arrangement in both tower views, while retaining the established room IDs used by the journal and activity mapping.

## 4. Build the moonlit twin towers

Offer **3D Tower** by default and **2D Tower** as the only other view. Both share session state, worker assignments, identity colors and the replay clock. Switching views preserves the selected session and playback position. The 3D view uses modeled architecture and articulated characters; the 2D view retains the paintings and sprite sheets.

### Structure and silhouette

[web/tower-shell.js](web/tower-shell.js) builds two substantial stone keeps separated by a deep ravine. Use dressed stone blocks, recessed mortar, timber floors, brass trim, weathered copper roofs, leaded glass and warm lanterns. Octagonal beacon towers and smaller watchtowers frame the open rooms. The animated central clock and four honors medallions sit above the lower crossing.

The Skyport terrace covers the full width of the Forge beneath it. The Observatory sits on a raised drum above Alchemy. Both lower halls share one floor level, with different room widths. Keep their sills, bridge landings and floor planes level when the camera rotates.

[web/tower-foundation.js](web/tower-foundation.js) gives each keep its own rocky outcrop and masonry supports. Carry the ravine down between them, keeping the mountain sky visible through the gap. The lower footbridge connects the workshops; the upper clock bridge connects the terraces. Both crossings must meet real passages through the towers.

### Four modeled interiors

[web/rooms.js](web/rooms.js) loads the Three.js renderer and the four room builders. The overview openings and focused room views reuse the same interior scenes and worker rigs.

| Room builder | Design to preserve |
| --- | --- |
| [Skyport](web/skyport.js) | An open stone quay, a red airship with rigging and mooring equipment, cargo, barrels, navigation instruments and an animated spyglass station. |
| [Observatory](web/observatory.js) | A copper dome with moving shutters, telescope, meridian ribs, stepped platforms, bookshelves and research tables. Keep the moon visible through the open dome. |
| [Forge](web/forge.js) | A broad masonry workshop with hearth, anvil, bellows, quenching trough, tools, workbenches and a spiral entrance stair. Firelight, sparks, steam and wet stone support the working scene. |
| [Alchemy Lab](web/alchemy.js) | A moonlit apothecary with a rose window, deep stone arcade, central glass retort, copper pipework, mixing hearth, distillation equipment, herbs, fungi and bottle racks. |

Alchemy vessels have separate hollow glass, liquids and stoppers. Keep liquid surfaces level as vessels tilt, and retain colored tinctures, menisci, bubbles and reflected light. The overview uses a cheaper glass treatment; the focused room preserves the detailed transmission and refraction.

### Lighting and rendering

Use the shared star field and mountain panorama across the two terraces. Balance cool moonlight through windows against warm hearths, beacons and hanging lamps. Stone, wood, metal and cloth need readable surface relief and roughness. Preserve contact shadows, reflected light on metal, restrained glow and localized haze.

The overview uses a shared orthographic camera, with perspective lenses inside the room openings. [web/tower-camera.js](web/tower-camera.js) supplies projection and picking so the masonry, interiors and hit areas stay aligned through rotation, zoom and pan. Batch static geometry, cache textures, and share the WebGL context and lighting pass across rooms.

Keep startup on a loading mark until the first WebGL frame is ready. If WebGL is unavailable or rendering fails, retain the usable painted fallback. [web/diorama.js](web/diorama.js) and [web/interiors.js](web/interiors.js) provide the painted projection and layered interior treatment.

## 5. Give the crew grounded movement

[web/forge-workers.js](web/forge-workers.js), [web/gnome-head.js](web/gnome-head.js) and [web/gnome-faces.js](web/gnome-faces.js) build the shared articulated crew. Preserve the three distinct face sculpts, fitted hats and goggles, textured clothes, expressive eyes and beards, and individually shaped hands. Character identity and provider tint must survive station changes and pooled bridge rigs.

Tools belong in the hands: fit grips to hammers, bellows, writing instruments and flasks. Align telescope and spyglass eyepieces to the worker's eye without intersecting the hat or nose. Stow bench equipment while walking and blend back into the working grip on arrival.

[web/tower-routes.js](web/tower-routes.js) authors routes through the Observatory library stair, Skyport causeway, Forge spiral stair and Alchemy arcade. Plant boots on actual treads and floors, roll heel to toe, slow before bends and stairs, and turn without snapping or sliding. Use the lower bridge only for Forge–Alchemy transfers; other cross-tower trips use the upper crossing. Stagger arrivals, preserve station reservations during transfers, and clear stale movement when seeking.

[web/tower-birds.js](web/tower-birds.js) and [web/tower-effects.js](web/tower-effects.js) place courier owls on real perches. Flights launch forward before climbing, bank with the route, alternate stronger wing strokes with brief glides, and lower the feet for touchdown. Allow a grounded turn before departure. Owl flights take about 2.8 seconds, with a short landing interval; new events must not restart an active flight midair. Keep courier and reward effects tied to recorded events, and clear them when rewinding or seeking.

## 6. Keep navigation calm and predictable

Fit the tower between the measured header and footer edges. Collapse the compact journal when it would shrink the scene. Clicking a room background focuses that room; clicking its background again or pressing Escape returns to the overview. Support rotation, full-window mode, zoom up to 300% and panning.

Room entry and exit use the same smooth transition of about one second (`roomTransitionSeconds = .95`). Camera transitions continue while session playback is paused. Respect reduced motion, and apply the final camera transform consistently to worker, medal and grouped-session hit testing.

## 7. Connect playback, the journal and music

[web/app.js](web/app.js) coordinates Live, History and Demo. Smart tour compresses quiet gaps and holds brief appearances. Peak activity pauses on the busiest visible crew.

[web/activity.js](web/activity.js) follows a gnome's request, actions and results up to the replay cursor. Seeking backward must hide later outcomes. Use **Expand Journal** and **Collapse Journal** for the side panel. Keep the journal, activity log, replay calendar and report visually consistent with the dark tower UI, warm text and brass accents.

Use one shared footer panel with clearly labeled **Session playback** and **Music** groups. Place them alongside each other on wide screens and wrap within the same panel on narrow screens. Session controls include the replay timeline or live status, playback, speed and tower view controls. Leave Live through the mode buttons rather than a separate **Stop live** control.

[web/music.js](web/music.js) plays the five selected background tunes: **Embers**, **After Hours**, **Daybreak**, **Copper Kettle** and **Lanterns**. Show names without numbering. Provide Play/Stop, a volume slider and a tune selector. Loop the selected tune independently of session playback, start with music off and volume at 30%, and switch recordings without overlapping them. Bundle the five MP3s from [web/music](web/music) for local and offline use.

## 8. Build and verify

The repository includes the Three.js engine, modeled scene code, textures, paintings, character sheets and music. [tools/rook.py](tools/rook.py) rebuilds the legacy mechanical sprites in Blender. Keep the local server's asset allowlist and MIME types aligned with the renderer's modules, textures and audio; support byte ranges for MP3 playback.

[tools/standalone.js](tools/standalone.js) embeds the same assets, music and lazy 3D modules in [daemonshire.html](daemonshire.html). After editing web sources or bundled artwork or audio, rebuild the offline page and run the tests:

```sh
node tools/standalone.js
npm test
```

The relevant regression coverage includes [tower layout and picking](test/tower-overview.test.js), [startup and fallback](test/tower-startup.test.js), [painted camera transitions](test/diorama.test.js), [walking and crossings](test/tower-traffic.test.js), [character rigs and grips](test/gnome.test.js), [room instruments and glass](test/rooms.test.js), [courier motion](test/tower-effects.test.js), and [music playback and offline audio](test/music.test.js).

Before release, check the following in the dashboard.

- Verify Live with a local session and replay a parallel build in History.
- Open [daemonshire.html](daemonshire.html) offline, pause Demo and switch between the two tower views. Confirm the timestamp and journal stay in sync.
- Rotate in both directions and confirm both workshop floors stay level, the terraces cover their halls, and neither bridge clips through its piers.
- Enter and leave each room, including while playback is paused. Check the slower transition, full-window mode, zoom, pan, gnome selection, medallions and grouped-session selection.
- Follow workers over stairs and both crossings; inspect planted boots, turns, tool grips, eyepiece alignment and transitions into work or rest.
- Inspect dome shutters, airship movement, forge effects, glass and liquid levels, owl takeoff, glides and landing. Check pause, seek and rewind behavior.
- Verify the shared footer and readable journal on desktop and narrow screens. Test reduced motion and the painted fallback.
- Play, stop, switch and loop all five tunes, adjust volume to zero and back, and confirm session playback remains independent. Repeat with the offline page.
- Keep the [README screenshot](web/demo.png) aligned with the current visual design.
