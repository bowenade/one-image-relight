# one-image-relight

把一张 2D 图做成能用鼠标实时打光的网页。没有 3D 模型，画面里只有一张铺满屏幕的平面。

**在线演示：[one-image-relight.vercel.app](https://one-image-relight.vercel.app)**。电脑上移动鼠标，手机上用手指拖。

![演示](docs/demo.gif)

这是一个给 Claude 用的 skill。装上以后，对 Claude 说「把这张图做成鼠标打光的网页」，它会照着流程一步步做完。

## 原理

一张图，加上图片模型照着它画的 7 张逐像素对齐的贴图：

| 贴图 | 记的是什么 |
|---|---|
| 反照率 albedo | 去掉光照后物体本来的颜色 |
| 深度 depth | 每个像素离镜头多远 |
| 法线 normal | 每个表面朝哪个方向 |
| 粗糙度 roughness | 表面粗糙还是光滑 |
| 金属度 metallic | 是不是金属 |
| 自发光 emission | 哪里自己会发光 |
| 摆动遮罩 motion | 哪些东西会晃 |

WebGL2 着色器拿这 8 张图逐像素算光。深度告诉它谁在前谁在后，法线告诉它每个面朝哪，于是一盏跟着鼠标走的灯就能算出明暗、高光和阴影。雨、雾、闪电、景深、视差也都从这几张图里来。自发光贴图里最亮的几块会被自动当成光源，所以画面里的灯笼和台灯自己会照亮周围。

它的边界：镜头不能绕到侧面，因为背面不存在。

## 先看看效果

最快的办法是直接打开上面的在线演示。想在本地跑，仓库里带了同一个场景，花房里的猫。

```bash
git clone https://github.com/bowenade/one-image-relight.git
cd one-image-relight/example
python3 -m http.server 8000
```

打开 http://localhost:8000 。移动鼠标打光，点击固定灯的位置，滚轮调灯的高度，底部 7 个缩略图可以看每张贴图，右边的面板调参数。

直接双击 `index.html` 打不开，浏览器不允许本地文件当 WebGL 贴图，要用上面这样的本地服务器。

![截图](docs/preview.jpg)

## 安装

把 `one-image-relight` 这个文件夹复制到 Claude 的 skills 目录：

```bash
cp -R one-image-relight ~/.claude/skills/
```

用 Claude 桌面版或网页版的话，到 Releases 下载 `one-image-relight.skill`，在管理 skill 的地方上传。

## 用之前要有

- 一个能照着参考图改图的图片模型，还原度要高。Nano Banana、GPT Image、Seedream 这一类都行，Claude 会用你环境里现成的那个。
- ffmpeg，用来缩放和清理贴图。
- 出图要花钱或积分。一个场景是底图 1 张加贴图 7 张，再留 2 到 5 张重出的余量。

## 怎么用

对 Claude 说类似这样的话：

- 「把这张图做成鼠标移到哪灯就照到哪的网页」
- 「帮我生成一张夜里书桌的图，然后做成实时打光」
- 「我刷到一个 this is not 3D 的视频，给我的图也做一个」

它会先看图、列出画面里的物体，然后出 7 张贴图、逐张检查、清理、装进查看器、自己在浏览器里验证，最后把地址给你。

## 什么样的底图效果好

- 光要平。阴天或柔光最好，底图里的硬阴影会和新打的灯打架。
- 有前景、中景、远景。
- 画面里有灯具。
- 粗糙的、光滑的、金属的材质都有一点。
- 少用大特写人脸。模型画法线图时会把脸重画一遍，对不上。

## 仓库里有什么

```
one-image-relight/        skill 本体
├── SKILL.md              流程
├── references/           7 条提示词模板和验收表，查看器参数说明
├── assets/viewer/        查看器，一个不依赖任何库的网页
└── scripts/              贴图清理脚本，演示视频录制脚本
example/                  做好的示例场景
```

示例里的图都是 AI 生成的。

## 已知的毛病

- 模型画的贴图没有真渲染器准。灯贴得很近时，主体上可能出现不自然的暗斑，把「法线强度」调低、「高度」调高会好很多。
- 法线图最容易出错，左右方向常常画反。流程里有专门的检查步骤，查看器里也有翻转开关。

## 致谢

这个玩法来自 Instagram 上 [@imtsh.search](https://www.instagram.com/imtsh.search/) 的演示。这里的查看器、提示词和清理流程是照着那个思路重新实现的。

---

**English.** A Claude skill that turns one 2D image into a web page you can relight with the mouse. An image model draws seven pixel-aligned maps from the image (albedo, depth, normal, roughness, metallic, emission, motion mask), and a single-file WebGL2 viewer shades a flat quad per pixel with shadows, highlights, rain, fog, lightning, depth of field and parallax. There is no 3D mesh. Copy `one-image-relight/` into `~/.claude/skills/`, then ask Claude to make an image relightable. Live demo: https://one-image-relight.vercel.app . Run `python3 -m http.server` inside `example/` to try the bundled scene locally. The skill text and the viewer UI are in Chinese.
