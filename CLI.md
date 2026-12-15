# Groveform CLI for AI agents and scripts

Run these commands from the Groveform folder. On Windows, `.\groveform.cmd` runs the same tool as `node tools/cli.mjs`. From a different directory, pass the full path to `tools/cli.mjs`. Relative paths use the caller's working directory.

## Generate your first model

```powershell
node tools/cli.mjs list
node tools/cli.mjs schema
node tools/cli.mjs generate --species cherry --season spring --seed 42 --height 5.5 --target both
```

Open `generated/cherry-42/preview.png` to inspect the silhouette. Open `cherry-42.grove.json` in the editor to refine the plant. Use a different seed for another shape or a different output directory for another version of the same shape.

## Agent workflow

1. Read the JSON from `list`. Choose a `species` ID by name, group or Latin name. Each entry includes its summer defaults. Filter for `clustered` set to `true` to find species that support `--clusterspread`. The [visual catalog](Examples/Plant%20library.png) pairs each model with its ID.
2. Read the JSON Schema from `schema` for allowed fields, ranges and steps. Pass a JSON job on stdin to `node tools/cli.mjs generate --input -`. Invoke Node with an argument array from a program and write JSON to stdin. The CLI never needs a prompt response.
3. On exit code 0, parse stdout as a single JSON object. For each entry in `models`, resolve the paths in `files` against its absolute `folder`. Inspect `mesh.triangles`, `mesh.animationCount`, `mesh.warnings` and the preview before using the assets.
4. On exit code 1, parse stderr for `error` and `completed`. The CLI checks the entire seed range for existing folders before starting. Each finished model is published separately. If a conversion fails mid-batch, keep the completed models and retry the remaining seeds.

Example input for three related game assets in PowerShell

```powershell
'{"species":"fanpalm","style":"low-poly","height":6.5,"seed":387,"count":3,"target":"both"}' | node tools/cli.mjs generate --input -
```

The result contains `fanpalm-387`, `fanpalm-388` and `fanpalm-389`. For multiple species, send one job per species. Reusing a seed and its growth parameters reproduces the geometry.

## Files and overrides

```powershell
node tools/cli.mjs generate --input Examples/spring-cherry.json --target unreal --out generated/spring
node tools/cli.mjs generate --input generated/spring/cherry-2718/cherry-2718.grove.json --season winter --target unreal --out generated/winter
node tools/cli.mjs generate --input Examples/sunflower-wind.json --target unity --out generated/wind
```

Flags override the input. A saved editor project supplies its plant, seed, colors and parameters. Changing its season selects the seasonal color, clears seasonal tint and restores the canopy before applying any explicit overrides. Choose `--animation` to request a clip. Opening a 2D project adds its matching SVG. Isometric and pixel projects add a sprite sheet. Override these with `--vector none` or `--sprites none`. The 3D output uses Natural for raster-only or vector projects unless you select another mesh style.

For a single job with all three dimensions, run `node tools/cli.mjs generate --input Examples/orchard.json`. Read the [job file](Examples/orchard.json) to adapt its health, fruit, shake and rendering options.

