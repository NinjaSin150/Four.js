# Four.js — Blender converter (.blend -> .glb).
# SPDX-License-Identifier: GPL-2.0-or-later
# Copyright (c) 2026 NinjaSin150
# This converter script is GPL-2.0-or-later (it runs inside Blender).
# The Four.js engine itself is MIT; see LICENSE.
#
# License separation (important): Blender is GPL-2.0-or-later software. This
# script is original Four.js code; it contains no Blender source code and no
# Blender assets. It is meant to be run BY Blender as a separate external
# program, and it only touches Blender's Python API (bpy) from inside that
# Blender process:
#
#   blender --background --python convert.py -- in.blend out.glb [options]
#
# Nothing here links Blender into Four.js or copies Blender code into the
# engine; the .glb it writes is your own scene data in an open format.
# `--help` and `--list-presets` work with plain python3 (no bpy needed).
#
# Presets (--preset): default | animation | static | game | web
#   A preset only sets defaults — any explicit flag overrides it, e.g.
#   `--preset web --no-draco --image-format jpeg`.
#   default    balanced: modifiers applied, animations + skinning on.
#   animation  keyframed characters: animations, skins, shape keys on.
#   static     props: no animations/skins/shape keys, no extras, smallest.
#   game       engine-ready: tangents + active vertex colors, quality 90.
#   web        smallest download: Draco + WebP images, no extras.
#
# The final line of a successful run is VOLTFORGE_CONVERT_OK (kept from the
# original converter so existing tooling that greps for it keeps working).

import argparse
import os
import sys

# Base defaults (the "default" preset). Explicit CLI flags win over presets;
# presets win over these. force_sampling=None means "follow --animations".
BASE_SETTINGS = {
    "apply_scale": False,
    "apply_modifiers": True,
    "z_up_to_y_up": True,
    "animations": True,
    "skinning": True,
    "selected_only": False,
    "visible_only": False,
    "renderable_only": False,
    "cameras": False,
    "lights": False,
    "tangents": False,
    "vertex_colors": "material",
    "shape_keys": True,
    "shape_key_normals": True,
    "shape_key_tangents": False,
    "materials": "export",
    "texcoords": True,
    "normals": True,
    "extras": True,
    "all_influences": False,
    "def_bones": False,
    "force_sampling": None,
    "frame_step": 1,
    "optimize_animation": True,
    "animation_mode": None,
    "draco": False,
    "draco_level": 6,
    "meshopt": False,
    "image_format": "auto",
    "image_quality": 75,
    "collection_nested": True,
}

PRESETS = {
    "default": {
        "description": "Balanced export: modifiers applied, animations and "
                       "skinning on, cameras/lights off.",
        "settings": {},
    },
    "animation": {
        "description": "Keyframed characters: animations, skins and shape "
                       "keys (morphs) on, forced sampling, frame step 1.",
        "settings": {
            "animations": True, "skinning": True, "shape_keys": True,
            "shape_key_normals": True, "force_sampling": True,
            "frame_step": 1, "cameras": False, "lights": False,
        },
    },
    "static": {
        "description": "Static props, smallest file: no animations, skins, "
                       "shape keys, vertex colors or extras.",
        "settings": {
            "animations": False, "skinning": False, "shape_keys": False,
            "vertex_colors": "none", "extras": False,
            "cameras": False, "lights": False,
        },
    },
    "game": {
        "description": "Game-engine ready: tangents for normal maps, active "
                       "vertex colors, animations/skins/shape keys on, "
                       "image quality 90, no Draco (fast engine load).",
        "settings": {
            "tangents": True, "vertex_colors": "active",
            "animations": True, "skinning": True, "shape_keys": True,
            "shape_key_tangents": True, "image_quality": 90,
            "cameras": False, "lights": False,
        },
    },
    "web": {
        "description": "Smallest web download: Draco mesh compression, WebP "
                       "images at quality 80, tangents on, no extras. "
                       "Needs a Draco-capable glTF loader at runtime.",
        "settings": {
            "draco": True, "draco_level": 6, "image_format": "webp",
            "image_quality": 80, "tangents": True, "extras": False,
            "animations": True, "skinning": True, "shape_keys": True,
            "cameras": False, "lights": False,
        },
    },
}


def _toggle(parser, flag, dest, help_text):
    """--flag / --no-flag pair; default None = 'not set on the CLI', so a
    preset (or the base default) decides. Explicit flags always win."""
    parser.add_argument("--" + flag, dest=dest, action="store_true",
                        default=None, help=help_text)
    parser.add_argument("--no-" + flag, dest=dest, action="store_false",
                        default=None, help="disable: " + help_text)


