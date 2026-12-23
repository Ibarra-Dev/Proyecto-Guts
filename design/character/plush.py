from lib import *
from war import loft,tube,bez,spike,outline
import sys
R=math.radians
def ell(c,r,rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1,segments=40,ring_count=24,location=c,rotation=rot);o=bpy.context.object;o.scale=r;return o
def fuse(name,parts,vox=.045,smooth=12):
    """Melt overlapping shapes into one soft body."""
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:p.select_set(True)
    bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();o=bpy.context.object;o.name=name
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    mod(o,'REMESH',mode='VOXEL',voxel_size=vox);mod(o,'SMOOTH',iterations=smooth,factor=.6)
    for m in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.shade_smooth();return o
def cap(a,b,ra,rb,n=9):
    a,b=Vector(a),Vector(b);return [ell(a.lerp(b,i/(n-1)),(ra+(rb-ra)*i/(n-1),)*3) for i in range(n)]
def hairmat(name,col,rough=.55,var=.25):
    m=bpy.data.materials.new(name);m.use_nodes=True;n,l=ns(m);n.remove(n['Principled BSDF']);h=n.new('ShaderNodeBsdfHairPrincipled');h.parametrization='COLOR'
    h.inputs['Roughness'].default_value=rough;h.inputs['Radial Roughness'].default_value=.75
    if 'Random Roughness' in h.inputs:h.inputs['Random Roughness'].default_value=.2
    i=n.new('ShaderNodeHairInfo');r=ramp(n,0,1,tuple(c*(1-var) for c in col)+(1,),tuple(min(.98,c*(1+var)) for c in col)+(1,));l.new(i.outputs['Random'],r.inputs[0]);l.new(r.outputs[0],h.inputs['Color']);l.new(h.outputs[0],n['Material Output'].inputs[0]);return m
def fur(o,skin,hair,count,length,bald=lambda p:1.,rad=.0045,kids=14,down=.35,seed=1):
    """bald(p) scales density and length at a point: 0 is bare."""
    o.data.materials.clear();o.data.materials.append(skin);o.data.materials.append(hair)
    g=o.vertex_groups.new(name='len');d=o.vertex_groups.new(name='den')
    for v in o.data.vertices:
        k=max(0,min(1,bald(v.co)));g.add([v.index],max(.02,k),'REPLACE');d.add([v.index],1 if k>.04 else 0,'REPLACE')
    m=o.modifiers.new('fur','PARTICLE_SYSTEM');ps=m.particle_system;s=ps.settings;ps.seed=seed;s.type='HAIR';s.count=count;s.hair_step=4;s.use_advanced_hair=True
    s.emit_from='FACE';s.use_emit_random=True;q=length*.25;s.normal_factor=q;s.object_align_factor=(0,0,-down*q*1.6);s.brownian_factor=.22*q;s.factor_random=.10*q
    s.child_type='INTERPOLATED';s.rendered_child_count=kids;s.child_length=1;s.child_length_threshold=0;s.roughness_1=.012;s.roughness_2=.03;s.roughness_endpoint=.025;s.clump_factor=.25
    s.root_radius=rad/.01*1;s.tip_radius=.25*rad/.01;s.radius_scale=.01;s.material=2;s.render_step=3;s.display_step=2
    ps.vertex_group_length='len';ps.vertex_group_density='den'
    return o
def felt(name,col,k=.12):
    m=matte(name,col,.95,.35,k,nscale=60);return m
def pal():
    return dict(skin=matte('skin',(.80,.42,.045),1),yel=hairmat('yel',(.98,.375,.05),var=.12),lite=hairmat('lite',(.97,.80,.38),var=.08),oran=felt('oran',(.80,.21,.015)),oranD=felt('oranD',(.52,.11,.01)),ohair=hairmat('ohair',(.90,.15,.015),var=.12),
     red=hairmat('redh',(.62,.02,.02),var=.2),rskin=matte('rskin',(.25,.008,.008),1),eye=matte('eyeb',(.002,.002,.002),.06),blush=None)
