from lib import *
import sys
from helm import surf,lerp
random.seed(5)
R=math.radians
def loft(name,sec,mat,n=64,thick=0,bev=0,fn=None,sub=1,cap=False):
    """Tube through sections (x,y,z,rx,ry[,power]); fn may push a point out along its angle."""
    v=[];f=[];m=len(sec);S=[]
    for j in range((m-1)*8+1):
        t=j/8;i=min(m-2,int(t));u=t-i
        def cr(k):
            g=lambda q:sec[max(0,min(m-1,q))][k];a,b,c,d=g(i-1),g(i),g(i+1),g(i+2);return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))
        S.append([cr(k) for k in range(5)])
    for j,(x,y,z,rx,ry) in enumerate(S):
        for i in range(n):
            a=2*math.pi*i/n;k=1+(fn(a,j/(len(S)-1)) if fn else 0);v.append((x+rx*k*math.sin(a),y-ry*k*math.cos(a),z))
    for j in range(len(S)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n;f.append((a,b,b+n,a+n))
    if cap:f+= [tuple(range(n))[::-1],tuple(range((len(S)-1)*n,len(S)*n))]
    o=mesh(name,v,f,mat)
    if thick:mod(o,'SOLIDIFY',thickness=thick,offset=1)
    if bev:mod(o,'BEVEL',width=bev,segments=2,limit_method='ANGLE')
    return o
def tube(name,path,rad,mat,n=20,flat=1):
    """Tapering tube along a path of points."""
    P=[Vector(p) for p in path];v=[];f=[]
    N=len(P)
    for j,p in enumerate(P):
        d=(P[min(N-1,j+1)]-P[max(0,j-1)]).normalized();s=d.cross(Vector((0,0,1)) if abs(d.z)<.95 else Vector((0,1,0))).normalized();w=s.cross(d)
        for i in range(n):
            a=2*math.pi*i/n;q=p+s*math.cos(a)*rad[j]*flat+w*math.sin(a)*rad[j];v.append(tuple(q))
    for j in range(N-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n;f.append((a,b,b+n,a+n))
    f+=[tuple(range(n))[::-1],tuple(range((N-1)*n,N*n))]
    return mesh(name,v,f,mat)
def bez(a,b,c,n=14):return [Vector(a)*(1-t)**2+Vector(b)*2*t*(1-t)+Vector(c)*t*t for t in [i/(n-1) for i in range(n)]]
def spike(a,b,c,r,mat):p=bez(a,b,c);return tube('spike',p,[r*(1-i/13)**.8+.003 for i in range(14)],mat)
def outline(name,pts,th,mat,bev=.03,loc=(0,0,0),rot=(0,0,0),sub=0):
    """Extruded silhouette in the xz plane."""
    n=len(pts);v=[(x,-th/2,z) for x,z in pts]+[(x,th/2,z) for x,z in pts]
    f=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    o=mesh(name,v,f,mat,False);o.location=loc;o.rotation_euler=rot
    mod(o,'BEVEL',width=bev,segments=4,limit_method='ANGLE',angle_limit=.5)
    if sub:mod(o,'SUBSURF',levels=sub,render_levels=sub)
    return o
def feather_mesh(mat,name='fea'):
    def fn(u,v):
        w=.5*math.sin(math.pi*min(1,v*.93+.05))**.7*(1-v*.35);x=(u-.5)*2*w;return (x*.42,-.16*(1-(2*u-1)**2)-.10*v*v*0+.10*v,-v)
    o=grid(name,fn,7,10,mat,thick=.012);o.hide_render=True;return o
def plume(src,points,mats=None):
    for (p,n,down,s) in points:
        o=bpy.data.objects.new('f',src.data);bpy.context.collection.objects.link(o);
        for m in src.modifiers:mod(o,'SOLIDIFY',thickness=.012)
        n=Vector(n).normalized();d=Vector(down);d=(d-n*d.dot(n)).normalized();y=-n;z=-d;x=y.cross(z)
        from mathutils import Matrix
        M=Matrix((x,y,z)).transposed().to_4x4();M=M@Euler((random.uniform(-.28,-.02),random.uniform(-.16,.16),random.uniform(-.2,.2))).to_matrix().to_4x4();o.matrix_world=Matrix.Translation(p)@M@Matrix.Scale(s*random.uniform(.8,1.2),4)
def coat(src,sec,rows,per,s,skip=lambda a,t:False,flow=(0,0,-1)):
    """Feathers over a lofted body, top rows overlapping the lower ones."""
    out=[]
    for j in range(rows):
        t=(j+.5)/rows*(len(sec)-1);i=min(len(sec)-2,int(t));u=t-i;x,y,z,rx,ry=[sec[i][k]*(1-u)+sec[i+1][k]*u for k in range(5)];n=max(6,int(per*max(rx,ry)))
        dr=(sec[i+1][3]-sec[i][3])/((sec[i+1][2]-sec[i][2]) or 1e-3)
        for q in range(n):
            a=2*math.pi*(q+.5*(j%2)+random.uniform(-.2,.2))/n
            if skip(a,t):continue
            out.append(((x+rx*math.sin(a),y-ry*math.cos(a),z),(math.sin(a)*ry,-math.cos(a)*rx,-dr*rx*.8),flow,s))
    plume(src,out)
def mats():
    return dict(hackle=matte('hackle',(.10,.034,.008),.42,0,.6,nscale=5),down=matte('down',(.33,.17,.028),.7,.0,.4,nscale=4),down2=matte('down2',(.25,.12,.022),.7,.3,.4,nscale=4),steel=metal('steel',base=(.30,.32,.37),wear=.45,rough=.32,bump=.5,scale=.8),dark=metal('dark',base=(.085,.09,.108),dark=(.006,.006,.008),wear=.43,rough=.36,edge=(.42,.43,.46),scale=.8),
    trim=metal('trim',base=(.42,.30,.15),dark=(.03,.015,.008),wear=.42,rough=.32,edge=(.8,.62,.35),scale=1.4),blade=metal('blade',base=(.5,.52,.57),wear=.4,rough=.24,bump=.25,scale=.6,stretch=(2,1,.2)),
    cloth=matte('cloth',(.085,.004,.006),.95,0,.5,nscale=9),red=matte('comb',(.30,.006,.008),.42,0,.35,nscale=6),leather=matte('leather',(.035,.02,.013),.6,0,.5),skin=matte('scale',(.20,.115,.035),.5,0,.5,nscale=26),
    gold=matte('gold',(.34,.18,.03),.68,0,.45,nscale=5),black=matte('black',(.006,.006,.008),.7),beak=matte('beak',(.20,.06,.010),.33,0,.35,nscale=7),claw=matte('claw',(.02,.018,.016),.28),eye=glow('eye',(1,.02,.004),1.5))
def talon(x,y,rot,M,s=1,z0=0):
    c,sn=math.cos(rot),math.sin(rot)
    def T(p):return (x+s*(p[0]*c-p[1]*sn),y+s*(p[0]*sn+p[1]*c),z0+s*p[2])
    for a,L in((-.5,.62),(0,.78),(.5,.62),(math.pi,.4)):
        d=(math.sin(a),-math.cos(a));P=bez((0,0,.30),(d[0]*L*.55,d[1]*L*.55,.34),(d[0]*L,d[1]*L,.09));P=[Vector(T(p)) for p in P]
        tube('toe',P,[s*(.13-.045*i/13+.014*math.sin(i*1.9)) for i in range(14)],M['skin'])
        e=(d[0]*L,d[1]*L,.10);q=bez(e,(d[0]*(L+.17),d[1]*(L+.17),.19),(d[0]*(L+.27),d[1]*(L+.27),.0));tube('claw',[Vector(T(p)) for p in q],[s*(.08*(1-i/13)**.7+.004) for i in range(14)],M['claw'])
def head(M,o=(0,0,6.75),s=1,helm=True,rot=0):
    """Bird head looking down -y, then turned by rot. Built at the origin under a pivot."""
    before=set(bpy.data.objects)
    fe=feather_mesh(M['gold'])
    sk=[(0,.05,.62,.12,.14),(0,.04,.5,.34,.36),(0,.0,.2,.44,.5),(0,.02,-.1,.42,.48),(0,.08,-.4,.40,.44),(0,.12,-.75,.5,.52),(0,.12,-1.05,.74,.62)]
    loft('skull',sk,M['gold'],48)
    coat(fe,sk[1:],15,40,.34,skip=lambda a,t:(t<2.3 and abs((a+math.pi)%(2*math.pi)-math.pi)<.62) or (helm and t<1.0))
    # beak: hooked upper, shorter lower
    up=bez((0,-.34,.17),(0,-.84,.20),(0,-.90,-.16),16);tube('beak',up,[.18*(1-(i/15)**1.7)+.006 for i in range(16)],M['beak'],28,.86)
    lo=bez((0,-.32,-.05),(0,-.58,-.05),(0,-.74,-.10),12);tube('beak2',lo,[.12*(1-(i/11)**1.6)+.006 for i in range(12)],M['beak'],24,.95)
    for sx in(-1,1):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.075,location=(sx*.315,-.405,.20));e=bpy.context.object;e.data.materials.append(M['eye']);bpy.ops.object.shade_smooth()
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.135,location=(sx*.27,-.315,.20));e=bpy.context.object;e.data.materials.append(M['black']);bpy.ops.object.shade_smooth()
        # scowling brow
        tube('brow',bez((sx*.09,-.52,.23),(sx*.32,-.53,.34),(sx*.46,-.24,.40)),[.02+.062*math.sin(math.pi*(i+1.5)/16) for i in range(14)],M['dark'] if helm else M['gold'],16,.8)
        # wattle
        tube('wat',bez((sx*.09,-.42,-.12),(sx*.15,-.56,-.38),(sx*.10,-.50,-.62)),[.03+.085*(i/13)**.8*(1 if i<12 else .55) for i in range(14)],M['red'],16,.6)
    if not helm:
        for sx in(-1,1):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.036,location=(sx*.335,-.455,.20));e=bpy.context.object;e.data.materials.append(M['black']);bpy.ops.object.shade_smooth()
    if helm:
        for k,(y,h,l) in enumerate([(-.30,.42,-.05),(-.12,.66,.05),(.10,.78,.18),(.32,.70,.34),(.50,.48,.46)]):
            z=.52+.12*math.cos(y*2);p=bez((0,y,z),(0,y+l*.2,z+h*.7),(0,y+l,z+h));tube('comb',p,[.19*(1-(i/13)**1.5)+.012 for i in range(14)],M['red'],20,.42)
        def cap(u,v):
            a=(u-.5)*2*math.pi;f=max(0,1-abs(a)/1.1);lo=.30+.05*f if abs(a)<1.1 else .30-.55*min(1,(abs(a)-1.1)/.5);z=lo+(.80-lo)*v;q=min(1,max(0,(z+.3)/1.1));w=.53*(1-max(0,(z-.25)/.56)**2.2)**.5 if z>.25 else .53;return (w*math.sin(a),-(w*1.12)*math.cos(a)+.03,z)
        grid('cap',cap,96,30,M['steel'],wrap=True,thick=.04,bev=.01)
        def rim(u,v):
            a=(u-.5)*2*1.15;x,y,z=.56*math.sin(a),-.63*math.cos(a)+.03,.36+(v-.5)*.12-.05*math.cos(a);return (x,y,z)
        grid('rim',rim,50,5,M['trim'],thick=.03,bev=.01)
        spike((0,-.60,.36),(0,-.72,.30),(0,-.78,.12),.06,M['trim'])
    else:
        for y,h,l in((-.12,.34,-.02),(.04,.48,.08),(.2,.36,.2)):
            p=bez((0,y,.52),(0,y,.52+h*.7),(0,y+l,.52+h));tube('comb',p,[.10*(1-(i/13)**1.4)+.01 for i in range(14)],M['red'],16,.5)
    piv=bpy.data.objects.new('hp',None);bpy.context.collection.objects.link(piv)
    bpy.context.view_layer.update()
    for q in set(bpy.data.objects)-before-{piv}:q.parent=piv
    piv.location=o;piv.scale=(s,)*3;piv.rotation_euler=(0,0,rot);return piv
