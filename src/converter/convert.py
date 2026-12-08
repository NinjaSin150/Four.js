# VoltForge — Blender headless converter.
# Uses Blender's own open-source core (bpy) to open a .blend and export GLB.
import bpy, sys

src, dst = sys.argv[1], sys.argv[2]

bpy.ops.wm.open_mainfile(filepath=src)
bpy.ops.export_scene.gltf(
    filepath=dst,
    export_format='GLB',
    export_apply=True,          # apply modifiers
    export_animations=True,     # keyframed actions -> glTF animations
    export_cameras=False,
    export_extras=True,
)
print('VOLTFORGE_CONVERT_OK')
