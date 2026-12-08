# Four.js — Blender headless converter (.blend -> .glb).
# Uses Blender's own open-source core (bpy) to open a .blend and export GLB
# with skinning/animation-friendly settings for the Four.js GLB loader.
#
# Usage:
#   blender --background --python convert.py -- in.blend out.glb [options]
#
# Options (after the '--'):
#   --apply-scale / --no-apply-scale
#       Apply object scale transforms before export (default: off; skinned
#       meshes and armatures are skipped so binds are never disturbed).
#   --apply-modifiers / --no-apply-modifiers
#       export_apply — bake modifiers into the exported mesh (default: on).
#   --z-up-to-y-up / --no-z-up-to-y-up
#       export_yup — convert Blender Z-up to glTF Y-up (default: on).
#   --animations / --no-animations
#       Export keyframed actions as glTF animations (default: on).
#   --frame-range START END
#       Only export animation frames START..END (also sets the scene range).
#   --skinning / --no-skinning
#       Export armature skins / vertex weights (default: on).
#   --selected-only        Export only selected objects.
#   --cameras              Also export cameras (default: off).
#   --lights               Also export lights (default: off).
#
# The final line of a successful run is VOLTFORGE_CONVERT_OK (kept from the
# original converter so existing tooling that greps for it keeps working).

import argparse
import os
import sys


def parse_args(argv):
    parser = argparse.ArgumentParser(
        prog="convert.py",
        description="Convert a .blend file to .glb using Blender's glTF exporter.",
    )
    parser.add_argument("input", help="input .blend file")
    parser.add_argument("output", help="output .glb file")
    parser.add_argument("--apply-scale", dest="apply_scale", action="store_true",
                        help="apply object scale transforms before export")
    parser.add_argument("--no-apply-scale", dest="apply_scale", action="store_false",
                        help="do not apply object scale transforms (default)")
    parser.set_defaults(apply_scale=False)
    parser.add_argument("--apply-modifiers", dest="apply_modifiers", action="store_true",
                        help="apply modifiers on export (default)")
    parser.add_argument("--no-apply-modifiers", dest="apply_modifiers", action="store_false",
                        help="export base meshes without applying modifiers")
    parser.set_defaults(apply_modifiers=True)
    parser.add_argument("--z-up-to-y-up", dest="z_up_to_y_up", action="store_true",
                        help="convert Blender Z-up to glTF Y-up (default)")
    parser.add_argument("--no-z-up-to-y-up", dest="z_up_to_y_up", action="store_false",
                        help="keep Blender Z-up coordinates")
    parser.set_defaults(z_up_to_y_up=True)
    parser.add_argument("--animations", dest="animations", action="store_true",
                        help="export animations (default)")
    parser.add_argument("--no-animations", dest="animations", action="store_false",
                        help="skip animation export")
    parser.set_defaults(animations=True)
    parser.add_argument("--frame-range", dest="frame_range", nargs=2, type=int,
                        metavar=("START", "END"), default=None,
                        help="only export animation frames START..END")
    parser.add_argument("--skinning", dest="skinning", action="store_true",
                        help="export skins / vertex weights (default)")
    parser.add_argument("--no-skinning", dest="skinning", action="store_false",
                        help="skip skin export")
    parser.set_defaults(skinning=True)
    parser.add_argument("--selected-only", action="store_true",
                        help="export only selected objects")
    parser.add_argument("--cameras", action="store_true",
                        help="also export cameras")
    parser.add_argument("--lights", action="store_true",
                        help="also export lights")
    args = parser.parse_args(argv)
    if args.frame_range is not None and args.frame_range[0] > args.frame_range[1]:
        parser.error("--frame-range START must be <= END")
    return args


def script_argv():
    """Arguments after '--' (Blender convention); falls back to plain argv
    so `python convert.py in.blend out.glb` / `--help` also work."""
    argv = sys.argv
    if "--" in argv:
        return argv[argv.index("--") + 1:]
    # Direct invocation: drop the script name itself.
    return argv[1:]