def helmhead(M,o,s,rot):
    before=set(bpy.data.objects);st,dk,tr=M['steel'],M['dark'],M['trim'];fe=feather_mesh(M['hackle'])
    sk=[(0,.05,-.1,.38,.42),(0,.10,-.42,.46,.48),(0,.12,-.72,.66,.6),(0,.12,-.95,.92,.72)]
    loft('nk',sk,M['black'],48);coat(fe,sk,11,46,.36)
    def cw(z):
        k=max(0,(z-.12)/.74);return .56*(1-min(1,k)**2.3)**.5 if z>.12 else .56-.10*((.12-z)/.6)**2
    def shell(a,z,off=0):
        w=cw(z)+off;return (w*math.sin(a),-w*(1.18+.10*max(0,math.cos(a)))*math.cos(a)+.03,z)
    def cap(u,v):
        a=(u-.5)*2*math.pi;b=abs(a);lo=-.10-.42*min(1,max(0,(b-.35)/.6))+.16*max(0,(b-2)/1.14);return shell(a,lo+(.855-lo)*v)
    grid('cap',cap,120,50,st,wrap=True,thick=.045,bev=.01)
    # beak visor: hooked, with a keel
    pb=bez((0,-.30,.14),(0,-1.12,.26),(0,-1.20,-.30),26)
    v=[];f=[];N=28
    for j,p in enumerate(pb):
        t=j/25;w=.33*(1-t**1.5)**.85+.008;hh=.27*(1-t**1.6)+.008;d=(pb[min(25,j+1)]-pb[max(0,j-1)]).normalized();up=Vector((1,0,0)).cross(d);up=-up if up.z<0 or (up.z<.2 and up.y>0) else up
        for i in range(N):
            a=2*math.pi*i/N;q=p+Vector((1,0,0))*w*math.copysign(abs(math.sin(a))**1.15,math.sin(a))+up*hh*(math.cos(a)+.22*max(0,math.cos(a))**14);v.append(tuple(q))
    for j in range(25):
        for i in range(N):a=j*N+i;b=j*N+(i+1)%N;f.append((a,b,b+N,a+N))
    f.append(tuple(range(25*N,26*N)));mesh('bv',v,f,dk)
    tube('jaw',bez((0,-.30,-.20),(0,-.76,-.20),(0,-.98,-.30),14),[.23*(1-(i/13)**1.7)+.01 for i in range(14)],st,28,1.05)
    for i in range(3):
        for sx in(-1,1):
            tube('br',bez((sx*(.30-.03*i),-.60-.12*i,.12),(sx*(.36-.04*i),-.62-.12*i,.04),(sx*(.29-.03*i),-.66-.12*i,-.05)),[.004+.018*math.sin(math.pi*(k+.5)/14) for k in range(14)],M['black'],10)
    for sx in(-1,1):
        # burning eye behind a slanted slit, under a heavy brow
        def ey(u,v,sx=sx):
            a=.36+.66*u;c=.235+.17*u;h=.095*math.sin(math.pi*min(1,u*.85+.13))**.6;return shell(sx*a,c+(v-.62)*2*h,.052)
        def so(u,v,sx=sx):
            a=.28+.84*u;c=.225+.18*u;h=.125*math.sin(math.pi*(u*.9+.05))**.5;return shell(sx*a,c+(v-.55)*2*h,.047)
        grid('sock',so,30,8,M['black'],thick=.004);grid('eye',ey,30,8,M['eye'],thick=.006)
        def bw(u):return Vector(shell(sx*(.12+1.10*u),.27+.25*u,.075))
        tube('brow',[bw(i/15) for i in range(16)],[.025+.06*math.sin(math.pi*(i+1.2)/17.5) for i in range(16)],tr,16,.8)
        tube('chk',[Vector(shell(sx*(.55+1.0*(i/15)),-.12-.36*min(1,(.20+1.0*i/15)/.6),.05)) for i in range(16)],[.032]*16,tr,12)
        for k in range(3):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.03,location=shell(sx*(1.25+.0*k),.12-.17*k,.055));e=bpy.context.object;e.data.materials.append(tr);bpy.ops.object.shade_smooth()
    # comb: tall blades along the crown, leaning back
    for y,h,l,rr in((-.42,.42,.02,.15),(-.22,.74,.12,.19),(.04,1.0,.30,.22),(.30,.92,.56,.21),(.48,.62,.74,.17),(.56,.30,.72,.14)):
        z=.62+.20*math.cos(y*2.4)-.05;p=bez((0,y,z),(0,y+l*.05,z+h*.75),(0,y+l,z+h));tube('comb',p,[rr*(1-(i/13)**1.35)+.008 for i in range(14)],M['red'],20,.34)
    tube('cr',[Vector(shell(0 if t<.5 else math.pi,.30+.555*math.sin(math.pi*t),.02)) for t in [i/39 for i in range(40)]],[.05]*40,tr,12)
    piv=bpy.data.objects.new('hp',None);bpy.context.collection.objects.link(piv);bpy.context.view_layer.update()
    for q in set(bpy.data.objects)-before-{piv}:q.parent=piv
    piv.location=o;piv.scale=(s,)*3;piv.rotation_euler=(R(9),0,rot);return piv
