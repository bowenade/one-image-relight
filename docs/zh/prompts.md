# 7 张贴图的提示词

> 这是 [`references/prompts.md`](../../one-image-relight/references/prompts.md) 的中文版。

目录：底图 · 通用开头 · 7 条模板 · 遮罩怎么都出不来时 · 完整示例 · 验收和补救 · 换模型时注意

提示词用英文写。图片模型对 albedo、normal map、roughness 这些渲染术语的英文理解明显更准。

## 底图

用户没有图时才需要。先描述场景，再加上让它适合重新打光的约束：

```
{the scene: place, subject, props, what is outside}. {light fixtures} are switched on and glow softly, but they do not cast a strong pool of light or hard shadows on nearby surfaces. Soft, even, low-contrast ambient light over the whole scene, every area readable, no deep black shadows, no blown highlights. Clear foreground, midground and background. Everything in sharp focus, no depth-of-field blur, no motion blur. Photorealistic, natural materials: {rough things}, {smooth things}, {a few metal things}. {aspect ratio, e.g. 16:9} landscape.
```

只要 1 张。暗夜氛围是之后在查看器里压出来的，底图本身太暗就没法重新打光。

## 通用开头

每条提示词都以这段开头，然后接各自的内容。它只做一件事：逼模型保持构图不动。贴图只要挪了几个像素，灯照上去物体边缘就会出现亮边或黑边。

```
Convert the reference photo into a technical render pass for a 3D compositing pipeline. The output must be pixel-aligned with the reference: identical camera, identical framing, identical {比例，如 16:9} aspect ratio, every object outline in exactly the same place, nothing added, nothing removed, nothing moved. No text, no labels, no borders.
```

## 7 条模板

花括号里的内容按第 2 步列的清单填，写画面里的具体物体。

### albedo 反照率

去掉光照后物体本来的颜色。

```
Output the ALBEDO / base color pass: a photorealistic de-lit version of the same photo. Keep every bit of photographic texture detail exactly as in the reference: {列出有纹理的东西，如 wood grain, stone tile cracks, fur strands, leaf veins}. Do NOT simplify into flat vector shapes or illustration. Only remove the lighting: lift all shadows and ambient occlusion, remove highlights, reflections and glow, so every surface has uniform even brightness as if lit equally from all directions. {所有灯具，如 The paper lantern and the oil lamp} are switched off.
```

### depth 深度

白近黑远。查看器按这个约定读。

```
Output the DEPTH pass: a smooth grayscale depth map. Nearest surfaces are pure white, farthest are pure black, linear in distance. {最近的东西} are brightest, {地面或桌面这类延伸的面} fades gradually into the distance, {中景，如后墙} are dark gray, {最远的，如窗外} is almost black. No surface texture, no lighting, no patterns, only distance. Object silhouettes stay crisp, including {细碎的轮廓，如 individual leaves}.
```

### normal 法线

每个表面朝哪。这张最容易出错，方向必须写死，只写「standard normal map」模型会随机选一种约定。

```
Output the NORMAL pass: a camera-space surface normal map in the standard OpenGL convention used by Blender and Unreal, encoded as RGB = (X*0.5+0.5, Y*0.5+0.5, Z*0.5+0.5) where +X points to the right of the image, +Y points up and +Z points toward the camera. Be strict about direction: a surface whose face is turned toward the RIGHT side of the image is reddish-pink (high red), a surface turned toward the LEFT side of the image is teal-cyan (low red). So {画面左边那面墙或物体侧面}, which faces right, must be reddish-pink, and {画面右边那面}, which faces left, must be teal-cyan. {正对镜头的面，如后墙} are light blue-violet (128,128,255). Upward-facing surfaces ({地面、桌面}) are bright green-tinted, downward-facing are dark purple. Round objects such as {画面里圆的东西} show a full smooth sphere gradient: right edge red-pink, left edge teal, top green, bottom purple, center blue-violet. Include fine surface detail: {纹理}. {主体} must keep exactly the same pose, head direction and outline as in the reference photo, traced pixel for pixel. No lighting, no original colors.
```

### roughness 粗糙度

白粗糙，黑光滑。

