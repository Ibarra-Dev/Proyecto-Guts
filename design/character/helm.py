from lib import *
def lerp(t,k):
    n=len(k);t=max(k[0][0],min(k[-1][0],t));i=next(i for i in range(n-1) if t<=k[i+1][0]+1e-9)
    def sl(i):
        if i==0 or i==n-1:
            a,b=(0,1) if i==0 else (n-2,n-1);return (k[b][1]-k[a][1])/(k[b][0]-k[a][0])
        return (k[i+1][1]-k[i-1][1])/(k[i+1][0]-k[i-1][0])
    h=k[i+1][0]-k[i][0];u=(t-k[i][0])/h
    return (2*u**3-3*u*u+1)*k[i][1]+(u**3-2*u*u+u)*h*sl(i)+(-2*u**3+3*u*u)*k[i+1][1]+(u**3-u*u)*h*sl(i+1)
# half width, front depth, back depth by height (z -1.25 chin .. 1.45 tip)
W=[(-1.25,.42),(-.9,.62),(-.4,.84),(.1,.93),(.5,.83),(.95,.60),(1.25,.36),(1.52,.02)]
D=[(-1.25,.92),(-.9,1.0),(-.4,1.1),(.1,1.12),(.5,1.0),(.95,.70),(1.25,.40),(1.52,.02)]
B=[(-1.25,.55),(-.9,.75),(-.4,.98),(.1,1.08),(.5,1.0),(.95,.74),(1.25,.42),(1.52,.02)]
def surf(a,z,off=0):
    w,d,b=lerp(z,W)+off,lerp(z,D)+off,lerp(z,B)+off
    s,c=math.sin(a),math.cos(a)
    if c>0:
        y=-d*(1-abs(s)**1.45)**.82 if abs(s)<1 else 0
        k=max(0,1-abs(a)/.16);y-=.05*k*min(1,(1.52-z)*3)   # keel down the middle
    else:y=b*(-c)**.9
    return (w*math.copysign(abs(s)**.92,s),y,z)