def eyes(z,x,y,r,tilt=0,M=None,brow=False):
    for s in(-1,1):
        e=ell((s*x,y,z),(r,r*.62,r*1.08));e.data.materials.append(M['eye']);bpy.ops.object.shade_smooth()
def blushfur(M):return hairmat('bl',(.95,.13,.085),var=.06)
def beak(z,y,s,M):
    # soft felt beak: two rounded wedges
    def fn(sz,dn):
        def f(u,v):
            a=u*2*math.pi;t=v;k=(1-t**1.7)**.75;return (s*.31*k*math.sin(a),y-s*.52*t,z+dn*0+s*sz*k*math.cos(a)-s*.16*t*t+dn)
        return f
    grid('bk',fn(.20,.05*s),40,24,M['oran'],wrap=True);grid('bk2',lambda u,v:tuple(Vector(fn(.13,-.10*s)(u,v))*1+Vector((0,.10*s*v,0))),40,24,M['oranD'],wrap=True)
def feet(xs,y,s,M,z=.0):
    for q in(-1,1):
        P=[]
        for a in(-.55,0,.55):
            P+=cap((q*xs,y+.05*s,.17*s),(q*xs+math.sin(a)*.52*s,y-math.cos(a)*.56*s,.15*s),.17*s,.155*s,6)
        P+=cap((q*xs,y+.05*s,.17*s),(q*xs*.96,y+.1*s,.62*s),.15*s,.15*s,6)
        o=fuse('foot',P,.03,6);fur(o,M['oranD'],M['ohair'],5000,.035*s,kids=8,rad=.004,down=.05,seed=5)
def small(M):
    parts=[ell((0,0,1.02),(.86,.78,.84)),ell((0,-.02,1.92),(.84,.78,.76)),ell((0,0,1.5),(.80,.74,.6))]
    for s in(-1,1):parts+=cap((s*.74,0,1.32),(s*1.10,-.10,.92),.24,.17,7)+[ell((s*1.0,-.06,.98),(.16,.26,.32),(0,s*R(-28),0))]
    b=fuse('body',parts,.04,14);ey=(1.97,.36)
    def bald(p):
        k=1
        for s in(-1,1):
            d=math.sqrt((p.x-s*ey[1])**2+(p.z-ey[0])**2) if p.y<0 else 9;k=min(k,max(0,(d-.10)/.20))
        if p.y<0:k=min(k,max(0,(math.sqrt((p.x)**2+(p.z-1.72)**2)-.13)/.22))
        return .42+.58*k if k>.03 else 0
    fur(b,M['skin'],M['yel'],30000,.19,bald)
    eyes(1.97,.36,-.685,.118,M=M);beak(1.74,-.67,.62,M)
    # rosy cheeks sit in the fur
    for s in(-1,1):
        c=ell((s*.55,-.625,1.72),(.17,.08,.12),(0,0,s*R(35)));bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);fur(c,M['rskin2'],M['bl'],1600,.055,kids=12,down=.1)
    for dx,h,l in((-.10,.30,-.16),(0,.42,.02),(.11,.30,.18)):
        t=fuse('tuft',[ell(p,(.075*(1-.55*i/6),)*3) for i,p in enumerate(bez((dx*.5,0,2.60),(dx,0,2.62+h*.6),(dx+l,-.02,2.60+h),7))],.025,4);fur(t,M['skin'],M['yel'],1500,.10,kids=10,down=-.3)
    feet(.38,-.12,.62,M)
