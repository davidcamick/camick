"""Offline CAMICK studio ident. Run with Blender 5.2 in background mode.

blender -b --factory-startup --python scripts/intro/render_intro.py -- --proof
blender -b --factory-startup --python scripts/intro/render_intro.py -- --format desktop

All animation is sampled from continuous curves at 60 fps, with centered
motion blur. No user's scene is opened or changed. Assets are original.
"""
import argparse
import math
from pathlib import Path
import random
import sys

import bpy

args = argparse.ArgumentParser()
args.add_argument('--format', choices=['desktop', 'mobile'], default='desktop')
args.add_argument('--proof', action='store_true')
args.add_argument('--width', type=int)
args.add_argument('--height', type=int)
args.add_argument('--start', type=int, default=1)
args.add_argument('--end', type=int, default=252)
options = args.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
REPO = Path(__file__).resolve().parents[2]
WORK = REPO.parent.parent / 'work' / 'intro-render'
OUTPUTS = REPO.parent.parent / 'outputs'
WORK.mkdir(parents=True, exist_ok=True)
OUTPUTS.mkdir(parents=True, exist_ok=True)
portrait = options.format == 'mobile'
W, H = (1080, 1920) if portrait else (1920, 1080)
W, H = options.width or W, options.height or H
FPS, DURATION = 60, 4.2

def clamp(x): return max(0.0, min(1.0, x))
def smooth(a, b, x):
    v = clamp((x-a)/(b-a))
    return v*v*(3-2*v)
def srgb(hex_value):
    rgb = [int(hex_value[i:i+2], 16)/255 for i in (1,3,5)]
    return tuple(v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in rgb)

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.render.resolution_percentage = 50 if options.proof else 100
scene.render.fps = FPS
scene.frame_start, scene.frame_end = 1, int(FPS*DURATION)
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.color_depth = '8'
scene.render.film_transparent = False
scene.render.use_motion_blur = True
scene.render.motion_blur_shutter = .55
scene.render.motion_blur_position = 'CENTER'
scene.eevee.taa_render_samples = 24
scene.world.color = (0, 0, 0)
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0,0,0,1)
scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
scene.view_settings.exposure = 0
scene.view_settings.gamma = 1

camera_data = bpy.data.cameras.new('Studio camera')
camera = bpy.data.objects.new('Studio camera', camera_data)
scene.collection.objects.link(camera)
scene.camera = camera
camera_data.lens = 50
camera_data.sensor_width = 36
camera_data.sensor_fit = 'HORIZONTAL'
camera_data.clip_start = .01
camera_data.clip_end = 200

def emission_material(name, color, strength=1):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    m.surface_render_method = 'BLENDED'
    group = bpy.data.node_groups.get('Light with transparent zero')
    if not group:
        group = bpy.data.node_groups.new('Light with transparent zero', 'ShaderNodeTree')
        group.interface.new_socket(name='Color', in_out='INPUT', socket_type='NodeSocketColor')
        group.interface.new_socket(name='Strength', in_out='INPUT', socket_type='NodeSocketFloat')
        group.interface.new_socket(name='Surface', in_out='OUTPUT', socket_type='NodeSocketShader')
        gi=group.nodes.new('NodeGroupInput')
        go=group.nodes.new('NodeGroupOutput')
        e=group.nodes.new('ShaderNodeEmission')
        tr=group.nodes.new('ShaderNodeBsdfTransparent')
        mix=group.nodes.new('ShaderNodeMixShader')
        group.links.new(gi.outputs['Color'], e.inputs['Color'])
        group.links.new(gi.outputs['Strength'], e.inputs['Strength'])
        group.links.new(gi.outputs['Strength'], mix.inputs[0])
        group.links.new(tr.outputs[0], mix.inputs[1])
        group.links.new(e.outputs[0], mix.inputs[2])
        group.links.new(mix.outputs[0], go.inputs[0])
    shader = m.node_tree.nodes.new('ShaderNodeGroup')
    shader.node_tree=group
    shader.inputs['Color'].default_value = (*srgb(color),1)
    shader.inputs['Strength'].default_value = strength
    out = m.node_tree.nodes.new('ShaderNodeOutputMaterial')
    m.node_tree.links.new(shader.outputs[0], out.inputs['Surface'])
    return m, shader

