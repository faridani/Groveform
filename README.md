# Groveform

Groveform is a procedural plant editor with [50 tree and plant presets](Examples/Plant%20library.png). Grow a specimen from a seed, adjust its branches and foliage, and export an illustration, an isometric sprite sheet or a textured 3D model. Use the [command line](CLI.md) to generate batches for Unity and Unreal Engine.

![Groveform editing the Japanese maple](Examples/Groveform.png)

## Animated gallery

| Corn poppy · recorded in Groveform | Sunflower · view modes | Ginkgo · four seasons |
| :---: | :---: | :---: |
| ![Corn poppy switching views, swaying and shedding petals in the original screen recording](docs/gallery/corn-poppy.gif) | ![Sunflower moving from a 2D illustration to an isometric low-poly view and a 3D orbit](docs/gallery/sunflower-views.gif) | ![Ginkgo canopy changing from spring green to summer green, autumn gold and bare winter branches](docs/gallery/ginkgo-seasons.gif) |
| **Lavender · Wind** | **Apple tree · Shake** | **Jacaranda · Die** |
| ![Lavender stems swaying in the wind](docs/gallery/lavender-wind.gif) | ![A shake dislodges part of an apple tree canopy](docs/gallery/apple-shake.gif) | ![Jacaranda foliage turns brown and falls away to reveal bare branches](docs/gallery/jacaranda-die.gif) |

The corn poppy GIF comes from the original 11.7-second screen recording. The other five animations use the editor's renderer. In the studio, adjust the wind strength or leaves lost per shake using the arrow beside **Wind**. Use **Regrow** to restore foliage.

## Start

