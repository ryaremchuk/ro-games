# Wind garden · Cloud Paws level 8

Run the app with `npm run dev`, open `/ro-games/#/cloud-paws` and select 8. The 3D stage uses WebGL 2 and loads separately from the Phaser courses. All resources are local, with the same Vite base and offline manifest as the other games.

The route is driven by `journey.ts`. At the normal walking speed of 4 units per second the uninterrupted path takes two minutes. At each of two hubs, either optional trip lasts another 45 seconds of travel and returns to the same hub. Finishing both different trips at a hub unlocks the matching headpiece. Flags, sparks and clothing are local to an attempt. Completing the main route banks one persistent star with the shared level picker.

- In auto, tap to jump. Tap once more in midair for a second jump on foot or on the raft. Near a descending garland the same tap ducks. Tap to lift the whale through the rings. In the balloon, tap the burner near each pair of lanterns to light them. At a hub, touch the left destination, the road or the right destination.
- In manual, drag on the left to steer, tap or hold on the right to jump, then tap again for a second jump. Walk onto a side dock to enter it. Keyboard movement uses arrows or WASD, with Space for the action. Choose a direction in auto with the arrows.
- `npm test -- src/games/cloud-paws` covers progression, retries, mode changes, optional trips, timing and rewards. `npm run e2e -- e2e/wind.spec.ts` exercises the WebGL surface in Chromium.

The original models use metres, right-handed Y up and forward along negative Z. Rebuild from the repository root using Python 3 and the installed Node dependencies.

```sh
(cd src/games/cloud-paws/wind && python3 ../../../../tools/wind/bunny.py && python3 ../../../../tools/wind/transport.py && python3 ../../../../tools/wind/beetles.py)
node tools/wind/thread.mjs
```

The RGB swatch holds tangled fibres, plain weave and felt depth. Shaders combine these differently on the body, felt props, soil, planks and cave path. The renderer batches the scenery, reuses figure meshes, caps the pixel budget and lowers the scale after sustained slow frames. Check performance on the target iPad before tuning that cap.
