from plush import *
import bmesh
from war import spin
def garment(body,keep,off,mat,thick=.03):
    """Clothes cut from the body itself, lifted off the fur."""
    me=body.data.copy();o=bpy.data.objects.new('wear',me);bpy.context.collection.objects.link(o);me.materials.clear();me.materials.append(mat)
    b=bmesh.new();b.from_mesh(me);b.normal_update()
    bmesh.ops.delete(b,geom=[f for f in b.faces if not all(keep(v.co) for v in f.verts)],context='FACES');b.normal_update()
    for v in b.verts:v.co+=v.normal*off
    b.to_mesh(me);b.free();mod(o,'SMOOTH',iterations=6,factor=.5);mod(o,'SOLIDIFY',thickness=thick,offset=1);mod(o,'SUBSURF',levels=1,render_levels=1);return o
def face(M,z,x,y,mood,r=.118):
    if mood=='open':eyes(z,x,y,r,M=M);return
    for s in(-1,1):
        h=.10 if mood=='happy' else -.055
        def pt(t):
            q=(t-.5)*2;px=s*x+q*.135;return (px,y-.075+.10*(abs(px)-x)*(.8)+.02*abs(q),z+h*(1-q*q)-h*.35)
        tube('lid',[Vector(pt(i/13)) for i in range(14)],[.034*(math.sin(math.pi*(i+.8)/14.6))**.5 for i in range(14)],M['eye'],14)
def blush(M,x,y,z):
    for s in(-1,1):
        c=ell((s*x,y,z),(.17,.08,.12),(0,0,s*R(35)));bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);fur(c,M['rskin2'],M['bl'],1600,.055,kids=12,down=.1)
def dumb(M,A,c,axis=(1,0,0),k=1):
    c=Vector(c);a=Vector(axis).normalized();tube('bar',[c-a*.42*k,c,c+a*.42*k],[.045*k]*3,A['steel'])
    for s in(-1,1):
        for d,r in((.30,.21),(.40,.16)):tube('pl',[c+a*s*(d-.045)*k,c+a*s*(d-.035)*k,c+a*s*(d+.035)*k,c+a*s*(d+.045)*k],[r*.9*k,r*k,r*k,r*.9*k],A['iron'],36)
from species import SPECIES
SP=None
class Head:
    """Where a head is and how big: features are placed in the big body's units around its centre."""
    def __init__(s,c,k):s.c=Vector(c);s.k=k
    def __call__(s,x,y,z):return s.c+s.k*Vector((x,y,z))