def parse_args(argv):
    parser = argparse.ArgumentParser(
        prog="convert.py",
        description="Convert a .blend file to .glb by running inside "
                    "Blender (a separate external program; Blender is "
                    "GPL-2.0-or-later and no Blender code is included here): "
                    "blender --background --python convert.py -- in.blend out.glb",
        epilog="Presets set defaults only; explicit flags override them. "
               "Exporter options a given Blender build does not support are "
               "skipped with a note instead of failing the export.",
    )
    parser.add_argument("input", nargs="?", help="input .blend file")
    parser.add_argument("output", nargs="?", help="output .glb file")
    parser.add_argument("--preset", choices=sorted(PRESETS), default="default",
                        help="export preset: default, animation, static, "
                             "game or web (default: default)")
    parser.add_argument("--list-presets", action="store_true",
                        help="list presets and exit (no Blender needed)")

    _toggle(parser, "apply-scale", "apply_scale",
            "apply object scale transforms before export (skinned meshes "
            "and armatures are skipped so binds are never disturbed)")
    _toggle(parser, "apply-modifiers", "apply_modifiers",
            "bake modifiers into the exported mesh (export_apply)")
    _toggle(parser, "z-up-to-y-up", "z_up_to_y_up",
            "convert Blender Z-up to glTF Y-up (export_yup)")
    _toggle(parser, "animations", "animations",
            "export keyframed actions as glTF animations")
    parser.add_argument("--frame-range", dest="frame_range", nargs=2, type=int,
                        metavar=("START", "END"), default=None,
                        help="only export animation frames START..END "
                             "(also sets the scene range)")
    parser.add_argument("--frame-step", dest="frame_step", type=int, default=None,
                        metavar="N", help="sample animation every N frames")
    _toggle(parser, "force-sampling", "force_sampling",
            "bake animation by sampling every frame (default: on when "
            "animations are on)")
    _toggle(parser, "optimize-animation", "optimize_animation",
            "drop redundant animation keyframes")
    parser.add_argument("--animation-mode", dest="animation_mode",
                        choices=["actions", "nla-tracks", "scene"], default=None,
                        help="how animations are gathered, if the exporter "
                             "supports it (export_animation_mode)")
    _toggle(parser, "skinning", "skinning",
            "export armature skins / vertex weights")
    _toggle(parser, "all-influences", "all_influences",
            "export all bone influences (Four.js reads the first 4)")
    _toggle(parser, "def-bones", "def_bones",
            "export deform bones only")
    _toggle(parser, "shape-keys", "shape_keys",
            "export shape keys as glTF morph targets (export_morph)")
    _toggle(parser, "shape-key-normals", "shape_key_normals",
            "export shape-key normals")
    _toggle(parser, "shape-key-tangents", "shape_key_tangents",
            "export shape-key tangents (needs --tangents)")
    _toggle(parser, "tangents", "tangents",
            "export tangents (needed for correct normal mapping)")
    parser.add_argument("--vertex-colors", dest="vertex_colors",
                        choices=["material", "active", "none"], default=None,
                        help="vertex colors: from material, the active color "
                             "attribute, or none")
    _toggle(parser, "texcoords", "texcoords", "export UV coordinates")
    _toggle(parser, "normals", "normals", "export vertex normals")
    parser.add_argument("--materials", dest="materials",
                        choices=["export", "placeholder", "none"], default=None,
                        help="export materials, placeholders, or none")
    _toggle(parser, "extras", "extras",
            "export custom properties as glTF extras")
    _toggle(parser, "cameras", "cameras", "also export cameras")
    _toggle(parser, "lights", "lights", "also export lights")
    _toggle(parser, "selected-only", "selected_only",
            "export only selected objects")
    _toggle(parser, "visible-only", "visible_only",
            "export only visible objects")
    _toggle(parser, "renderable-only", "renderable_only",
            "export only renderable objects")
    parser.add_argument("--collection", dest="collection", default=None,
                        metavar="NAME",
                        help="export only this collection (made the active "
                             "collection; falls back to selecting its objects "
                             "on exporters without collection support)")
    _toggle(parser, "collection-nested", "collection_nested",
            "include nested child collections with --collection")
    _toggle(parser, "draco", "draco",
            "Draco mesh compression, if the exporter supports it "
            "(runtime needs a Draco-capable loader)")
    parser.add_argument("--draco-level", dest="draco_level", type=int,
                        default=None, metavar="0-6",
                        help="Draco compression level (0 fastest, 6 smallest)")
    _toggle(parser, "meshopt", "meshopt",
            "meshopt compression, only if the exporter supports it "
            "(stock Blender glTF exporter does not; noted and skipped)")
    parser.add_argument("--image-format", dest="image_format",
                        choices=["auto", "jpeg", "webp", "png", "none"],
                        default=None,
                        help="embedded image format (png only where the "
                             "exporter offers it; otherwise falls back)")
    parser.add_argument("--image-quality", dest="image_quality", type=int,
                        default=None, metavar="0-100",
                        help="JPEG/WebP image quality")

    args = parser.parse_args(argv)
    if args.list_presets:
        return args
    if not args.input or not args.output:
        parser.error("input and output are required (or use --list-presets)")
    if args.frame_range is not None and args.frame_range[0] > args.frame_range[1]:
        parser.error("--frame-range START must be <= END")
    if args.frame_step is not None and args.frame_step < 1:
        parser.error("--frame-step must be >= 1")
    if args.draco_level is not None and not 0 <= args.draco_level <= 6:
        parser.error("--draco-level must be between 0 and 6")
    if args.image_quality is not None and not 0 <= args.image_quality <= 100:
        parser.error("--image-quality must be between 0 and 100")
    resolve_settings(args)
    return args


