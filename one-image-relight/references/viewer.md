# The viewer

`assets/viewer/index.html` is a single-file WebGL2 page with no dependencies. The maps and `config.json` live in the `maps/` folder next to it. The interface is English by default with a Chinese switch.

Contents: files · which map drives what · settings · indoor scenes · symptoms · automation hooks · changing the code

## Files

```
relight/
├── index.html
└── maps/
    ├── base.jpg        the original image
    ├── albedo.jpg      albedo
    ├── depth.png       depth (white near, black far)
    ├── normal.png      normal (OpenGL convention: +X right, +Y up, +Z toward the camera)
    ├── roughness.jpg   roughness (white rough)
    ├── metallic.jpg    metallic (white metal)
    ├── emission.jpg    emission (black background)
    ├── motion.jpg      motion mask (white sways)
    └── config.json     { "title": "...", "lang": "en", "defaults": { setting: value } }
```

The maps do not have to be exactly the same size, but it is better if they are. A missing map gets a neutral value: no albedo means the base image is used, no normal means one is derived from depth, and the rest fall back to "neither rough nor smooth, not metal, not glowing, not swaying".

Dropping seven images onto the page also loads a scene. Files are matched by keywords in their names (albedo, depth, normal, rough, metal, emis, motion, base).

`config.json`:

- `title`: a string, or `{ "en": "...", "zh": "..." }` to follow the language switch.
- `lang`: `"en"` or `"zh"`, the language the page opens in. A `?lang=zh` or `?lang=en` in the URL and the visitor's own last choice both override it.
- `defaults`: only the settings that differ from the built-in defaults.

The "Export settings" button writes the current settings to this file and copies it to the clipboard.

## Which map drives what

| Map | Used for |
|---|---|
| Depth | Where each pixel sits front to back: light falloff, shadows (stepping through the depth map looking for occluders), darkening in creases, distance fog, parallax, depth of field, rain hidden behind foreground objects, light shafts |
| Normal | Surface orientation: diffuse shading and the direction of highlights |
| Albedo | The color shown when the light hits |
| Roughness | Whether highlights are tight or spread out; smooth surfaces reflect more when wet |
| Metallic | Whether highlights take on the object's own color |
| Emission | Added straight to the picture and feeds bloom; up to six of the brightest blobs become point lights that light their surroundings (small dots close together merge into one) |
| Motion mask | Pixels in the white areas are displaced slightly over time |

Where the light is: it follows the pointer horizontally and vertically, and its distance is the depth of the pixel under the pointer raised toward the camera by "Height". So the light always hovers in front of whatever it points at.

## Settings

The name is the key used in `config.json`; the panel label is in parentheses.

Light
- `behavior` (Behavior): `follow` pointer, `orbit` automatically, `storm` with lightning, `candle` flicker
- `color` (Color), `intensity` (Intensity, 0 to 12)
- `height` (Height, 0.02 to 1): how far the light floats above the surface. Low gives raking light with strong texture but dead-black patches come easily; high is soft and even
- `reach` (Reach): how far it lights
- `soft` (Softness, 0 to 1): softness of shadow edges and of the light-to-dark transition
- `spot` (Spotlight, 0/1), `cone` (Cone angle)

Atmosphere
- `wet` (Wetness): upward-facing surfaces turn smooth and reflect the emitters
- `rain` (Rain), `rainDepth` (Rain depth limit, 0.02 to 1): rain is drawn only on pixels farther than this depth. 1 is everywhere; a small value keeps it outside a window
- `fog` (Distance fog), `fogTint` (Fog color), `god` (Light shafts)

Sway
- `swayAmp` (Amount), `swaySpd` (Speed)

Camera
- `parallax` (Parallax): the camera shifts slightly with the pointer, near things more. Object edges stretch where the depth map is off
- `focus` (Focus plane), `dof` (Depth of field), `zoom` (Zoom), `drift` (Auto drift)
- `exposure` (Exposure), `bloom` (Bloom), `vignette` (Vignette)

