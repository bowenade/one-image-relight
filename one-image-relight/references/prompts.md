# Prompts for the seven maps

Contents: base image · shared opening · seven templates · when a mask will not come out · worked example · acceptance and rescue · notes on switching models

Write the prompts in English whatever language the user speaks. Image models understand rendering terms such as albedo, normal map and roughness far more reliably in English.

## Base image

Only needed when the user has no image. Describe the scene, then add the constraints that make it relightable:

```
{the scene: place, subject, props, what is outside}. {light fixtures} are switched on and glow softly, but they do not cast a strong pool of light or hard shadows on nearby surfaces. Soft, even, low-contrast ambient light over the whole scene, every area readable, no deep black shadows, no blown highlights. Clear foreground, midground and background. Everything in sharp focus, no depth-of-field blur, no motion blur. Photorealistic, natural materials: {rough things}, {smooth things}, {a few metal things}. {aspect ratio, e.g. 16:9} landscape.
```

Ask for one image. The dark mood is added later in the viewer; a dark base image cannot be relit.

## Shared opening

Every prompt starts with this paragraph and then continues with its own part. Its only job is to force the model to keep the composition still. A map that shifts by a few pixels shows up as bright or dark rims around objects once it is lit.

```
Convert the reference photo into a technical render pass for a 3D compositing pipeline. The output must be pixel-aligned with the reference: identical camera, identical framing, identical {aspect ratio, e.g. 16:9} aspect ratio, every object outline in exactly the same place, nothing added, nothing removed, nothing moved. No text, no labels, no borders.
```

## Seven templates

Fill the braces from the inventory written in step 2. Name the actual objects in the picture.

### albedo

The color of things with the lighting removed.

```
Output the ALBEDO / base color pass: a photorealistic de-lit version of the same photo. Keep every bit of photographic texture detail exactly as in the reference: {textured things, e.g. wood grain, stone tile cracks, fur strands, leaf veins}. Do NOT simplify into flat vector shapes or illustration. Only remove the lighting: lift all shadows and ambient occlusion, remove highlights, reflections and glow, so every surface has uniform even brightness as if lit equally from all directions. {all light fixtures, e.g. The paper lantern and the oil lamp} are switched off.
```

### depth

White is near, black is far. The viewer reads it that way.

```
Output the DEPTH pass: a smooth grayscale depth map. Nearest surfaces are pure white, farthest are pure black, linear in distance. {nearest things} are brightest, {extended surfaces such as the floor or table top} fades gradually into the distance, {midground, e.g. the back wall} are dark gray, {farthest, e.g. outside the windows} is almost black. No surface texture, no lighting, no patterns, only distance. Object silhouettes stay crisp, including {fine outlines, e.g. individual leaves}.
```

### normal

Which way each surface faces. This is the map that goes wrong most often. The directions have to be spelled out; with just "standard normal map" the model picks a convention at random.

```
Output the NORMAL pass: a camera-space surface normal map in the standard OpenGL convention used by Blender and Unreal, encoded as RGB = (X*0.5+0.5, Y*0.5+0.5, Z*0.5+0.5) where +X points to the right of the image, +Y points up and +Z points toward the camera. Be strict about direction: a surface whose face is turned toward the RIGHT side of the image is reddish-pink (high red), a surface turned toward the LEFT side of the image is teal-cyan (low red). So {the wall or object side on the left of the picture}, which faces right, must be reddish-pink, and {the one on the right}, which faces left, must be teal-cyan. {camera-facing surfaces, e.g. the back wall} are light blue-violet (128,128,255). Upward-facing surfaces ({floor, table top}) are bright green-tinted, downward-facing are dark purple. Round objects such as {round things in the picture} show a full smooth sphere gradient: right edge red-pink, left edge teal, top green, bottom purple, center blue-violet. Include fine surface detail: {textures}. {the subject} must keep exactly the same pose, head direction and outline as in the reference photo, traced pixel for pixel. No lighting, no original colors.
```

### roughness

White is rough, black is smooth.