def helmet(steel,dark,red,trim,core=True):
    out=[]
    # skull: open below the brow in front; the visor covers it
    def brow(a):return .12+.30*min(1,abs(a)/1.25)-.0
    def skull(u,v):
        a=(u-.5)*2*math.pi;f=max(0,1-max(0,abs(a)-1.15)/.35) if abs(a)>1.15 else 1
        lo=(-.02)*f+(-.92)*(1-f);return surf(a,lo+(1.52-lo)*v**.93)
    out.append(grid('skull',skull,128,64,steel,wrap=True,thick=.045,bev=.008))
    # visor: a V that comes to a point at the chin
    def visor(u,v):
        a=(u-.5)*2*1.32;t=abs(a)/1.32
        hi=.02+.36*t**1.1;lo=-1.32+.75*t**1.25;z=lo+(hi-lo)*v
        x,y,z=surf(a,max(-1.25,z),.075+.05*(1-t));return (x,y-.10*(1-t)*max(0,.4-v),z)
    vis=grid('visor',visor,121,61,dark,thick=.05);out.append(vis)
    cuts=[]
    for i in range(4):
        for sx in(-1,1):
            bpy.ops.mesh.primitive_cube_add(size=1);c=bpy.context.object;L=.62-.07*i;c.scale=(L,2.4,.05);c.location=(sx*(.47-.035*i),-1.2,-.07-.225*i);c.rotation_euler=(0,-sx*math.radians(31),0)
            bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);cuts.append(c)
    bpy.ops.object.select_all(action='DESELECT')
    for c in cuts:c.select_set(True)
    bpy.context.view_layer.objects.active=cuts[0];bpy.ops.object.join();cut=bpy.context.object;cut.hide_render=True
    mod(vis,'BOOLEAN',object=cut,operation='DIFFERENCE',solver='EXACT');mod(vis,'BEVEL',width=.012,segments=2,limit_method='ANGLE')
    # raised lip over each slit
    for i in range(4):
        for sx in(-1,1):
            L=.62-.07*i;cx=.47-.035*i;cz=-.07-.225*i;pts=[]
            def lip(u,v,cx=cx,cz=cz,L=L,sx=sx):
                q=(u-.5)*L*.98*math.cos(math.radians(31));x=cx+q;z=cz+q*math.tan(math.radians(31))+.05
                a=0
                lo,hi=0,1.4
                for _ in range(22):
                    a=(lo+hi)/2
                    t=a/1.32
                    if surf(a,max(-1.25,z),.075+.05*(1-t))[0]<x:lo=a
                    else:hi=a
                p=surf(a,max(-1.25,z),.075+.05*(1-a/1.32));an=v*2*math.pi;r=.021*(math.sin(math.pi*min(1,max(0,u)))**.4+.05)
                return (sx*p[0],p[1]-.075+r*math.cos(an),p[2]+r*math.sin(an))
            out.append(grid('lip',lip,40,9,trim))
    # brow band with rivets
    def band(u,v):
        a=(u-.5)*2*1.42;t=abs(a)/1.42;z=.0+.40*t**1.1+(v-.5)*.13;return surf(a,z,.14)
    out.append(grid('band',band,121,7,trim,thick=.03,bev=.01))
    for i in range(-5,6):
        if not i:continue
        a=i*.245;t=abs(a)/1.42;p=surf(a,.40*t**1.1,.18);bpy.ops.mesh.primitive_uv_sphere_add(radius=.03,location=p,segments=16,ring_count=8);o=bpy.context.object;o.data.materials.append(steel);bpy.ops.object.shade_smooth();out.append(o)
    # crest ridge front to back
    for back in(0,1):
        def crest(u,v):
            z=.10+1.43*u;y=surf(math.pi if back else 0,min(1.515,z),0)[1];e=(v-.5)*2;h=.085*(1-u**5)*min(1,u*8+.25)
            return (e*.05*(1-.6*u),y+(1 if back else -1)*h*(1-abs(e))+(-.02 if back else .02),z)
        out.append(grid('crest',crest,60,9,trim))
    if core:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1,location=(0,-.05,-.35));o=bpy.context.object;o.scale=(.6,.72,.75);o.data.materials.append(red);out.append(o)
    return out
if __name__=='__main__':
    import sys
    q=sys.argv[1]
    reset();world((.02,.022,.03),1)
    steel=metal('steel',base=(.42,.45,.5),wear=.47,rough=.3,bump=.55);dark=metal('dark',base=(.085,.09,.105),dark=(.006,.006,.008),wear=.42,rough=.36,edge=(.3,.31,.33));trim=metal('trim',base=(.2,.21,.235),wear=.45,rough=.3,scale=2)
    red=glow('red',(1,.006,.004),1.1)
    hs=helmet(steel,dark,red,trim)
    piv=bpy.data.objects.new('piv',None);bpy.context.collection.objects.link(piv)
    for o in bpy.data.objects:
        if o.type=='MESH':o.parent=piv
    piv.rotation_euler=(math.radians(5),0,math.radians(-17))
    # neck: overlapping dark collar plates
    for i in range(3):
        def col(u,v,i=i):
            a=u*2*math.pi;r=.72+.17*i+.22*v;return (r*1.12*math.sin(a),-r*math.cos(a)*.95,-1.0-.2*i-.3*v-.07*max(0,math.cos(a)))
        grid('col',col,96,8,dark if i%2 else trim,wrap=True,thick=.04,bev=.01)
    area((-3.6,-4.4,3.8),(0,0,.3),2.6,620,(.88,.93,1));area((3.4,-4.2,2.2),(.2,0,0),1.2,170,(.75,.84,1));area((2.8,2.6,1.6),(0,0,0),1.4,330,(1,.08,.05));area((-3.0,2.8,.6),(0,0,0),1.4,150,(1,.1,.06));area((0,-6,-2.2),(0,0,-.7),3,60,(.7,.8,1))
    cam((0,-8.4,.25),(0,0,.0),74)
    S,n=(400,24) if q=='q' else (1024,140)
    render('/tmp/character/helm.png',S,S,n,True)