def big(M,A):
    """The same plush, grown: shoulders, arms, chest and armour, same face."""
    P=[ell((0,-.0,3.95),(.92,.86,.88)),ell((0,.02,3.45),(.70,.62,.5)),ell((0,.05,2.75),(1.18,.72,.72)),ell((0,.02,1.95),(.82,.62,.62)),ell((0,.02,1.55),(.80,.62,.42))]
    for s in(-1,1):
        P+=[ell((s*.50,-.44,2.86),(.56,.36,.42),(0,s*R(8),0)),ell((s*.75,.05,3.20),(.62,.45,.34),(0,s*R(28),0))]
        P+=[ell((s*1.42,0,3.02),(.52,.52,.52)),ell((s*1.72,-.04,2.52),(.44,.46,.56),(0,s*R(-22),0)),ell((s*1.86,-.16,1.95),(.40,.42,.50),(0,s*R(-6),0)),ell((s*1.86,-.34,1.42),(.34,.38,.33))]
        P+=[ell((s*.50,.0,1.25),(.50,.54,.58)),ell((s*.60,.02,.72),(.38,.42,.48))]
        for k in range(2):P+=[ell((s*.23,-.56,2.24-.36*k),(.22,.14,.17))]
    b=fuse('body',P,.045,7);ez=4.02
    def bald(p):
        k=1
        if p.y<0:
            for s in(-1,1):k=min(k,max(0,(math.sqrt((p.x-s*.38)**2+(p.z-ez)**2)-.08)/.2))
            k=min(k,max(0,(math.sqrt(p.x**2+(p.z-3.76)**2)-.14)/.22))
        base=.50+.50*k if k>.03 else 0
        if p.z<3.2:base*=.62
        # nothing grows under the plates
        if 1.42<p.z<1.72 and abs(p.x)<1.0:return 0
        return base
    fur(b,M['skin'],M['yel'],46000,.17,bald)
    eyes(ez,.38,-.775,.118,M=M);beak(3.78,-.75,.66,M)
    for s in(-1,1):
        c=ell((s*.58,-.70,3.76),(.17,.08,.12),(0,0,s*R(35)));bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);fur(c,M['rskin2'],M['bl'],1600,.055,kids=12,down=.1)
        br=fuse('brow',[ell(p,(.05,.04,.045)) for p in bez((s*.17,-.83,4.13),(s*.36,-.84,4.25),(s*.56,-.68,4.29),12)],.02,3);fur(br,M['bsk'],M['brh'],900,.05,kids=10,down=0)
    st,tr,dk=A['steel'],A['trim'],A['dark']
    # crown-like open helm with a plush comb
    def helm(u,v):
        a=(u-.5)*2*math.pi;b=abs(a);lo=4.42 if b<.9 else 4.42-.95*min(1,(b-.9)/.35)
        lo-=.16*max(0,1-b/.28);z=lo+(4.99-lo)*v;q=max(0,(z-3.95)/1.05);w=1.04*(1-min(1,q)**2.4)**.5+.0;return (w*math.sin(a),-w*.95*math.cos(a),z)
    grid('helm',helm,140,40,st,wrap=True,thick=.05,bev=.012)
    def rim(u,v):
        a=(u-.5)*2*.98;x,y,_=helm(u=.5+a/(2*math.pi),v=.02);b=abs(a);return (x*1.05,y*1.05,4.45-.16*max(0,1-b/.28)+(v-.5)*.13)
    grid('rim',rim,90,5,tr,thick=.05,bev=.015);outline('gem',[(0,.17),(.12,0),(0,-.17),(-.12,0)],.14,A['ruby'],.04,(0,-1.08,4.44))
    C=[]
    for y,h,l in((-.52,.40,-.05),(-.24,.66,.04),(.08,.80,.16),(.38,.66,.30),(.58,.40,.36)):
        z=4.86+.10*math.cos(y*2);C+=[ell(p,(.10*(1-.4*i/9),.17*(1-.72*i/9),.12)) for i,p in enumerate(bez((0,y,z),(0,y+l*.2,z+h*.7),(0,y+l,z+h),10))]
    C+=[ell((0,-.5+.12*i,4.88+.08*math.cos((-.5+.12*i)*2)),(.11,.14,.14)) for i in range(10)]
    fur(fuse('comb',C,.03,3),M['rskin'],M['red'],7000,.07,kids=12,down=-.05)
    for s in(-1,1):
        for i,(rr,zz,xx) in enumerate([(.60,2.94,1.50),(.68,3.10,1.46),(.74,3.26,1.38)]):
            def pa(u,v,rr=rr,zz=zz,xx=xx,s=s):
                a=(u-.5)*2*2.05;ph=v*math.pi*.5;r=rr*math.cos(ph)**.72;return (s*(xx+r*math.cos(a)*1.06),r*math.sin(a)*1.0,zz+rr*.80*math.sin(ph)-.12*math.cos(a))
            grid('pau',pa,64,20,[dk,st,st][i],thick=.05,bev=.012);grid('pt',lambda u,v,p=pa:tuple(Vector(p(u,.08*v))+Vector((s*.05*math.cos((u-.5)*4.1),.05*math.sin((u-.5)*4.1),0))),64,4,tr,thick=.03,bev=.008)
        spike((s*1.48,-.05,3.80),(s*1.55,-.08,4.12),(s*1.88,-.05,4.42),.15,tr);spike((s*1.92,-.05,3.58),(s*2.2,-.08,3.76),(s*2.42,-.05,4.02),.12,tr)
        g=lambda z,r:(s*(1.865),-.16-.30*max(0,(1.95-z)),z,r,r*1.05)
        loft('brace',[g(1.62,.42),g(1.85,.455),g(2.12,.475)],st,72,.05,.014);loft('bt',[g(2.08,.50),g(2.17,.505)],tr,72,.04,.01);loft('bt2',[g(1.58,.44),g(1.66,.445)],tr,72,.04,.01)
        loft('greave',[(s*.61,.02,.40,.44,.48),(s*.60,.02,.66,.47,.51),(s*.585,.01,.96,.47,.52)],st,72,.05,.014);loft('gt',[(s*.585,.01,.92,.50,.55),(s*.58,.01,1.02,.50,.55)],tr,72,.04,.01)
        # strap over the chest
    def strap(u,v):
        t=u;x=-1.02+2.0*t;z=3.28-1.50*t+(v-.5)*.20;y=-(.80+.10*math.sin(math.pi*t)-.42*abs(2*t-1)**3.2);return (x+(v-.5)*.12,y-.10,z)
    grid('strap',strap,60,6,A['leather'],thick=.05,bev=.015)
    outline('bk',[(.17*math.cos(i*math.pi/4+.39),.17*math.sin(i*math.pi/4+.39)) for i in range(8)],.10,tr,.03,(0,-1.02,2.53));outline('bk2',[(0,.10),(.08,0),(0,-.10),(-.08,0)],.14,A['ruby'],.03,(0,-1.05,2.53))
    loft('belt',[(0,.02,1.40,.99,.80),(0,.02,1.60,.95,.77),(0,.02,1.74,.93,.75)],A['leather'],96,.06,.02);outline('buckle',[(-.24,.17),(.24,.17),(.28,0),(.24,-.17),(-.24,-.17),(-.28,0)],.12,tr,.03,(0,-.85,1.57));outline('bg',[(0,.12),(.10,0),(0,-.12),(-.10,0)],.16,A['ruby'],.03,(0,-.88,1.57))
    for a in(-.75,.75,-1.5,1.5):
        def tas(u,v,a=a):
            b=a+(u-.5)*2*.32*(1-.2*v*v);r=1+.12*v;return (1.03*r*math.sin(b),-.86*r*math.cos(b),1.42-.62*v+.18*abs(u-.5)*2*v*v)
        grid('tas',tas,24,16,st,thick=.045,bev=.012)
    def cape(u,v):
        a=(u-.5)*2;w=1.15+.75*v**.8;t=.5+.5*math.sin(u*47)*math.sin(u*19+1);return (w*a,.62+.45*v*(1-.4*abs(a))+.11*math.sin(u*26+v*1.5)*(.2+v)-.35*abs(a)**3*(1-v*.6),3.42-3.15*v*(1-.10*t*v**3)-.2*abs(a)*(1-v))
    grid('cape',cape,160,60,A['cloth'],thick=.03)
    # sword resting point down in its right hand
    x,y=-1.88,-.80
    outline('blade',[(-.23,1.02),(.23,1.02),(.24,.4),(.20,.33),(.24,.26),(.23,-.2),(0,-.52),(-.23,-.2)],.10,A['blade'],.045,(x,y,.55))
    outline('guard',[(-.46,1.22),(0,1.17),(.46,1.22),(.38,1.0),(0,.90),(-.38,1.0)],.2,tr,.04,(x,y,.55));tube('grip',[Vector((x,y,1.65)),Vector((x,y,1.9)),Vector((x,y,2.12))],[.07,.075,.07],A['leather']);outline('pom',[(0,.15),(.11,0),(0,-.15),(-.11,0)],.16,A['ruby'],.04,(x,y,2.22))
    hand=fuse('hand',[ell((x+.02,y+.10,1.62),(.24,.26,.22))]+[ell((x-.02+.0*i,y-.10,1.50+.10*i),(.17,.10,.075)) for i in range(4)],.03,4);fur(hand,M['skin'],M['yel'],3000,.07,kids=12)
    feet(.62,-.18,.92,M)