```
Output the ROUGHNESS pass: a grayscale map where white means fully rough and matte, black means perfectly smooth and mirror-like. {rough: walls, cloth, fur, raw wood} are light gray to white. {medium: stone, matte paint} are mid gray. {fairly smooth: leaves, leather} are medium-dark gray. {very smooth: glass, glaze, polished metal, water} are very dark. No lighting, no original colors.
```

### metallic

Only bare metal is white, everything else is black. Glass, ceramic and water are not metal.

```
Output the METALLIC pass as a strict two-tone mask image with no photographic content at all. Fill the whole frame with pure black #000000 first. Then paint pure white #FFFFFF only on bare metal objects: {name each metal object}. {things likely to be painted by mistake, especially glass, and the other main objects} must be pure black. No gray, no shading, no texture, no leftover photo.
```

If the picture has no metal, skip this map. The viewer treats a missing one as all black.

### emission

A pure black frame with only the emitters themselves. The viewer finds the brightest blobs in this map and turns them into light sources.

```
Output the EMISSION pass as a mask image on a flat pure black #000000 background. This is NOT a night photo: do not render the room or any lit surface. Only the light-emitting surfaces themselves appear, in their emitted color, exactly where they are in the reference: {name each emitter with its color and shape, e.g. the round paper lantern (warm white disc), each tiny bulb of the fairy-light string (small warm yellow dots), the flame inside the oil lamp (small warm orange shape)}. Every other pixel is flat pure black with no glow, no halo, no light spill and no visible objects.
```

Whether windows count as emitters depends on the mood wanted. Included, they stay bright and light the room. Left out, the night scene is darker and more dramatic.

### motion mask

White sways, black stays still.

```
Output a MOTION MASK pass: a black and white mask. Pure white for everything soft that would sway in wind: {leaves, vines, cloth, hair, trees outside}. Brighter at the tips, slightly gray near stems or attachment points. Pure black for everything rigid: {walls, floor, furniture, the subject, light fixtures}. Crisp silhouettes.
```

Paint the subject (a person, an animal) black. Letting it sway makes it wobble like jelly.

## When a mask will not come out

The three mask maps (metallic, emission, motion) ask the model for a mostly black frame, and some models cannot do it: part of the frame is a correct mask and the rest is the original photo, or the photo comes back untouched. Repeating the prompt with stronger wording gives the same failure. These models are usually reliable at editing the photo in place, so ask for that instead.

**Metallic and motion: paint, then key.** Have the model paint the target objects a flat color the scene does not contain and leave everything else alone:

```
Edit the reference photo. Repaint ONLY these objects as flat, solid, pure magenta #FF00FF silhouettes with no shading, no highlights and no texture: {name each bare metal object | each soft thing that sways}. Every other pixel of the photo stays exactly as it is: same camera, same framing, same colors, nothing moved, nothing added, nothing removed.
```

Save the result under the usual name (`raw/metallic.png`, `raw/motion.png`) and run the cleanup with `MTL_MODE=key` or `MOT_MODE=key`. The script turns magenta into white and everything else into black.

**Emission: take it from the base image.** If the fixtures are lit in the base image, no generation is needed. Run the cleanup with `EMISSION_MODE=base`, which keeps only the brightest pixels of the base. Other bright things (a white page, a highlight on metal, city lights outside) come along, so pass `EMI_KEEP` with one box per real fixture, as fractions of the picture: `EMI_KEEP="0.18,0.28,0.20,0.12 0.63,0.56,0.12,0.10"`. This costs nothing and is aligned with the base by construction.

## Worked example

Base image: a glass greenhouse, an orange cat lying on a wooden table, string lights on the left wall, a paper lantern hanging from the ceiling, an oil lamp on a stool, a black steel-framed glass door in the back wall, woods outside.

The normal prompt, filled in (the others follow the same pattern):