def resolve_settings(args):
    """base defaults <- preset <- explicit CLI flags."""
    values = dict(BASE_SETTINGS)
    values.update(PRESETS[args.preset]["settings"])
    for key, preset_value in values.items():
        explicit = getattr(args, key, None)
        setattr(args, key, preset_value if explicit is None else explicit)
    if args.force_sampling is None:
        args.force_sampling = bool(args.animations)
    return args


def print_presets():
    for name in ("default", "animation", "static", "game", "web"):
        preset = PRESETS[name]
        print("%-10s %s" % (name, preset["description"]))
        if preset["settings"]:
            print("           " + ", ".join(
                "%s=%s" % item for item in sorted(preset["settings"].items())))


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


def find_layer_collection(layer_collection, name):
    if layer_collection.collection.name == name:
        return layer_collection
    for child in layer_collection.children:
        found = find_layer_collection(child, name)
        if found is not None:
            return found
    return None


def activate_collection(bpy, name):
    """Make `name` the active collection. Returns the collection, or None
    if no collection with that name exists in the scene."""
    collection = bpy.data.collections.get(name)
    if collection is None:
        return None
    layer = find_layer_collection(bpy.context.view_layer.layer_collection, name)
    if layer is not None:
        if layer.exclude:
            layer.exclude = False
            print("[Four.js convert] note: collection %r was excluded from "
                  "the view layer; un-excluded it for export" % name)
        bpy.context.view_layer.active_layer_collection = layer
    return collection