```
Output the ROUGHNESS pass: a grayscale map where white means fully rough and matte, black means perfectly smooth and mirror-like. {粗糙的：墙、布、毛、原木} are light gray to white. {中等的：石头、哑光漆} are mid gray. {偏光滑的：叶子、皮革} are medium-dark gray. {很光滑的：玻璃、釉面、抛光金属、水面} are very dark. No lighting, no original colors.
```

### metallic 金属度

只有裸金属是白的，其余全黑。玻璃、瓷、水都不是金属。

```
Output the METALLIC pass as a strict two-tone mask image with no photographic content at all. Fill the whole frame with pure black #000000 first. Then paint pure white #FFFFFF only on bare metal objects: {逐个点名金属物体}. {容易被误涂的东西，尤其是玻璃和其余主要物体} must be pure black. No gray, no shading, no texture, no leftover photo.
```

画面里没有金属就不用出这张，查看器按全黑处理。

### emission 自发光

纯黑底，只有发光体本身。查看器会从这张图里找出最亮的几块，自动变成光源。

```
Output the EMISSION pass as a mask image on a flat pure black #000000 background. This is NOT a night photo: do not render the room or any lit surface. Only the light-emitting surfaces themselves appear, in their emitted color, exactly where they are in the reference: {逐个点名发光体，写上颜色和形状，如 the round paper lantern (warm white disc), each tiny bulb of the fairy-light string (small warm yellow dots), the flame inside the oil lamp (small warm orange shape)}. Every other pixel is flat pure black with no glow, no halo, no light spill and no visible objects.
```

窗户要不要算发光体看你想要的氛围：算进去，窗会一直亮着并照亮室内；不算，夜景更暗更有戏。

### motion 摆动遮罩

白的会晃，黑的不动。

```
Output a MOTION MASK pass: a black and white mask. Pure white for everything soft that would sway in wind: {叶子、藤、布、头发、窗外的树}. Brighter at the tips, slightly gray near stems or attachment points. Pure black for everything rigid: {墙、地、家具、主体、灯具等}. Crisp silhouettes.
```

主体（人、动物）涂黑。让它跟着晃会像果冻。

## 遮罩怎么都出不来时

三张遮罩图（金属度、自发光、摆动遮罩）要模型画一张几乎全黑的图，有些模型做不到：画面一部分是对的遮罩，其余还是原照片，或者把原照片原样返回。加重语气重出，结果一样。这类模型「在原图上改」通常很稳，那就让它改图。

**金属度和摆动遮罩：先涂色，再抠色。** 让模型把目标物体涂成一种场景里没有的纯色，其余一律不动：

```
Edit the reference photo. Repaint ONLY these objects as flat, solid, pure magenta #FF00FF silhouettes with no shading, no highlights and no texture: {name each bare metal object | each soft thing that sways}. Every other pixel of the photo stays exactly as it is: same camera, same framing, same colors, nothing moved, nothing added, nothing removed.
```

结果照常存成 `raw/metallic.png`、`raw/motion.png`，清理时加 `MTL_MODE=key` 或 `MOT_MODE=key`，脚本会把品红变成白、其余变成黑。

**自发光：直接从底图取。** 底图里灯是亮着的，就不用出图。清理时加 `EMISSION_MODE=base`，只保留底图里最亮的像素。别的亮东西（白纸、金属高光、窗外的城市灯光）也会跟进来，所以用 `EMI_KEEP` 给每盏真正的灯画一个框，数值是占画面的比例：`EMI_KEEP="0.18,0.28,0.20,0.12 0.63,0.56,0.12,0.10"`。这样不花钱，而且天然和底图对齐。

## 完整示例

底图：玻璃花房，木桌上趴着一只橘猫，左墙有灯串，天花板挂纸灯笼，凳子上有油灯，后墙是黑钢框玻璃门，门外是树林。

法线那条填完是这样（其余同理）：

```
…So the wall on the LEFT side of the room, which faces right into the room, must be reddish-pink, and the wall and windows on the RIGHT side of the room, which face left into the room, must be teal-cyan. The back wall and door facing the camera are light blue-violet (128,128,255). Upward-facing surfaces (floor, table top, bench top) are bright green-tinted, downward-facing are dark purple. Round objects such as the paper lantern show a full smooth sphere gradient… Include fine surface detail: wood grain, stone tile seams, leaf shapes, cat fur volume. The cat must keep exactly the same pose, head direction, ear position and outline as in the reference photo, traced pixel for pixel. No lighting, no original colors.
```