| Option | Meaning |
| --- | --- |
| `--species`, `--seed`, `--count` | Select a preset, starting seed and consecutive variations. The last seed must be at most 999999. |
| `--season` | spring, summer (default), autumn or winter. Deciduous plants lose their leaves in winter. Chinese Lantern can retain dry husks and Hansa Rose can retain rose hips. |
| `--seasontint` | Shift foliage toward the preceding season at −100 or the next at +100 in whole percentages. Zero keeps the base leaf color, including a custom `--color`. The sequence wraps between winter and spring. Tint keeps the same foliage density and bloom stage. Try `--season summer --seasontint 50` for patches of autumn color. |
| `--height`, `--width` | Height in metres, in steps of 0.05. Width is a proportion of height, so 1.2 means a nominal spread of 120%. |
| `--girth`, `--size` | Thickness and leaf size as percentages of species defaults. |
| `--clusterspread` | Set the radius of each foliage cluster from 30 to 170 in whole percentages. The default is 100. Lower values open gaps between clusters and higher values fill them in. Leaf count and blade size stay the same in Natural style. Presets with `clustered` set to `false` ignore this setting. |
| `--fluting` | Carve five ridges around a tree trunk, deepest at the base. Use a whole percentage from 0 (the original profile) to 100. Plants outside the Trees group ignore it. |
| `--rootreach` | Extend exposed roots on trees from 0 to 100 in whole percentages. The default of 0 keeps the original roots. Try `--species oak --rootreach 100 --girth 135`. Mangroves grow runners from their stilt feet. Other plants ignore this setting. |
| `--leafwidth` | Multiply the current blade width by a whole percentage from 40 to 200. Defaults to 100. Leaf length and flower size stay fixed. Simplified tree crowns scale their horizontal area. Prickly Pear uses `--size` for its pads. Try the [agave job](Examples/leaf-width.json) with `--leafwidth 55` for thin blades. |
| `--branches`, `--twist`, `--fullness` | Number of primary branches, stems or fronds, then twist and foliage density in percent. |
| `--color`, `--bark` | Leaf and stem colors. Quote six-digit hex values such as `"#528638"`. |
| `--health` | healthy, semi-healthy or sick. Affects canopy density, leaf color and wilt. |
| `--maturity`, `--lift`, `--lean` | Growth stage in percent, crown lift from −60 to 60, and lean in degrees. Young models have thinner trunks and fewer branches at the specified height. |
| `--stembow` | Stem bow from −30 to 30 in whole percentages, default 0. The offset peaks halfway up the main stems and returns to zero at the highest joint. Negative bends toward local −X, positive toward +X. Try the [palm job](Examples/stem-bow.json) or combine `--stembow -18 --lean 12` for a curved trunk with a leaning crown. |
| `--taper` | Crown taper from −100 to 100. Try `--species maple --taper 80` for a narrower top or `--taper -80` for a narrower lower crown. The default is 0. |
| `--balance` | Crown balance from −100 to 100 percent. Negative values favor local −X and positive values favor +X. Defaults to 0. Try `--species oak --balance -95 --vector screen-print --sprites isometric` to compare the silhouette across views. |
| `--espalier` | Train the plant along the local X axis, reducing its depth along Z. Use a whole percentage from 0 (free growth) to 100 (full training). The default is 0. Try `--species apple --espalier 100 --sprites isometric` for a tiered fruit tree. |
| `--spiral` | Growth spiral in whole degrees from −270 to 270, default 0. Positive angles turn from +X toward +Z with increasing height. Try `--species calla --seed 872 --branches 7 --spiral -210`. The spiral shapes the resting plant in every view and can be combined with `--torsion` for wind motion. |
| `--droop`, `--variation` | Outer branch sag and per-leaf color variation in percent. |
| `--variegation` | Cream leaf markings from 0 to 100 percent. Defaults to 0. For broad leaves try `--species calla --variegation 85`. The seed fixes the pattern. |
| `--gradient`, `--gradientcolor` | Blend a second leaf color into the upper foliage at +100 or the lower foliage at −100. Set any whole percentage in between. Zero disables the gradient. The second color defaults to gold (`#f6aa29`). The [Silver Birch job](Examples/gradient.json) uses `--gradient 100 --gradientcolor "#ff961a"` with a green summer canopy, watercolor SVG and wind loop. |
| `--bloom`, `--bloomsize`, `--accent` | Flower, fruit or seed head density and size in percent plus an optional hex color. Check `accents` in `list` and choose a season with the desired features. |
| `--style`, `--detail` | natural, low-poly, cartoon, cubism, voxel, snowcap, layered-wood, clay, porcelain, stained-glass, wirework, origami, beadwork or crystal. Use viewport or high detail. High detail requires natural style. |
| `--blocksize` | Voxel block size from 50 to 250 percent. Defaults to 100. Try `--style voxel --blocksize 175 --sprites isometric`. The report and manifest include `mesh.voxel.rows` and the fitted block edge length in `mesh.voxel.edgeMeters`. |
| `--snow` | Snowcap buildup from 0 to 100 percent. The default of 50 preserves existing projects. Use 0 to remove snow and frost. Try `--species fir --season winter --style snowcap --snow 85`. |
| `--layerthickness` | Layered wood sheet thickness from 50 to 250 percent. Defaults to 100. Try `--species baobab --seed 1398 --width 1.09 --style layered-wood --layerthickness 210` for broad steps. The report and manifest include `mesh.veneer.layers` (including a partial top sheet) and the fitted thickness of a full sheet in `mesh.veneer.thicknessMeters`. |
| `--wirewidth` | Wirework strand diameter from 50 to 200 percent, default 100. Changing thickness preserves the paths and triangle count. Try `--species monstera --style wirework --wirewidth 160 --sprites isometric`. |
| `--foldangle` | Origami fold angle from 0 to 65 degrees, default 35. Steeper folds narrow leaves and petals and deepen the ridges in stems and crowns. Try `--species poppy --style origami --foldangle 56`. |
| `--beadsize` | Beadwork size from 60 to 180 percent, default 100. Smaller values add rows to leaves and more beads to each crown. Try `--species traveler --style beadwork --beadsize 135 --sprites isometric`. |
| `--crystalsides` | Crystal cross section, from 4 to 10 sides. Defaults to 6. Higher values add faces to foliage prisms and stems. |
| `--crystaltip` | Point length from 10 to 70 whole percent, default 32. Higher values lengthen the taper while keeping the tip and base fixed. Try `--species traveler --style crystal --crystalsides 8 --crystaltip 62`. |
| `--vector` | Add an SVG with illustration, ink, cut-paper, watercolor, screen-print, embroidery, cyanotype, mosaic, quilling, art-deco or neon. Watercolor uses embedded filters. Screen print uses reusable halftone patterns. Embroidery uses directional thread patterns and stitched borders. Default none. |
| `--tilesize` | Set tile size for `--vector mosaic` from 50 to 200 in whole percentages. Defaults to 100. Smaller tiles add more cuts along the leaf veins and around tree crowns. |
| `--coilspacing` | Set Quilling coil spacing from 50 to 200 in whole percentages. Defaults to 100. Use `--vector quilling --coilspacing 65` for tight paper curls. Wider spacing gives larger openings. |
| `--fanrays` | Art Deco rays per fan, an integer from 3 to 13. Defaults to 7. Try `--species maple --vector art-deco --fanrays 5`. The same setting controls the density of chevrons on leaves and diamond patterns on stems. Short leaves use fewer chevrons. Narrow blades have gold ticks along the edge. |
| `--tubewidth` | Neon tube thickness, 50 to 180 percent in steps of 5. Defaults to 100. |
| `--neonglow` | Neon halo strength, 0 to 100 percent. Defaults to 65. Use 0 to omit the SVG filter. |
| `--neonpanel` | Night panel opacity, 0 to 100 percent. Defaults to 100. Use 0 for a transparent background. |
| `--sprites`, `--framesize` | Use isometric or pixel-art for an eight-angle PNG. Default none. Frames are 256 px by default. Use multiples of 64 up to 1024. |
| `--animation` | static (default), wind, shake or die. Each animated asset carries one baked morph clip. Read `durationSeconds` in the manifest for its exact duration. |
| `--wind`, `--shed` | Wind strength and fraction of canopy shed in a shake, both in percent. Use a nonzero wind setting for wind and live foliage for shedding clips. |
| `--direction`, `--speed`, `--gusts` | Wind direction in degrees from +X toward +Z, speed multiplier from 0.5 to 2 and gusts in percent. The default loop is 4 seconds. |
| `--windtravel` | Time for wind to travel one plant height downwind, from 0 to 1500 ms in steps of 10. The default is 0. Sway, gusts, twist and flutter arrive later downwind. The [Pampas Grass job](Examples/wind-travel.json) uses `--windtravel 1440` for 1.25 m/s across a 1.8 m plant. Use `--animation wind` for the moving GLB and FBX, or `--windon true` for a snapshot in SVG and sprites. |
| `--shear` | Wind shear from 0 to 100 percent. For example, `--animation wind --wind 80 --shear 100` gives half the wind speed at half height and full speed at the tip. The default is 0. |
| `--veer` | Change the wind direction from the ground to the canopy by −180 to 180 whole degrees. Defaults to 0. The turn is linear without shear. At 100% shear, half height gets a quarter of the turn. See the [bamboo example](Examples/veer.json). |
| `--windon` | Enable steady wind load and wind drift for falling leaves and settled litter. A fresh job defaults to false except for wind loops, which always turn wind on. Project files carry over the editor's wind switch. Try `--animation shake --windon true --wind 90 --veer -120 --litter true` for a curved descent. |
| `--windload` | Steady wind load from 0 to 100 percent, default 0. Bends the base mesh under sustained pressure, including the effects of shear and veer. Try the [Silver Birch job](Examples/wind-load.json) for a loop or `--animation static --windon true --wind 100 --windload 85` for a windblown pose. Shake and Die also carry this offset into the fall when wind is enabled. |
| `--torsion` | Wind torsion from 0 to 100 percent, default 0. Try `--animation wind --wind 85 --torsion 92 --shear 35` to twist a flexible canopy while keeping its base anchored. Uses the existing sway and gust morph targets. |
| `--crowntilt` | Crown tilt from 0 to 100 percent, default 0. As the stem sways, tips farther from the central axis rise and dip more. Try `--animation wind --wind 100 --crowntilt 100` or the [Umbrella Thorn job](Examples/crown-tilt.json). The GLB and FBX wind loops keep the same keyframes and target count. Use `--windon true` for a tilted SVG or sprite snapshot. |
| `--rootsway` | Rock the plant about its base in wind, from 0 to 100 whole percent. Defaults to 0. Try `--animation wind --wind 100 --rootsway 85 --flexibility 0 --flutter 0` to isolate the motion, even on a bare tree. The [Blue Spruce job](Examples/root-sway.json) combines it with stem flex and gusts. Wind loops use the existing morph targets. Set `--windon true` for SVG and sprite snapshots. Static meshes and standalone Shake and Die clips omit the wind loop. |
| `--inertia` | Branch inertia from 0 to 100 percent, default 0. Delays sway and torsion and reduces fast gusts while keeping leaf flutter and loop duration unchanged. Try `--animation wind --wind 100 --gusts 90 --inertia 85` or the [Bottlebrush wind job](Examples/inertia.json). |
| `--flexibility`, `--flutter` | Stem flexibility and leaf tip motion from 0 to 200 percent. |
| `--force`, `--damping` | Shake impulse and how quickly the oscillations settle. |
| `--shaketravel` | Base-to-tip shake delay from 0 to 300 milliseconds in steps of 10. Defaults to 0. Use `--animation shake --shaketravel 260 --force 170` for a wave up the stems. Requires nonzero force and flexibility. The [foxglove example](Examples/shake-travel.json) demonstrates the extra release delay. |
| `--gravity`, `--drag`, `--litter` | Downward acceleration from 0.4 to 2 g, drag from 0 to 100 percent and a boolean to keep fallen foliage. Shake and death clips last at least 3.4 s and extend for slower falls. |
| `--updraft` | Rising air speed from 0 to 1.5 m/s in steps of 0.05. Defaults to 0. Try `--animation shake --drag 92 --updraft 1.35` for a longer descent and gentler impact. Zero drag disables this effect. Read `durationSeconds` for the adjusted clip length. |
| `--windcarry` | Extra horizontal airflow at full wind strength from 0 to 5 m/s in steps of 0.05. Defaults to 0. Try `--animation shake --windon true --wind 80 --windcarry 2.5 --drag 95` or the [spring cherry example](Examples/wind-carry.json). Leaves accelerate downwind from release until contact during Shake and Die. Zero drag or disabled wind removes the effect. Use `--litter true --slide 25` to keep some momentum after landing. |
| `--glide` | Leaf glide from 0 to 100 percent, default 0. Each metre of descent adds up to one metre of curved horizontal travel. Multiply the glide and drag fractions to get the ratio. Works during Shake and Die even with wind off. Set `--litter true` to keep the landing pattern. Try the [Japanese maple example](Examples/glide.json). |
| `--bounce` | Ground bounce from 0 to 100 percent. Defaults to 0. Use `--animation shake --litter true --bounce 85 --slide 50` for one rebound followed by a slide. Ignored when litter is off. |
| `--rebounds` | Number of hops from 1 to 4, default 1. Requires `--litter true` and nonzero `--bounce`. For a series of shorter hops try `--animation die --litter true --bounce 100 --rebounds 4 --slide 85` or the [ginkgo Shake example](Examples/rebounds.json). Multiple hops add morph targets. Read `durationSeconds` for the full clip length. |
| `--slide` | Sideways speed retained at each bounce or landing, from 0 to 100 percent. Defaults to 0. Use `--animation shake --litter true --slide 80` for a short skid before the leaves stop. Ignored when litter is off. |
| `--friction` | Sliding friction coefficient from 0.01 to 1 in steps of 0.01. Defaults to 0.08. Use `--litter true --slide 100 --friction 0.85` for a quick stop or `--friction 0.02` for slick ground. Friction acts after the final bounce. The skid lasts at most the fall time or the slide percentage divided by 100 in seconds, whichever is shorter. Try the [apple tree shake](Examples/ground-friction.json). |
| `--dead`, `--loss` | Initial state, a boolean and the fraction of canopy already removed from 0 to 1. |
| `--target`, `--out` | unity, unreal or both (default). Output root defaults to `generated`. Each folder is named `<species>-<seed>`. |