def main():
    args = parse_args(script_argv())

    if args.list_presets:
        print_presets()
        return 0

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

    # What does this Blender build's glTF exporter actually support?
    # Blender renames/adds exporter options between versions; only pass
    # kwargs this build knows instead of crashing on an unknown one.
    try:
        rna_props = bpy.ops.export_scene.gltf.get_rna_type().properties
        supported = set(rna_props.keys())
    except Exception:
        rna_props, supported = None, None

    def enum_value(prop, desired, fallback):
        """`desired` if this build's enum offers it, else `fallback`."""
        if rna_props is None or prop not in supported:
            return desired
        try:
            items = set(rna_props[prop].enum_items.keys())
        except Exception:
            return desired
        if desired in items:
            return desired
        print("[Four.js convert] note: %s=%s not offered by this Blender "
              "build (has: %s); using %s"
              % (prop, desired, ", ".join(sorted(items)), fallback))
        return fallback

    collection = None
    if args.collection:
        collection = activate_collection(bpy, args.collection)
        if collection is None:
            names = sorted(c.name for c in bpy.data.collections)
            print("[Four.js convert] ERROR: no collection named %r. "
                  "Collections in file: %s"
                  % (args.collection, ", ".join(names) or "(none)"))
            return 2

    objects = list(scene.objects)
    meshes = [o for o in objects if o.type == "MESH"]
    armatures = [o for o in objects if o.type == "ARMATURE"]
    bone_count = sum(len(o.data.bones) for o in armatures)
    actions = list(bpy.data.actions)
    print("[Four.js convert] scene: %d object(s), %d mesh(es), %d armature(s) "
          "(%d bone(s)), %d action(s), frames %d-%d"
          % (len(objects), len(meshes), len(armatures), bone_count,
             len(actions), scene.frame_start, scene.frame_end))
    print("[Four.js convert] preset=%s apply_modifiers=%s z_up_to_y_up=%s "
          "animations=%s skinning=%s shape_keys=%s tangents=%s "
          "vertex_colors=%s materials=%s image=%s/%d draco=%s meshopt=%s "
          "selected_only=%s visible_only=%s collection=%s cameras=%s lights=%s"
          % (args.preset, args.apply_modifiers, args.z_up_to_y_up,
             args.animations, args.skinning, args.shape_keys, args.tangents,
             args.vertex_colors, args.materials, args.image_format,
             args.image_quality, args.draco, args.meshopt, args.selected_only,
             args.visible_only, args.collection, args.cameras, args.lights))

    out_dir = os.path.dirname(os.path.abspath(args.output))
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)

    # Skinning/animation-friendly exporter settings. Four.js reads the first
    # 4 influences per vertex, so all-influences export stays off by default.
    export_kwargs = {
        "filepath": os.path.abspath(args.output),
        "export_format": "GLB",
        "export_apply": args.apply_modifiers,
        "export_yup": args.z_up_to_y_up,
        "export_animations": args.animations,
        "export_frame_range": bool(args.animations and args.frame_range is not None),
        "export_force_sampling": args.force_sampling,
        "export_frame_step": args.frame_step,
        "export_optimize_animation_size": args.optimize_animation,
        "export_skins": args.skinning,
        "export_all_influences": args.all_influences,
        "export_def_bones": args.def_bones,
        "export_morph": args.shape_keys,
        "export_morph_normal": args.shape_key_normals,
        "export_morph_tangent": args.shape_key_tangents,
        "export_tangents": args.tangents,
        "export_texcoords": args.texcoords,
        "export_normals": args.normals,
        "export_materials": enum_value(
            "export_materials", args.materials.upper(), "EXPORT"),
        "export_cameras": args.cameras,
        "export_lights": args.lights,
        "export_extras": args.extras,
        "use_selection": args.selected_only,
        "use_visible": args.visible_only,
        "use_renderable": args.renderable_only,
    }

    if args.animation_mode:
        export_kwargs["export_animation_mode"] = enum_value(
            "export_animation_mode",
            args.animation_mode.upper().replace("-", "_"), "ACTIONS")

    # Vertex colors: enum on modern Blender, plain bool on old builds.
    if supported is None or "export_vertex_color" in supported:
        export_kwargs["export_vertex_color"] = enum_value(
            "export_vertex_color", args.vertex_colors.upper(), "MATERIAL")
    elif "export_colors" in supported:
        export_kwargs["export_colors"] = args.vertex_colors != "none"

    # Images: format enum + quality (older builds name quality differently).
    export_kwargs["export_image_format"] = enum_value(
        "export_image_format", args.image_format.upper(), "AUTO")
    if supported is None or "export_image_quality" in supported:
        export_kwargs["export_image_quality"] = args.image_quality
    elif "export_jpeg_quality" in supported:
        export_kwargs["export_jpeg_quality"] = args.image_quality

    # Draco: only where the exporter offers it.
    if args.draco and supported is not None \
            and "export_draco_mesh_compression_enable" not in supported:
        print("[Four.js convert] WARNING: --draco requested but this Blender "
              "build's glTF exporter has no Draco support; exporting "
              "uncompressed")
    export_kwargs["export_draco_mesh_compression_enable"] = args.draco
    export_kwargs["export_draco_mesh_compression_level"] = args.draco_level

    # Meshopt: stock Blender's glTF exporter has no meshopt option, so this
    # only takes effect on a build/fork that exposes one.
    if args.meshopt:
        meshopt_props = [p for p in (supported or ())
                         if "meshopt" in p.lower()]
        if meshopt_props:
            for prop in meshopt_props:
                export_kwargs[prop] = True
        else:
            print("[Four.js convert] WARNING: --meshopt requested but this "
                  "Blender build's glTF exporter does not support meshopt; "
                  "exporting without it (post-process with gltfpack if "
                  "you need EXT_meshopt_compression)")

    # Collection filter: native active-collection export where available,
    # otherwise select the collection's objects and export the selection.
    if collection is not None:
        if supported is None or "use_active_collection" in supported:
            export_kwargs["use_active_collection"] = True
            export_kwargs["use_active_collection_with_nested"] = \
                args.collection_nested
        else:
            members = set(collection.all_objects)
            for obj in scene.objects:
                obj.select_set(obj in members)
            export_kwargs["use_selection"] = True
            print("[Four.js convert] note: exporter has no collection "
                  "filter; exporting the %d object(s) of collection %r "
                  "via selection" % (len(members), args.collection))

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
