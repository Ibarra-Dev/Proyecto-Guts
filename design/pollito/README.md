# Pollito

The character's pictures are modelled and rendered with Blender's Python package (`pip install bpy==5.2.6 pillow`, Python 3.13).

- `hero.py hq <stage 1-5> <rest|cheer> <open|shut|happy>` renders one picture to `/tmp/pollito/`.
- `exp.py`, run from the repository root, turns the fifteen of them (`rest open`, `rest shut`, `cheer happy` for each stage) into `apps/app/assets/character/*.webp`.
- `lib.py`, `helm.py`, `war.py` and `plush.py` hold the shared shapes, metals and fur.
