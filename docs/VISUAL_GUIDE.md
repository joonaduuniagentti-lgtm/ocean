# Meriseikkailu – visual guide

The look is a soft, colourful flat-vector style whose mood comes from light and motion: big friendly shapes, no outlines, a few highlight strokes, layered depth and lots of gentle movement. Everything is original vector art authored in this repository.

## Style rules

- Flat fills, rounded forms, round line caps. No black outlines (one exception below). One lighter highlight stroke and occasionally one darker shade per object.
- Characters and creatures are simple and cute: large heads, dot eyes with a white glint, small smiles, pink cheeks.
- Depth comes from layers: pale blurred silhouettes far away, crisp play layer, dark soft foreground plants at the screen edges.
- Solid or background must be obvious: rocks the sisters bump into have a dark navy rim; big rock formations they swim in front of (arches, caves) have no rim and are hazed toward the water colour.
- Light matters most: slanted light rays in the shallows, a bright rippled surface band, pale light patches on the sand, glow halos in the dark.
- Things move: kelp sways, fish wiggle, bubbles rise, hair trails, swimmers bob slightly even when idle.
- Everything must read on a small phone screen: strong silhouette contrast against the water, nothing important smaller than about 28 logical units.

## Palette

| Use | Colours |
| --- | --- |
| Shallow water (top → bottom) | `#B4F3F2` → `#58CFE2` → `#1F90C8` |
| Kelp forest water | `#8FE8CF` → `#37B3A8` → `#0E5C70` |
| Deep water | `#0C2E55` → `#071A38` → `#030B1E` |
| Sky (dock) | `#8FD3FF` → `#D5F1FF` → `#FFF4D8`, sun `#FFF8CC` |
| Sand | `#F3DFA8`, shade `#E6CD8C`, light patches `#FFFBE0` |
| Rocks | lit `#7C8FC4` / `#8D9BD0`, highlight `#B3C2EC`; shallows grey `#8FA3B8`; dark `#081834` |
| Kelp | `#27915F`, `#2FA36F`, `#3BB57A`, midrib `#7ED9A0`; foreground `#0F6A86` |
| Coral | pink `#FF8FA8` tips `#FFD0DA`; orange `#FFB05A` tips `#FFE2B4`; purple `#C58BEA` tips `#EBD3FA` |
| Anemone | `#FF7FB0`, tips `#FFD1E3`, base `#C2518A` |
| Dock wood | deck `#C99362`, edge `#A77447`, posts `#8A5A3C` (under water `#7A6A5E`) |
| Skin | `#FFD9C2`, far-side limbs `#F2BC9F`, cheeks `#FF9C9C`, eyes `#3A2A2A`, mouth `#C4574B` |
| Headlamp | band `#2E3D5C`, body `#FFC83D`, lens `#FFF7CF`; beam `#FFF6CC` fading to transparent |
| Shark | body `#6E8FAA`, fins `#557791`, belly `#E3EEF3`, lines `#3B566E` |
| UI | buttons: dark translucent navy `rgba(11,43,69,0.55)` with a white 3-unit ring and white icons; primary button `#FFD34E` with `#0B2B45` text and a `#D9A72B` bottom edge; titles `#0B3A5B` |
| Glow life | jellyfish `#7CF3FF`, `#FF9BE8`, `#B8A2FF`; plankton `#5CF2E4` / `#C8FFF7`; lantern fish `#FFB347`, glow `#FFE27A` |

Typeface: a rounded friendly sans (bundle one openly licensed rounded font locally, for example Fredoka, and credit it), weights 500–700.

## Characters

Both are cartoon swimmers with a headlamp on a dark band across the forehead. Defaults live in `src/data/characters.ts` and are easy to change.

| | `big` | `little` |
| --- | --- | --- |
| Size | reference size | about 80 % of `big` |
| Hair | light brown `#A87B4F` (highlight `#C9A070`, shade `#8A6038`), worn loose | light blonde `#F5DC88` (highlight `#FFF3C4`, shade `#DDBB55`), in two low pigtails with pink ties `#FF8FB1` |
| Hair length | long, but **never reaches below the lower back** – in the swim pose the trailing hair ends above the hips, in the standing pose at the waist | short, pigtails end near the shoulders |
| Swimsuit | blue `#3F86DD` with white dots | pink `#FF8DB8` with a white frilled skirt edge |

Swim pose (side view): body roughly horizontal, one arm stretched forward, the other trailing, legs kicking alternately behind, big round head, hair covering the top and back of the head and trailing behind with a lag. Standing pose (front view) is used on the dock.

Expressions: happy (default), delighted, startled/worried (small round mouth, raised brows), laughing (dock after a catch).

### The fox