Scene and maps
- `ambient` (Ambient): how bright the unlit areas are
- `shadows` (Shadows), `normal` (Normal strength), `relief` (Relief: how much front-to-back distance the depth map stands for)
- `metal` (Metalness, 0 to 1): scales the metallic map. Full metal has no diffuse color, so smooth metal can look black; 0.5 brings its color back
- `glow` (Emission brightness), `emitLight` (Emitter light: how bright the lights made from the emission map are), `emitReach` (Emitter reach, 0.5 to 4): how far those lights carry. Each light's reach grows with the size of its blob in the emission map, so a lamp seen edge-on, a thin sliver, reaches very little
- `depthColor` (Depth view, gray or color), `flipX`, `flipY` (Normal X, Normal Y)

## Indoor scenes

The defaults suit an outdoor or semi-outdoor picture. For a room:

- Set `wet` to 0. Wetness puts a film of water and puddles on every upward-facing surface, including desks and floors.
- Rain is layered by depth and falls in front of anything that is not very near, so it rains inside the room. Lower `rainDepth` until it only shows through the window. Read the depth map's gray level at the window glass and at the wall around it (0 to 1) and pick a value between them, often around 0.05 to 0.15.
- Pixels with depth below about 0.07 are treated as sky: they take the ambient sky color and brighten with lightning. Write the depth prompt so the view through the window is almost black, or the window will not flash in a storm.
- If a lamp glows but does not light the surface under it, raise `emitReach` before `emitLight`.

## Symptoms

| What you see | Likely cause | What to change |
|---|---|---|
| Light on the left, object bright on the right | Normal X convention reversed | `flipX: 1` |
| Upward faces stay dark, downward faces light up | Normal Y reversed | `flipY: 1` |
| Dead-black blocks on the subject when the light is close | Normal and depth disagree, or the light is too low | Raise `height` (0.4 or more) and `soft`, lower `normal` |
| The subject's surface looks bumpy | The fine detail the model drew into the normal map is noise | Lower `normal` to 0.4 to 0.6 |
| The picture looks flat, the light gives no volume | Normal or relief too weak | Raise `normal` and `relief`, lower `height` |
| Dark or bright rims around objects | Maps are misaligned | Regenerate that map. As a stopgap lower `shadows` and `relief` |
| Object edges stretch as the pointer moves | The depth map is wrong at the edges | Lower `parallax` (around 0.004 is barely visible) |
| The fixtures light the whole picture too much | Emitter lights too strong | Lower `emitLight`; `glow` can stay |
| A lamp glows but the surface next to it stays dark, even with `emitLight` at 3 | Its blob in the emission map is small, so its reach is short | Raise `emitReach` to 1.5 to 2.5 |
| Polished metal looks black with one small highlight | Full metalness on a very smooth surface | Lower `metal` to about 0.5 |
| It rains inside the room | Rain is drawn in front of everything that is not near | Lower `rainDepth` (see Indoor scenes) |
| A desk or indoor floor looks wet | `wet` defaults to 0.1 | Set `wet` to 0 |
| The whole image glows or washes out | The emission map is not black enough | Run the cleanup again with a higher `EMI_CUT` |
| The light barely shows however it is set | The base level is too bright | Lower `exposure` and `ambient` |
| The page is black | It was opened by double-click, or the browser has no WebGL2 | Open it through a static server; use Chrome or Safari |

## Automation hooks

Globals for scripts and browser tools:

- `window.__loaded`: becomes an array once the maps have loaded
- `__state()`: returns `{ W, H, HDR, flash, lights, loaded, light, P }`. `P` holds every current setting, `lights` the detected emitters. `W` and `H` are 0 until the first frame is drawn
- `set(name, value)`: change one setting and refresh the panel
- `window.__manual = true` (set before the page loads): stops the automatic render loop
- `__tick(n, dt)`: advance n frames of dt seconds each. Screenshots and frame-by-frame recording rely on it for determinism
- `__rec.flashAt(x)`: fire lightning now, x is its direction (-0.4 to 0.4). `__rec.hold()`: no more automatic lightning
- Panel rows carry `data-k="<setting>"` and thumbnails `data-k="alb|dep|nrm|rgh|mtl|emi|mot"`, so scripts can find controls without depending on the interface language

To read the settings a user tuned: run `JSON.stringify(__state().P)` on the page, or ask them to click "Export settings".

## Changing the code

The page shades in three passes: scene shading into a float framebuffer, bright-pass and blur for bloom, then a composite (depth of field, bloom, light shafts, rain, tone mapping, vignette). The panel is generated from the `UI` array near the top of the script; start there to add a setting. All interface text is in the `TXT` table, one block per language, so adding a language means adding a block.