def chick(M,A,stage,pose,mood):
    up=pose=='cheer';st2=stage==2
    parts=[ell((0,0,1.02),(.86,.78,.84)),ell((0,-.02,1.92),(.84,.78,.76)),ell((0,0,1.5),(.80,.74,.6))]
    for s in(-1,1):
        lift=up or (st2 and s==1)
        if lift:parts+=cap((s*.70,0,1.36),(s*1.16,-.16,1.78),.24,.18,7)+[ell((s*1.12,-.15,1.74),(.17,.24,.30),(0,s*R(38),0))]
        else:parts+=cap((s*.74,0,1.32),(s*1.10,-.10,.92),.24,.17,7)+[ell((s*1.0,-.06,.98),(.16,.26,.32),(0,s*R(-28),0))]
    H=Head((0,-.02,1.92),.91)
    if SP:parts+=SP.parts(H,ell,cap)+SP.tail((0,.62,.85),.8,ell,cap)
    b=fuse('body',parts,.04,14);ey=(1.97,.36)
    def bald(p):
        k=1
        for s in(-1,1):
            d=math.sqrt((p.x-s*ey[1])**2+(p.z-ey[0])**2) if p.y<0 else 9;k=min(k,max(0,(d-.10)/.20))
        if p.y<0:k=min(k,max(0,(math.sqrt((p.x)**2+(p.z-1.72)**2)-.13)/.22))
        if SP:k=min(k,SP.bald(H,p))
        if st2 and .28<p.z<.78 and p.y<.70:return 0
        if st2 and 2.27<p.z<2.40:return .12
        return .42+.58*k if k>.03 else 0
    if SP:SP.paint(b,H,lambda p:max(0,1-((p.x/.52)**2+((p.z-1.05)/.62)**2)) if p.y<0 else 0)
    if st2:
        garment(b,lambda p:.24<p.z<.84 and abs(p.x)<.95 and p.y<.74,.045,A['navy']);garment(b,lambda p:.76<p.z<.88 and abs(p.x)<.95 and p.y<.74,.075,A['white'],.02)
        band=lambda u,v:(lambda a:(.80*math.sin(a),-.745*math.cos(a)-.02,2.335+(v-.5)*.21-.05*math.cos(a)))(u*2*math.pi)
        grid('hb',band,96,8,A['redc'],wrap=True,thick=.05,bev=.015)
        for k,(ex,ez) in enumerate(((1.28,2.42),(1.22,2.10))):
            def tail(u,v,ex=ex,ez=ez):
                p=Vector((.76,.16,2.34)).lerp(Vector((ex,.30,ez)),v);return (p.x+.02*math.sin(v*6),p.y+.05*math.sin(v*7),p.z+(u-.5)*(.10+.12*v)+.06*math.sin(v*4))
            grid('tl',tail,8,20,A['redc'],thick=.03)
        k=ell((.79,.12,2.34),(.09,.11,.10));k.data.materials.append(A['redc']);bpy.ops.object.shade_smooth()
        dumb(M,A,(1.27,-.36,1.86),(1,-.15,.12),1.0)
        if up:dumb(M,A,(-1.27,-.36,1.86),(1,.15,-.12),1.0)
    fur(b,M['skin'],M['yel'],30000,.19 if not st2 else .17,bald)
    face(M,1.97,.36,-.685,mood)
    if SP:SP.face(H,M,globals())
    else:beak(1.74,-.67,.62,M);blush(M,.55,-.625,1.72)
    if st2:
        for s in(-1,1):
            br=fuse('brow',[ell(p,(.045,.04,.04)) for p in bez((s*.20,-.73,2.16),(s*.36,-.74,2.23),(s*.52,-.62,2.23),12)],.02,3);fur(br,M['bsk'],M['brh'],700,.045,kids=10,down=0)
    if SP:SP.feet(.38,-.12,.62,M,globals());return
    for dx,h,l in((-.10,.30,-.16),(0,.42,.02),(.11,.30,.18)):
        t=fuse('tuft',[ell(p,(.075*(1-.55*i/6),)*3) for i,p in enumerate(bez((dx*.5,0,2.60),(dx,0,2.62+h*.6),(dx+l,-.02,2.60+h),7))],.025,4);fur(t,M['skin'],M['yel'],1500,.10,kids=10,down=-.3)
    feet(.38,-.12,.62,M)
