import bpy,math,random
from mathutils import Vector,Euler
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.use_denoising=True;s.cycles.denoiser='OPENIMAGEDENOISE';s.render.threads_mode='AUTO'
    s.cycles.max_bounces=5;s.view_settings.view_transform='AgX'
    try:s.view_settings.look='AgX - High Contrast'
    except Exception as e:print(e)
    return s
def mesh(name,v,f,mat=None,smooth=True):
    m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.update();m.validate()
    o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o)
    if mat:m.materials.append(mat)
    if smooth:m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    return o
def mod(o,t,**k):
    m=o.modifiers.new(t,t)
    for a,b in k.items():setattr(m,a,b)
    return m
def grid(name,fn,nu,nv,mat,wrap=False,thick=0,bev=0,smooth=True,sub=0):
    v=[tuple(fn(i/(nu if wrap else nu-1),j/(nv-1))) for j in range(nv) for i in range(nu)];f=[]
    for j in range(nv-1):
        for i in range(nu if wrap else nu-1):
            a=j*nu+i;b=j*nu+(i+1)%nu;f.append((a,b,b+nu,a+nu))
    o=mesh(name,v,f,mat,smooth)
    if thick:mod(o,'SOLIDIFY',thickness=thick,offset=1)
    if bev:mod(o,'BEVEL',width=bev,segments=2,limit_method='ANGLE')
    if sub:mod(o,'SUBSURF',levels=sub,render_levels=sub)
    return o
def ns(m):return m.node_tree.nodes,m.node_tree.links
def ramp(n,a,b,ca=(0,0,0,1),cb=(1,1,1,1)):
    r=n.new('ShaderNodeValToRGB');e=r.color_ramp.elements;e[0].position=a;e[1].position=b;e[0].color=ca;e[1].color=cb;return r
def metal(name,base=(.35,.37,.41),dark=(.012,.012,.015),wear=.5,scale=1.,rough=.33,stretch=(1,1,.35),bump=.35,edge=(.75,.77,.8)):
    """Worn steel: bright base, soot that eats into it in streaks, gouges, and edges rubbed bare."""
    m=bpy.data.materials.new(name);m.use_nodes=True;n,l=ns(m);b=n['Principled BSDF'];b.inputs['Metallic'].default_value=1
    tc=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=stretch;l.new(tc.outputs['Object'],mp.inputs[0])
    def noise(s,d=8,dist=0,r=.6):
        t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=s*scale;t.inputs['Detail'].default_value=d;t.inputs['Distortion'].default_value=dist;t.inputs['Roughness'].default_value=r;l.new(mp.outputs[0],t.inputs['Vector']);return t.outputs[0]
    big=ramp(n,wear-.06,wear+.07);l.new(noise(4.5,12,.6,.68),big.inputs[0])
    gou=ramp(n,.33,.37);l.new(noise(9,4,1.4,.5),gou.inputs[0])
    fine=ramp(n,.35,.65,(.45,.45,.45,1));l.new(noise(38,6),fine.inputs[0])
    mul=n.new('ShaderNodeMath');mul.operation='MULTIPLY';l.new(big.outputs[0],mul.inputs[0]);l.new(gou.outputs[0],mul.inputs[1])
    geo=n.new('ShaderNodeNewGeometry');pt=ramp(n,.52,.6);l.new(geo.outputs['Pointiness'],pt.inputs[0])
    c1=n.new('ShaderNodeMix');c1.data_type='RGBA';c1.inputs[6].default_value=(*dark,1);c1.inputs[7].default_value=(*base,1);l.new(mul.outputs[0],c1.inputs[0])
    c2=n.new('ShaderNodeMix');c2.data_type='RGBA';c2.inputs[7].default_value=(*edge,1);l.new(pt.outputs[0],c2.inputs[0]);l.new(c1.outputs[2],c2.inputs[6])
    c3=n.new('ShaderNodeMix');c3.data_type='RGBA';c3.blend_type='MULTIPLY';c3.inputs[0].default_value=.8;l.new(c2.outputs[2],c3.inputs[6]);l.new(fine.outputs[0],c3.inputs[7]);l.new(c3.outputs[2],b.inputs['Base Color'])
    rr=n.new('ShaderNodeMapRange');rr.inputs[3].default_value=.72;rr.inputs[4].default_value=rough;l.new(mul.outputs[0],rr.inputs[0]);l.new(rr.outputs[0],b.inputs['Roughness'])
    bm=n.new('ShaderNodeBump');bm.inputs['Strength'].default_value=bump;bm.inputs['Distance'].default_value=.03;l.new(mul.outputs[0],bm.inputs['Height'])
    b2=n.new('ShaderNodeBump');b2.inputs['Strength'].default_value=.12;b2.inputs['Distance'].default_value=.01;l.new(fine.outputs[0],b2.inputs['Height']);l.new(bm.outputs[0],b2.inputs['Normal']);l.new(b2.outputs[0],b.inputs['Normal'])
    return m
def matte(name,col,rough=.8,sheen=0,noise=0,metallic=0,nscale=20):
    m=bpy.data.materials.new(name);m.use_nodes=True;n,l=ns(m);b=n['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metallic
    if sheen:b.inputs['Sheen Weight'].default_value=sheen
    if noise:
        t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=nscale;t.inputs['Detail'].default_value=8
        r=ramp(n,.3,.7,tuple(c*(1-noise) for c in col)+(1,),tuple(min(1,c*(1+noise)) for c in col)+(1,));l.new(t.outputs[0],r.inputs[0]);l.new(r.outputs[0],b.inputs['Base Color'])
        bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.4;bp.inputs['Distance'].default_value=.02;l.new(t.outputs[0],bp.inputs['Height']);l.new(bp.outputs[0],b.inputs['Normal'])
    return m
def glow(name,col,s):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(0,0,0,1);b.inputs['Emission Color'].default_value=(*col,1);b.inputs['Emission Strength'].default_value=s;return m
def area(loc,to,size,power,col):
    d=bpy.data.lights.new('a','AREA');d.size=size;d.energy=power;d.color=col;o=bpy.data.objects.new('a',d);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.collection.objects.link(o);return o
def cam(loc,to,lens=70):
    d=bpy.data.cameras.new('c');d.lens=lens;o=bpy.data.objects.new('c',d);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.collection.objects.link(o);bpy.context.scene.camera=o;return o
def world(c,s=1):
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;b=w.node_tree.nodes['Background'];b.inputs[0].default_value=(*c,1);b.inputs[1].default_value=s
def render(path,w,h,samples,transparent=False):
    s=bpy.context.scene;s.render.resolution_x=w;s.render.resolution_y=h;s.cycles.samples=samples;s.render.film_transparent=transparent;s.render.filepath=path;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';bpy.ops.render.render(write_still=True)
