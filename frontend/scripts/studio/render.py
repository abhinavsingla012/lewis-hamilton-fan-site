"""Render the exported Three meshes in Blender 4.3 Cycles."""
import base64
import json
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

folder, output, width, samples = sys.argv[sys.argv.index("--")+1:]
folder = Path(folder).resolve()
data = json.loads((folder / "scene.json").read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = int(samples)
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 4
scene.cycles.sample_clamp_indirect = 4
scene.cycles.adaptive_threshold = .018
scene.render.resolution_x = int(width)
scene.render.resolution_y = round(int(width)/data["camera"]["aspect"])
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 96
scene.render.filepath = str(Path(output).resolve())
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - High Contrast"
scene.view_settings.exposure = -.64
scene.world = bpy.data.worlds.new("Studio")
scene.world.color = (.051,.06,.076)


def point(v):
    return Vector((v[0],-v[2],v[1]))


def obj(name, item):
    result = bpy.data.objects.new(name,item)
    scene.collection.objects.link(result)
    return result


def aim(item, at):
    item.rotation_euler = (Vector(at)-item.location).to_track_quat("-Z","Y").to_euler()


def finish(spec):
    mat = bpy.data.materials.new(spec.get("texture","finish"))
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    bs = nodes.get("Principled BSDF")
    surface = bs.inputs
    surface["Base Color"].default_value = (*spec["color"],1)
    surface["Metallic"].default_value = spec["metal"]
    surface["Roughness"].default_value = spec["rough"]
    surface["Coat Weight"].default_value = spec.get("coat",0)
    surface["Coat Roughness"].default_value = .18
    if "texture" in spec:
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(folder/spec["texture"]))
        color = tex.outputs["Color"]
        if spec.get("decal"):
            link(tex.outputs["Alpha"],surface["Alpha"])
        elif "fabric" not in spec:
            # Dielectric inks over a metallic base. The silver mask is
            # generated from the unlit pigment, before cavity tinting.
            hsv = nodes.new("ShaderNodeSeparateColor")
            hsv.mode = "HSV"
            link(color,hsv.inputs[0])
            def op(name, a, b):
                n = nodes.new("ShaderNodeMath")
                n.operation = name
                link(a,n.inputs[0])
                if isinstance(b,(int,float)):
                    n.inputs[1].default_value = b
                else:
                    link(b,n.inputs[1])
                return n.outputs[0]
            silver = op("MULTIPLY",op("LESS_THAN",hsv.outputs[1],.39),
                        op("LESS_THAN",hsv.outputs[2],.76))
            link(op("MULTIPLY",silver,spec["metal"]),surface["Metallic"])
            vertex = nodes.new("ShaderNodeVertexColor")
            vertex.layer_name = "Tint"
            tint = nodes.new("ShaderNodeMixRGB")
            tint.blend_type = "MULTIPLY"
            tint.inputs[0].default_value = 1
            link(color,tint.inputs[1])
            link(vertex.outputs[0],tint.inputs[2])
            color = tint.outputs[0]
        link(color,surface["Base Color"])
    if spec.get("fabric") or spec.get("floor"):
        if spec.get("floor"):
            surface["Specular IOR Level"].default_value = .07
        rubber = spec.get("fabric")=="rubber"
        noise = nodes.new("ShaderNodeTexNoise")
        coords = nodes.new("ShaderNodeTexCoord")
        link(coords.outputs["Object"],noise.inputs["Vector"])
        noise.inputs["Scale"].default_value = 300 if rubber else 110
        noise.inputs["Detail"].default_value = 5
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = .42 if rubber else .24
        bump.inputs["Distance"].default_value = .0014 if rubber else .00055
        link(noise.outputs["Fac"],bump.inputs["Height"])
        link(bump.outputs[0],surface["Normal"])
    return mat


def unpack(encoded, size=3, dtype="<f4"):
    return np.frombuffer(base64.b64decode(encoded),dtype=dtype).reshape(-1,size)


def rotate(array):
    return array[:,[0,2,1]] * [1,-1,1]


materials = [finish(m) for m in data["materials"]]
for part in data["parts"]:
    positions = rotate(unpack(part["verts"]))
    faces = unpack(part["faces"],3,"<u4") if part.get("faces") else np.arange(len(positions)).reshape(-1,3)
    mesh = bpy.data.meshes.new("Body")
    mesh.from_pydata(positions.tolist(),[],faces.tolist())
    mesh.materials.append(materials[part["material"]])
    mesh.polygons.foreach_set("use_smooth",np.ones(len(faces),dtype=bool))
    if part.get("uv"):
        layer = mesh.uv_layers.new()
        layer.data.foreach_set("uv",unpack(part["uv"],2)[faces].ravel())
    if part.get("color") or data["materials"][part["material"]].get("texture"):
        colors = mesh.color_attributes.new("Tint","FLOAT_COLOR","POINT")
        rgba = np.ones((len(positions),4),dtype=np.float32)
        if part.get("color"):
            rgba[:,:3] = unpack(part["color"])
        colors.data.foreach_set("color",rgba.ravel())
    mesh.normals_split_custom_set_from_vertices(rotate(unpack(part["normals"])).tolist())
    item = obj("Component",mesh)
    if data["materials"][part["material"]].get("decal"):
        item.visible_shadow = False

camera = data["camera"]
scene.camera = obj("Portrait",bpy.data.cameras.new("Portrait"))
scene.camera.location = point(camera["eye"])
aim(scene.camera,point(camera["target"]))
lens = scene.camera.data
lens.lens = lens.sensor_width / (2*camera["half"]*camera["aspect"])
lens.shift_x = camera["shiftX"]
lens.shift_y = camera["shiftY"]

bpy.ops.mesh.primitive_plane_add(size=100,location=(0,0,-.0008))
ground = bpy.context.object
ground.data.materials.append(finish(dict(color=[.024,.027,.032],metal=.06,rough=.55,floor=True)))


def softbox(name, pos, target, size, watts, color=(1,1,1)):
    light = bpy.data.lights.new(name,"AREA")
    light.shape = "RECTANGLE"
    light.size,light.size_y = size
    light.energy = watts
    light.color = color
    panel = obj(name,light)
    panel.location = pos
    aim(panel,target)


softbox("Overhead",(-.35,-.4,4),(0,0,0),(6,1.05),255)
softbox("Edge",(1,2.8,2.1),(0,0,.4),(5,.35),410,(.78,.88,1))
softbox("Nose",(-4,-1.5,2),(-1,0,.4),(2.8,1.2),178,(1,.94,.89))
softbox("Fill",(.7,-4,1.7),(0,0,.44),(4.8,1.3),238)
softbox("Wing",(4,.4,1.5),(1,0,.5),(.65,2.5),82)
bpy.ops.render.render(write_still=True)