def hero(M,A,stage,pose,mood):
    """Stages 3 to 5: one body whose muscle grows, dressed for its stage."""
    m={3:0.,4:.62,5:1.}[stage];q=lambda a,b:a+(b-a)*m
    flex=pose=='cheer';P=[ell((0,0,3.95),(.92,.86,.88)),ell((0,.02,3.45),(.70,.62,.5)),ell((0,.05,2.75),(q(.88,1.18),q(.62,.72),.72)),ell((0,.02,1.95),(q(.76,.82),.60,.62)),ell((0,.02,1.55),(.80,.62,.42))]
    dx=q(-.30,0);k=q(.72,1);arms={}
    for s in(-1,1):
        up=flex and (stage==3 or s==1);arms[s]=up
        P+=[ell((s*.50,-.44+q(.07,0),2.86),(q(.44,.56),q(.28,.36),q(.34,.42)),(0,s*R(8),0)),ell((s*(.75+dx*.5),.05,3.20),(.62,.45,q(.26,.34)),(0,s*R(28),0))]
        P+=[ell((s*(1.42+dx),0,3.02),(.52*k,)*3)]
        if up:P+=[ell((s*(1.90+dx),-.05,3.10),(.52,.40*k,.40*k)),ell((s*(1.95+dx),-.07,3.32),(.36,.36*k,.34*k)),ell((s*(2.36+dx),-.12,3.62),(.37*k,.39*k,.56)),ell((s*(2.24+dx),-.18,4.22),(.34*k+.03,.36*k+.03,.34*k+.03))]
        else:P+=[ell((s*(1.72+dx),-.04,2.52),(.44*k,.46*k,.56),(0,s*R(-22),0)),ell((s*(1.86+dx),-.16,1.95),(.40*k,.42*k,.50),(0,s*R(-6),0)),ell((s*(1.86+dx),-.34,1.42),(.34*k+.03,.38*k+.03,.33*k+.03))]
        P+=[ell((s*.50,0,1.25),(q(.42,.50),q(.46,.54),.58)),ell((s*.60,.02,.72),(q(.32,.38),q(.36,.42),.48))]
        for i in range(2):P+=[ell((s*.23,-.56,2.24-.36*i),(.22,q(.10,.14),.17))]
    H=Head((0,0,3.95),1)
    if SP:P+=SP.parts(H,ell,cap)+SP.tail((0,.50,1.35),1.1,ell,cap)
    b=fuse('body',P,.045,7);ez=4.02
    top=lambda p:1.60<p.z<3.36 and p.y<.80 and abs(p.x)<.98-.30*max(0,p.z-2.5) and not(p.y<0 and p.z>3.02 and abs(p.x)<.46*min(1,(p.z-3.02)*2.4+.25))
    short=lambda p:.92<p.z<1.70 and abs(p.x)<1.15 and p.y<.62
    def bald(p):
        k=1
        if p.y<0:
            for s in(-1,1):k=min(k,max(0,(math.sqrt((p.x-s*.38)**2+(p.z-ez)**2)-.10)/.2))
            k=min(k,max(0,(math.sqrt(p.x**2+(p.z-3.76)**2)-.14)/.22))
        if SP:k=min(k,SP.bald(H,p))
        base=.50+.50*k if k>.03 else 0
        if p.z<3.2:base*=.62
        if 1.42<p.z<1.72 and abs(p.x)<1.0 and p.y<.62:return 0
        if stage==3 and (top(p) or short(p)):return 0
        if stage==4 and short(p):return 0
        return base
    if SP:SP.paint(b,H,lambda p:max(0,min(1,(1.0-abs(p.x)/.62)*2.2))*max(0,min(1,(3.35-p.z)*3)) if p.y<-.1 and p.z>1.3 else 0)
    if stage==3:
        garment(b,top,.05,A['black']);garment(b,short,.055,A['navy']);garment(b,lambda p:1.58<p.z<1.74 and abs(p.x)<1.1 and p.y<.62,.09,A['white'],.02)
        outline('m1',[(0,.16),(.13,0),(0,-.16),(-.13,0)],.07,A['redc'],.02,(0,-.78,2.86),(R(8),0,0))
    if stage==4:garment(b,short,.05,A['brown'])
    fur(b,M['skin'],M['yel'],46000,.17,bald)
    face(M,ez,.38,-.775,mood)
    if SP:SP.face(H,M,globals())
    else:beak(3.78,-.75,.66,M);blush(M,.58,-.70,3.76)
    for s in(-1,1):
        br=fuse('brow',[ell(p,(.05,.04,.045)) for p in bez((s*.17,-.83,4.13+(.07 if mood=='happy' else 0)),(s*.36,-.84,4.25+(.06 if mood=='happy' else 0)),(s*.56,-.68,4.29),12)],.02,3);fur(br,M['bsk'],M['brh'],900,.05,kids=10,down=0)
    st,tr,dk=A['steel'],A['trim'],A['dark']
    C=[];zc={3:4.72,4:4.78,5:4.86}[stage];kc={3:.62,4:.85,5:1}[stage]
    for y,h,l in((-.52,.40,-.05),(-.24,.66,.04),(.08,.80,.16),(.38,.66,.30),(.58,.40,.36)):
        y*=.55+.45*kc;z=zc+.10*math.cos(y*2);C+=[ell(p,(.10*(1-.4*i/9),.17*kc*(1-.72*i/9),.12)) for i,p in enumerate(bez((0,y,z),(0,y+l*.2,z+h*kc*.7),(0,y+l,z+h*kc),10))]
    C+=[ell((0,(-.5+.12*i)*(.6+.4*kc),zc+.02+.08*math.cos((-.5+.12*i)*2)),(.11,.14,.14)) for i in range(10)]
    if stage==5 or not SP:fur(fuse('comb',C,.03,3),M['rskin'],M['red'],7000,.07,kids=12,down=-.05)
    else:
        for o in C:bpy.data.objects.remove(o)
    if stage==5:
        def helm(u,v):
            a=(u-.5)*2*math.pi;b=abs(a);lo=4.42 if b<.9 else 4.42-.95*min(1,(b-.9)/.35)
            lo-=.16*max(0,1-b/.28);z=lo+(4.99-lo)*v;q=max(0,(z-3.95)/1.05);w=1.04*(1-min(1,q)**2.4)**.5;return (w*math.sin(a),-w*.95*math.cos(a),z)
        grid('helm',helm,140,40,st,wrap=True,thick=.05,bev=.012)
        def rim(u,v):
            a=(u-.5)*2*.98;x,y,_=helm(u=.5+a/(2*math.pi),v=.02);b=abs(a);return (x*1.05,y*1.05,4.45-.16*max(0,1-b/.28)+(v-.5)*.13)
        grid('rim',rim,90,5,tr,thick=.05,bev=.015);outline('gem',[(0,.17),(.12,0),(0,-.17),(-.12,0)],.14,A['ruby'],.04,(0,-1.08,4.44))
    else:
        # headband carried on from the second stage
        band=lambda u,v:(lambda a:(.925*math.sin(a),-.875*math.cos(a),4.40+(v-.5)*.20-.05*math.cos(a)))(u*2*math.pi)
        grid('hb',band,96,8,A['redc'] if stage==3 else A['leather'],wrap=True,thick=.05,bev=.015)
        if stage==4:outline('gem',[(0,.13),(.10,0),(0,-.13),(-.10,0)],.12,A['ruby'],.03,(0,-.95,4.35))
    for s in(-1,1):
        up=arms[s]
        if stage==5 or (stage==4 and s==1):
            sc=1 if stage==5 else .92;ox=dx if stage==4 else 0
            for i,(rr,zz,xx) in enumerate([(.60,2.94,1.50),(.68,3.10,1.46),(.74,3.26,1.38)]):
                if stage==4 and i==0:continue
                if up and i==0:continue
                def pa(u,v,rr=rr*sc,zz=zz+(.10 if up else 0),xx=xx+ox,s=s):
                    a=(u-.5)*2*2.05;ph=v*math.pi*.5;r=rr*math.cos(ph)**.72;return (s*(xx+r*math.cos(a)*1.06),r*math.sin(a)*1.0,zz+rr*.80*math.sin(ph)-(.12-(.22 if up else 0))*math.cos(a))
                grid('pau',pa,64,20,[dk,st,st][i],thick=.05,bev=.012);grid('pt',lambda u,v,p=pa:tuple(Vector(p(u,.08*v))+Vector((s*.05*math.cos((u-.5)*4.1),.05*math.sin((u-.5)*4.1),0))),64,4,tr,thick=.03,bev=.008)
            if stage==5:
                z=.12 if up else 0;spike((s*1.48,-.05,3.80+z),(s*1.55,-.08,4.12+z),(s*(1.88 if not up else 1.62),-.05+(.25 if up else 0),4.42+z),.15,tr)
                if not up:spike((s*1.92,-.05,3.58),(s*2.2,-.08,3.76),(s*2.42,-.05,4.02),.12,tr)
        elif stage==4:
            def pl(u,v,s=s):
                a=(u-.5)*2*2.0;ph=v*math.pi*.5;r=.60*math.cos(ph)**.72;return (s*(1.38+dx+r*math.cos(a)*1.06),r*math.sin(a),3.12+.50*math.sin(ph)-.12*math.cos(a))
            grid('pl',pl,50,16,A['leather'],thick=.06,bev=.02)
        if stage==3:
            g=(lambda z,r:(s*(2.335+dx),-.14,z,r,r*1.05)) if up else (lambda z,r:(s*(1.865+dx),-.27,z,r,r*1.05))
            loft('wb',[g(3.78 if up else 1.62,.325),g(3.88 if up else 1.72,.345),g(3.98 if up else 1.82,.34)],A['redc'],64,.05,.02)
        else:
            w=k if stage==4 else 1;w=.5+.5*w
            if up:g=lambda z,r:(s*(2.36+dx),-.14,z,r*w,r*1.05*w);a0,a1,a2=3.42,3.66,3.92
            else:g=lambda z,r:(s*(1.865+dx),-.16-.30*max(0,(1.95-z)),z,r*w,r*1.05*w);a0,a1,a2=1.62,1.85,2.12
            loft('brace',[g(a0,.44),g(a1,.465),g(a2,.475)],st if stage==5 else A['leather'],72,.05,.014);loft('bt',[g(a2-.04,.50),g(a2+.05,.505)],tr,72,.04,.01);loft('bt2',[g(a0-.04,.46),g(a0+.04,.465)],tr,72,.04,.01)
            if stage==5:
                loft('greave',[(s*.61,.02,.40,.44,.48),(s*.60,.02,.66,.47,.51),(s*.585,.01,.96,.47,.52)],st,72,.05,.014);loft('gt',[(s*.585,.01,.92,.50,.55),(s*.58,.01,1.02,.50,.55)],tr,72,.04,.01)
            else:loft('greave',[(s*.61,.02,.42,.41,.45),(s*.60,.02,.66,.43,.47),(s*.585,.01,.84,.43,.47)],st,72,.05,.014)
    if stage>=4:
        yk=q(.10,0)*.9
        def strap(u,v):
            t=u;x=-1.02+2.0*t;z=3.28-1.50*t+(v-.5)*.20;y=-(.80+.10*math.sin(math.pi*t)-.42*abs(2*t-1)**3.2)+yk*.6;return (x*q(.90,1)+(v-.5)*.12,y-.10,z)
        grid('strap',strap,60,6,A['leather'],thick=.05,bev=.015)
        outline('bk',[(.17*math.cos(i*math.pi/4+.39),.17*math.sin(i*math.pi/4+.39)) for i in range(8)],.10,tr,.03,(0,-1.02+yk*.6,2.53));outline('bk2',[(0,.10),(.08,0),(0,-.10),(-.08,0)],.14,A['ruby'],.03,(0,-1.05+yk*.6,2.53))
        loft('belt',[(0,.02,1.40,.99,.80),(0,.02,1.60,.95,.77),(0,.02,1.74,.93,.75)],A['leather'],96,.06,.02);outline('buckle',[(-.24,.17),(.24,.17),(.28,0),(.24,-.17),(-.24,-.17),(-.28,0)],.12,tr,.03,(0,-.85,1.57));outline('bg',[(0,.12),(.10,0),(0,-.12),(-.10,0)],.16,A['ruby'],.03,(0,-.88,1.57))
        for a in((-.75,.75,-1.5,1.5) if stage==5 else (-.7,.7)):
            def tas(u,v,a=a):
                b=a+(u-.5)*2*.32*(1-.2*v*v);r=1+.12*v;return (1.03*r*math.sin(b),-.86*r*math.cos(b),1.42-.62*v+.18*abs(u-.5)*2*v*v)
            grid('tas',tas,24,16,st if stage==5 else A['leather'],thick=.045,bev=.012)
        x,y=-1.88-dx,-.80
        if stage==5:
            def cape(u,v):
                a=(u-.5)*2;w=1.15+.75*v**.8;t=.5+.5*math.sin(u*47)*math.sin(u*19+1);return (w*a,.62+.45*v*(1-.4*abs(a))+.11*math.sin(u*26+v*1.5)*(.2+v)-.35*abs(a)**3*(1-v*.6),3.42-3.15*v*(1-.10*t*v**3)-.2*abs(a)*(1-v))
            grid('cape',cape,160,60,A['cloth'],thick=.03)
            outline('blade',[(-.23,1.02),(.23,1.02),(.24,.4),(.20,.33),(.24,.26),(.23,-.2),(0,-.52),(-.23,-.2)],.10,A['blade'],.045,(x,y,.55))
        else:outline('blade',[(-.15,1.02),(.15,1.02),(.15,-.05),(0,-.36),(-.15,-.05)],.09,A['blade'],.04,(x,y,.55))
        w=1 if stage==5 else .72
        outline('guard',[(-.46*w,1.22),(0,1.17),(.46*w,1.22),(.38*w,1.0),(0,.90),(-.38*w,1.0)],.2,tr if stage==5 else st,.04,(x,y,.55));tube('grip',[Vector((x,y,1.65)),Vector((x,y,1.9)),Vector((x,y,2.12))],[.07,.075,.07],A['leather']);outline('pom',[(0,.15),(.11,0),(0,-.15),(-.11,0)],.16,A['ruby'] if stage==5 else st,.04,(x,y,2.22))
        hand=fuse('hand',[ell((x+.02,y+.10,1.62),(.24,.26,.22))]+[ell((x-.02,y-.10,1.50+.10*i),(.17,.10,.075)) for i in range(4)],.03,4);(SP and SP.paint(hand,H,lambda p:0));fur(hand,M['skin'],M['yel'],3000,.07,kids=12)
    SP.feet(.62,-.18,.92,M,globals()) if SP else feet(.62,-.18,.92,M)
