---
name: one-image-relight
description: Turn one 2D image into a web page you can relight live with the mouse (the "this is not 3D" effect). An image model draws seven pixel-aligned maps from the image (albedo, depth, normal, roughness, metallic, emission, motion mask) and the bundled single-file WebGL2 viewer shades a flat quad per pixel with shadows, highlights, rain, fog, lightning, depth of field and parallax. There is no 3D mesh. Use this skill whenever the user wants to relight a photo or illustration, make a light follow the cursor over an image, build a G-buffer or PBR maps from a single image, get depth and normal maps from an image and light it, make a 2.5D or fake-3D lighting demo, pastes a "this is not 3D" style video and asks how it is done or wants the same for their own image or character, or wants to record such a demo. Use it even if they never say G-buffer or WebGL. 中文触发词：一张图实时打光、给照片重新打光、让图片里的灯跟着鼠标动、图片转 G-buffer、从图片生成深度图法线图再打光、2.5D 打光、做一个「这不是 3D」那种演示。
---

# One-image relight

Make an ordinary picture into a web page that can be lit in real time. The idea in one sentence: the picture is only ever a flat quad filling the screen, but each pixel knows a few more things besides its color (how far it is from the camera, which way it faces, how rough it is, whether it is metal, whether it glows, whether it sways), so a shader can light it as if it were a real 3D scene. Each of those facts lives in a map that lines up pixel for pixel with the original, and an image model draws the maps from the original.

The result is a plain static folder: `index.html` plus eight images in `maps/`. Any static server can host it.

Talk to the user in their language. The viewer's interface is English by default and has a Chinese switch; set `"lang"` in `maps/config.json` to `"zh"` for a Chinese-speaking user.

## What you need

- **An image model that edits from a reference image** with high fidelity to that reference. Nano Banana (Gemini image), GPT Image, Seedream, Kling and similar all work. Use whichever one this environment already has. If there is none, tell the user one needs to be connected, or have them generate the seven maps in a web UI and hand you the files.
- **ffmpeg**, to resize and clean the maps. Without it, do the same operations with another image tool by following the comments in `scripts/prep_maps.sh`.
- **A browser**, ideally one you can drive yourself to open the page and take screenshots.
- Node and Playwright only for the optional recording step.

Image generation usually costs money or credits. Before starting, tell the user roughly how many images this takes: 1 base image (0 if they bring their own) plus 7 maps, plus 2 to 5 retries.

## Workflow

### 1. Settle the base image

If the user supplies an image, use it. If you generate it, or help them choose, these points decide how good the result looks:

- **Flat, even light.** Overcast or soft light is best. Hard shadows and strong highlights in the base stay in the picture and fight the new light. The dark, moody look comes from lowering exposure and ambient in the viewer, not from the base image.
- **Foreground, midground, background.** The bigger the depth differences, the more solid things look as the light sweeps across.
- **Light fixtures in frame, switched on.** Lanterns, lamps, string lights, candles, screens. They are detected as light sources and light their surroundings, which is the most striking part of the effect. Have them glow softly in the base image without throwing a hard pool of light on nearby surfaces: a lit fixture can be lifted straight out of the base image if the model fails to draw the emission map.
- **Mixed materials.** Some rough wall and cloth, some smooth glass and ceramic, some metal, so the highlights vary.
- **Something that can sway** (leaves, cloth, hair) makes use of the motion mask. Optional.
- Landscape 16:9, at least 2K. Portrait also works.
- When you generate the base image, ask for exactly one image if the tool lets you set a count (some return four by default), and use the base prompt template in `references/prompts.md`.
- Avoid tight close-ups of faces, small sharp text, shallow depth of field and motion blur. The model redraws faces when it paints the normal map, so they stop lining up, and blur gets lit as if it were a surface.

### 2. Look at the image and write an inventory

Open the base image and write down, for this picture: what is nearest and what is farthest; which way the left and right walls face; which surfaces are rough and which are smooth; what is bare metal; what emits light; what is soft enough to sway.

Do not skip this. All seven prompts need to name the actual objects in the picture. "Paint the metal parts white" makes the model guess. "The copper watering can on the table and the door handle" does not.

### 3. Generate the seven maps

Read `references/prompts.md`. It has the seven prompt templates, what to fill into each, and a worked example. The essentials:

- Pass **the base image as the reference** every time. Use the same model, the same aspect ratio, and 2K if resolution is selectable.
- The seven maps are independent. Submit them in parallel.
- Save them as `raw/base.png`, `raw/albedo.png`, `raw/depth.png`, `raw/normal.png`, `raw/roughness.png`, `raw/metallic.png`, `raw/emission.png`, `raw/motion.png` (any image extension).

### 4. Inspect every map, redo the failures

Open each map before assembling anything. Models fail in very consistent ways, and the "Acceptance and rescue" table in `references/prompts.md` says how to judge each map and whether a failure needs a new generation or can be fixed in post. The three most common:

- **Normal directions are reversed.** The left wall should lean red-pink, the right wall teal, upward faces green, camera-facing surfaces blue-violet. If the whole map is mirrored left to right, no regeneration is needed: set "Normal X" to Flip in the viewer. If only part is reversed (the sphere is right but the walls are wrong), regenerate and spell out the color of each wall in the prompt.
- **Emission comes back as a night photo.** It should be a pure black frame with only the emitters. Regenerate stressing "this is NOT a night photo", or raise the cleanup threshold.
- **The composition moved.** Outlines no longer match the base. Only regeneration fixes this.
- **A mask map is half photo.** Metallic, emission or motion comes back with the mask drawn in one part and the original photo in the rest, or as the untouched photo. Stronger wording does not fix this. Switch to the fallback in `references/prompts.md` ("When a mask will not come out"): have the model paint the target objects flat magenta and key that out, or take emission from the base image.

If the same map fails twice, change approach and do without it (see the priority below). Do not burn the user's credits on endless retries.

Priority of the maps: **depth and normal are required**. Albedo can be replaced by the base image. Roughness, metallic, emission and motion mask fall back to neutral values in the viewer and only cost one effect each. If the normal map will not come out right, delete it: the viewer derives one from the depth map, coarser but always pointing the right way.

### 5. Clean up and assemble

```bash
cp -R <this skill>/assets/viewer <project>/relight      # first time only: index.html + an empty maps/config.json
bash <this skill>/scripts/prep_maps.sh <project>/raw <project>/relight/maps
```

The script brings every image to one size and does three things models are bad at: it takes only the large-scale brightness from the model's de-lit albedo and keeps the fine detail of the original (the model's version tends to look like an illustration), it thresholds the metallic map to two tones, and it crushes the dark parts of the emission map to pure black. The thresholds and the fallback modes are tunable; see the header of the script. Rejected attempts can stay in `raw/` under other names (`_normal_v1.png`); only the exact names are read. To update the viewer in an existing project, copy only `index.html`, or the tuned `maps/config.json` is overwritten.

### 6. Verify and tune in a browser

Serve `relight/` with any static server (`python3 -m http.server 8000`, on a port that is actually free). Double-clicking `index.html` does not work, because browsers refuse local files as WebGL textures.

Check it yourself instead of asking the user to look:

1. No console errors other than a 404 for a map you chose to leave out. `__state().loaded` lists the images that exist and `__state().lights` lists the detected emitters.
2. Click each of the seven thumbnails at the bottom. Every map should line up with the final picture.
3. Switch View to "Clay lighting" and put the light to the left of something round or clearly oriented: its left side should be the bright one. If the right side lights up, set "Normal X" to Flip. If up and down are swapped, set "Normal Y" to Flip. The light's distance follows the pixel under the pointer, so with the pointer beside an object the light sits back on the wall and the object's front goes dark. Raise "Height" to about 0.6 for this check, or keep the pointer on the object itself.
4. Back in the Final view, sweep the light across the subject, the walls and the floor, take a few screenshots and look for large dead-black areas, odd dark patches on the subject when the light is close, and dark rims around objects.

Then tune the defaults for this picture. Maps drawn by a model are less exact than a renderer's, so the settings have to accommodate them. `references/viewer.md` lists what each setting does and which one to change for which symptom. For an interior, set `wet` to 0 and use `rainDepth` to keep rain outside the windows (see "Indoor scenes" there). Rules of thumb: normal strength 0.5 to 1.0, relief 0.3 to 0.5 and parallax 0 to 0.015 are safe; pushing exposure negative and lowering ambient is what makes the light read as bright.

Write the title, language and defaults to `maps/config.json` (the "Export settings" button on the page produces the same file, so users can tune and export on their own):

```json
{ "title": "Cat in the greenhouse", "lang": "en", "defaults": { "intensity": 2.5, "exposure": -0.85, "normal": 0.48 } }
```

`title` may also be `{ "en": "...", "zh": "..." }` so it follows the language switch.

### 7. Hand over

Tell the user how to open it (the address), how to use it (move the mouse to light, click to pin, scroll to raise or lower the light, thumbnails show each map, the panel on the right tunes everything, "Export settings" saves), and how many images were generated. State the flaws that remain plainly, for example which map does not line up or where the picture breaks when the light gets close.

## Explaining it to the user

Most users arrive because a demo looked like magic. Three plain statements are enough: there is no 3D model, only one image; seven more images record how far away each pixel is, which way it faces and what it is made of; the light is computed live in the browser, which is why it can follow the mouse. Say the limit as well: the camera cannot go around to the side, because the back of things does not exist.

## Optional: record a demo video

`scripts/record.cjs` records a 27-second, 1920×1080, 60 fps demo frame by frame: the light sweeps the picture, the scroll wheel changes its height, the seven maps are clicked through, clay lighting, wetness and rain go up, a thunderstorm, and the light comes to rest on the subject. Usage and dependencies are at the top of the script. Two positions depend on the scene: `--hero` is where the subject is, `--pin` is a good spot on the ground to park the light. `--lang zh` records the Chinese interface. To change the moves, edit the "Choreography" block.

Pull a few frames and look at them before delivering. The page makes no sound, so the video is silent; add audio separately if wanted (a rain bed, and thunder about 0.3 s after each lightning flash; the script prints the flash times).