金属度那条点名了「铜水壶、桌下铁桶、油灯的铜底座、门窗的细钢条（只有钢条，钢条之间的玻璃保持黑色）、门把手、屋顶梁」，并把「所有植物、花盆、墙、地、地毯、木家具、猫、杯子、瓶子、纸灯笼、窗玻璃、窗外树林」列为必须纯黑。第一版没写玻璃那句，整面窗都被涂白了。

这套图实际重出了 5 张：法线两次、反照率一次、金属度一次、自发光一次。

## 验收和补救

| 贴图 | 合格的样子 | 常见毛病 | 怎么救 |
|---|---|---|---|
| 全部 | 轮廓和底图重合 | 构图挪了、物体被重画 | 只能重出。提示词里再强调一次那个被挪的物体「traced pixel for pixel」 |
| 反照率 | 没有投影和高光，亮度均匀 | 像插画、细节被抹平 | 不用重出，清理脚本的默认混合模式就是治这个的 |
| 反照率 | 同上 | 阴影还在 | 重出一次；还不行就用 `ALBEDO_MODE=base` 直接拿底图 |
| 深度 | 近白远黑，地面是平滑渐变 | 黑白反了 | 不用重出，用 ffmpeg 的 `negate` 反相 |
| 深度 | 同上 | 带着表面花纹或光影 | 物体内部有一点柔和明暗可以接受，关键是远近顺序对。检查办法：从近到远取几个点读灰度（地面或桌面前沿、上面的东西、后墙、窗外），确认一路只降不升。顺序错了或带着表面花纹就重出，强调「only distance」。有深度估计模型（Depth Anything 一类）也可以直接用它出 |
| 法线 | 左墙红粉、右墙青、朝上绿、正面蓝紫，球体是完整渐变 | 整张左右反了 | 不用重出，查看器里「法线 X」拨到反，写进 config.json |
| 法线 | 同上 | 一部分对一部分反 | 重出，把每面墙该是什么颜色写死 |
| 法线 | 同上 | 主体的脸或姿势被重画 | 重出一次；模型大多改不掉，那就把法线强度降到 0.5 左右盖过去 |
| 粗糙度 | 灰度图，玻璃金属很黑，墙和布很白 | 黑白反了 | 反相 |
| 金属度 | 几乎全黑，只有金属是白的 | 玻璃被涂白、混进一小块原图 | 重出并点名哪些必须黑；小块残留靠 `MTL_CUT` 阈值清掉 |
| 金属度、摆动遮罩 | 同上 | 大半个画面还是照片 | 别再重复原提示词，改用「先涂色再抠色」 |
| 自发光 | 纯黑底，只有发光体 | 变成夜景照片 | 重出，强调 NOT a night photo；或提高 `EMI_CUT`（默认 140，可到 200） |
| 自发光 | 同上 | 原照片原样返回，或怎么都出不干净 | 底图里灯是亮的就用 `EMISSION_MODE=base`。否则删掉这张不用，失去的只是灯具自己发光 |
| 摆动遮罩 | 软的白、硬的黑 | 主体被涂白 | 重出并点名主体必须黑 |

对齐可以这样快速看：把贴图和底图各缩到同一尺寸并排或半透明叠加，盯着主体轮廓和直线（门框、桌沿）。

## 换模型时注意

- 工具能指定张数就每次只要 1 张。有的默认出 4 张，按 4 张扣费。
- 有的模型不接受比例参数，那就只在提示词里写比例，尺寸不一致交给清理脚本统一。
- 有的模型会把参考图「重新画一遍」而不是「改一遍」，贴图对不齐。这类模型不适合做这件事，换一个改图类的模型。
- 重出的结果不一定比第一版好。新旧两版都留着，挑好的用。淘汰的那版文件名前加下划线（`_normal_v1.png`），清理脚本只认准确的文件名。
- 并行提交 7 个任务时，有的服务会限流或查询失败，失败就隔几秒重试，不要因为一次查询失败重新提交出图（会重复扣费）。
