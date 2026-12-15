# Groveform

[**Open Groveform in your browser**](https://faridani.github.io/Groveform/)

Groveform is a procedural plant editor with [101 tree and plant presets](Examples/Plant%20library.png) and 26 render styles. Grow a specimen from a seed, adjust its branches and foliage, and export an illustration, an isometric sprite sheet or a textured 3D model. Use the [command line](CLI.md) to generate batches for Unity and Unreal Engine.

![Groveform editing the Japanese maple](Examples/Groveform.png)

## Animated gallery

| Corn poppy · recorded in Groveform | Sunflower · view modes | Ginkgo · four seasons |
| :---: | :---: | :---: |
| ![Corn poppy switching views, swaying and shedding petals in the original screen recording](docs/gallery/corn-poppy.gif) | ![Sunflower moving from a 2D illustration to an isometric low-poly view and a 3D orbit](docs/gallery/sunflower-views.gif) | ![Ginkgo canopy changing from spring green to summer green, autumn gold and bare winter branches](docs/gallery/ginkgo-seasons.gif) |
| **Lavender · Wind** | **Apple tree · Shake** | **Jacaranda · Die** |
| ![Lavender stems swaying in the wind](docs/gallery/lavender-wind.gif) | ![A shake dislodges part of an apple tree canopy](docs/gallery/apple-shake.gif) | ![Jacaranda foliage turns brown and falls away to reveal bare branches](docs/gallery/jacaranda-die.gif) |
| **Japanese maple · Render styles** | **Silver birch · Plant health** | **Corn poppy · Bloom controls** |
| ![Maple in Natural, Cartoon, Cubism, Voxel, Snowcap, Layered wood, Clay, Porcelain, Stained glass, Wirework, Origami, Beadwork, Crystal, Low poly, Pixel art, Ink, Cut paper, Watercolor, Screen print, Embroidery, Cyanotype, Mosaic, Quilling, Art Deco, Neon and Illustration styles](docs/gallery/maple-styles.gif) | ![A birch progressing through healthy, semi-healthy and sick states](docs/gallery/birch-health.gif) | ![Corn poppy with changing flower density, petal sizes and colors](docs/gallery/poppy-blooms.gif) |

The first corn poppy GIF comes from the original 11.7-second screen recording. The other eight animations use Groveform's renderer.

## Start

[Launch the hosted editor](https://faridani.github.io/Groveform/) in a WebGL 2 browser. Your first visit and **New project** open a 3D Japanese Maple with **Wind** on at 28%. Switch views and download PNG, SVG, sprite sheets or animated GLB files. On later visits the editor restores your latest plant and wind setting in that browser. Use **Save** to download a `.grove.json` project and **Open project** to pick it up on another device or in the local editor.

### Local editor and Blender

Use Node.js 22 or newer and a WebGL 2 browser. In a fresh checkout, run `npm ci` once and then `npm run dev`. Open [127.0.0.1:4692](http://127.0.0.1:4692/). On Windows, you can also double-click **Start Groveform.cmd** after setup. Leave the terminal open while working. The editor runs offline after setup and listens on the loopback address. Press Ctrl+C in the terminal to stop it.

Blender 5.3.1 was used for studio exports and Unity FBX generation. Groveform checks the per-user Blender Foundation folder, the 5.3 Program Files folder, and the system path. Set the environment variable `BLENDER_PATH` to use a different Blender executable. Browser previews, GLB, SVG and sprite downloads run independently of Blender.

Open the [4.8 m Japanese maple study](Examples/Japanese%20Maple.grove.json) from the project menu to edit it. The [SVG](Examples/Maple%20-%20Illustration.svg), [pixel-art sheet](Examples/Maple%20-%20Sprites.png) and [Cycles portrait](Examples/Maple%20-%20Cycles.png) are ready to use. Regenerate the larger GLB clips and studio ZIP locally from the Export menu.

## Generate models from a script or an AI agent

Run `node tools/cli.mjs list` for all species IDs and `node tools/cli.mjs schema` for the machine-readable generation options. The CLI uses a private headless browser and works with the editor closed. The [CLI guide](CLI.md) covers JSON input, variations, outputs, errors and engine import settings.

```powershell
.\groveform.cmd generate --species cherry --season spring --height 5.5 --seed 42 --target both
```

This creates a Unity FBX and textures, an Unreal GLB, a preview, an editable project and a manifest in `generated/cherry-42`. Use `--input` with the [spring cherry](Examples/spring-cherry.json) and [wind-animated sunflower](Examples/sunflower-wind.json) example jobs to recreate those assets.

Try the [orchard job](Examples/orchard.json) to generate an animated cartoon apple tree, an ink drawing and an eight-angle pixel-art sheet together.

```powershell
node tools/cli.mjs generate --input Examples/orchard.json
```

## Make a plant

1. Pick from [the visual catalog](Examples/Plant%20library.png) of trees and plants. Try the Calla Lily (`calla`) for its curled ivory flowers, yellow centers and arrow-shaped leaves. Search by common or botanical name. Hover a thumbnail and use its heart to keep it in Favorites.
2. Use **Structure** and **Foliage** to edit the plant. Type in the number boxes for exact values. Height sets the nominal height in metres. Crown width or spread controls the crown envelope as a percentage of height. The specific seed, branch reach and leaf size affect the final silhouette. Thickness and leaf size are relative to that species' default.
3. Click the shuffle icon beside **Seed** for a variation. Reusing a seed with identical parameters reproduces the same growth. The season sets the foliage palette and density. Deciduous trees lose their foliage in winter. Use the color swatches to override the defaults.
4. Drag to orbit in 3D. Right-drag or Shift-drag to pan. In 2.5D the camera stays at a 30-degree elevation. In 2D dragging pans the illustration. Scroll to zoom. Double-click the viewport or press Home to reset it.
5. Turn on **Wind** to bend the plant and flutter its leaves. **Shake** removes another share of the original canopy each time. **Die** strips the plant. **Regrow** restores foliage and clears the ground.
6. Use **Save** for a portable `.grove.json` file. Use the project name menu to open, rename or start a project. This browser remembers the last state per local address. Separate saved projects are useful for variations.

| Shortcut | Action |
| --- | --- |
| Ctrl+S / Ctrl+O | Save / open |
| Ctrl+Z / Ctrl+Shift+Z | Undo / redo plant edits |
| F / G | Focus the viewport / toggle grid |
| Home | Reset the camera |

## Shape a specimen

Select **Plant** in Properties. **Maturity** controls branching, girth and spread while preserving the target model height. Use **Crown lift** to raise or lower the branches, **Lean** to bend the growth axis and **Droop** to curl blades and lower the outer canopy. Change **Color variation** to add differences between leaves.

On a tree, open **Structure** and raise **Trunk fluting** to sculpt five ridges that widen toward the ground. The branches and crown stay in place. Try the [baobab example](Examples/fluting.json) and orbit the base to see the channels between ridges. Set fluting to **0%** to restore the original bark profile.

![The same baobab with trunk fluting at 0%, 50% and 100%, showing the widening ridges at the base](docs/gallery/baobab-fluting.png)

In **Structure**, raise **Root reach** to extend visible roots across the soil and grow a side branch from each one. On the red mangrove, runners start at the feet of the stilts and leave the arches intact. The crown, flowers and fruit keep their positions. The control appears on trees and starts at 0% for existing projects.

![Root reach changing from 0% to 100% on an English oak, a cartoon Japanese maple and a red mangrove](docs/gallery/root-reach.gif)

Try `node tools/cli.mjs generate --input Examples/root-reach.json` for the [12 m oak](Examples/root-reach.json). Its 20 root paths reach 5.46 m from the base. In 3D and 2.5D, the editor reports the farthest horizontal distance from the base to a root centerline. The radius describes the visible roots at rest.

**Crown taper** changes the silhouette without changing branch count. On a maple, try **+80%** for a pointed top or **−80%** to draw the lower branches inward for a vase shape. Set it to **0%** to restore the species profile. Roots stay fixed and flower heads keep their size.

![The same Japanese maple with a narrow lower crown at −80%, its natural profile at 0% and a narrow top at +80%](docs/gallery/maple-taper.png)

Use **Crown balance** to grow a tree beside a wall or shape the edge of a grove. Negative values favor the left side of the front view and positive values favor the right. Groveform shortens the opposite branches while keeping the base planted. The setting follows the plant as you rotate the camera. At **0%** the original spread returns.

![An English oak in Screen print with its crown balanced left at −95%, unchanged at 0% and balanced right at +95%](docs/gallery/oak-balance.png)

To grow an apple tree against a wall, open **Structure** and raise **Espalier**. At **50%** the branches spread sideways. At **100%** they follow horizontal guides, with the apples still attached to their clusters. Orbit to the side to check the depth. Grasses and other plants without a tiered crown open into a fan. Set **0%** to restore free growth.

![The same summer apple tree changing from 0% to 100% espalier training in a front illustration, an isometric cartoon and a side view of the natural model](docs/gallery/espalier.gif)

The [apple example](Examples/espalier.json) uses three guides. In Natural style the 3.6 m tree measures **4.47 m wide and 0.85 m deep** at full training. The 3D and 2.5D readout includes roots and fruit before wind or shedding. Run `node tools/cli.mjs generate --input Examples/espalier.json` for the model, a four-second wind loop, an SVG and eight isometric views.

**Growth spiral** winds the plant around its vertical axis as it grows. The turn starts gently at the soil and builds toward the top. Try **−210°** and **+210°** on the same clump of calla lilies to see the stems curve in opposite directions. The shape stays in place when the air is still. Add **Wind torsion** to animate it. The [calla lily example](Examples/spiral.json) includes a wind loop, an embroidered SVG and an isometric sprite sheet.

![The same seven calla lily stems grown with a −210° spiral, no spiral and a +210° spiral](docs/gallery/calla-spiral.png)

Use **Stem bow** in Structure to curve the middle of a stem while keeping its base and highest joint in place. Negative values bend left in the front view and positive values bend right. A setting of **+20%** moves the midpoint of a 5 m stem 1 m to the right. Try a negative bow with a positive **Lean** to make the trunk turn back toward the light. In grass and agave, the long blades bend from the base.

![Stem bow changing from zero to +24% and −24% on 2D corn poppies, a 3D coconut palm and an isometric Italian cypress](docs/gallery/stem-bow.gif)

The animation varies the slider on the same three plants. Each export keeps the chosen curve as its rest shape. Run `node tools/cli.mjs generate --input Examples/stem-bow.json` for the [coconut palm at +24%](Examples/stem-bow.json) with a wind loop, a screen print and eight isometric views.

Under **Foliage**, use **Cluster spread** to open gaps between groups of leaves. Try **30%** for tight tufts, **100%** for the species default and **170%** for overlapping clusters. In Natural style the same number of leaves grows on shorter or longer shoots. Each leaf keeps its size. Apples and blossoms move with their clusters.

![Cluster spread from 30% to 170% on an illustrated Japanese maple, a natural stone pine and an isometric cartoon ginkgo](docs/gallery/cluster-spread.gif)

The control appears on 27 trees and shrubs with clustered foliage. Run `node tools/cli.mjs generate --input Examples/cluster-spread.json` for a [9.5 m stone pine at 45%](Examples/cluster-spread.json) with a wind loop, an SVG and eight isometric views.

Under **Foliage**, use **Leaf width** to turn narrow blades into broad leaves. Set it to **50%** to halve the current width, **100%** to restore it or **200%** to double it. Leaf length, branch positions and flower size stay fixed. On stylized trees, the leaf clusters spread out gradually. Prickly Pear has its own **Pad width** setting.

![Leaf width sweeping from 40% to 200% on a Mosaic banana plant, a Natural blue agave and an isometric lotus](docs/gallery/leaf-width.gif)

Run `node tools/cli.mjs generate --input Examples/leaf-width.json` for the [blue agave at 165%](Examples/leaf-width.json) with a wind loop, a Mosaic SVG and an isometric sprite sheet.

Use **Seasonal tint** below the season buttons to change leaf color while keeping the same branches, leaf count, flowers and fruit. Start in Summer. Drag left for spring colors, right for autumn colors, or click a swatch to jump to that shade. **Base** restores your leaf color. Choosing a season resets the tint.

![Seasonal tint moving from spring through summer to autumn colors on a 2D cherry, a 3D ginkgo and an isometric lotus whose flowers stay pink](docs/gallery/seasonal-tint.gif)

At **+50%**, patches near the top of the ginkgo turn gold while lower leaves are still green. The seed controls which patches change together. Run `node tools/cli.mjs generate --input Examples/seasonal-tint.json` for the [half-gold ginkgo](Examples/seasonal-tint.json). The GIF sweeps the slider. Each export uses one tint for the still SVG, the eight isometric views and the four-second wind loop.

Increase **Variegation** to add cream leaf margins and pale patches to stylized tree crowns. Try it at 85% on a Calla Lily. Keeping the same seed lets you adjust the intensity without moving the pattern or changing the flowers.

Use **Leaf gradient** to blend a second color into the upper leaves with a positive value or the lower leaves with a negative value. Move the slider away from zero to reveal the color swatch. **Use gold** restores the default tint. A leaf keeps its color when it sways or falls, and blossoms, fruit and bark keep their own colors. The [Silver Birch example](Examples/gradient.json) turns the top of a green summer canopy orange.

![The same silver birch with orange lower leaves at −100%, summer green at 0% and orange upper leaves at +100%](docs/gallery/birch-gradient.png)

**Japanese Wisteria** (`wisteria`) grows as a trained tree with winding stems. Choose Spring for long hanging violet flower clusters, Summer for a lighter bloom or Autumn for gold foliage. **Flower size** scales each hanging cluster from its branch. **Flower density** thins whole clusters. Run `node tools/cli.mjs generate --input Examples/wisteria.json` to export the [spring example](Examples/wisteria.json) with a wind loop, SVG and sprite sheet.

**Sacred Lotus** (`lotus`) has cupped leaves with radial veins, upright spring buds, layered pink summer flowers and autumn seed heads. **Flower stems** controls the size of the clump. **Variegation** adds pale rims to the leaves. Run `node tools/cli.mjs generate --input Examples/lotus.json` for a [summer lotus](Examples/lotus.json) with wind, a watercolor SVG and eight isometric views.

**Red Mangrove** (`mangrove`) stands on branching stilt roots. The seasonal presets show cream flowers in Spring, hanging green seedlings (propagules) in Summer and bronze propagules in Autumn. Winter keeps a green canopy. Use **Crown taper** to shape the branches while the root tips stay planted. Run `node tools/cli.mjs generate --input Examples/mangrove.json` for the [autumn model](Examples/mangrove.json) with a wind loop and an isometric sprite sheet.

**Bleeding Heart** (`bleeding-heart`) grows arching stems above divided leaves. The spring and summer flowers have paired pink lobes and an ivory tip. Autumn replaces the flowers with bronze seed pods, and winter reveals the bare arches. Adjust **Arches** and **Flower size** or run `node tools/cli.mjs generate --input Examples/bleeding-heart.json` for a [spring plant](Examples/bleeding-heart.json) with wind, a Screen print SVG and eight isometric views.

**Crimson Bottlebrush** (`bottlebrush`) grows narrow evergreen leaves on a fan of woody canes. Red flower spikes with gold tips open in spring and summer. Autumn brings clusters of brown seed capsules. Adjust **Canes** and **Flower size** or run `node tools/cli.mjs generate --input Examples/bottlebrush.json` for a [summer shrub](Examples/bottlebrush.json) with a wind loop, SVG artwork and eight isometric views.

**Lemon Tree** (`lemon`) has a low, branching trunk and arching shoots. Spring adds five-petaled white blossoms. The summer lemons turn golden in autumn, and fewer fruits hang among the darker winter leaves. Adjust **Fruit size** to change the rind and stem together. Run `node tools/cli.mjs generate --input Examples/lemon.json` for a [summer tree](Examples/lemon.json) with a shake animation, watercolor artwork and eight isometric views.

**Prickly Pear** (`prickly-pear`) grows chains of flattened pads on a short woody base. Spring brings golden flowers, Summer adds red fruit, Autumn deepens the fruit to purple and Winter leaves the pads bare. Adjust **Arms** and **Pad width** to shape the cactus. In Summer, set **Leaves per shake** to **25%** and shake once to drop the fruit while keeping every pad. Run `node tools/cli.mjs generate --input Examples/prickly-pear.json` for a [flowering cactus](Examples/prickly-pear.json) with a wind loop, SVG and eight isometric views.

**Hardy Fuchsia** (`fuchsia`) grows pairs of leaves along arching canes. Spring buds open into red and violet flowers in summer. Each flower falls as a unit when shaken. Autumn brings dark berries, and winter reveals the bare canes. Adjust **Canes** and **Flower size** to change the silhouette. Large flowers scale down near the soil. The [summer example](Examples/fuchsia.json) includes a wind loop, editable SVG and eight isometric views.

![Hardy Fuchsia swaying through spring buds, summer flowers, autumn berries and bare winter canes](docs/gallery/fuchsia-seasons.gif)

**Frangipani** (`frangipani`) grows two fans of leaves on each forked bough. Pink buds open into pinwheel flowers with five ivory petals and a golden throat. Try changing the flower color to paint just the curled edges. In autumn, paired seed pods hang from the tips. The [summer example](Examples/frangipani.json) includes wind, a vector illustration and eight isometric views.

![Frangipani turning in the wind through spring buds, summer blooms, autumn pods and bare winter branches](docs/gallery/frangipani-seasons.gif)

**Chinese Lantern** (`lantern`) grows four hooked stalks on each shoot. Summer mixes cream flowers near the tips with ripening lanterns lower down. The [autumn example](Examples/lantern.json) shows orange husks. Switch to Winter to see the red berries through a lattice of dry ribs. **Shake** drops each husk and berry together. Set **Husk density** to zero for bare stems. The [Royal Horticultural Society profile](https://www.rhs.org.uk/plants/327415/alkekengi-officinarum/details) describes the flowers and fruit that inspired the model.

![Chinese Lantern rotating in the wind through green buds, summer flowers, orange husks and exposed winter berries](docs/gallery/lantern-seasons.gif)

**Hansa Rose** (`rose`) grows on prickly canes with five leaflets per leaf. Switch from Spring to Summer to see each bud open into a spiral of 22 curled petals. Autumn replaces the blooms with scarlet rose hips. In Winter, use **Shake** to drop the remaining dark hips or set **Hip density** to zero to see the bare canes. The [summer example](Examples/rose.json) includes wind, an editable SVG and eight isometric views. The double flowers and hips draw on the [Royal Horticultural Society’s Hansa rose profile](https://www.rhs.org.uk/plants/39334/rosa-rugosa-hansa/details).

![Hansa Rose swaying through spring buds, layered pink summer flowers, red autumn hips and dark winter fruit](docs/gallery/rose-seasons.gif)

**Traveler’s Tree** (`traveler`) spreads a fan of broad, split leaves above a ringed trunk. Orbit the [summer example](Examples/traveler.json) to see the two rows of stalks nearly line up. Increase **Stalks** to fill the fan, or lower **Fullness** to expose the outer stalks. In Autumn, **Shake** drops the blue seeds with their boat-shaped bracts. Groveform uses seasons to show different stages. The living tree can flower and fruit year-round, as described by [University of Florida Extension](https://ask.ifas.ufl.edu/publication/st565).

![Traveler’s Tree turning in the wind with spring buds, ivory summer flowers, blue autumn seeds and dry winter bracts](docs/gallery/traveler-seasons.gif)

**Common Dandelion** (`dandelion`) grows a rosette of deeply cut leaves. Each stalk carries one head. Switch from Spring to Summer to see golden flowers beside ripe seed heads. In Autumn, try **Shake** at 46% to scatter individual seeds while the leaves stay attached. Winter leaves a low rosette and short spent stalks. The seed and its tuft of fine hairs travel together, following the structure described by [University of Wisconsin–Madison Extension](https://hort.extension.wisc.edu/articles/dandelion-taraxacum-officinale/).

| Four seasons in 3D | Seed release in 2D |
| --- | --- |
| ![Dandelion buds, yellow flowers, pale seed heads and the winter rosette turning in the wind](docs/gallery/dandelion-seasons.gif) | ![An autumn dandelion shedding individual parachute seeds during a shake](docs/gallery/dandelion-shake.gif) |

The [dandelion example](Examples/dandelion.json) exports a 30 cm plant with five seed heads, a shake clip for Unity and Unreal, an SVG and eight isometric views.

**English Holly** (`holly`) keeps its glossy, spiny leaves through winter. Watch the white spring flowers give way to green berries that ripen to scarlet. The model depicts a pollinated female tree, following [NC State Extension’s English holly profile](https://plants.ces.ncsu.edu/plants/ilex-aquifolium/). In the [winter example](Examples/holly.json), **Shake** at 40% drops the berries one by one while the leaves stay attached. Turn up **Variegation** to give the leaves a cream border.

![English Holly turning in the wind through white spring flowers, green summer fruit and bright red winter berries](docs/gallery/holly-seasons.gif)

**Lily of the Valley** (`lily-of-the-valley`) grows paired leaves and an arch of nodding bells on each shoot. Orbit the [spring example](Examples/lily-of-the-valley.json) to see the six curled lobes around each opening, modeled after [NC State Extension’s plant profile](https://plants.ces.ncsu.edu/plants/convallaria-majalis/common-name/lily-of-the-valley/). Summer mixes white bells with green fruit. Autumn brings orange-red berries, and Winter leaves dry stalks and curled leaf sheaths. Try **Shake** at 50% to drop the bells or berries while keeping the leaves.

![Lily of the Valley turning through white bells and buds in spring, green fruit in summer, ripe autumn berries and dry winter stalks](docs/gallery/lily-of-the-valley-seasons.gif)

**Street trees through the seasons** · Select a tree under **Trees**, then switch seasons to compare the same branches year-round. The links above each preview open ready-to-run [CLI jobs](CLI.md#street-trees).

| [London Plane](Examples/london-plane.json) | [New Zealand Christmas Tree](Examples/pohutukawa.json) | [Brisbane Box](Examples/brisbane-box.json) | [Southern Magnolia](Examples/magnolia.json) |
| :---: | :---: | :---: | :---: |
| ![London plane changing from green to amber and retaining seed balls in winter](docs/gallery/london-plane-seasons.gif) | ![Spreading pōhutukawa with scarlet summer flowers](docs/gallery/pohutukawa-seasons.gif) | ![Brisbane box with an upright crown and small white flowers](docs/gallery/brisbane-box-seasons.gif) | ![Southern magnolia with ivory flowers and red autumn seeds](docs/gallery/magnolia-seasons.gif) |

- Try **Shake** in winter to drop the [London plane’s paired seed balls](https://www.widener.edu/sites/default/files/2024-02/Widener-Tree%20Replacements_JALA_Tree%20Fact%20Sheets.pdf#page=11). Zoom in on the trunk to see its mottled bark.
- Search for **pōhutukawa** or **New Zealand Christmas Tree**. Select **Summer** to see the [scarlet flowers that appear around December in New Zealand](https://teara.govt.nz/en/tall-broadleaf-trees/page-3).
- Search for **Brisbane Box** or **brush box**. Its [white flowers](https://plantselector.botanicgardens.sa.gov.au/Plants/Details/141) appear in spring and summer. Switch to autumn for woody capsules.
- Compare the [southern magnolia’s ivory flowers and red seeds](https://facilities.utah.edu/tree-tour/tree-display.php?tree_name=southern-magnolia) by switching from spring to autumn. Its broad, glossy leaves stay green through winter.

**Scots Pine** (`scots-pine`) grows paired needles on spreading branches, with [copper bark higher on the trunk](https://forest.jrc.ec.europa.eu/en/european-atlas/qr-trees/scots-pine/). In the [autumn wind example](Examples/scots-pine.json), reduce **Maturity** to bring the crown closer to the ground. Switch to **Spring** to see the cones open. The seasonal controls show representative stages of a [cone cycle that takes more than one year](https://www.conifers.org/~conifers/pi/Pinus_sylvestris.php).

![Scots pine retaining blue-green needles as its cones change through four seasons](docs/gallery/scots-pine-seasons.gif)

**Eurasian Aspen** (`eurasian-aspen`) is [one of the world's most widely distributed trees](https://forest.jrc.ec.europa.eu/media/atlas/Populus_tremula.pdf#page=1). Its [flattened leaf stalks](https://treesforlife.org.uk/into-the-forest/trees-plants-animals/trees/aspen/aspen-facts/) let the leaves flutter in a light breeze. The [summer wind example](Examples/eurasian-aspen.json) uses **Leaf flutter** at 165%. This female tree carries green catkins in spring and downy seeds in early summer. Switch to **Autumn** for a golden crown or **Winter** to see the slender trunk and spreading arms.

![Eurasian aspen with copper-colored new leaves and catkins, summer seed tufts, golden autumn leaves and bare winter branches](docs/gallery/eurasian-aspen-seasons.gif)

**Douglas-fir** (`douglas-fir`) has a straight trunk with [drooping lower branches and rising upper branches](https://landscapeplants.oregonstate.edu/plants/pseudotsuga-menziesii). Compare its [upright spring conelets](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/douglas-fir/) with the hanging cones in the [autumn example](Examples/douglas-fir.json). Increase **Cone size** and zoom in to find the three points on each bract.

![Douglas-fir showing a spring flush, green cones, tan autumn cones and a thinner winter crop](docs/gallery/douglas-fir-seasons.gif)

**Mango Tree** (`mango`) has a broad crown and long, glossy leaves. Mangoes grow [throughout the tropics and subtropics](https://ask.ifas.ufl.edu/publication/mg216). This preset follows a [Florida flowering season](https://ask.ifas.ufl.edu/publication/ST404) with winter buds, spring flowers and summer fruit. Open the [summer example](Examples/mango.json) and use **Shake** at 28% to drop the ripe mangoes while most leaves stay attached.

![Winter buds, spring flower clusters and hanging red-gold summer mangoes on an evergreen tree](docs/gallery/mango-seasons.gif)

**Monterey Pine** (`monterey-pine`) grows naturally in a few coastal populations in California and Mexico and is [widely planted in the Southern Hemisphere](https://www.fao.org/4/x4133e/X4133E17.htm). This preset models the [mainland form’s three-needle bundles and asymmetric cones](https://conifers.org/pi/Pinus_radiata.php). Raise Maturity to round the crown and Twist to sweep the branches to one side. The [autumn example](Examples/monterey-pine.json) shows paired cones on older wood.

![Monterey Pine with bright spring shoots, green summer foliage and brown seed cones into winter](docs/gallery/monterey-pine-seasons.gif)

**Black Locust** (`black-locust`) is native to North America and [widely planted across Europe](https://forest.jrc.ec.europa.eu/media/atlas/Robinia_pseudoacacia.pdf) and [northern China](https://www.sciencedirect.com/science/article/pii/S2666900521000368). The [spring example](Examples/black-locust.json) hangs white flowers below branches lined with paired spines. The [compound leaves and flat pods](https://plants.ces.ncsu.edu/plants/robinia-pseudoacacia/common-name/black-locust/) follow separate seasonal cycles. Use Shake in winter to release the remaining pods.

![Black Locust growing white flower clusters, green pods, yellow autumn leaves and a few brown pods on bare branches](docs/gallery/black-locust-seasons.gif)

**Sweet Orange** (`sweet-orange`) represents [the most widely grown citrus](https://useful-plants.linnaeus.naturalis.nl/linnaeus_ng/app/views/species/nsr_taxon.php?cat=TAB_DESCRIPTION&id=127836). The preset follows the [Washington navel at UC Riverside](https://citrusvariety.ucr.edu/crc1241A), with a rounded, drooping crown and a winter harvest. Five-petaled blossoms give way to green fruit that ripens to deep orange. The [winter example](Examples/sweet-orange.json) shakes the fruit onto the ground.

![Sweet Orange with white spring blossoms, small green fruit, a gold autumn crop and ripe winter navels](docs/gallery/sweet-orange-seasons.gif)

**African Oil Palm** (`oil-palm`) features an arching crown and dense bunches of fruit tucked against the trunk. A [2019 global survey](https://essd.copernicus.org/articles/13/1211/2021/) mapped about 21 million hectares of closed-canopy oil palm. The four season settings illustrate stages of a tropical crop cycle, from flowering to harvest. The fruit follows the [green-to-orange virescens form](https://tot.mpob.gov.my/2020/02/18/tt-no-306-markers-to-predict-skin-colour-of-oil-palm-fruit/). Try the [fruiting palm in wind](Examples/oil-palm.json).

![African Oil Palm showing flower spikes, green fruit, ripe orange bunches and fewer bunches after harvest](docs/gallery/oil-palm-seasons.gif)

**Quaking Aspen** (`quaking-aspen`) has the [widest distribution of any tree in North America](https://research.fs.usda.gov/silvics/quaking-aspen). Around [California’s Sierra Nevada meadows](https://selectree.calpoly.edu/tree-detail/populus-tremuloides), shoots from a common root can form whole stands. This male clone grows from one stem to three as Maturity rises. Look for [red spring catkins](https://landscapeplants.oregonstate.edu/plants/populus-tremuloides) and try the [golden autumn wind example](Examples/quaking-aspen.json).

![Quaking Aspen with three stems, red spring catkins, green summer leaves, golden fall foliage and bare winter branches](docs/gallery/quaking-aspen-seasons.gif)

**Norway Spruce** (`norway-spruce`) is [widely planted across Europe](https://www.euforgen.org/species/picea-abies/). As the tree matures, curtains of needles hang below the lower branches while the tips point up. The [red spring conelets](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/norway-spruce) turn green and then brown. The [autumn example](Examples/norway-spruce.json) shows the long cones hanging from the upper branches.

![Norway Spruce with bright spring needles and red conelets, long green summer cones, brown autumn cones and dark winter foliage](docs/gallery/norway-spruce-seasons.gif)

**Red Maple** (`red-maple`) is [one of the most widespread trees in eastern North America](https://research.fs.usda.gov/silvics/red-maple). Opposite leaf pairs turn a quarter turn at each new node. Red flowers give way to [paired winged seeds in late spring and early summer](https://www.muskegoncc.edu/wp-content/uploads/2024/04/Acer_rubrum.pdf). Try the [Shake example](Examples/red-maple.json) to see those seeds fall, or switch to autumn for a scarlet crown.

![Red Maple with red flower clusters in spring, green summer leaves, scarlet fall color and bare winter branches](docs/gallery/red-maple-seasons.gif)

**Cacao Tree** (`cacao`) is [grown throughout the humid tropics](https://www.icco.org/wp-content/uploads/B27407-Cocoa-Grower-Guide-English-CFW-v9-interactive.pdf). Look under the crown for [flowers and pods on the trunk and older branches](https://www.kew.org/plants/cacao-tree). Cacao can flower throughout the year. The four season settings illustrate a crop cycle, from pale flowers to ribbed yellow pods and a smaller late crop. Try the [fruiting tree in wind](Examples/cacao.json).

![Cacao showing trunk flowers, green pods, yellow ripe pods and the remaining late crop](docs/gallery/cacao-seasons.gif)

**Ponderosa Pine** (`ponderosa-pine`) models *Pinus ponderosa*, [widespread across western North America](https://research.fs.usda.gov/silvics/ponderosa-pine). Raise Maturity to lift the crown above a clear trunk and reveal [cinnamon bark plates](https://landscapeplants.oregonstate.edu/plants/pinus-ponderosa). Long needles grow in tufts at the ends of the boughs. Spring shows [yellow pollen clusters](https://www.burkeherbarium.org/imagecollection/taxon.php?Taxon=Pinus+ponderosa) on new shoots. Green seed cones turn brown in autumn and a few stay on through winter. [Generate the autumn tree in wind](Examples/ponderosa-pine.json).

![Ponderosa Pine through four seasons with pollen clusters and prickly seed cones](docs/gallery/ponderosa-pine-seasons.gif)

**Rubber Tree** (`rubber-tree`) is the Pará rubber tree (*Hevea brasiliensis*). [CIRAD reports 12 million hectares under cultivation](https://www.cirad.fr/en/our-activities-our-impact/tropical-value-chains/rubber/context-and-issues). A single leader carries [tiers of upright branches](https://academic.oup.com/jxb/article/55/399/1045/524928) with [three leaflets per stalk and three-lobed capsules](https://www.nparks.gov.sg/florafaunaweb/flora/2/9/2953). The four seasons represent [stages in the tropical leaf cycle](https://plantuse.plantnet.org/en/Hevea_brasiliensis_%28PROSEA%29), from drooping copper leaves through a green crown and golden leaf fall to a brief bare phase. [Generate the spring flush in wind](Examples/rubber-tree.json).

![Rubber Tree with copper new growth, green leaflets, golden foliage and bare winter branches](docs/gallery/rubber-tree-seasons.gif)

**River Red Gum** (`river-red-gum`) models *Eucalyptus camaldulensis*, [widespread along Australian waterways](https://anbg.gov.au/cpbr/WfHC/Eucalyptus-camaldulensis/) and [planted across many tropical and subtropical countries](https://prosea.prota4u.org/view.aspx?id=3010). Raise Maturity to narrow the leaves and bring out the [leaning trunk and twisting limbs](https://hortflora.rbg.vic.gov.au/taxon/ad99bce8-5340-11e7-b82b-005056b0018f). Each cluster has seven sites for [beaked buds, flowers and woody fruit](https://plantnet.rbgsyd.nsw.gov.au/cgi-bin/NSWfl.pl?lvl=sp&name=Eucalyptus~camaldulensis&page=nswfl). [Generate cream summer flowers in wind](Examples/river-red-gum.json).

![River Red Gum through four seasons with drooping leaves, beaked buds, cream flowers and gumnuts](docs/gallery/river-red-gum-seasons.gif)

**Black Spruce** (`black-spruce`) models *Picea mariana*, [abundant across northern North America](https://research.fs.usda.gov/silvics/black-spruce). Short blue-green needles cover drooping boughs with upturned tips. The [dense crown at the top](https://natural-resources.canada.ca/stories/simply-science/part-2-embers-ecosystems) carries upright purple conelets beside [older cones that can persist for years](https://landscapeplants.oregonstate.edu/plants/picea-mariana). Lower Maturity to thin out the older crop. [Generate a spring tree in wind](Examples/black-spruce.json).

![Black Spruce in four seasons with fresh purple conelets and older brown cones clustered near the top](docs/gallery/black-spruce-seasons.gif)

**Arabica Coffee** (`arabica-coffee`) models a 2.5 m cultivated *Coffea arabica*. [FAO estimates that Arabica accounts for about 60% of coffee production worldwide](https://www.fao.org/coffee). Paired horizontal branches carry [opposite leaves and clusters of five-petalled flowers](https://ask.ifas.ufl.edu/publication/HS306). The season control follows one crop from spring flowers to green cherries, ripe red cherries and a smaller late crop. [Generate the ripe tree in wind](Examples/arabica-coffee.json).

![Arabica Coffee with white flowers and clusters of green, red and dark ripe cherries](docs/gallery/arabica-coffee-seasons.gif)

**Almond Tree** (`almond`) uses the [California open-vase training system](https://ipm.ucanr.edu/PMG/GARDEN/FRUIT/CULTURAL/almondtraining.html) for a [widely cultivated nut crop](https://fas.usda.gov/data/production/commodity/0577400). Find it under [*Prunus amygdalus* or *Prunus dulcis*](https://powo.science.kew.org/taxon/urn%3Alsid%3Aipni.org%3Anames%3A60439867-2/general-information). The [five-petalled blossoms open before the leaves](https://extension.usu.edu/treebrowser/catalog/almond). Green fruit grows on the same spurs, then the hulls split to expose the shells. [Shake blossoms from the bare branches](Examples/almond.json).

![Almond Tree with pale spring blossoms, green almonds, golden leaves and bare winter branches](docs/gallery/almond-seasons.gif)

**European Beech** (`european-beech`) models *Fagus sylvatica*, [widespread from southern Scandinavia to the Mediterranean](https://www.euforgen.org/species/fagus-sylvatica/). A smooth gray trunk supports low, spreading boughs with [wavy oval leaves and bristled husks](https://trees.stanford.edu/ENCYC/FAGsyl.htm). In autumn the husks open to show two three-sided nuts. Set Maturity to 20% in winter to see how [young trees retain dry tan leaves](https://www.saps.org.uk/trees/beech.htm). [Generate the copper autumn canopy in wind](Examples/european-beech.json).

![European Beech through lime-green spring, dark summer, copper autumn and a bare mature winter crown](docs/gallery/european-beech-seasons.gif)

**Dahurian Larch** (`dahurian-larch`) models *Larix gmelinii*, [a dominant tree across central and eastern Siberia](https://www.nature.com/articles/s42003-022-03455-0). Short shoots on the spreading boughs support [tufts of soft needles](https://www.treesandshrubsonline.org/articles/larix/larix-gmelinii/). Increase Cluster spread to open each tuft. [Purple conelets develop into upright brown cones](https://www.rhs.org.uk/plants/9838/larix-gmelinii/details) that remain after the golden needles drop. [Shake the autumn tree](Examples/dahurian-larch.json).

![Dahurian Larch with spring and summer needle tufts, a golden autumn crown and winter seed cones](docs/gallery/dahurian-larch-seasons.gif)

**Avocado Tree** (`avocado`) models *Persea americana*, [grown across the tropics and subtropics](https://www.fao.org/4/X5043E/x5043E04.htm) and [commercially in Southern California](https://selectree.calpoly.edu/tree-detail/persea-americana). The low crown carries [glossy evergreen leaves, yellow-green flower sprays and hanging pear-shaped fruit](https://ask.ifas.ufl.edu/publication/ST435). In the [autumn example](Examples/avocado.json), the fruit hangs from the same twig tips that carried spring flowers. Switch to winter to leave a smaller crop on the tree.

![Avocado Tree through spring bloom, young green fruit, autumn harvest and a smaller winter crop](docs/gallery/avocado-seasons.gif)

**Lodgepole Pine** (`lodgepole-pine`) models the tall inland form of *Pinus contorta*. The species [ranges from Yukon to Baja California and dominates millions of hectares of forest](https://research.fs.usda.gov/silvics/lodgepole-pine). As the tree matures, its lower branches thin out, leaving a long bare trunk. Zoom in on the [summer example](Examples/lodgepole-pine.json) to see [paired needles and ruby conelets near the tips](https://www.nps.gov/yell/learn/nature/forests.htm). Older cones stay on the inner branches through winter.

![Lodgepole Pine changes from bright spring shoots to summer conelets and winter foliage with retained cones](docs/gallery/lodgepole-pine-seasons.gif)

**White Mulberry** (`white-mulberry`) models *Morus alba*, [cultivated worldwide to feed silkworms](https://plants.usda.gov/DocumentLibrary/plantguide/pdf/pg_moal.pdf#page=2). Lower Maturity to see the [more deeply lobed leaves of young trees](https://www.arboretum.purdue.edu/explorer/plants/452/). Spring catkins give way to [elongated fruit in cream, pink and deep purple](https://extension.umn.edu/natural-resources/forestry-and-wildlife/invasive-species/white-mulberry). The [summer example](Examples/white-mulberry.json) shakes whole mulberries off the drooping tips. The crown turns yellow in autumn and sheds its leaves for winter.

![White Mulberry with spring catkins, summer fruit, a yellow autumn crown and bare branches in winter](docs/gallery/white-mulberry-seasons.gif)

**Neem Tree** (`neem`) models *Azadirachta indica*, [widely grown in the tropics and subtropics](https://flora.rajagiri.edu/plants/azadirachta-indica-a-juss-neem-tree). Zoom in on the [spring example](Examples/neem.json) for [toothed, asymmetric leaflets and white flower clusters](https://landscapeplants.oregonstate.edu/plants/azadirachta-indica). Green and yellow fruit hang from the same shoots in summer. The winter setting represents a dry season with thinner foliage.

![Neem Tree with pale spring flower sprays, yellow summer fruit, a smaller autumn crop and a thinner winter canopy](docs/gallery/neem-seasons.gif)

**European Pear** (`european-pear`) models *Pyrus communis*, [grown in temperate regions around the world](https://www.rosaceae.org/organism/24590) and [the leading commercial pear in California](https://fruitsandnuts.ucdavis.edu/pear-california). Short fruiting spurs carry [clusters of white flowers, then green or yellow fruit](https://gardeningsolutions.ifas.ufl.edu/mastergardener/resources/plantid/fruits-and-nuts/pear/). Shake the [autumn example](Examples/european-pear.json) to drop golden pears from the amber crown, or switch to winter to see the bare spurs.

![European Pear with white spring blossom clusters, green summer pears, a golden autumn harvest and bare winter spurs](docs/gallery/european-pear-seasons.gif)

**ʻŌhiʻa Lehua** (`ohia-lehua`) models the Hawaiian tree [*Metrosideros polymorpha*](https://nativeplants.hawaii.edu/plants/metrosideros-polymorpha/). The [spring example](Examples/ohia-lehua.json) puts red flower heads on the tips of its crooked branches. Switch to autumn for woody capsules or set the accent color to yellow for a different flower form.

![ʻŌhiʻa lehua with red spring pompoms, a thinner summer bloom, woody autumn capsules and sparse winter flowers on an evergreen crown](docs/gallery/ohia-lehua-seasons.gif)

**Koa** (`koa`) has a tall trunk and a spreading crown of [sickle-shaped phyllodes](https://nativeplants.hawaii.edu/plants/acacia-koa/). The [winter example](Examples/koa.json) carries pale round flower heads. In summer, green pods hang at the same sites and turn brown in autumn.

![Koa retaining grey-green phyllodes as cream flower heads give way to flat green and brown seed pods](docs/gallery/koa-seasons.gif)

**Hāpuʻu** (`hapuu`) is a [Hawaiian tree fern](https://nativeplants.leeward.hawaii.edu/plants/cibotium-glaucum/). Look inside the [spring crown](Examples/hapuu.json) for golden fiddleheads curling above the arching fronds. The Fiddlehead density control thins the curled shoots while leaving mature fronds in place.

![Hāpuʻu turning in the wind with a spring flush of golden fiddleheads and an evergreen frond crown through summer, autumn and winter](docs/gallery/hapuu-seasons.gif)

**Narra** (`narra`) grows a broad crown over a flared trunk. The [spring example](Examples/narra.json) shows yellow flower sprays among new leaves. Switch to summer for [winged disc-shaped pods](https://www.nparks.gov.sg/florafaunaweb/flora/3/0/3093), then shake the last pods from the bare winter branches.

![Narra covered in yellow spring panicles, then green and tan winged disc pods into a bare winter crown](docs/gallery/narra-seasons.gif)

**Jade Vine** (`jade-vine`) shows [*Strongylodon macrobotrys*](https://www.kew.org/plants/jade-vine) trained around a woody support. In the [spring example](Examples/jade-vine.json), long chains of turquoise flowers sway below the leaves. Adjust Cluster size to scale each chain from its attachment point. Look for pods in summer and autumn.

![Jade vine with turquoise spring claw chains, a shorter summer flush with pods, and mint bud chains under evergreen autumn and winter leaves](docs/gallery/jade-vine-seasons.gif)

**Waling-Waling** (`waling-waling`) models the [orchid *Vanda sanderiana* from Mindanao](https://philippines.fieldmuseum.org/natural-history/narrative/4145) on a short trunk mount. The [autumn example](Examples/waling-waling.json) shows the open flowers, veined lower sepals and silvery aerial roots. Switch to spring for unopened buds.

![Waling-Waling turning in the wind through spring buds, summer blooms, an autumn peak and a few winter flowers above evergreen strap leaves](docs/gallery/waling-waling-seasons.gif)

**Plant health** has three states. Healthy keeps the original canopy, Semi-healthy introduces thinning and discoloration, and Sick increases wilt and yellowing. These are editable visual states. Changing the health preserves the seed. On flowering or fruiting species, the extra section above Structure adjusts bloom, fruit or seed head density, size and accent color. Availability follows the selected season.

| Style | Appearance and output |
| --- | --- |
| Natural | Individual textured leaves and bark, with optional high detail at export. |
| Low poly | Faceted geometry with vertex colors. |
| Cartoon | Round crowns, saturated color, bands of light and dark edges. |
| Cubism | Angular crowns and distinct color on each plane. |
| Voxel | Square-edged blocks with lighter tops and shaded sides. Rotate the 3D model or export eight directions as an isometric sprite sheet. |
| Snowcap | Raised snow rests on the upper canopy, petals and leaves. Frost traces exposed branches on bare trees. |
| Layered wood | Stepped contours with alternating pale maple and warm cedar edges. The broad faces keep the plant's seasonal color. The [Japanese maple example](Examples/layered-wood.json) includes an isometric sprite sheet and a wind loop. |
| Clay and Porcelain | Matte terracotta or glazed ivory and cobalt. |
| Stained glass | Jewel-colored panes with dark lead seams and copper stems. The seams are part of the mesh and move with each leaf. |
| Wirework | Twisted copper stems, open canopy hoops and leaf outlines with brass veins. Flowers and fruit keep solid enamel details. |
| Origami | Folded paper crowns, pleated stems and fan-shaped lotus pads. Adjust the folds in 3D or 2.5D. |
| Beadwork | Polished beads wrap the crown and form rows on each leaf. Gold thread joins the stems and wide blades. |
| Crystal | Clusters of pointed prisms grow from the branches. Facets catch the light as the plant turns. |
| Pixel art | Outlined raster image from a 3D model. |
| Illustration, Ink and Cut paper | Vector shapes, monochrome hatching or folded polygon artwork. Choose SVG or PNG. |
| Watercolor | Layered washes, irregular brush edges and speckles on a transparent background. The SVG keeps the shapes editable. Use PNG for viewers without SVG filter support. |
| Screen print | A limited ink palette, dark outlines and halftone dots. Rounded canopies have an offset gold layer that moves with the foliage. Export a transparent PNG or an SVG with editable patterns. |
| Embroidery | Scalloped crowns, cream seams and rows of thread that follow the leaves and petals. Export an editable SVG or a transparent PNG. The [sunflower example](Examples/embroidery.json) pairs the stitched SVG with a cartoon model and wind loop. |
| Cyanotype | Botanical sun prints with pale veins and translucent leaflets on indigo paper. The paper stays still as the plant sways. The [sword fern example](Examples/cyanotype.json) pairs a print with a 3D wind loop. |
| Mosaic | Glazed tiles form rings in tree crowns and follow the veins of leaves and petals. Bark and fruit use a broken stone pattern. Adjust **Tile size** from 50% to 200%. |
| Quilling | Rolled paper forms the canopy. Narrow strips curl along leaves and petals, with smaller scrolls in bark and fruit. Export a transparent PNG or an editable SVG. |
| Art Deco | Gold rays divide scalloped fans. Chevrons follow broad leaves and petals, and diamond patterns decorate bark and fruit. Export a transparent PNG or editable SVG. |
| Neon | Glowing tubes trace leaves, petals and branches against an optional dark background. Choose SVG for editable paths or PNG to keep the glow in apps without SVG filters. |

![Sword fern, sunflower and lemon tree rendered as Cyanotype sun prints](docs/gallery/cyanotype.png)

Choose **Mosaic** for a transparent PNG or editable SVG. Smaller tiles give the canopy more seams. Larger tiles keep the color bands legible in small images. Wind and shaking move all the pieces of each leaf together. The [autumn maple example](Examples/mosaic.json) pairs this artwork with a cartoon wind loop and eight isometric views.

![Japanese maple, sacred lotus and blue agave in Mosaic with tile sizes of 130%, 105% and 85%](docs/gallery/mosaic.png)

In **Quilling**, lower **Coil spacing** toward 50% for tightly wound paper. Raise it toward 200% for wider openings that stay legible at small sizes. A spruce stacks the rolls in tiers, a willow trails long loops and each poppy petal curls toward its center. The strips move with each leaf in the editor.

![Blue spruce at 85% coil spacing, weeping willow at 130% and corn poppy at 75% swaying in the Quilling style](docs/gallery/quilling.gif)

Run `node tools/cli.mjs generate --input Examples/quilling.json` to make the [willow in the center](Examples/quilling.json). The job pairs a still Quilling SVG with an Origami 3D model, a four-second wind loop for Unity and Unreal, and eight isometric views.

Choose **Art Deco** in 2D and adjust **Fan rays** from 3 to 13. Try 5 for bold silhouettes or 11 for finer gold lines. The fans point down on willows and form peaked tiers on evergreens. Wind and Shake move each fan as one piece.

![Art Deco plants swaying in the wind. A Japanese maple with five rays, an Echeveria with eight and an autumn ginkgo with eleven.](docs/gallery/art-deco.gif)

Run `node tools/cli.mjs generate --input Examples/art-deco.json` for the [Echeveria in the center](Examples/art-deco.json). The job makes an Art Deco SVG and a separate Stained glass model with eight isometric views and a four-second wind loop for Unity and Unreal.

In **2D**, choose **Neon** and adjust **Tube width** and **Glow**. The tubes follow the foliage in the wind while the night panel stays in place. Set **Night panel** to 0% for a transparent PNG or SVG. Set **Glow** to 0% for an SVG without filters.

![Blue spruce, sacred lotus and weeping willow swaying in Neon with tube widths of 75%, 105% and 130%](docs/gallery/neon.gif)

Run `node tools/cli.mjs generate --input Examples/neon.json` for the [lotus in the center](Examples/neon.json). The job pairs a still Neon SVG with a Porcelain 3D model, a four-second wind loop for Unity and Unreal, and eight isometric views.

Choose **Voxel** to reveal **Block size**. Try **50%** for fine petals or **200%** for larger blocks and fewer triangles. **100%** restores the original grid. The readout shows the number of blocks in the plant’s height and the fitted edge length in centimeters. Changing block size keeps your seed and target height.

![One Sacred Lotus rendered with 50%, 100% and 200% blocks in isometric view](docs/gallery/lotus-blocks.png)

Choose **Snowcap** and adjust **Snow buildup**. At 0% the cool palette remains while snow and frost disappear. At 50% you get the original Snowcap look. Higher values build deeper drifts and spread frost farther across the branches. The readout measures the deepest snow on foliage in centimeters before shedding.

![A winter Fraser fir with snow buildup at 0%, 50% and 100%](docs/gallery/fir-snow.png)

Try a spruce in Winter or a maple in Autumn. Season still controls which leaves remain. Wind and shedding move the snow with the leaves. Run `node tools/cli.mjs generate --input Examples/snowcap.json` for a [winter spruce](Examples/snowcap.json) with 68% buildup, a wind loop and eight isometric views.

Choose **Layered wood** and adjust **Layer thickness** to cut the trunk and canopy into thinner or thicker sheets. Try **50%** for fine contours or **210%** for broad steps and fewer triangles. **100%** restores the original spacing. The readout shows the sheet count from ground to tip, including any partial top layer, and the thickness of a full sheet at the chosen plant height.

The baobab below uses seed `1398` and crown width **109%**. At the same height, its GLB uses **96,788 triangles** at 50% thickness, **51,722** at 100% and **27,920** at 210%.

![The same baobab carved with layer thickness at 50%, 100% and 210%](docs/gallery/baobab-layers.png)

Choose **Wirework** in 3D or 2.5D and orbit the plant to see through the loops. **Wire thickness** changes every strand’s diameter from 50% to 200%. Use thin wire to reveal the fruit inside a canopy or thicker wire to keep leaves readable in small sprites. The panel shows the number of strands and their total length before shedding.

![Wirework apple tree at 70% thickness, sacred lotus at 110% and monstera at 160%, swaying as the camera moves](docs/gallery/wirework.gif)

Run `node tools/cli.mjs generate --input Examples/wirework.json` for the [sacred lotus in the center](Examples/wirework.json). Each pad has a scalloped rim and radial spokes that move together in the wind. The GLB and FBX contain the wire geometry, so the openings remain visible from any angle.

Choose **Origami** and try **Fold angle** on a corn poppy. At **0°** the petals spread wide. At **56°** they draw inward as the ridges deepen. The stems keep their length and each petal stays attached at its base. On a tree the same control sharpens the folds in the crown.

![Origami Japanese maple at 30°, sacred lotus at 45° and corn poppy at 56° in a breeze](docs/gallery/origami.gif)

Run `node tools/cli.mjs generate --input Examples/origami.json --out paper` to make the [folded lotus](Examples/origami.json) in the center. Its 132 pieces have 1,108 creases. The GLB and FBX carry the folds through a four-second wind loop. The example also exports eight isometric views.

Choose **Beadwork** in 3D or 2.5D. Set **Bead size** near 60% for fine rows or near 180% for larger beads. Watch the bead counts change below the slider. Shake the plant to drop each strung leaf as a unit.

![Beadwork Japanese maple at 80%, sunflower at 105% and Traveler’s Tree at 135% rotating in the wind](docs/gallery/beadwork.gif)

Run `node tools/cli.mjs generate --input Examples/beadwork.json` for the [sunflower in the center](Examples/beadwork.json). Its 107 stem beads and 517 foliage beads are part of the exported meshes. The job makes a four-second wind loop for Unity and Unreal and eight isometric views.

Choose **Crystal** in 3D or 2.5D. Set **Crystal sides** to 4 for broad faces or 10 for a finer cut. Raise **Point length** to start the taper closer to the stem. Each cluster stays attached to its branch and falls together during **Shake**.

![Crystal ginkgo, sacred lotus and Traveler’s Tree rotating in the wind with point lengths of 20%, 42% and 62%](docs/gallery/crystal.gif)

Run `node tools/cli.mjs generate --input Examples/crystal.json --out generated/crystal` for the [sacred lotus in the center](Examples/crystal.json). It has 388 six-sided prisms with 6,984 cut faces. The job exports a four-second wind loop for Unity and Unreal and eight isometric views.

Mesh exports preserve shape and vertex color. The final look also depends on the target engine's lighting and shaders. Groveform’s viewport adds cartoon outlines, highlights on porcelain, glints on wire and crystal, and backlighting in Stained glass. Use a PNG or sprite sheet to preserve the rendered appearance.

## Animate the plant

Open **Physics**, choose **Breeze**, **Gusts** or **Storm**, and drag the compass to change the wind direction. Adjust wind speed, gust strength, flexibility and leaf flutter independently. **Test bend** applies an impulse to preview force and damping without dropping foliage.

**Steady wind load** bends the plant downwind between gusts. Turn on **Wind** and raise the load to see the distance and direction the top moves from its resting position. Halving **Wind strength** reduces that steady offset to a quarter. The roots stay anchored. **Wind shear** and **Wind veer** change how the push builds up along the stem.

![Two silver birches in the same gusts with steady wind load at 0% and 100%](docs/gallery/birch-windload.gif)

The [Silver Birch example](Examples/wind-load.json) puts the bend into the base mesh, so the wind loop needs no extra morph targets. Run `node tools/cli.mjs generate --input Examples/wind-load.json` to create the loop, SVG and isometric views. Add `--animation static --windon true --out generated/windswept` for a still 3D model. Switching Wind off restores the original shape. Earlier projects start at 0% load.

Use **Wind travel** to send a wave across a stand of plants. The value sets how long a gust takes to travel one plant height horizontally. On this 1.8 m clump of Pampas Grass, **1440 ms** gives a speed of **1.25 m/s**. Watch the plumes on the left bend first, then turn the compass to reverse the wave. **Wind veer** lets the wave change direction higher up.

![Pampas Grass in two synchronized four-second loops, with wind travel at 0 ms on the left and 1440 ms on the right](docs/gallery/pampas-windtravel.gif)

Run `node tools/cli.mjs generate --input Examples/wind-travel.json` for the [Pampas Grass loop](Examples/wind-travel.json). **Wind speed** controls the length of the loop. **Wind travel** changes the timing across the plant and keeps the same number of morph targets. Set it to **0 ms** to restore the original motion.

Raise **Wind shear** to shelter the lower branches. At 100%, leaves halfway up the plant feel half the wind speed, while the top stays fully exposed. Wind also carries fallen leaves a shorter distance as they descend into calmer air. The default of 0% keeps earlier projects unchanged.

**Wind veer** changes direction with height. The green compass arrow shows the wind at the ground and the amber arrow shows it at the canopy. With a ground heading of **0°** and **+90°** of veer, the wind turns from +X to +Z. Wind shear moves more of that turn toward the top. Leaves drift through each layer on their way down. A shake still pushes the trunk along the ground heading.

![Two stands of giant bamboo in the same wind, with a constant heading on the left and 165 degrees of veer on the right](docs/gallery/bamboo-veer.gif)

Run `node tools/cli.mjs generate --input Examples/veer.json` for the [bamboo wind loop](Examples/veer.json). For a second export showing where the leaves land, append `--animation shake --windon true --litter true --out generated/veer-shake`.

Increase **Wind torsion** to twist branches around the vertical axis as the plant sways. The upper canopy responds later and wide branches travel farther. Stiffer stems and sheltered foliage twist less. The 2D preview uses the depth of each branch, while the 2.5D and 3D previews and exported wind clips use the same motion on the mesh. At 0% earlier wind loops stay unchanged. Try the [spring wisteria example](Examples/torsion.json) with `node tools/cli.mjs generate --input Examples/torsion.json`.

Turn on **Wind** and raise **Crown tilt** in the Physics tab. Watch the wide branches of the Umbrella Thorn as the trunk sways. The tips on one side dip while the opposite tips rise. Stiffer branches move less, and **Branch inertia** delays the tilt with the sway. At **0%**, existing projects keep their original wind motion.

![Two synchronized Umbrella Thorn wind loops with Crown tilt at 0% on the left and 100% on the right](docs/gallery/acacia-crowntilt.gif)

Run `node tools/cli.mjs generate --input Examples/crown-tilt.json` to export this [four-second loop](Examples/crown-tilt.json) for both engines, with a vector illustration and eight isometric views. The tilt uses the existing wind morph targets. It leaves the resting shape and leaf flutter unchanged.

**Root sway** lets the whole plant rock where the stem meets the soil. Turn on **Wind**, set **Flexibility** and **Leaf flutter** to 0%, then raise **Root sway** to see that motion on its own. The base stays in place and the top travels farthest. Wind higher up has more leverage, so **Wind shear** and **Wind veer** affect the angle and direction shown under the slider.

![Two Blue Spruces in the same wind. The tree on the left has fixed roots and the one on the right rocks at the base.](docs/gallery/spruce-rootsway.gif)

Run `node tools/cli.mjs generate --input Examples/root-sway.json` to export the [Blue Spruce example](Examples/root-sway.json) as a four-second wind loop for Unity and Unreal, an SVG and eight isometric views. During a live Shake, leaves detach from the swaying plant and settle in their usual resting positions. Earlier projects start at 0% root sway.

Raise **Branch inertia** to make a heavy canopy follow the wind with a delay. A damped spring model softens quick gusts more than the main sway. The readout shows the delay in seconds and the percentage of the original sway amplitude that remains. Faster wind and more flexible stems increase the effect. Leaf flutter stays independent. Set inertia to 0% to restore the original motion.

![Two identical Crimson Bottlebrush shrubs in synchronized wind loops at 0% and 85% branch inertia](docs/gallery/bottlebrush-inertia.gif)

Run `node tools/cli.mjs generate --input Examples/inertia.json` to export the [85% inertia example](Examples/inertia.json) as a four-second wind loop for Unity and Unreal.

**Leaves per shake** controls how much falls. **Shake force** controls the initial displacement. The stem settles like a damped spring. Leaf descent uses gravity, plant height and quadratic air resistance. Enable **Keep fallen leaves** to leave a layer on the ground. The floor is flat, and leaves do not collide with other leaves or branches. For a looping clip choose Wind. For one-shot clips start from a live canopy and select Shake or Die in Export.

**Shake travel** sets the time a push takes to reach the top of the plant. At **260 ms**, a branch halfway up starts moving after 130 ms. Higher leaves stay attached longer. **0 ms** restores an immediate shake. Try **Test bend** to see the wave without losing foliage. The comparison below shows both foxgloves at half speed.

![Foxglove stems bending together at 0 ms and in a wave from bottom to top at 260 ms](docs/gallery/foxglove-shake.gif)

Run `node tools/cli.mjs generate --input Examples/shake-travel.json` for the [foxglove shake](Examples/shake-travel.json) with falling flowers, ground litter and both game formats. Nonzero travel adds morph targets to the shake clip. Wind and Die keep their usual timing.

Raise **Updraft** to keep falling leaves airborne longer during Shake or Die. Rising air slows the descent and softens the rebound. Set **Air resistance** above zero to see the effect. Updraft works with horizontal wind switched off. The default of 0 m/s keeps the original fall timing. Try the [autumn ginkgo example](Examples/updraft.json) with `node tools/cli.mjs generate --input Examples/updraft.json`.

![The same ginkgo 2.4 seconds after a shake with updrafts of 0, 0.75 and 1.5 metres per second](docs/gallery/ginkgo-updraft.png)

Turn on **Wind** and raise **Wind carry** under **Physics → Shake & fall** to blow fallen blossoms, leaves and seeds farther downwind during Shake or Die. Set **Air resistance** above zero. Each leaf accelerates toward the wind speed and direction at its release height. It lands at the usual time and can keep moving through a bounce or slide. The default of 0 m/s preserves the original drift.

![Two spring cherries shake together. Blossoms on the right travel farther downwind with Wind carry at 2.5 m/s.](docs/gallery/cherry-wind-carry.gif)

At 80% wind strength, 2.5 m/s gives the crown 2 m/s of extra airflow. The editor estimates about 2.26 m of extra travel for a typical blossom falling from the top of the [5 m cherry on the right](Examples/wind-carry.json). Run `node tools/cli.mjs generate --input Examples/wind-carry.json` for the animation. Add `--animation static --loss 0.79 --out generated/cherry-rest` for the settled blossoms.

Raise **Leaf glide** to make leaves fan out on curved paths during Shake or Die. Leaves near the crown travel farther because they have more height to lose. A leaf falling 5 m at 75% glide and 80% air resistance traces a 3 m horizontal arc before wind drift. The curve can bring it closer to the tree again. Glide leaves the fall time unchanged and works with the wind off.

![Two identical autumn maples shake together. The leaves on the right glide farther out before settling.](docs/gallery/maple-glide.gif)

Run `node tools/cli.mjs generate --input Examples/glide.json` to export the [Japanese maple on the right](Examples/glide.json). Add `--animation static --loss 0.85 --out generated/glide-rest` to save its final carpet of leaves as a still model, SVG and isometric sprite sheet.

Enable **Keep fallen leaves** and raise **Ground bounce** to make foliage hop after Shake or Die. Set **Rebounds** from 1 to 4. At 100% bounce each impact sends a leaf upward at half its landing speed, so each new hop reaches a quarter of the previous height. Air resistance softens the first landing. Set bounce to 0% to stop hopping.

![Autumn ginkgos shedding leaves with one rebound on the left and four on the right. Close-ups show the smaller hops near the ground.](docs/gallery/ginkgo-rebounds.gif)

Run `node tools/cli.mjs generate --input Examples/rebounds.json` for the [ginkgo on the right](Examples/rebounds.json). The example uses low gravity and no air resistance to make the later hops easy to see. Earlier projects keep one rebound. GLB and FBX clips double the number of sampled falling poses for multiple rebounds, which increases file size. Very short hops can still fall between samples.

**Ground slide** controls how much sideways speed a leaf keeps at each bounce. At 0% the leaf stops moving sideways on contact. At 80% it keeps 80% of its speed through the first hop and 64% through the second. Friction slows the final slide to a stop.

**Ground friction** sets how quickly the leaf slows down after its last hop. Try the [autumn apple tree](Examples/ground-friction.json) with **Keep fallen leaves** on and **Ground slide** at 100%. At **0.02** the leaves slide farther from the trunk. At **0.85** they collect closer to where they landed. Earlier projects use **0.08**.

![Two apple trees shake together. Leaves skid farther on the left at 0.02 friction and stop sooner on the right at 0.85.](docs/gallery/apple-friction.gif)

The readout estimates the final skid of a sample leaf falling from the top. It excludes drift and bounces. **Time limit** means the duration already reached the shorter of the fall time and the slide setting in seconds (up to one second at 100%). Lower friction then leaves that sample unchanged. Run `node tools/cli.mjs generate --input Examples/ground-friction.json` for the tree on the right. Add `--friction 0.02 --out generated/slick` for the left.

## Choose an export

| Output | Use |
| --- | --- |
| 2D SVG | Editable vector paths, with foliage grouped separately for illustration. |
| PNG | Transparent square image, automatically framed at the current viewing angle. Cyanotype includes blue paper. Neon includes a night panel unless its opacity is zero. |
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
- `npm run test:pages` checks the built editor under the `/Groveform/` path in Chrome. Run `node tests/pages.mjs --live` to verify project files, exports and ground friction on the published site. The [Pages workflow](.github/workflows/pages.yml) builds and deploys only `dist/` on each push to `main`.
- `node tests/browser.mjs exports` checks both shedding clips, the Cycles output and low-poly packages. `node tests/browser.mjs studio high` produces and checks the detailed studio ZIP.
- `npm run test:library` selects every card in the editor, checks filters, search and favorites, and saves the spring cherry.
- `npm run test:controls` exercises the style selector, growth controls, wind and fall settings, health, undo, save, reopening and mobile layout.
- `npm run test:cli` generates engine files, checks collision handling and reimports three animated FBX variants to sample their actual motion in Blender. Requires Chrome and Blender.
- `npm run cards` renders the library sequentially. Each card passes an illustration, isometric, pixel-art, natural preview and GLB check before writing the thumbnail. Use `npm run cards -- cherry` to regenerate a single card. Follow with `node tools/contact-sheet.mjs` and `npm run build`.
- After building, run `node tools/gallery.mjs` with Chrome and FFmpeg to recapture the procedural GIFs and side-by-side parameter comparisons. Supply the source MP4 as an optional argument to regenerate the recorded corn poppy as well.
- `tools/studio.py` is the Blender conversion script. The web server passes local, self-contained binary models to a separate background Blender process. Its temporary conversion directory is removed after every request.

## Assets and licenses

All growth rules, illustrations and preview meshes in this workspace were created for Groveform. The supplied reference pictures were used as visual direction. No stock example image is embedded in the assets.

The photographic [Bark Brown 02 maps](https://polyhaven.com/a/bark_brown_02) come from Poly Haven under [CC0](https://polyhaven.com/license). The other leaf and birch surfaces are procedurally drawn. The build generates THIRD-PARTY.txt with notices for Three.js and fflate (MIT), Lucide (ISC and its included icon notices), and DM Sans (SIL Open Font License). Keep those notices with redistributed application builds. Blender is a separate executable and is not bundled with the editor.