def apply_object_scales(bpy):
    """Apply scale on plain meshes. Skinned meshes / armatures are left
    alone: baking scale into them would break the bind pose."""
    applied, skipped = 0, 0
    previously_selected = [o for o in bpy.context.scene.objects if o.select_get()]
    for obj in list(bpy.context.scene.objects):
        if obj.type != "MESH":
            continue
        has_armature = any(mod.type == "ARMATURE" for mod in obj.modifiers)
        if has_armature or (obj.parent and obj.parent.type == "ARMATURE"):
            skipped += 1
            continue
        if all(abs(s - 1.0) < 1e-6 for s in obj.scale):
            continue
        bpy.context.view_layer.objects.active = obj
        for other in bpy.context.scene.objects:
            other.select_set(other is obj)
        try:
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
            applied += 1
        except RuntimeError as exc:
            print("[Four.js convert] could not apply scale on %r: %s" % (obj.name, exc))
            skipped += 1
    # Restore the original selection (matters for --selected-only).
    for obj in bpy.context.scene.objects:
        obj.select_set(obj in previously_selected)
    return applied, skipped


def main():
    args = parse_args(script_argv())

    if not os.path.isfile(args.input):
        print("[Four.js convert] ERROR: input file not found: %s" % args.input)
        return 2
    if not args.output.lower().endswith(".glb"):
        print("[Four.js convert] WARNING: output %r does not end in .glb; "
              "writing binary GLB anyway" % args.output)

    try:
        import bpy
    except ImportError:
        print("[Four.js convert] ERROR: bpy is unavailable — run this inside Blender:")
        print("  blender --background --python convert.py -- in.blend out.glb")
        return 2

    print("[Four.js convert] opening %s" % args.input)
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(args.input))

    scene = bpy.context.scene
    if args.frame_range is not None:
        scene.frame_start, scene.frame_end = args.frame_range

    if args.apply_scale:
        applied, skipped = apply_object_scales(bpy)
        print("[Four.js convert] apply-scale: %d object(s) applied, "
              "%d skinned object(s) left untouched" % (applied, skipped))

    objects = list(scene.objects)
    meshes = [o for o in objects if o.type == "MESH"]
    armatures = [o for o in objects if o.type == "ARMATURE"]
    bone_count = sum(len(o.data.bones) for o in armatures)
    actions = list(bpy.data.actions)
    print("[Four.js convert] scene: %d object(s), %d mesh(es), %d armature(s) "
          "(%d bone(s)), %d action(s), frames %d-%d"
          % (len(objects), len(meshes), len(armatures), bone_count,
             len(actions), scene.frame_start, scene.frame_end))
    print("[Four.js convert] settings: apply_modifiers=%s z_up_to_y_up=%s "
          "animations=%s skinning=%s selected_only=%s cameras=%s lights=%s"
          % (args.apply_modifiers, args.z_up_to_y_up, args.animations,
             args.skinning, args.selected_only, args.cameras, args.lights))

    out_dir = os.path.dirname(os.path.abspath(args.output))
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)

    # Skinning/animation-friendly exporter settings. Four.js reads the first
    # 4 influences per vertex, so all-influences export stays off.
    export_kwargs = {
        "filepath": os.path.abspath(args.output),
        "export_format": "GLB",
        "export_apply": args.apply_modifiers,
        "export_yup": args.z_up_to_y_up,
        "export_animations": args.animations,
        "export_frame_range": bool(args.animations and args.frame_range is not None),
        "export_force_sampling": args.animations,
        "export_frame_step": 1,
        "export_skins": args.skinning,
        "export_all_influences": False,
        "export_def_bones": False,
        "export_texcoords": True,
        "export_normals": True,
        "export_materials": "EXPORT",
        "export_cameras": args.cameras,
        "export_lights": args.lights,
        "export_extras": True,
        "use_selection": args.selected_only,
    }

    # Blender renames exporter options between versions; pass only the ones
    # this build actually supports instead of crashing on an unknown kwarg.
    try:
        supported = set(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
    except Exception:
        supported = None
    if supported is not None:
        dropped = sorted(k for k in export_kwargs if k not in supported)
        if dropped:
            print("[Four.js convert] note: this Blender build does not support "
                  "exporter option(s) %s; continuing without them" % ", ".join(dropped))
            export_kwargs = {k: v for k, v in export_kwargs.items() if k in supported}

    bpy.ops.export_scene.gltf(**export_kwargs)

    if os.path.isfile(args.output):
        print("[Four.js convert] wrote %s (%d bytes)"
              % (args.output, os.path.getsize(args.output)))
    else:
        print("[Four.js convert] ERROR: exporter finished but %s was not created"
              % args.output)
        return 1
    print("VOLTFORGE_CONVERT_OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
