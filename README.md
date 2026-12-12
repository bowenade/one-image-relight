# one-image-relight

**English** | [中文](README.zh.md)

Turn one 2D image into a web page you can relight with the mouse. There is no 3D model. The whole picture is a single flat quad filling the screen.

**Live demo: [one-image-relight.vercel.app](https://one-image-relight.vercel.app)**. Move the mouse on a computer, drag a finger on a phone.

![demo](docs/demo.gif)

This is a skill for Claude. Once it is installed, tell Claude "make this image relightable with the mouse" and it works through the whole process.

## How it works

One image, plus seven maps that an image model draws from it, each lined up with the original pixel for pixel:

| Map | What it records |
|---|---|
| Albedo | The color of things with the lighting removed |
| Depth | How far each pixel is from the camera |
| Normal | Which way each surface faces |
| Roughness | Whether a surface is rough or smooth |
| Metallic | Whether it is metal |
| Emission | What gives off light |
| Motion mask | What sways |

A WebGL2 shader lights the picture per pixel from these eight images. Depth says what is in front of what, the normal map says which way each surface faces, and from that a light that follows the mouse gets its shading, highlights and shadows. Rain, fog, lightning, depth of field and parallax come out of the same maps. The brightest spots in the emission map are picked up as light sources, so the lantern and the lamp in the picture light their surroundings.

The limit: the camera cannot move around to the side, because the back of things does not exist.

## Try it

The quickest way is the live demo above. To run it locally, the repo carries the same scene, a cat in a greenhouse.

```bash
git clone https://github.com/bowenade/one-image-relight.git
cd one-image-relight/example
python3 -m http.server 8000
```

Open http://localhost:8000 . Move the mouse to light the scene, click to pin the light, scroll to raise or lower it, click the seven thumbnails at the bottom to see each map, and tune everything in the panel on the right. The button in the top bar switches the interface between English and Chinese.

Double-clicking `index.html` does not work. Browsers refuse local files as WebGL textures, so it needs a local server like the one above.

![screenshot](docs/preview.jpg)

## Install

Copy the `one-image-relight` folder into Claude's skills directory:

```bash
cp -R one-image-relight ~/.claude/skills/
```

For the Claude desktop app or claude.ai, download `one-image-relight.skill` from Releases and upload it where skills are managed.

## Requirements

- An image model that edits from a reference image with high fidelity. Nano Banana, GPT Image, Seedream and similar all work. Claude uses whichever one your environment already has.
- ffmpeg, to resize and clean the maps.
- Image generation costs money or credits. One scene is 1 base image plus 7 maps, plus 2 to 5 retries.

## Usage

Say something like this to Claude:

- "Make this image into a page where the light follows the mouse"
- "Generate a desk at night, then make it relightable"
- "I saw a 'this is not 3D' video. Do the same with my picture"

Claude looks at the image and lists what is in it, generates the seven maps, checks each one, cleans them, loads them into the viewer, verifies the page in a browser, and gives you the address.

## What makes a good base image

- Flat, even light. Overcast or soft light is best. Hard shadows in the base fight the new light.
- A foreground, a midground and a background.
- Light fixtures in the frame.
- A mix of rough, smooth and metal surfaces.
- Avoid tight close-ups of faces. The model redraws the face when it paints the normal map and it stops lining up.

## What is in the repo

```
one-image-relight/        the skill
├── SKILL.md              the workflow
├── references/           seven prompt templates and an acceptance table, viewer settings
├── assets/viewer/        the viewer, a single web page with no dependencies
└── scripts/              map cleanup script, demo recording script
example/                  a finished example scene
docs/zh/                  Chinese translation of the skill text, for reading
```

The images in the example are AI-generated.

## Known flaws

- Maps drawn by a model are less exact than a renderer's. With the light very close, unnatural dark patches can appear on the subject. Lowering "Normal strength" and raising "Height" helps a lot.
- The normal map fails most often, usually with left and right reversed. The workflow has a dedicated check for it and the viewer has flip switches.

## License

MIT