def stagep(zc,k,dist,q,name,warm=1):
    s=bpy.context.scene;world((.75,.80,.9),.32)
    area((-3.6*k,-4.6*k,zc+3.4*k),(0,0,zc),3.2*k,560*k*k,(1,.95,.88));area((4*k,-3.6*k,zc+1.0*k),(0,0,zc),3.0*k,150*k*k,(.8,.88,1));area((2.8*k,3.6*k,zc+2.8*k),(0,0,zc+.4*k),2.0*k,520*k*k,(1,.86,.7));area((-3.2*k,3.4*k,zc+1.6*k),(0,0,zc+.4*k),2.0*k,260*k*k,(1,.8,.65))
    s.view_settings.view_transform='Khronos PBR Neutral';s.view_settings.look='None';s.view_settings.exposure=.25
    cam((0,-dist,zc+.10*dist),(0,0,zc),85);f=.5 if q=='q' else .95;render(f'/tmp/character/{name}.png',int(800*f),int(900*f),24 if q=='q' else 40,True)
if __name__=='__main__':
    q,w=sys.argv[1:3];reset().cycles.max_bounces=9;M=pal();M['bl']=blushfur(M);M['rskin2']=matte('rs2',(.75,.22,.10),1);M['bsk']=matte('bsk',(.05,.02,.005),1);M['brh']=hairmat('brh',(.16,.06,.015))
    from war import spin
    if w=='s1':small(M);spin(R(-14));stagep(1.47,1,9.9,q,'s1')
    else:
        A=dict(steel=metal('steel',base=(.62,.64,.68),dark=(.06,.06,.07),wear=.40,rough=.28,bump=.2),dark=metal('dark',base=(.20,.21,.24),dark=(.03,.03,.035),wear=.42,rough=.32,bump=.2),trim=metal('trim',base=(.80,.52,.18),dark=(.15,.07,.02),wear=.36,rough=.26,edge=(1,.8,.45)),blade=metal('blade',base=(.75,.77,.8),dark=(.1,.1,.12),wear=.36,rough=.2,bump=.15),
          cloth=felt('cl',(.36,.008,.012)),leather=matte('le',(.13,.05,.02),.55,0,.35,nscale=14),ruby=matte('ru',(.55,.004,.012),.08))
        big(M,A);spin(R(-14));stagep(2.92,1.85,18.2,q,'s5')