```
…So the wall on the LEFT side of the room, which faces right into the room, must be reddish-pink, and the wall and windows on the RIGHT side of the room, which face left into the room, must be teal-cyan. The back wall and door facing the camera are light blue-violet (128,128,255). Upward-facing surfaces (floor, table top, bench top) are bright green-tinted, downward-facing are dark purple. Round objects such as the paper lantern show a full smooth sphere gradient… Include fine surface detail: wood grain, stone tile seams, leaf shapes, cat fur volume. The cat must keep exactly the same pose, head direction, ear position and outline as in the reference photo, traced pixel for pixel. No lighting, no original colors.
```

The metallic prompt named "the copper watering can, the iron bucket under the table, the brass base of the oil lamp, the thin steel bars of the door and windows (only the bars, the glass between them stays black), the door handle, the roof beams", and listed "all plants, pots, walls, floor, rug, wooden furniture, the cat, cups, bottles, the paper lantern, window glass, the woods outside" as required pure black. The first attempt did not have the sentence about glass and the whole window came back white.

This set took five regenerations: normal twice, albedo once, metallic once, emission once.

## Acceptance and rescue

| Map | What a good one looks like | Common failure | How to rescue |
|---|---|---|---|
| All | Outlines coincide with the base | Composition moved, objects redrawn | Regenerate. Repeat "traced pixel for pixel" for the object that moved |
| Albedo | No cast shadows or highlights, even brightness | Looks like an illustration, detail smoothed away | No regeneration. The cleanup script's default mix mode exists for this |
| Albedo | Same | Shadows still there | Regenerate once. If still bad, use `ALBEDO_MODE=base` to take the base image as is |
| Depth | Near white, far black, floor is a smooth gradient | Black and white inverted | No regeneration. Invert with ffmpeg `negate` |
| Depth | Same | Carries surface patterns or lighting | Some soft shading inside an object is tolerable if the order is right. Check the order: read the gray level at a few points from near to far (front of the floor or table, objects on it, back wall, outside) and confirm it only goes down. Regenerate stressing "only distance" if the order is wrong or surface patterns show. A depth estimation model (Depth Anything and similar) is also fine here |
| Normal | Left wall red-pink, right wall teal, up green, front blue-violet, spheres show the full gradient | Whole map mirrored left to right | No regeneration. Set "Normal X" to Flip in the viewer and write `flipX` into config.json |
| Normal | Same | Partly right, partly reversed | Regenerate and state the color of every wall |
| Normal | Same | Subject's face or pose redrawn | Regenerate once. Models mostly cannot fix this, so cover it by lowering normal strength to about 0.5 |
| Roughness | Grayscale, glass and metal very dark, walls and cloth very light | Inverted | Invert |
| Metallic | Almost all black, only metal white | Glass painted white, a small patch of the photo left in | Regenerate naming what must be black. Small leftovers are removed by the `MTL_CUT` threshold |
| Metallic, motion | Same | A large part of the frame is still the photo | Do not repeat the prompt. Use paint-then-key ("When a mask will not come out") |
| Emission | Pure black with only the emitters | Came back as a night photo | Regenerate stressing NOT a night photo, or raise `EMI_CUT` (default 140, up to 200) |
| Emission | Same | The photo comes back untouched, or it never comes out clean | Use `EMISSION_MODE=base` if the fixtures are lit in the base image. Otherwise delete the map; the only loss is that fixtures do not light the scene |
| Motion mask | Soft things white, rigid things black | Subject painted white | Regenerate naming the subject as required black |

A quick alignment check: bring the map and the base to the same size, put them side by side or overlay them half transparent, and watch the subject's outline and straight lines (door frames, table edges).

## Notes on switching models

- Ask for one image per job when the tool has a count setting. Some default to four and charge for four.
- Some models reject an aspect-ratio parameter. State the ratio in the prompt only and let the cleanup script unify the sizes.
- Some models redraw the reference instead of editing it, and the maps never line up. Such a model is the wrong tool for this; switch to an editing model.
- A regeneration is not always better than the first attempt. Keep both and use the better one. Rename the one you set aside with a leading underscore (`_normal_v1.png`); the cleanup script only reads the exact names.
- When seven jobs are submitted in parallel, some services rate-limit or fail a status query. Wait a few seconds and query again. Never resubmit a generation because a query failed, or the user is charged twice.