word_mat, word_shader = emission_material('Alabama crimson / title', '#9E1B32')
text = bpy.data.curves.new('CAMICK / local Futura Heavy', 'FONT')
text.body = 'CAMICK'
text.font = bpy.data.fonts.load(str(REPO/'public/assets/fonts/futura-heavy.ttf'))
text.align_x = 'CENTER'
text.align_y = 'CENTER'
text.size = 2
text.space_character = 1.02
text.extrude = .012
text.bevel_depth = .0025
text.bevel_resolution = 3
title = bpy.data.objects.new('CAMICK / uppercase wordmark', text)
scene.collection.objects.link(title)
text.materials.append(word_mat)
bpy.context.view_layer.update()
scale = 9.7/title.dimensions.x
title.scale = (scale,scale,scale)
bpy.context.view_layer.update()
# Baseline-independent optical centering, computed from the actual glyph bounds.
min_y, max_y = min(v[1] for v in title.bound_box), max(v[1] for v in title.bound_box)
title.location.y = -(min_y+max_y)*scale/2
title.location.x = -(min(v[0] for v in title.bound_box)+max(v[0] for v in title.bound_box))*scale/2
bpy.context.view_layer.update()
# Locate the actual I's connected geometry instead of assuming SVG advances
# match Blender's font spacing. This avoids a second edge during the push.
evaluated=title.evaluated_get(bpy.context.evaluated_depsgraph_get())
mesh=evaluated.to_mesh()
parents=list(range(len(mesh.vertices)))
def find(i):
    while parents[i]!=i:
        parents[i]=parents[parents[i]]
        i=parents[i]
    return i
for edge in mesh.edges:
    a,b=edge.vertices
    parents[find(a)]=find(b)
islands={}
for vertex in mesh.vertices:
    islands.setdefault(find(vertex.index),[]).append(title.matrix_world@vertex.co)
predicted=9.7*(430.295/702.5-.5)
iv=[]
for vs in islands.values():
    x0,x1=min(v.x for v in vs),max(v.x for v in vs)
    y0,y1=min(v.y for v in vs),max(v.y for v in vs)
    if abs((x0+x1)/2-predicted)<.2 and x1-x0<.8 and y1-y0>1:
        iv.extend(vs)
assert iv, 'Could not locate I stroke'
I_X=(min(v.x for v in iv)+max(v.x for v in iv))/2
I_Y=(min(v.y for v in iv)+max(v.y for v in iv))/2
I_WIDTH=max(v.x for v in iv)-min(v.x for v in iv)
I_HEIGHT=max(v.y for v in iv)-min(v.y for v in iv)
evaluated.to_mesh_clear()

def plane(name, x, y, z, width, height, material, parent=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(-width/2,-height/2,0),(width/2,-height/2,0),(width/2,height/2,0),(-width/2,height/2,0)], [], [(0,1,2,3)])
    mesh.materials.append(material)
    ob = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(ob)
    ob.parent = parent
    ob.location = (x,y,z)
    return ob

# The red film ribbon occupies the I's existing stroke. It does not replace the
# wordmark with a new logo. Fine fibers emerge before the camera crosses it.
ribbon_shaders=[]
random.seed(2027)
for i in range(54):
    u = (i+.5)/54
    color = '#d72545' if i%5 else '#ff6778'
    mat, shader = emission_material(f'Crimson ribbon fiber {i:02}',color,0)
    ribbon_shaders.append((shader,.7+random.random()*.9))
    plane(f'Crimson fiber {i:02}', I_X+(u-.5)*I_WIDTH,I_Y,.025,I_WIDTH/54*.77,I_HEIGHT,mat)