Use Node.js 22 or newer and a WebGL 2 browser. In a fresh checkout, run `npm ci` once and then `npm run dev`. Open [127.0.0.1:4692](http://127.0.0.1:4692/). On Windows, you can also double-click **Start Groveform.cmd** after setup. Leave the terminal open while working. The editor runs offline after setup and listens on the loopback address. Press Ctrl+C in the terminal to stop it.

Blender 5.3.1 was used for studio exports and Unity FBX generation. Groveform checks the per-user Blender Foundation folder, the 5.3 Program Files folder, and the system path. Set the environment variable `BLENDER_PATH` to use a different Blender executable. Browser previews, GLB, SVG and sprite downloads run independently of Blender.

Open the [4.8 m Japanese maple study](Examples/Japanese%20Maple.grove.json) from the project menu to edit it. The [SVG](Examples/Maple%20-%20Illustration.svg), [pixel-art sheet](Examples/Maple%20-%20Sprites.png) and [Cycles portrait](Examples/Maple%20-%20Cycles.png) are ready to use. Regenerate the larger GLB clips and studio ZIP locally from the Export menu.

## Generate models from a script or an AI agent

Run `node tools/cli.mjs list` for the 50 species IDs and `node tools/cli.mjs schema` for the machine-readable generation options. The CLI uses a private headless browser and works with the editor closed. The [CLI guide](CLI.md) covers JSON input, variations, outputs, errors and engine import settings.

```powershell
.\groveform.cmd generate --species cherry --season spring --height 5.5 --seed 42 --target both
```

This creates a Unity FBX and textures, an Unreal GLB, a preview, an editable project and a manifest in `generated/cherry-42`. Use `--input` with the [spring cherry](Examples/spring-cherry.json) and [wind-animated sunflower](Examples/sunflower-wind.json) example jobs to recreate those assets.

## Make a plant

1. Pick from [50 presets](Examples/Plant%20library.png) including 27 trees and 23 other plants. Search by common or botanical name. Hover a thumbnail and use its heart to keep it in Favorites.
2. Use **Structure** and **Foliage** to edit the plant. Type in the number boxes for exact values. Height sets the nominal height in metres. Crown width or spread controls the crown envelope as a percentage of height. The specific seed, branch reach and leaf size affect the final silhouette. Thickness and leaf size are relative to that species' default.
3. Click the shuffle icon beside **Seed** for a variation. Reusing a seed with identical parameters reproduces the same growth. The season sets the foliage palette and density. Deciduous trees lose their foliage in winter. Use the color swatches to override the defaults.
4. Drag to orbit in 3D. Right-drag or Shift-drag to pan. In 2.5D the camera stays at a 30-degree elevation. In 2D dragging pans the illustration. Scroll to zoom. Double-click the viewport or press Home to reset it.
5. Turn on **Wind** to bend the plant and flutter its leaves. Use the adjacent arrow to set wind strength and the fraction of leaves lost per shake. **Shake** removes another share of the original canopy each time. **Die** sheds all the foliage. **Regrow** restores it. These are visual behaviors, without a time-based plant health model.
6. Use **Save** for a portable `.grove.json` file. Use the project name menu to open, rename or start a project. This browser remembers the last state per local address. Separate saved projects are useful for variations.

| Shortcut | Action |
| --- | --- |
| Ctrl+S / Ctrl+O | Save / open |
| Ctrl+Z / Ctrl+Shift+Z | Undo / redo plant edits |
| F / G | Focus the viewport / toggle grid |
| Home | Reset the camera |

## Choose an export

| Output | Use |
| --- | --- |
| 2D SVG | Editable vector paths, with foliage grouped separately for illustration. |
| PNG | Transparent square image, automatically framed at the current viewing angle. |
| 2.5D sprite sheet | Eight transparent views, four columns by two rows. Start at the top left and advance in 45-degree turns. Each frame has the selected pixel size and a shared root pivot. Select Pixel art for an outlined low-resolution render. |
| GLB | A self-contained, Y-up 3D model in metres. Choose static, looping wind, shake, or death. Each motion export includes a single baked morph-target clip. Export the desired behavior before applying it in the viewport. |
| Studio pack | A static ZIP with a textured GLB, a packed Cycles scene, FBX, a binary USD stage, textures, an editable project, and import notes. Preserve the directory structure when extracting. |
| Blender Cycles PNG | A transparent, ray-traced still. Uses the viewing direction and a separate studio camera and light rig. |

For realism, choose **Natural** and **High detail**. This generates more fine shoots and smaller folded leaves, with cutout textures, veins, shading variation, normals and 2K bark maps. The viewport uses a lighter mesh. High detail can be expensive for games and animated assets. The example maple has about 664,000 triangles at high detail. **Low poly** uses faceted geometry and vertex colors. **Pixel art** changes the raster output, while 3D exports preserve the underlying plant geometry.

### Unity

Use the CLI with `--target unity` or import the FBX and textures from a studio pack. Preserve the textures folder beside the FBX. For materials, scale and blend shapes, see [Unity import notes](CLI.md#unity).

### Unreal Engine

Extract the studio pack and import the GLB into a project with Interchange. Keep both Wood and Foliage at the same origin. Check masked opacity and two-sided shading. For a custom foliage material, use the albedo alpha for the opacity mask, multiply base color by vertex color, and tune subsurface color for your lighting. When using loose OpenGL normal maps, check green-channel orientation. See [Epic's Interchange import settings](https://dev.epicgames.com/documentation/unreal-engine/interchange-import-reference-in-unreal-engine).

### Houdini

In Solaris, create a [Reference LOP](https://www.sidefx.com/docs/houdini/nodes/lop/reference.html) with Groveform.usdc as its file. The default prim is /Groveform. Keep textures beside the stage. The stage uses metres and a Z-up axis. For SOPs, use [Houdini's glTF workflow](https://www.sidefx.com/docs/houdini/io/gltf.html) with the GLB. See Import.txt in each ZIP for material notes.

### Scope

Groveform builds one specimen per project. Variations use seeds. The meshes are procedural, including overlapping tapered branches and two-sided cutout leaves. They are intended for rendering, and are not watertight solids. For close shots, review the branch joints and material response in the target scene. The software does not install engine plugins, bind the clips to gameplay events, or generate collision and LOD chains. The studio ZIP is static. Check morph support in the destination when using animated GLBs.

## Development

Use Node 22 or newer. After cloning, run `npm ci`, then `npm run dev`. This builds and serves the editor. Use `npm run build` and refresh the browser after editing the client. Restart the local server after changing its code. Set `GROVEFORM_PORT` for another loopback port.

- `npm test` checks growth, deterministic seeds, seasons, input limits, physical scale and motion data.
- `npm run test:browser` exercises the interface and validates a wind GLB with the Khronos validator. Run it with the local server running on port 4692 and Chrome installed.
- `node tests/browser.mjs exports` checks both shedding clips, the Cycles output and low-poly packages. `node tests/browser.mjs studio high` produces and checks the detailed studio ZIP.
- `npm run test:library` selects all 50 cards in the editor, checks filters, search and favorites, and saves the spring cherry.
- `npm run test:cli` generates engine files, checks collision handling and reimports three animated FBX variants to sample their actual motion in Blender. Requires Chrome and Blender.
- `npm run cards` renders the library sequentially. Each card passes an illustration, isometric, pixel-art, natural preview and GLB check before writing the thumbnail. Use `npm run cards -- cherry` to regenerate a single card. Follow with `node tools/contact-sheet.mjs` and `npm run build`.
- After building, run `node tools/gallery.mjs` with Chrome and FFmpeg to recapture the five procedural GIFs. Supply the source MP4 as an optional argument to regenerate the recorded corn poppy as well.
- `tools/studio.py` is the Blender conversion script. The web server passes local, self-contained binary models to a separate background Blender process. Its temporary conversion directory is removed after every request.

## Assets and licenses

All growth rules, illustrations and preview meshes in this workspace were created for Groveform. The supplied reference pictures were used as visual direction. No stock example image is embedded in the assets.

The photographic [Bark Brown 02 maps](https://polyhaven.com/a/bark_brown_02) come from Poly Haven under [CC0](https://polyhaven.com/license). The other leaf and birch surfaces are procedurally drawn. The build generates THIRD-PARTY.txt with notices for Three.js and fflate (MIT), Lucide (ISC and its included icon notices), and DM Sans (SIL Open Font License). Keep those notices with redistributed application builds. Blender is a separate executable and is not bundled with the editor.