def chick(M):
    fe=feather_mesh(M['down']);sec=[(0,.02,2.15,.42,.40),(0,.03,1.8,.66,.62),(0,.06,1.35,.80,.78),(0,.08,.95,.70,.70),(0,.08,.62,.34,.36)]
    loft('b',sec,M['down'],48,cap=True);coat(fe,sec,16,42,.26)
    for sx in(-1,1):
        tube('leg',bez((sx*.30,.05,.8),(sx*.31,.0,.5),(sx*.33,0,.12)),[.075]*14,M['skin']);talon(sx*.33,0,sx*R(14),M,.62)
        ws=[(sx*.74,.02,1.98,.10,.20),(sx*.86,.05,1.7,.13,.36),(sx*.92,.12,1.35,.11,.32),(sx*.90,.2,1.05,.05,.14)]
        loft('wing',ws,M['down2'],32,cap=True);coat(feather_mesh(M['down2'],'w'),ws,9,44,.30,flow=(0,.25,-1))
    head(M,(0,-.06,2.52),.92,False,R(30))
    # torn scarf
    loft('sc',[(0,0,2.0,.62,.60),(0,-.01,2.12,.60,.58),(0,-.01,2.26,.52,.50)],M['cloth'],96,.07,.02,lambda a,t:.06*math.sin(a*7+t*5)+.03*math.sin(a*17))
    def tail(u,v):
        w=.34*(1+.3*v);t=.5+.5*math.sin(u*23);return (.48+(u-.5)*w+.55*v+.05*math.sin(v*7),.42+.22*v+.05*math.sin(u*9+v*5),2.12-1.15*v*(1-.22*t*v))
    grid('tail',tail,40,40,M['cloth'],thick=.03)
    # a chipped blade too big for it, slung on its back
    p=bpy.data.objects.new('sw',None);bpy.context.collection.objects.link(p);n0=set(bpy.data.objects)
    outline('bl',[(-.13,0),(.13,0),(.14,-.7),(.11,-.76),(.14,-.84),(.13,-1.5),(0,-1.85),(-.13,-1.55)],.07,M['blade'],.02);outline('gd',[(-.34,.07),(.34,.07),(.28,-.06),(-.28,-.06)],.13,M['steel'],.02);tube('gp',[Vector((0,0,.05)),Vector((0,0,.4)),Vector((0,0,.7))],[.05,.055,.05],M['leather'])
    for q in set(bpy.data.objects)-n0:q.parent=p
    p.location=(-.62,.78,2.35);p.rotation_euler=(0,R(-38),0)
