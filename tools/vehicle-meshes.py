"""Extract the evaluated Blender geometry in metres, preserving split normals and material boundaries."""
import json
import struct
from pathlib import Path

import bpy

cache = Path("work/openx").resolve()
for source in sorted(cache.glob("*.blend")):
    bpy.ops.wm.open_mainfile(filepath=str(source))
    graph = bpy.context.evaluated_depsgraph_get()
    vertices = {}
    triangles = {"body": bytearray(), "glass": bytearray()}
    panels = {}
    for original in bpy.context.scene.objects:
        if original.type != "MESH" or original.hide_render:
            continue
        obj = original.evaluated_get(graph)
        starts = [len(a) // 4 for a in triangles.values()]
        mesh = obj.to_mesh()
        matrix = obj.matrix_world
        normals = matrix.to_3x3().inverted().transposed()
        mesh.calc_loop_triangles()
        points = [tuple(round(v * 8192) for v in matrix @ p.co) for p in mesh.vertices]
        wheel = obj.name.startswith("Wheel_0_") or obj.name.startswith("Wheel_1_")
        for tri in mesh.loop_triangles:
            material = mesh.materials[tri.material_index]
            name = material.name
            glass = name in ("Body_Glass", "Lens_Clear")
            surface = 0
            if name == "Body":
                surface = 1
            elif glass:
                surface = 2 if name == "Body_Glass" else 6
            elif any(word in name for word in ("Chrome", "Metal", "Rim", "Steel", "Mirror_Glass", "Reflector")):
                surface = 3
            if name in ("Lamp_Red", "Lens_Red", "Reflector_Red"):
                surface = 4
            if name == "Lamp_White" and obj.name.startswith(("Light_Low", "Light_Day", "Light_High")):
                surface = 5
            rgb = material.diffuse_color[:3]
            tint = [round(255 * max(0, min(1, c)) ** (1 / 2.2)) for c in rgb]
            if name == "Tire":
                tint = [37, 37, 39]
            if name in ("Lens_Red", "Lamp_Red", "Reflector_Red"):
                tint = [147, 17, 26]
            loops = reversed(tri.loops) if matrix.is_negative else tri.loops
            for loop in loops:
                point = points[mesh.loops[loop].vertex_index]
                normal = (normals @ mesh.corner_normals[loop].vector).normalized()
                packed = struct.pack("<6h4B", *point, *(round(v * 32767) for v in normal),
                                     *tint, surface + (16 if wheel else 0))
                index = vertices.setdefault(packed, len(vertices))
                triangles["glass" if glass else "body"].extend(struct.pack("<I", index))
        part = original.name.replace("Mirror_Side_", "Door_")
        if part.startswith(("Door_Left_", "Door_Right_", "Interior_Static", "Steering_Wheel")):
            ranges = panels.setdefault(part, [[], []])
            for offsets, start, data in zip(ranges, starts, triangles.values()):
                end = len(data) // 4
                if end > start:
                    offsets.append([start, end])
        obj.to_mesh_clear()
    source.with_suffix(".panels").write_text(json.dumps(panels))
    source.with_suffix(".vertices").write_bytes(b"".join(vertices))
    for group, indices in triangles.items():
        source.with_suffix("." + group).write_bytes(indices)
