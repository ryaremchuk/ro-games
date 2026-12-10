# Ro Games visual style

Ro Games is a picture-led arcade for a child who is still learning to read. The launcher feels like a linen play mat with felt game patches. Inside each game, use the same friendly shapes, tactile surfaces, and clear feedback with a palette and setting that suit the activity.

## What the games share

- Use rounded, readable silhouettes. Give characters an expressive face and enough contrast to read at their actual play size, especially on a phone. Use a small warm catchlight in open eyes, soften nostrils and other facial marks, and reserve closed crescents for sleep, blinks, and joy. Use soft contact shadows to make props feel solid.
- Use felt for patches and soft characters, linen for quiet surfaces, matte clay for molded shapes, and wood where it belongs to an object such as a slingshot or instrument. Give each scene one or two prominent materials.
- Let key objects carry the richest color and detail. Keep the area behind a target, trajectory, or puzzle quiet. Save stronger lighting and larger flourishes for feedback and celebrations.
- Keep the same visual language for the home button, level badge, loading screen, and retry action. The cream house is actionable. The plum badge with a gold star shows progress. The launcher uses the same star for earned levels.
- Make touch targets generous and keep layouts comfortable in iPad portrait, iPad landscape, and wide phone landscape. Respect the safe areas. Give tap, selection, and success distinct, gentle visual responses. Support reduced motion in the shared interface.
- Use pictures, shape, motion, and sound to explain play. Preserve the existing cues when color, count, position, or shape is part of the task. Keep accessible names on interactive controls.

## Where games can differ

The shell starts with linen `#f8e7ca`, cream `#fff8e8`, and plum `#46314f`. Give each game its own setting, foreground palette, and visual rhythm. Animal Band has a plum theater. Pixel Studio uses a paper album on rose linen, with the page given most of the room and the paints grouped by hue. Slingshot Birds uses carved wood and a felt forest with different day and moon lighting.

Stage art around gameplay. Keep scenery separate from sprites and controls so it can reflow across aspect ratios. Match illustrated parts to their actual anchors and hitboxes, especially on moving rigs. Preserve the game’s progression, gestures, and feedback when replacing visuals.

## Working references

- Use the sewn edges, warm light, and distinct tile colors on the [launcher covers](../src/launcher/art/) as the reference for entering a game.
- Use the [Slingshot Birds artwork](../src/games/slingshot/art/) as the reference for tactile foreground objects, a softly layered setting, and lighting that follows the scene.
- Reuse [shared artwork](../src/shared/art/) and [shared interface styles](../src/shared/Interface.css) for controls and states used across games.

Review artwork in a running game at its play size. Check the most important action in motion, then check another orientation for clipping, legibility, and clear touch targets.