def warrior(M):
    st,dk,tr=M['steel'],M['dark'],M['trim']
    # under layer
    loft('body',[(0,0,3.2,.62,.45),(0,0,3.8,.58,.42),(0,0,4.6,.78,.52),(0,0,5.4,.95,.55),(0,0,5.95,.45,.4)],M['black'])
    # cuirass with keel and pecs
    def pec(a,t):
        a=(a+math.pi)%(2*math.pi)-math.pi;k=.05*max(0,1-abs(a)/.12)
        return k+.10*math.exp(-((abs(a)-.55)/.35)**2)*math.exp(-((t-.55)/.2)**2)
    loft('cuirass',[(0,0,4.28,.72,.50),(0,0,4.7,.98,.66),(0,0,5.2,1.30,.82),(0,0,5.6,1.26,.74),(0,0,5.9,.66,.5)],st,128,.05,.012,pec)
    loft('belly',[(0,0,4.20,.75,.53),(0,0,4.36,.79,.565)],tr,128,.05,.012,pec)
    for i in range(4):loft('lame',[(0,0,3.42+.21*i,.80-.045*i,.57-.03*i),(0,0,3.60+.21*i,.715-.02*i,.51-.012*i),(0,0,3.74+.21*i,.68-.01*i,.48)],dk if i%2 else st,96,.035,.01,lambda a,t:.04*max(0,1-abs((a+math.pi)%(2*math.pi)-math.pi)/.15))
    loft('belt',[(0,0,3.32,.84,.62),(0,0,3.52,.80,.59)],tr,96,.05,.015)
    outline('gem',[(0,.24),(.17,0),(0,-.24),(-.17,0)],.16,M['red'],.05,(0,-.68,3.42))
    # emblem on the chest
    for sx in(-1,1):outline('sig',[(.06*sx,.0),(.40*sx,.22),(.34*sx,.06),(.06*sx,-.16)],.05,M['red'],.012,(0,-.93,5.0),(R(-7),0,0))
    # tassets
    for a,L,w in((-.62,1.0,.34),(.62,1.0,.34),(-1.45,.95,.40),(1.45,.95,.40)):
        def tas(u,v,a=a,L=L,w=w):
            b=a+(u-.5)*2*w*(1-.25*v**2);r=1+.22*v;z=3.36-L*v+(.26*abs(u-.5)*2*v**2);return (.86*r*math.sin(b),-(.66*r)*math.cos(b)-.03*(1-abs(u-.5)*2),z)
        grid('tas',tas,24,20,st,thick=.05,bev=.012)
        grid('tast',lambda u,v,t=tas:tuple(Vector(t(u,.86+.14*v))+Vector((math.sin(a)*.045,-math.cos(a)*.045,0))),24,5,tr,thick=.035,bev=.01)
    def rag(x0,w,z0,L,y0,seed,back=False):
        def fn(u,v):
            x=x0+(u-.5)*w*(1+.35*v);t=.5+.5*math.sin(u*31+seed)*math.sin(u*13+seed*2);z=z0-L*v*(1-.22*t*v);return (x,y0+.07*math.sin(u*9+seed+v*2)*(.3+v)-.12*v,z)
        return grid('rag',fn,60,40,M['cloth'],thick=.02)
    rag(0,.52,3.36,1.95,-.66,1)
    # cape
    def cape(u,v):
        a=(u-.5)*2;w=1.15+1.0*v**.8;t=.5+.5*math.sin(u*47)*math.sin(u*19+1);z=5.85-5.35*v*(1-.16*t*v**3)-.25*abs(a)*(1-v);return (w*a,.55+.55*v*(1-.5*abs(a))+.16*math.sin(u*26+v*1.5)*(.2+v)-.45*abs(a)**3*(1-v*.6),z)
    grid('cape',cape,160,80,M['cloth'],thick=.025)
    for sx in(-1,1):
        X=lambda *p:(sx*(p[0]*1.0+(.16 if p[2]>3.7 or p[0]>1.2 else .16*max(0,(3.3-p[2])/3.3))),)+tuple(p[1:])
        # legs
        hx=.42;kx=.60;fx=.72
        loft('thigh',[X(hx,0,3.3,.36,.40),X(.5,-.02,2.8,.37,.40),X(kx,-.05,2.15,.26,.29)],M['black'])
        loft('cuisse',[X(.45,-.02,3.05,.40,.43),X(.52,-.04,2.7,.40,.43),X(.585,-.06,2.28,.31,.34)],dk,64,.045,.012)
        loft('greave',[X(.69,.02,.62,.23,.25),X(.67,.03,1.0,.26,.29),X(.63,.05,1.5,.345,.38),X(.60,0,1.95,.30,.34)],st,64,.05,.012,lambda a,t:.09*max(0,1-abs((a+math.pi)%(2*math.pi)-math.pi)/.3))
        loft('cuff',[X(.69,.02,.52,.29,.31),X(.69,.02,.68,.265,.285)],tr,64,.04,.012)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1,location=X(.60,-.14,2.08));k=bpy.context.object;k.scale=(.33,.31,.31);k.data.materials.append(st);bpy.ops.object.shade_smooth()
        spike(X(.60,-.38,2.08),X(.60,-.62,2.12),X(.61,-.74,2.42),.13,tr)
        talon(sx*(fx+.16),-.02,sx*R(16),M,1.12)
        loft('shank',[X(.70,.0,.2,.17,.17),X(.69,.02,.7,.18,.2)],M['skin'])
        # arms, hanging a little out
        sh=(1.42,.02,5.45);el=(1.78,.06,4.3);wr=(1.92,-.32,3.28)
        loft('uarm',[X(1.5,.04,5.5,.33,.35),X(1.62,.04,4.95,.36,.38),X(1.76,.06,4.35,.26,.28)],M['black'])
        loft('rere',[X(1.60,.04,4.98,.39,.41),X(1.70,.05,4.55,.34,.36)],dk,64,.045,.012)
        loft('vamb',[X(1.93,-.30,3.32,.23,.25),X(1.90,-.20,3.6,.29,.31),X(1.85,-.06,4.0,.38,.40),X(1.82,.02,4.26,.43,.45)],st,64,.05,.012,lambda a,t:.05*max(0,1-abs((a+math.pi)%(2*math.pi)-math.pi)/.25))
        loft('vcuff',[X(1.82,.02,4.2,.47,.49),X(1.81,.03,4.32,.485,.505)],tr,64,.035,.012)
        spike(X(2.05,.12,4.32),X(2.42,.25,4.35),X(2.52,.30,4.80),.15,tr)
        # fist
        bpy.ops.mesh.primitive_cube_add(size=1,location=X(1.94,-.38,3.04));k=bpy.context.object;k.scale=(.42,.48,.42);k.data.materials.append(dk);mod(k,'BEVEL',width=.12,segments=4)
        for i in range(4):
            y=-.54+.115*i;tube('fin',[Vector(X(2.13,y,3.17)),Vector(X(2.20,y,3.02)),Vector(X(2.10,y,2.87)),Vector(X(1.92,y,2.86))],[.062,.068,.064,.05],dk,12)
        # layered pauldron
        for i,(rr,zz,xx) in enumerate([(.70,4.98,1.60),(.80,5.22,1.55),(.90,5.42,1.46)]):
            def pa(u,v,rr=rr,zz=zz,xx=xx):
                a=(u-.5)*2*2.2;ph=v*math.pi*.5;r=rr*math.cos(ph)**.72;return (sx*(xx+.16+r*math.cos(a)*1.10-.05),r*math.sin(a)*.94,zz+rr*.86*math.sin(ph)+.10*math.cos(a)*-1)
            grid('pau',pa,64,20,[dk,st,st][i],thick=.05,bev=.012)
            grid('pt',lambda u,v,p=pa:tuple(Vector(p(u,.07*v-.0))+Vector((sx*.05*math.cos((u-.5)*4.4),.05*math.sin((u-.5)*4.4),0))),64,4,tr,thick=.03,bev=.008)
        spike(X(1.52,-.05,6.08),X(1.60,-.08,6.6),X(2.1,-.05,7.1),.20,tr);spike(X(2.0,-.05,5.9),X(2.35,-.08,6.15),X(2.75,-.05,6.45),.15,tr)
        spike(X(1.10,-.02,6.08),X(1.14,-.05,6.35),X(1.35,-.02,6.72),.13,tr)
    # great sword, point down in its right hand
    sx=-2.10;y=-.40
    ch=[(-.30,2.35),(.30,2.35),(.32,1.75),(.275,1.68),(.32,1.6),(.33,.95),(.28,.90),(.32,.82),(.32,.25),(0,-.42),(-.32,.22),(-.31,1.2),(-.265,1.28),(-.32,1.36)]
    def bl(p):return outline('blade',p,.12,M['blade'],.05,(sx,y,0))
    bl(ch);outline('fuller',[(-.07,2.3),(.07,2.3),(.05,.5),(0,.3),(-.05,.5)],.135,dk,.01,(sx,y,0))
    outline('guard',[(-.62,2.62),(-.5,2.50),(0,2.58),(.5,2.50),(.62,2.62),(.52,2.36),(.14,2.24),(0,2.14),(-.14,2.24),(-.52,2.36)],.24,tr,.04,(sx,y,0))
    tube('grip',[Vector((sx,y,2.5)),Vector((sx,y,3.0)),Vector((sx,y,3.62))],[.075,.085,.075],M['leather'])
    outline('pom',[(0,.2),(.15,0),(0,-.2),(-.15,0)],.2,M['red'],.05,(sx,y,3.74))
    # gorget
    for i in range(2):loft('gor',[(0,0,5.78+.13*i,.66-.10*i,.55-.06*i),(0,0,5.98+.13*i,.50-.06*i,.45-.04*i)],[st,dk][i],64,.04,.012)
    helmhead(M,(0,-.10,6.70),1.06,R(40))