Each model has a `manifest.json` with the effective parameters, animation, detail, units, geometry statistics and file paths. The GLB is checked with the Khronos glTF Validator before publishing. Statistics refer to the exported GLB before any FBX conversion. A game engine can split or merge vertices during import.

## Unity

Copy the entire `Unity` subfolder into its own asset directory, including the adjacent `textures` folder. Import the FBX with **Convert Units** and check that one unit represents one metre. For motion, enable **Import BlendShapes** and import the animation. See [Unity model import settings](https://docs.unity3d.com/6000.0/Documentation/Manual/FBXImporter-Model.html).

For natural foliage, use a two-sided shader, multiply the base texture by vertex color and clip on base texture alpha at 0.36. Treat NormalGL as a normal map. The green channel of Bark_ORM carries roughness. For stylized meshes, use vertex colors directly. Stained glass uses opaque colored panes and modeled lead seams. Its backlighting, cartoon lighting and porcelain highlights need an equivalent shader in the engine. Material setup varies by render pipeline.

Run `node tools/cli.mjs generate --input Examples/fluting.json` for a [14 m baobab](Examples/fluting.json) with fully fluted bark, a four-second wind loop, an SVG and eight isometric views. Add `--fluting 0 --out generated/plain-baobab` to compare the original trunk with the same branches and foliage. The ridges are part of the FBX and GLB geometry. The SVG uses bands of light and shade that follow the trunk as it bends in the editor.

Run `node tools/cli.mjs generate --input Examples/root-reach.json` for an [English oak](Examples/root-reach.json) with a wind loop, SVG and eight isometric views. Trees with positive `--rootreach` include `mesh.roots` in the report and manifest and `extras.roots` on the GLB plant node. The `paths` count includes the main roots and their forks. Use `radiusMeters` for the maximum horizontal distance from the origin to a sampled root centerline before wind or animation. Bark thickness and stylized surface details can extend beyond that radius. Add `--rootreach 0 --out generated/original-oak` to compare the same canopy with the original roots.

Run `node tools/cli.mjs generate --input Examples/espalier.json` to build the [trained apple tree](Examples/espalier.json). A positive `--espalier` adds `mesh.espalier` to the report and manifest. Its `guides` field counts the horizontal levels the branches grow toward. A value of zero means a fan without tiers. The virtual guides stay out of the mesh. Use `widthMeters` and `depthMeters` for the whole plant at rest, including roots and fruit, before wind and shedding. The GLB stores these measurements in the plant node’s `extras.espalier`.

Run `node tools/cli.mjs generate --input Examples/cluster-spread.json` for a [stone pine with compact clusters](Examples/cluster-spread.json). Repeat with `--clusterspread 155 --out generated/broad-clusters` to compare the same branches with wider clusters. Both jobs produce an animated FBX and GLB, a front illustration and eight isometric sprites.

Use `--style snowcap` for sculpted snow on foliage and frost on upper branch surfaces. The GLB and FBX store the snow in the geometry and vertex colors. Season controls leaf retention independently. The [winter spruce example](Examples/snowcap.json) includes both formats and an isometric sprite sheet. The report and manifest include `mesh.snow.peakMeters`, the largest vertical displacement of a foliage vertex at the fitted model scale before shedding. Bare branches receive a frost tint and have a peak depth of zero.

Use `--style layered-wood` to cut stepped contours across foliage, flowers and branches. The GLB and FBX bake the steps into the mesh and the wood tones into vertex colors. Thinner sheets add cuts and increase triangle count. Try `node tools/cli.mjs generate --input Examples/layered-wood.json` for a [Japanese maple](Examples/layered-wood.json) at 160% thickness with an animated canopy and eight isometric views.

Run `node tools/cli.mjs generate --input Examples/wirework.json` to build a [wire lotus](Examples/wirework.json) with a wind loop and isometric sprites. The report and manifest include `mesh.wire.strands` and `mesh.wire.lengthMeters`. Length follows each strand’s centerline at the exported scale, before shedding. It excludes solid flower and fruit details. Use vertex colors for both meshes. The GLB sets metallic to 0.56 and roughness to 0.28. Use the same values when setting up the FBX materials.

Run `node tools/cli.mjs generate --input Examples/origami.json --out paper` for a [folded lotus](Examples/origami.json) with a wind loop and isometric sprites. The report, manifest and GLB include the piece and crease counts before shedding. `mesh.origami.pieces` counts each folded stem, crown cluster, leaf, pad or petal once. `mesh.origami.creases` counts the fold lines along those pieces, including the radial folds in pads. Changing the angle keeps the same crease layout. Use vertex colors, flat face normals and a roughness of 0.96 for the matte paper surface.

Run `node tools/cli.mjs generate --input Examples/beadwork.json` for a [beaded sunflower](Examples/beadwork.json) with a wind loop and isometric sprites. The report and manifest give bead counts before shedding in `mesh.beadwork.stems` and `mesh.beadwork.foliage`. The GLB stores both counts under `extras.beadwork` on the plant node. Gold spacers count as beads. Thread and solid flower or fruit details are excluded. Dense plants cap the number of beads per cluster. Use vertex colors, smooth normals, roughness 0.21 and metallic 0.18 for the polished finish.

Run `node tools/cli.mjs generate --input Examples/crystal.json --out generated/crystal` for the [crystal lotus](Examples/crystal.json). The report and manifest give the number of foliage prisms and cut faces before shedding in `mesh.crystal.prisms` and `mesh.crystal.facets`. The GLB stores both under `extras.crystal` on the plant node. Each prism has one broad face and two triangular end faces per side. These counts exclude stems and solid fruit. Use the exported vertex colors and normals with roughness 0.16 and metallic 0.28. The facets are opaque and their highlights depend on the scene lighting.

Run `node tools/cli.mjs generate --input Examples/embroidery.json` to make a [sunflower](Examples/embroidery.json) with an embroidered SVG, eight isometric views and a separate cartoon wind loop. The SVG stores its thread patterns inside the file. Each moving part keeps its stitches when you preview wind or shedding in the editor.

Run `node tools/cli.mjs generate --input Examples/cyanotype.json` to make a [sword fern sun print](Examples/cyanotype.json), eight isometric views and wind animations for Unity and Unreal. In the SVG, hide the `cyanotype` group to remove the indigo paper. The plant stays in the separate `crown` group. Changing the seed varies both the specimen and the brush marks.

Run `node tools/cli.mjs generate --input Examples/mosaic.json` for an [autumn maple](Examples/mosaic.json) with a Mosaic SVG, cartoon wind loop and isometric sprites. The SVG groups each leaf with its tiles and reuses stone patterns for bark and fruit. Add `--tilesize 65 --out generated/fine-tiles` to cut finer tiles while keeping the same game model.

Run `node tools/cli.mjs generate --input Examples/quilling.json` to pair a [quilled willow](Examples/quilling.json) with an Origami wind loop and isometric sprites. The SVG stores the rolls as paths inside the `quilling` group. The shaded paper and bark scrolls use local SVG definitions. Add `--coilspacing 65 --out generated/tight-curls` to halve the spacing while keeping the same 3D model.

Run `node tools/cli.mjs generate --input Examples/art-deco.json` for an [Echeveria](Examples/art-deco.json) with an Art Deco SVG, a Stained glass wind loop and eight isometric views. The SVG groups the plant under `art-deco`. Edit the `deco-gold` gradient to recolor the trim. Add `--fanrays 4 --out generated/bold-deco` to simplify the illustration while keeping the same model and animation.

Run `node tools/cli.mjs generate --input Examples/neon.json` for a [sacred lotus](Examples/neon.json) with a Neon SVG, Porcelain 3D wind loop and isometric sprites. The SVG keeps the lit plant in the `neon` group and the background in a separate `neon-panel` rectangle. Add `--neonpanel 0 --neonglow 0 --out generated/lotus-lines` for transparent line art without a glow filter.

Run `node tools/cli.mjs generate --input Examples/seasonal-tint.json` for a [ginkgo turning gold](Examples/seasonal-tint.json) with a four-second wind loop, an illustration and eight isometric views. Add `--seasontint -65 --out generated/spring-tint` to get the same tree with spring greens. The seed fixes the pattern of changing leaves. Groveform applies the tint before the leaf gradient, lighting and health effects. A bare winter tree has no leaves to tint.

Run `node tools/cli.mjs generate --input Examples/fuchsia.json` for a [Hardy Fuchsia](Examples/fuchsia.json) with a four-second wind loop. Use `--branches` for the number of canes. The `--bloom`, `--bloomsize` and `--accent` controls affect spring buds, summer flowers or autumn berries. In summer the accent changes the outer sepals while the inner bell stays violet. To generate berries separately, add `--season autumn --out generated/autumn`.

Run `node tools/cli.mjs generate --input Examples/frangipani.json` to grow [Frangipani](Examples/frangipani.json) for both engines. Each bough from `--branches` carries two leaf fans. Use `--accent "#ee4573"` to tint the curled petal edges, or add `--season autumn --bloomsize 135 --out generated/pods` for larger paired seed pods. Adjust `--bloom` to thin the flowers or pods independently of the leaves.

Run `node tools/cli.mjs generate --input Examples/lantern.json` for [Chinese Lantern](Examples/lantern.json) with autumn fruit, wind, an SVG and eight isometric views. Each shoot from `--branches` carries four fruit stalks. For a winter shake, add `--season winter --animation shake --shed 65 --litter true --out generated/dry-husks`. The berry and its surrounding ribs fall together. Use `--accent` to recolor the dry ribs. A winter plant with no husks supports static and branch wind exports.

Run `node tools/cli.mjs generate --input Examples/rose.json` for the [Hansa Rose](Examples/rose.json) in summer with a four-second wind loop. Each cane from `--branches` carries one main tip and two flowering side shoots. Use `--bloom`, `--bloomsize` and `--accent` to adjust the buds, flowers or hips for the selected season. For a winter shake with fruit on the ground, add `--season winter --animation shake --shed 90 --litter true --out generated/winter-rose`. Shedding requires at least one hip still on the plant in winter.

Run `node tools/cli.mjs generate --input Examples/traveler.json` for a [Traveler’s Tree](Examples/traveler.json) with a wind loop, SVG illustration and eight isometric views. Set `--branches 17 --leafwidth 115` for a denser fan with broader paddles. Use `--bloom`, `--bloomsize` and `--accent` to adjust the buds, flower spikes, seed clusters or dry bracts. Add `--season autumn --animation shake --shed 90 --litter true --out generated/blue-seeds` to drop leaves and seed clusters.

Run `node tools/cli.mjs generate --input Examples/dandelion.json` for a [Common Dandelion](Examples/dandelion.json) with five stalks and 64 individually animated seeds per head. The example uses `--shed 46` to release 242 of its 320 seeds before any leaves or seed heads fall. The percentage is a release threshold across the plant. Set `--shed 61` on this autumn preset to clear every seed and keep the rosette. Increasing `--detail` to `high` adds fine hairs to the parachutes and keeps their release order.

Use `--branches` for stalk count, `--leafwidth` for the toothed leaves and `--bloom` to thin entire heads. Change `--bloomsize` to scale them or `--accent` to recolor them. Try `--season spring --animation wind --out generated/dandelion-spring` for buds and flowers, or `--season summer` for a mix of blooms and ripe seeds.

Run `node tools/cli.mjs generate --input Examples/holly.json` to export [English Holly](Examples/holly.json) with a winter Shake clip for Unity and Unreal, an SVG and eight isometric views. A first shake at `--shed 40` releases the fruit and keeps the leaves. Raise it to `--shed 70` for some leaf fall as well. Each berry carries its stalk through the bounce and slide.

Use `--branches` to set the number of boughs. Each supports four shoots. Adjust `--bloom`, `--bloomsize` and `--accent` to thin, scale and recolor the berries or spring flowers. Add `--season spring --animation wind --variegation 65 --out generated/holly-spring` to see white blossoms among cream-edged leaves.

Run `node tools/cli.mjs generate --input Examples/lily-of-the-valley.json` for a [25 cm Lily of the Valley](Examples/lily-of-the-valley.json) with four shoots, a wind loop, an illustrated SVG and eight isometric views. Each shoot has two leaf sites and seven to ten flower sites. Set `--branches` for the shoot count and `--bloom`, `--bloomsize` and `--accent` for the number, size and color of the visible bells or fruit.

Add `--season autumn --animation shake --shed 50 --litter true --detail high --target unreal --out generated/valley-autumn` to drop the berries and keep the leaves. Winter supports static and wind exports. The SVG marks each flower or fruit group with a `data-stage` value of `bud`, `bell`, `green` or `ripe`.

## Waling-Waling

Run `node tools/cli.mjs generate --input Examples/waling-waling.json` for an [autumn peak bloom](Examples/waling-waling.json) on its trunk mount. Use `--branches` for the number of stems, `--season spring` for buds or `--season winter` for the few lingering flowers. Adjust `--bloom` and `--bloomsize` to thin or scale the orchid blooms, or `--accent` to recolor the magenta sepals.

## Jade Vine

Run `node tools/cli.mjs generate --input Examples/jade-vine.json` for [spring turquoise claw chains](Examples/jade-vine.json) in the wind. Use `--season summer` for a shorter flush with fleshy pods, or `--season winter` for mint bud chains under evergreen trifoliate leaves. Adjust `--bloom` to thin whole hanging chains and `--bloomsize` to scale them from their shoots.

## Narra

Run `node tools/cli.mjs generate --input Examples/narra.json` to export [spring panicles in the wind](Examples/narra.json). Add `--season winter --animation shake` to shed winged disc pods from bare branches. Use `--bloom` to thin the flower or pod crop and `--bloomsize` to adjust its size.

## Hāpuʻu

Run `node tools/cli.mjs generate --input Examples/hapuu.json` for a [spring hāpuʻu with golden fiddleheads](Examples/hapuu.json). Add `--season winter --animation wind` for the evergreen crown with fewer crosiers. Use `--bloom` to thin the fiddleheads and `--bloomsize` to scale their pulu knobs.

## Koa

Run `node tools/cli.mjs generate --input Examples/koa.json` for a [winter koa in flower](Examples/koa.json), with cream puffball heads among the sickle-shaped phyllodes. Add `--season autumn --animation wind` for flat brown seed pods, or `--season spring` for the last of the flowers. Use `--bloom` to thin the flower or pod crop and `--bloomsize` to adjust its size.

## ʻŌhiʻa Lehua

Run `node tools/cli.mjs generate --input Examples/ohia-lehua.json` to export [spring lehua blossoms in the wind](Examples/ohia-lehua.json). Add `--season autumn --animation static` for the woody capsules, or `--season winter` for a sparse out-of-season bloom on the evergreen crown. Use `--bloom` to thin the flower or capsule crop, `--bloomsize` to adjust its size and `--accent "#f2b705"` for the yellow flower form.

## European Pear

Run `node tools/cli.mjs generate --input Examples/european-pear.json` to [shake pears from an autumn tree](Examples/european-pear.json). Use `--season spring --animation wind` for white flower clusters, `--season summer` for green fruit or `--bloom 0` to remove the crop.

## Neem Tree

Run `node tools/cli.mjs generate --input Examples/neem.json` for a [flowering Neem Tree in wind](Examples/neem.json). Change to `--season summer --animation shake` to drop the fruit clusters or `--season winter` for a thinner canopy. Use `--bloomsize 130` to enlarge the flowers or fruit.

## White Mulberry

Run `node tools/cli.mjs generate --input Examples/white-mulberry.json` for a [White Mulberry shedding fruit](Examples/white-mulberry.json). Use `--maturity 30 --season spring` to see deeply lobed young leaves and hanging catkins, or `--bloom 0 --animation wind` for a fruitless tree in the breeze.

## Lodgepole Pine

Run `node tools/cli.mjs generate --input Examples/lodgepole-pine.json` for [Lodgepole Pine in summer wind](Examples/lodgepole-pine.json). Set `--maturity 25` to bring the lowest whorls closer to the ground. Use `--season spring` for yellow pollen clusters or `--season winter --animation shake` to shake the older cones loose.

## Avocado Tree

Run `node tools/cli.mjs generate --input Examples/avocado.json` for an [Avocado Tree in autumn wind](Examples/avocado.json). Add `--season spring` for flower sprays, `--season summer` for young fruit or `--season winter --animation shake` to drop the remaining crop. Use `--bloom 0` for foliage alone.

## Dahurian Larch

Run `node tools/cli.mjs generate --input Examples/dahurian-larch.json` for [Dahurian Larch in autumn](Examples/dahurian-larch.json). Set `--clusterspread 55` for narrower needle tufts or `--season winter` to shake cones from the bare branches. The ID `larch` selects European Larch (*Larix decidua*).

## European Beech

Run `node tools/cli.mjs generate --input Examples/european-beech.json` for [European Beech in autumn](Examples/european-beech.json). Add `--season winter --maturity 20 --animation shake` to shake retained leaves from a young beech. Use `--season spring` for flower heads and `--season summer` for closed green husks.

## Almond Tree

Run `node tools/cli.mjs generate --input Examples/almond.json` for an [Almond Tree shedding spring blossoms](Examples/almond.json). Choose `--season summer --animation wind` for green fruit or `--season autumn` to shake split hulls. In spring `--bloom 0` leaves only the bare branches, so choose a static export or wind when disabling the flowers.

## Arabica Coffee

Run `node tools/cli.mjs generate --input Examples/arabica-coffee.json` for [Arabica Coffee with ripe cherries](Examples/arabica-coffee.json). Add `--season spring` for white flowers or `--season summer` for green fruit. Use `--branches 10` to grow ten tiers of opposite branches and `--bloom 0` to clear the crop without thinning the leaves.

## Black Spruce

Run `node tools/cli.mjs generate --input Examples/black-spruce.json` for a [Black Spruce with spring conelets in wind](Examples/black-spruce.json). Set `--season winter` for a crown of retained brown cones. `--bloomsize` scales both new and old cones, and `--bloom 0` clears the cones while preserving the needles.

## River Red Gum

Run `node tools/cli.mjs generate --input Examples/river-red-gum.json` to export the [flowering River Red Gum in wind](Examples/river-red-gum.json). Add `--maturity 20 --season spring` for broader juvenile leaves. Autumn and winter show green and woody gumnuts. Use `river-red-gum` for *Eucalyptus camaldulensis* and `gum` for Blue Gum (*Eucalyptus globulus*).

## Rubber Tree

Run `node tools/cli.mjs generate --input Examples/rubber-tree.json` to export the [copper flush and yellow flower sprays](Examples/rubber-tree.json). Choose `--season summer` for green seed capsules or `--season autumn` for woody capsules. Use `--season winter` to show the bare, tiered branches during the brief period of leaf loss.

## Ponderosa Pine

Run `node tools/cli.mjs generate --input Examples/ponderosa-pine.json` for an [autumn Ponderosa Pine in wind](Examples/ponderosa-pine.json). Add `--maturity 25 --season spring` for a dark young trunk and pollen clusters. Use `--season summer` for green seed cones or `--season winter` for a sparse crop of brown cones. Adjust `--bloomsize` to scale them.

## Cacao Tree

Run `node tools/cli.mjs generate --input Examples/cacao.json` for a [fruiting cacao tree in wind](Examples/cacao.json). Use `--season spring` to reveal the flower sites on the trunk, `--season summer` for green pods or `--season autumn` for ripe pods. `--bloomsize` scales the pods and `--accent` sets the rind color.

## Red Maple

Run `node tools/cli.mjs generate --input Examples/red-maple.json` to [shake paired samaras](Examples/red-maple.json) from the summer canopy. Set `--season spring --animation wind` for clustered red flowers, or `--season autumn --animation wind` for scarlet foliage. The species ID `red-maple` selects *Acer rubrum*. The original `maple` preset selects Japanese Maple.

## Norway Spruce

Run `node tools/cli.mjs generate --input Examples/norway-spruce.json` for an [autumn spruce in wind](Examples/norway-spruce.json). Lower `--maturity` for a more upright young tree or raise it to develop drooping branchlets. Use `--season spring` to show upright red conelets, `--branches` to set the number of whorls and `--bloomsize` to adjust cone size.

## Quaking Aspen

Run `node tools/cli.mjs generate --input Examples/quaking-aspen.json` for a [three-stem aspen clone in autumn wind](Examples/quaking-aspen.json). Use `--maturity 30` for a single young tree or `--maturity 55` for two connected stems. `--flutter 0` isolates branch movement. The male clone bears catkins in spring and has no seed tufts.

## African Oil Palm

Run `node tools/cli.mjs generate --input Examples/oil-palm.json` to export an [African Oil Palm with ripe fruit and wind](Examples/oil-palm.json). Use `--branches` to set the number of fronds and `--size` to vary leaflet length. `--season spring` shows flower spikes and `--season summer` shows green bunches. Use `--bloom 0` to clear the bunches while preserving the fronds.

## Sweet Orange

Run `node tools/cli.mjs generate --input Examples/sweet-orange.json` for a [winter navel orange harvest](Examples/sweet-orange.json). The example enables Shake and ground litter. Use `--season spring --animation wind` for blossoms or `--season summer --animation static` for small green fruit. Adjust `--bloom` and `--bloomsize` to control the number and size of the oranges.

## Black Locust

Run `node tools/cli.mjs generate --input Examples/black-locust.json` to export [spring flowers in the wind](Examples/black-locust.json). Add `--season winter --animation shake` to shed pods from bare branches. Use `--bloom` to thin the flower or pod crop and `--bloomsize` to adjust its size.

## Monterey Pine

Run `node tools/cli.mjs generate --input Examples/monterey-pine.json` for a [wind-swept autumn pine](Examples/monterey-pine.json). Use `--maturity 30 --twist 0` for a young upright tree or `--twist 80` for a more exposed coastal form. `--bloom` adjusts the number of cone pairs, and `--bloomsize` scales both cones at each site.

## Mango Tree

Run `node tools/cli.mjs generate --input Examples/mango.json` to export a [summer mango harvest](Examples/mango.json) with a Shake clip and ground litter. Switch to `--season spring --animation wind` for flowering branches or set `--bloom 0` to keep only the foliage. Use `--accent` to replace the red and gold fruit coloring.

## Douglas-fir

Run `node tools/cli.mjs generate --input Examples/douglas-fir.json` for the [autumn Douglas-fir wind loop](Examples/douglas-fir.json). Use `--season spring` for upright conelets, `--branches 10` for fewer whorls, or `--bloomsize 155` for a closer look at the cone bracts.

## Eurasian aspen

Run `node tools/cli.mjs generate --input Examples/eurasian-aspen.json` for a [wind loop on a female Eurasian aspen](Examples/eurasian-aspen.json). Use `--flutter 0` to isolate branch sway. Add `--season spring` to see catkins on the same branches that carry summer seed tufts. Set `--bloom 0` to hide both stages. The winter tree has bare branches and supports static or wind exports.

## Scots pine

Run `node tools/cli.mjs generate --input Examples/scots-pine.json` for a [Scots pine](Examples/scots-pine.json) with a wind loop, SVG and isometric sprite sheet. Use `--season spring --bloomsize 140` to open and enlarge the cones or `--bloom 0` to remove them. The trunk keeps its copper upper bark when you change the season.

## Street trees

Generate any of the four trees with `node tools/cli.mjs generate --input Examples/magnolia.json`, substituting the job file from the table. Each example writes a Unity FBX, an Unreal GLB, an SVG illustration and an eight-view isometric sprite sheet.

| Tree | Species ID | Example job |
| --- | --- | --- |
| London Plane | `london-plane` | [Winter shake with hanging seed balls](Examples/london-plane.json) |
| New Zealand Christmas Tree (pōhutukawa) | `pohutukawa` | [Summer wind loop with scarlet flowers](Examples/pohutukawa.json) |
| Brisbane Box (brush box) | `brisbane-box` | [Spring flowers](Examples/brisbane-box.json) |
| Southern Magnolia | `magnolia` | [Spring flowers with enlarged petals](Examples/magnolia.json) |

Keep the seed fixed and change `--season` to preserve the trunk and boughs. Use `--bloom`, `--bloomsize` and `--accent` for the active buds, flowers, fruit or seed heads. On a winter London plane, setting `--bloom 0` removes the last seed balls, so choose `--animation static` or `--animation wind`.

## Unreal Engine

Use [Interchange](https://dev.epicgames.com/documentation/en-us/unreal-engine/interchange-import-reference-in-unreal-engine) to import the self-contained GLB from `Unreal`. Keep Wood and Foliage at the same transform. For static assets, check the materials for masked opacity, two-sided leaves and vertex tint. For motion, enable morph targets and animation import. In the UE 5.8 test project the wind example produced two skeletal meshes. Play their matching sequences in sync. No gameplay bindings are generated.

## Local setup

This workspace has the required tools. On another machine install Node.js 22 or later, run `npm ci` in this folder and provide Chrome or set `GROVEFORM_BROWSER` to a Chromium executable. Unity FBX output also requires Blender. Set `BLENDER_PATH` if it is outside the standard Groveform search locations. The editor server can stay closed. No API key, account or external model service is required.

The CLI produces model assets on disk. It does not edit an engine project or install a plugin. The models use the same procedural geometry and materials as the studio. See [assets and licenses](README.md#assets-and-licenses).
