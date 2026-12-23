# The characters

Every animal's pictures are modelled and rendered with Blender's Python package (`pip install bpy==5.2.6 pillow`, Python 3.13).

- `hero.py hq <stage 1-5> <rest|cheer> <open|shut|happy> <animal>` renders one picture to `/tmp/character/`.
- `exp.py <animal>`, run from the repository root, turns the fifteen of them (`rest open`, `rest shut`, `cheer happy` for each stage) into `apps/app/assets/character/<animal>/*.webp`.
- `species.py` holds what makes each animal itself: head, tail, feet and colours. `pollito` is built in `hero.py`.
- `lib.py`, `helm.py`, `war.py` and `plush.py` hold the shared shapes, metals and fur.

A new animal needs its class in `species.py`, its pictures, its name in `ANIMALS` and `ART` (`art.ts`) and in `SetCharacterRequest`, and its `character.animal` and `character.born` texts.