def stage(zc,h,dist,q,name,W=640,H=900,rim=1,lens=85):
    world((.02,.022,.032),1)
    k=h/7.6
    area((-5*k,-6.5*k,zc+4.2*k),(0,0,zc+.6*k),3.2*k,1500*k*k,(.9,.94,1));area((5*k,-5*k,zc+1.5*k),(0,0,zc),2.5*k,330*k*k,(.7,.82,1));area((4.5*k,4.5*k,zc+2.6*k),(0,0,zc+.5*k),2.4*k,2300*k*k*rim,(1,.09,.05));area((-4.5*k,4.8*k,zc+1.5*k),(0,0,zc+.4*k),2.4*k,1300*k*k*rim,(1,.13,.07));area((0,-6*k,zc-3*k),(0,0,zc-1*k),4*k,160*k*k,(1,.6,.45))
    cam((0,-dist,zc+.05*dist),(0,0,zc),lens)
    f=.55 if q=='q' else 1.6;render(f'/tmp/character/{name}.png',int(W*f),int(H*f),20 if q=='q' else 110,True)
def spin(a):
    bpy.context.view_layer.update();p=bpy.data.objects.new('all',None);bpy.context.collection.objects.link(p)
    for o in bpy.data.objects:
        if o.parent is None and o is not p:o.parent=p
    p.rotation_euler=(0,0,a)
if __name__=='__main__':
    q,w=sys.argv[1:3];reset();M=mats()
    if w=='war':warrior(M);spin(R(-16));stage(4.15,7.9,23,q,'war',760,900)
    elif w=='face':warrior(M);spin(R(-16));stage(6.3,7.9,9,q,'face',760,900)
    else:M['eye']=glow('eye2',(1,.16,.01),.55);chick(M);spin(R(-10));stage(1.62,3.4,9.6,q,'chick',760,900,.8)