# Parent the spectrum to the camera so each filament remains perfectly vertical
# as we fly through. Real emissive geometry is rendered before video encoding.
field = bpy.data.objects.new('Spectrum / continuous expansion',None)
scene.collection.objects.link(field)
field.parent = camera
field.location=(0,0,-3)
colors=['#df102c','#f32136','#db0c29','#ff4c43','#ff8d5b','#ec2552','#e53e70','#da3c8a','#ae267e','#7d43be','#3455f4','#2589ff','#04b6ef','#4ba9ff','#1b66ee','#0788c4']
spectral=[]
random.seed(57)
# Clustered, uneven bands with black channels; warm left, electric blue right.
for cluster in range(54):
    u = (cluster+.5)/54
    x = (u-.5)*2.5 + random.uniform(-.009,.009)
    width=random.uniform(.006,.026)
    if .535<u<.585 or .73<u<.75: continue
    color=colors[min(len(colors)-1,int(u*len(colors)))]
    mat, shader=emission_material(f'Spectrum ribbon {cluster:02}',color,0)
    spectral.append((shader,srgb(color),random.uniform(1.0,2.0)))
    plane(f'Spectrum ribbon {cluster:02}',x,0,random.uniform(-.012,.012),width,35,mat,field)
    for sub in range(2):
        core, sh=emission_material(f'Core {cluster:02}.{sub}',color,0)
        spectral.append((sh,srgb(color),random.uniform(2.8,4.4)))
        plane(f'Core {cluster:02}.{sub}',x+random.uniform(-width,width),0,.02,width*random.uniform(.08,.2),35,core,field)

# Blender 5.2 compositor is a scene node group. Glow is baked into the clip,
# eliminating dozens of costly browser blur filters during playback.
tree=bpy.data.node_groups.new('CAMICK optical bloom','CompositorNodeTree')
tree.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
scene.compositing_node_group=tree
layers=tree.nodes.new('CompositorNodeRLayers')
glare=tree.nodes.new('CompositorNodeGlare')
glare.inputs['Type'].default_value='Fog Glow'
glare.inputs['Quality'].default_value='High'
glare.inputs['Threshold'].default_value=.65
glare.inputs['Strength'].default_value=.42
glare.inputs['Size'].default_value=.5
out=tree.nodes.new('NodeGroupOutput')
tree.links.new(layers.outputs['Image'],glare.inputs['Image'])
tree.links.new(glare.outputs['Image'],out.inputs['Image'])

start_z=19.3 if portrait else 24.1
for frame in range(1,254):
    t=(frame-1)/FPS
    push=smooth(1.0,2.5,t)
    z=start_z*math.exp(math.log(1.42/start_z)*push)
    camera.location=(I_X*smooth(.95,2.0,t),0,z)
    camera.keyframe_insert('location',frame=frame)
    title_gain=smooth(.10,.38,t)*(1-smooth(1.85,2.36,t))
    word_shader.inputs['Strength'].default_value=title_gain
    word_shader.inputs['Strength'].keyframe_insert('default_value',frame=frame)
    for shader,gain in ribbon_shaders:
        shader.inputs['Strength'].default_value=gain*smooth(1.12,1.67,t)*(1-smooth(2.34,2.77,t))
        shader.inputs['Strength'].keyframe_insert('default_value',frame=frame)
    p=smooth(2.15,3.82,t)
    field.scale=(.026*math.exp(math.log(240)*p),1,1)
    field.keyframe_insert('scale',frame=frame)
    visible=smooth(2.20,2.48,t)*(1-smooth(3.61,4.02,t))
    color_phase=smooth(2.38,2.83,t)
    red=srgb('#c5203b')
    for shader,col,gain in spectral:
        shader.inputs['Color'].default_value=(*(red[j]*(1-color_phase)+col[j]*color_phase for j in range(3)),1)
        shader.inputs['Color'].keyframe_insert('default_value',frame=frame)
        shader.inputs['Strength'].default_value=gain*visible
        shader.inputs['Strength'].keyframe_insert('default_value',frame=frame)

# Per-frame samples use LINEAR sub-frame interpolation, preserving continuous
# analytic motion for the renderer's centered temporal samples.
for action in bpy.data.actions:
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for fc in bag.fcurves:
                    for key in fc.keyframe_points: key.interpolation='LINEAR'

scene.frame_set(1)
blend_path=OUTPUTS/f'CAMICK-intro-{options.format}.blend'
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
folder=WORK/options.format
folder.mkdir(parents=True,exist_ok=True)
if options.proof:
    for frame in (43,103,139,181,205):
        scene.frame_set(frame)
        scene.render.filepath=str(folder/f'proof-{frame:04d}.png')
        bpy.ops.render.render(write_still=True)
else:
    scene.frame_start=options.start
    scene.frame_end=options.end
    scene.render.filepath=str(folder/'frame-')
    bpy.ops.render.render(animation=True)
print('CAMICK_RENDER_COMPLETE', options.format, str(folder), flush=True)
