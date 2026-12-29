# Blender 2.79: blender -b --factory-startup -P deck.py -- out.png shape slabs yaw size samples shadow
# shape: portrait | landscape (the table deck) | home (the deck with three fanned cards on the Home screen)
import bpy, sys, math, os
a=sys.argv[sys.argv.index('--')+1:]
out,shape,slabs,yaw,size,samples,shadow=a[0],a[1],int(a[2]),float(a[3]),int(a[4]),int(a[5]),a[6]!='0'
only=a[6]=='only'
here=os.path.dirname(os.path.abspath(__file__))
home=shape=='home'
W,H=(3.69,2.11) if shape=='landscape' else (2.70,3.60)
R=0.18; SLAB=0.0615; SHEETS=2
s=bpy.context.scene
for o in list(s.objects): s.objects.unlink(o)
s.render.engine='CYCLES'; c=s.cycles; c.samples=samples; c.film_transparent=True
s.render.layers[0].cycles.use_denoising=True
s.view_settings.view_transform='Default'
def mat(name,rgb=None,tex=None,rough=.5,spec=.3,coat=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; n.clear()
    p=n.new('ShaderNodeBsdfPrincipled'); o=n.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(p.outputs[0],o.inputs[0])
    p.inputs['Roughness'].default_value=rough; p.inputs['Specular'].default_value=spec; p.inputs['Clearcoat'].default_value=coat; p.inputs['Clearcoat Roughness'].default_value=.25
    if tex:
        t=n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(tex); g=n.new('ShaderNodeHueSaturation'); g.inputs['Saturation'].default_value=1.22; g.inputs['Value'].default_value=.86
        m.node_tree.links.new(t.outputs[0],g.inputs['Color']); m.node_tree.links.new(g.outputs[0],p.inputs['Base Color'])
    else: p.inputs['Base Color'].default_value=rgb+(1,)
    return m
back=mat('back',tex=os.path.join(here,'back-%s.jpg'%('portrait' if home else shape)),rough=.55,spec=.03,coat=0)
paper=mat('paper',(.80,.71,.56),rough=.8,spec=.1)
paper2=mat('paper2',(.66,.56,.41),rough=.8,spec=.1)
def outline(n=14):
    pts=[]
    for cx,cy,a0 in ((W/2-R,H/2-R,0),(-W/2+R,H/2-R,90),(-W/2+R,-H/2+R,180),(W/2-R,-H/2+R,270)):
        for i in range(n+1):
            t=math.radians(a0+90*i/n); pts.append((cx+R*math.cos(t),cy+R*math.sin(t)))
    return pts
P=outline(); N=len(P)
def card(z,th,side,dx=0,dy=0,rot=0):
    me=bpy.data.meshes.new('c'); v=[(x,y,0) for x,y in P]+[(x,y,th) for x,y in P]
    f=[tuple(range(N,2*N)),tuple(reversed(range(N)))]+[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)]
    me.from_pydata(v,[],f); me.materials.append(back); me.materials.append(side)
    uv=me.uv_textures.new('uv'); uv=me.uv_layers[0]
    for p in me.polygons:
        p.material_index=0 if p.index==0 else 1
        for l in p.loop_indices:
            x,y,_=v[me.loops[l].vertex_index]; uv.data[l].uv=(x/W+.5,y/H+.5)
    o=bpy.data.objects.new('c',me); o.location=(dx,dy,z); o.rotation_euler=(0,0,rot); o.parent=root; s.objects.link(o); o.cycles_visibility.camera=not only
root=bpy.data.objects.new('root',None); s.objects.link(root); root.rotation_euler=(0,0,math.radians(yaw))
import random; random.seed(4)
th=SLAB/SHEETS
for i in range(slabs*SHEETS):
    j=0 if slabs==1 else .008
    card(i*th,th*.86,paper if i%2 else paper2,random.uniform(-j,j),random.uniform(-j,j),0)
if home:
    top=slabs*SLAB
    for k,(dx,dy,rot) in enumerate(((-.42,.10,13),(.42,.08,-8),(0,0,3))):
        z=top+.025+k*.105
        card(z,.036,paper2,dx,dy,math.radians(rot)); card(z+.039,.041,paper,dx,dy,math.radians(rot))
def area(loc,size_,e,col):
    l=bpy.data.lamps.new('l','AREA'); l.size=size_; l.use_nodes=True
    em=l.node_tree.nodes['Emission']; em.inputs[0].default_value=col+(1,); em.inputs[1].default_value=e
    o=bpy.data.objects.new('l',l); o.location=loc; s.objects.link(o)
    k=o.constraints.new('TRACK_TO'); k.target=root; k.track_axis='TRACK_NEGATIVE_Z'; k.up_axis='UP_Y'
area((-5,3.5,8),4,950,(1,.95,.87)); area((3,-8,4),6,330,(1,.96,.9))
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,.97,.93,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
if shadow:
    bpy.ops.mesh.primitive_plane_add(radius=20,location=(0,0,-.002)); bpy.context.object.cycles.is_shadow_catcher=True
el=math.radians(54 if home else 46); D=13
cam=bpy.data.cameras.new('cam'); co=bpy.data.objects.new('cam',cam); s.objects.link(co); s.camera=co
co.location=(0,-D*math.cos(el),D*math.sin(el)); co.rotation_euler=(math.pi/2-el,0,0)
cam.sensor_width=32; span=4.9 if home else 4.6; cam.lens=32*D/span      # span units across the frame at the pivot, 100 css px = 1 unit
s.render.resolution_x=s.render.resolution_y=size; s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'; s.render.filepath=out
bpy.ops.render.render(write_still=True)