A small, round, soft-looking fox, the big sister's companion, about knee height to her on the dock. Orange `#FF8A1F` fur (lighter `#FFA953` on top), white `#F4F1EC` muzzle, cheeks and tail tip, black `#1A1A20` legs. Small triangular ears with black edges and pale pink insides, their tips bent over under a clear round glass helmet (a faint blue tint, white highlights, a grey collar at the neck). Very large round golden eyes (`#E3B23C` ring, dark pupil, white highlights and a couple of tiny gold sparkles). It wears a black swimsuit `#1F1F26` with white piping and a small pink heart. Art: `art/fox/` (body, head, leg, tail), animated in code (`src/entities/fox/Fox.ts`): sits on the dock, runs, curls into a ball in the jump, doggy-paddles in the water.

### The mermaid magic

The glowing pink shell before the palace turns the sisters' legs into tails (big: turquoise, little: violet, both with rows of scales, a pale shine along the back, a scalloped edge over the hips and a two-lobed fluke) and gives the fox a small fish tail and a back fin. The upper body, the swimsuit and the lamp stay as they are. The tail moves in one long wave from the hips to the fluke; when she floats still it hangs down with the fluke swept back. A little glitter in the tail's colour trails off it when she swims.

## Scenes to match

- **Dock:** summer sky, sun, a few clouds, pine-covered islands on the horizon line, a wooden dock from the left shore with posts and a ladder, the sisters standing at its end, the sea cut in side view below the waterline with rays, sand, kelp, corals and fish. Title, the big yellow "Hyppää!" button, round book and settings buttons top right.
- **Shallows:** bright turquoise water, rippled light surface at the top, slanted rays, dock posts on the left, sand with light patches, rocks, a reef corner with corals and an anemone, a school of yellow fish trailing the sisters, bubbles, dark soft kelp in the foreground corners. Pause button top left; swap button (the two faces with arrows) and book button top right.
- **Kelp forest with shark:** green water, layers of tall wavy kelp (pale far layer, mid layer, dark near layer), the sisters tucked between strands with worried faces, small fish hiding with them, the shark gliding past in the mid-ground.
- **Trench:** near-black blue water, the two headlamp beams as soft warm cones that reveal the real colours of rocks, coral and an orange lantern-fish school inside them, everything outside the beams as dark silhouettes, glowing jellyfish with halos, an angler fish with a green lure in the distance, cyan plankton sparkling in the swimmers' wake and the sisters dimmed to a cool night blue (no glow or halo around them; only the lamp lights things).

### Night

Moonlit water is a clear deep blue (not grey), getting dark from about 12 m; above the water everything is a cool moonlit blue. The sky goes navy with a pale moon and small white four-point stars that twinkle; over the polar sea soft green-to-blue northern lights wave. Swimming near the surface stirs up glowing plankton: bright blue-white specks that flare up round the kicking feet and the hands and fade slowly, with a few soft blue glow clouds. The sea currents glow with cyan plankton streaks. The dock has a small lantern with a warm light. Night-only creatures glow (moon jellies pale blue, lilac and mint; flashlight fish with a bright mint cheek).

### Helping

The turtle granny is a big, kind old sea turtle resting on the reef: green shell with lighter plates, smiling closed eyes with white brows, pink cheeks. Her things are bold and simple, recognisable at a glance without any words: round red glasses, a pearl necklace with a pink pendant, a straw sun hat with a pink flower. Speech bubbles are white with a pale blue rim and hold only pictures. The hide-and-seek octopus is purple with a yellow bow on its head.

### Hand signals

The three signal buttons sit at the top centre: round navy buttons like the others, each with a white stick figure (a filled round head) signing. "Come here": one forearm curled up toward the head, two short light-blue arrows pointing in at the figure. "Go away": one arm pushed out, arrows pointing outward. "Shall we play?": both arms spread wide and a little up, palms up, two pink hearts; this button's disc is a deep purple so it stands out. The same pictures, in navy on white, appear in a small speech bubble over the signing sister's head. Signing changes only her arms; the rest of her pose stays as it was.

### The tunnel and the abyss

The tunnel is a dark, gently winding passage in blue-grey cave rock: uneven walls with the dark rim of solid things and a lighter wet edge, stalactites and small stalagmites, glowing crystal clusters (warm amber and rose near the trench, violet in the middle, icy cyan and white near the cold sea) that light the rock round them, and tiny cyan glow worms twinkling on threads under the ceiling, thickest in the grottos. Bright crystals mark both mouths. Cave fish are pale pink-white with a row of tiny glowing blue dots; crystal jellies are cut like gems in pale cyan, lilac and gold. The polar abyss below about 62 m is nearly black: only what a headlamp lights shows, the sisters only as faint shapes; the big friendly red giant squid shows just a faint glint by its eye until a lamp finds it.

### The warm sea