def build(stage,pose,mood,q,box=None,who='pollito'):
    global SP;SP=SPECIES.get(who)
    if SP:SP.stage=stage
    s=reset();s.cycles.max_bounces=9;M=pal();M['bl']=blushfur(M);M['rskin2']=matte('rs2',(.75,.22,.10),1);M['bsk']=matte('bsk',(.05,.02,.005),1);M['brh']=hairmat('brh',(.16,.06,.015))
    if SP:SP.materials(M,globals())
    A=dict(steel=metal('steel',base=(.62,.64,.68),dark=(.06,.06,.07),wear=.40,rough=.28,bump=.2),dark=metal('dark',base=(.20,.21,.24),dark=(.03,.03,.035),wear=.42,rough=.32,bump=.2),trim=metal('trim',base=(.80,.52,.18),dark=(.15,.07,.02),wear=.36,rough=.26,edge=(1,.8,.45)),blade=metal('blade',base=(.75,.77,.8),dark=(.1,.1,.12),wear=.36,rough=.2,bump=.15),
      iron=matte('iron',(.03,.032,.036),.45),cloth=felt('cl',(.36,.008,.012)),redc=felt('rc',(.55,.012,.015)),navy=felt('nv',(.02,.055,.20)),black=felt('bk',(.018,.019,.024)),white=felt('wh',(.8,.8,.78)),brown=felt('bw',(.10,.045,.02)),leather=matte('le',(.13,.05,.02),.55,0,.35,nscale=14),ruby=matte('ru',(.55,.004,.012),.08))
    (chick if stage<3 else hero)(M,A,*( [stage,pose,mood]));spin(R(-14))
    if box:s.render.use_border=True;s.render.use_crop_to_border=False;s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=box
    if stage<3:stagep(1.50,1,10.6,q,f'{who}{stage}-{pose}-{mood}')
    else:stagep(2.92,1.85,{3:17.4,4:17.8,5:18.4}[stage],q,f'{who}{stage}-{pose}-{mood}')
if __name__=='__main__':
    q=sys.argv[1];stage=int(sys.argv[2]);pose,mood=sys.argv[3:5];box=None
    if mood=='shut':box=(.22,.80,.45,.80)
    build(stage,pose,mood,q,box,sys.argv[5] if len(sys.argv)>5 else 'pollito')