Past the snowy shore the land is snow, then bare grey rock, then golden sand with palms; the warm water beyond is the brightest of all. A reef wall drops from the shallows into the coral valley. The valley is a reef, not a garden, and each reef is drawn as one picture. Its body is dusty violet reef rock in terraces — a lilac rim of light along every top, blue-indigo shade toward the foot and where one block stands before another, dark hollows, a few pink and orange crusts — and the coral on it is bold, clean and bright, a few species per reef, each in its own colour and repeated: table corals as wide thin plates on slender feet, in tiers (peach, or periwinkle blue), with shade under them — never a thick stalk, which reads as a mushroom — staghorn thickets (cream with blue tips, or pink), one big brain coral (gold or green, with winding grooves), boulder corals (gold, dotted with tiny Christmas tree worms), sea fans (red or purple lace), soft corals (magenta bunches on pale stalks, also hanging under the arch and at the cave's mouth), tube sponges (yellow or purple, dark mouths), plate corals like brackets up the sides (teal), cauliflower coral (pink), sea whips. There is a clear order of sizes: one or two big corals crown a reef, the rest are smaller, and bare rock is left between them. Coral behind a reef's skyline is paler, and a hazed violet skyline of reef stands further back. Corals never sit on a surface like stickers: each stands on a block's lit top with a shadow at its foot, and the next block or the sand hides what is behind it. On the sand between the reefs stand single small coral heads. Over the table corals hover shoals of very small fish, a dozen each, orange with a pink tail or blue-green, much smaller than any creature of the fish book. Anemones (everywhere in the sea) are a crown of plump tentacles in two rows, each ending in a pale bulb, on a short column in a deeper shade of the same colour. The cleaner shrimp is red with a white stripe down its back and long white feelers; the cleaner fish is slender, pale in front and blue behind, with a black stripe widening to its tail. The giant clams are cream shells with tan ribs and a turquoise mantle with violet dots along their wavy lips. The sunken city is a street: blue-grey, sandstone and rose stone, lightly hazed, with dark blue-teal rooms behind its doors and windows, terracotta tiled roofs and green copper domes, paler houses behind, paving, green bronze lamps, ruins in front as solid stone with the dark rim; at night its windows and lamps glow warm amber. Through a few windows peek an orange octopus, a red crab on eye stalks, a yellow pufferfish and a green moray eel, only their heads and big eyes showing. The bells are old bronze with a green patina. The boat is warm brown wood; the pelican captain is white with an orange beak and a navy cap. Its pearls are glossy white and hang on a rope along the boat; its sail is cream with a pink stripe. Flying, the pelican draws its head back on its neck and beats wings with black tips; diving it folds them back like an arrow. The snow tunnel's singing crystals flash paler and wobble as they ring.

### The caves

Big rooms, not corridors. The rock is three walls one behind the other, like layers of cut paper: the front one is what the sisters touch, the ones behind are paler and closer to the water's colour. The front rock has the dark rim of solid things, a lit upper edge on floors, long broken layers of stone running along its edge, and a few faint fossils. Every room has its own colours, and they melt into each other along the passages: warm plum rock and turquoise water at the gate, blue-violet in the great hall, purple and pink in the crystal hall, deep teal in the glow garden, brown in the painted cave, gold in the vault, night blue in the dark cave, plain lilac in the shadow hall. The rooms are bright; only the painted cave is dim, and the dark cave until its plants grow. Dripstone is drawn as plump cones with a light left side and a shaded right side; columns reach from floor to roof. Crystals are cut prisms with three faces. Paintings are simple line fish in one glowing colour each; fresh light is nearly white, old light deep and bluish. The treasure is plain, round and shiny: chests, coins, gems, pearls, vases, a golden fish. No crown at the palace door, and none is needed here.

The plants of light are big plain flowers in one clear colour each (tulips, bells, a round daisy, a lantern flower, curling ferns), taller than a sister is long; the golden tree stands in the middle and is the tallest. The shadow hall's wall is kept one colour with no gradient, so that nothing competes with the shadows; a shadow has the wall's own unlit colour, never black. The fox's burrows are small, warm and bright, each in its own colour (terracotta, green, pink), with small versions of the caves' plants that light up as the fox passes.

## Creatures (shape notes)

Small fish: almond body, forked tail, one pale stripe, white eye. Clownfish: orange with two white bands. Pufferfish: round yellow ball with short spikes, big eye, tiny mouth. Turtle: green shell with a simple plate pattern, paddle flippers. Crab: red oval body, eyes on stalks, raised claws. Starfish: fat rounded five-point star with pale dots. Clam: lilac shell that opens to show a white pearl. Seahorse: curled tail, small crown fin. Octopus: round head, short curly arms, able to tint to its background. Dolphin: friendly grey-blue with a pale belly. Jellyfish: translucent dome, wavy tentacles, glow halo. Lantern fish: small orange fish with a glowing dot. Beluga: white with a big round forehead and a smile. Polar cod: small, silvery with an olive back and a chin whisker. Lumpfish: round, blue-green, covered in bumps. Sea angel: tiny and see-through with two wings and an orange heart. Comb jelly: a clear oval with rows of rainbow combs. Sea pig: pink, see-through, walking on little tube legs. Shark: long smooth body, pale belly, one grumpy eyebrow, a small downturned mouth with two tiny teeth – comic, not menacing.
