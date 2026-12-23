"""What makes each animal itself. The body, clothes, poses and light are shared (hero.py); a species adds
its head, tail, feet and colours. Head places are in the grown body's units, from the head's centre."""
import math
from mathutils import Vector
R=math.radians
def mixc(a,b,t):t=max(0,min(1,t));return tuple(x*(1-t)+y*t for x,y in zip(a,b))
def coat(me,C):
    # hair only reads byte colours kept on face corners
    a=me.color_attributes.new('Coat','BYTE_COLOR','CORNER')
    for l in me.loops:a.data[l.index].color=(*C[l.vertex_index],1)
    me.color_attributes.active_color=a;me.color_attributes.render_color_index=0
class Mammal:
    fur=(.30,.32,.36);light=(.93,.80,.62);ear=(.55,.20,.17);nose=(.004,.004,.005)
    muzzle=(.36,.34,.25);muzzle_z=-.24;ear_x=.56;ear_z=.62;ear_h=.62;ear_r=.27;tail_len=1.;brow=(.16,.06,.015);tip=None;eyering=None;stage=1;spots=True
    def materials(s,M,G):
        ns,ramp,hairmat,matte=G['ns'],G['ramp'],G['hairmat'],G['matte']
        # one coat whose colour is painted on the skin beneath each hair
        m=hairmat('coat',s.fur,var=.12);n,l=ns(m);a=n.new('ShaderNodeAttribute');a.attribute_name='Coat';h=[x for x in n if x.type=='BSDF_HAIR_PRINCIPLED'][0]
        i=[x for x in n if x.type=='HAIR_INFO'][0];r=ramp(n,0,1,(.80,.80,.80,1),(1,1,1,1));l.new(i.outputs['Random'],r.inputs[0])
        x=n.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;l.new(a.outputs['Color'],x.inputs[6]);l.new(r.outputs[0],x.inputs[7]);l.new(x.outputs[2],h.inputs['Color'])
        M['yel']=m;k=matte('coatskin',s.fur,1);n,l=ns(k);a=n.new('ShaderNodeAttribute');a.attribute_name='Coat';l.new(a.outputs['Color'],n['Principled BSDF'].inputs['Base Color']);M['skin']=k
        M['brh']=hairmat('brs',s.brow);M['nose']=matte('nose',s.nose,.16);M['mouth']=matte('mouth',(.03,.008,.008),.6)
    def earparts(s,H,ell):
        out=[]
        for q in(-1,1):
            for i in range(9):
                t=i/8;w=s.ear_r*(1-t)**.75+.035;out.append(ell(H(q*(s.ear_x+.10*t),.02,s.ear_z+s.ear_h*t),(w*H.k,w*.50*H.k,w*.62*H.k),(0,0,q*R(-12))))
        return out
    def parts(s,H,ell,cap):
        a,b,c=s.muzzle;return s.earparts(H,ell)+[ell(H(0,-.74,s.muzzle_z),(a*H.k,b*H.k,c*H.k)),ell(H(0,-.96,s.muzzle_z+.05),(a*.62*H.k,b*.55*H.k,c*.66*H.k))]
    def tail(s,at,k,ell,cap):
        P=[];x,y,z=at
        for i in range(9):
            t=i/8;P.append(ell((x+k*.95*t*s.tail_len,y+k*(.28+.10*t),z+k*(.10+.80*t*t)),((.13+.22*math.sin(math.pi*min(1,t*.8+.1)))*k,)*3))
        return P
    def bald(s,H,p):
        q=(Vector(p)-H.c)/H.k;k=1
        if q.y<-.55 and abs(q.x)<.6 and -.65<q.z<.2:k=.30
        if q.y<-1.0-(s.muzzle[1]-.34)*.5 and (q.x/.17)**2+((q.z-s.muzzle_z-.17)/.11)**2<1:k=0
        return k
    def markings(s,H,q):
        """How light the coat is at a head place, 0 to 1."""
        m=1.35-math.sqrt((q.x/.50)**2+((q.z-s.muzzle_z+.05)/.34)**2);cheek=1.2-math.sqrt(((abs(q.x)-.62)/.36)**2+((q.z+.34)/.34)**2)
        brow=1.25-math.sqrt(((abs(q.x)-.30)/.15)**2+((q.z-.33)/.09)**2)
        return max(m,cheek,brow if s.spots else 0)*2.5 if q.y<-.15 else 0
    def paint(s,o,H,belly):
        me=o.data;C=[]
        for i,v in enumerate(me.vertices):
            p=v.co;q=(p-H.c)/H.k;c=mixc(s.fur,s.light,belly(p)*1.6)
            if q.z>-.80 and abs(q.x)<1.05 and q.y<.95:
                c=mixc(s.fur if q.z>-.62 else c,s.light,s.markings(H,q))
                if q.z>s.ear_z+.06:
                    c=mixc(s.fur,s.ear,3*(1.0-abs(abs(q.x)-(s.ear_x+.05))/(s.ear_r*.62*max(.12,1-(q.z-s.ear_z)/s.ear_h)))) if q.y<-.03 else s.fur
            if p.y>.62 and p.z<2.4 and p.x>.62*s.tail_len*H.k:c=mixc(c,s.tip or s.light,(p.x-.70*s.tail_len*H.k)*5)
            if s.eyering and q.y<-.4:c=mixc(c,s.eyering,(1.25-min(math.hypot((abs(q.x)-.385)/.21,(q.z-.07)/.21),9))*4)
            C.append(s.tint(p,q,c))
        coat(me,C)
    def tint(s,p,q,c):return c
    def extra(s,H,M,G):pass
    def face(s,H,M,G):
        s.extra(H,M,G)
        ell,tube,bez,fuse,fur=G['ell'],G['tube'],G['bez'],G['fuse'],G['fur'];k=H.k;z=s.muzzle_z;C=H;f=-(s.muzzle[1]-.34)*.55
        H=lambda x,y,z:C(x,y+f,z)
        n=ell(H(0,-1.135,z+.17),(.125*k,.075*k,.085*k));n.data.materials.append(M['nose']);G['bpy'].ops.object.shade_smooth()
        for q in(-1,1):tube('mo',bez(H(0,-1.155,z-.01),H(q*.05,-1.15,z-.10),H(q*.17,-1.06,z-.06)),[.016*k]*14,M['mouth'],10)
        tube('mo',[H(0,-1.15,z+.10),H(0,-1.16,z+.04),H(0,-1.155,z-.02)],[.014*k]*3,M['mouth'],10)
        G['blush'](M,.66*k,C(0,-.60,0).y,H(0,0,-.20).z)
    def feet(s,xs,y,k,M,G):
        ell,fuse,fur=G['ell'],G['fuse'],G['fur']
        for q in(-1,1):
            P=[ell((q*xs,y-.08*k,.20*k),(.34*k,.46*k,.20*k)),ell((q*xs*.97,y+.10*k,.42*k),(.24*k,.26*k,.30*k))]+[ell((q*xs+d*k,y-.46*k,.17*k),(.135*k,.17*k,.15*k)) for d in(-.21,0,.21)]
            o=fuse('foot',P,.028,4);coat(o.data,[mixc(s.fur,s.light,(-(v.co.y-y)/k-.12)*3) for v in o.data.vertices])
            fur(o,M['skin'],M['yel'],6000,.075*k,kids=10,down=.2,seed=5)
class Wolf(Mammal):
    fur=(.175,.19,.225);light=(.93,.83,.68);ear=(.60,.30,.26);ear_h=.74;tail_len=1.35;brow=(.03,.032,.04)
def balls(G,name,P,vox=.035,sm=4):return G['fuse'](name,[G['ell'](p,(r,)*3 if not isinstance(r,tuple) else r) for p,r in P],vox,sm)
class Lion(Mammal):
    spots=False;fur=(.80,.29,.065);light=(.97,.74,.46);ear=(.50,.17,.10);nose=(.10,.018,.012);ear_x=.66;ear_z=.60;tail_len=1.25;brow=(.22,.07,.015);tip=(.26,.06,.012);mane=(.30,.065,.012)
    muzzle=(.38,.34,.26)
    def earparts(s,H,ell):return [ell(H(q*s.ear_x,.05,s.ear_z+.10),(.27*H.k,.15*H.k,.27*H.k)) for q in(-1,1)]
    def tint(s,p,q,c):
        d=math.hypot((abs(q.x)-s.ear_x)/.17,(q.z-s.ear_z-.14)/.17);return mixc(c,s.ear,(1.1-d)*4) if q.y<-.02 and q.z>.5 else c
    def tail(s,at,k,ell,cap):
        x,y,z=at;P=[]
        for i in range(12):
            t=i/11;P.append(ell((x+k*.95*t*s.tail_len,y+k*(.28+.10*t),z+k*(.10+.9*t*t)),((.085 if t<.80 else .085+.15*math.sin(math.pi*min(1,(t-.80)/.24)))*k,)*3))
        return P
    def extra(s,H,M,G):
        M['maneh']=G['hairmat']('maneh',s.mane,var=.25);sk=G['matte']('manes',tuple(x*.5 for x in s.mane),1);k=H.k;g={1:0,2:.62,3:.85,4:.95,5:1}[s.stage]
        t=balls(G,'tuft',[(p,.095*k*(1-.55*i/6)) for dx,h,l in((-.09,.14,-.16),(0,.26,.05),(.09,.16,.18)) for i,p in enumerate(G['bez'](H(dx*.6,-.22,.80),H(dx,-.26,.86+h*.6),H(dx+l,-.30,.84+h),7))],.025) if s.stage<5 else None
        if t:G['fur'](t,sk,M['maneh'],2500,.20*k,kids=12,down=-.25)
        if not g:return
        P=[]
        for ring,(ry,rr,sz) in enumerate(((-.12,.93,.17),(.18,1.00,.24),(.45,.86,.26))):
            for i in range(26):
                a=2*math.pi*i/26;x,z=math.sin(a),math.cos(a)
                if s.stage==5 and z>.30:continue
                if ring==0 and z>.55:continue
                w=rr*(.90+.10*g);P.append((H(x*w*1.02,ry-.10*max(0,-z)*(ring==0),z*w*.98-.02-(.10*g if z<-.3 else 0)),sz*k*(.6+.4*g)))
        G['fur'](balls(G,'mane',P,.04,5),sk,M['maneh'],26000,.34*k*(.45+.55*g),kids=12,down=.12,seed=8)
class Cat(Mammal):
    spots=False;fur=(.90,.21,.032);light=(.97,.88,.74);ear=(.80,.30,.25);nose=(.62,.12,.11);muzzle=(.30,.28,.19);muzzle_z=-.21;ear_x=.52;ear_z=.62;ear_h=.50;ear_r=.30;tail_len=1.45;brow=(.36,.06,.01);stripe=(.42,.07,.008);tip=(.42,.07,.008)
    def tail(s,at,k,ell,cap):
        x,y,z=at;return [ell((x+k*.95*t*s.tail_len,y+k*(.28+.10*t),z+k*(.05+1.15*t*t)),(.125*k,)*3) for t in [i/11 for i in range(12)]]
    def tint(s,p,q,c):
        m=0
        if q.z>-.7 and abs(q.x)<1.1 and q.y<.95:
            if q.z>.30 and q.z<.95:m=max(m,1.2-min(abs(q.x)/.055,abs(abs(q.x)-.20)/.05)) if q.y<.4 else 0
            if abs(q.x)>.66 and q.y>-.62:m=max(m,1.2-min(abs(q.z-.10-.25*q.y)/.055,abs(q.z+.16-.25*q.y)/.055))
        elif abs(p.x)>.60 or p.y>.1:
            w=abs(((p.z*2.6+abs(p.x)*.8)%1)-.5)/.5;m=1.15-w/.30 if c[1]<.5 else 0
        return mixc(c,s.stripe,m*2.2)
    def extra(s,H,M,G):
        w=G['matte']('whisk',(.9,.88,.84),.4)
        for q in(-1,1):
            for d in(-.07,.01,.09):G['tube']('wh',G['bez'](H(q*.20,-.98,s.muzzle_z+d*.5),H(q*.55,-1.08,s.muzzle_z+d*1.2+.03),H(q*.98,-.92,s.muzzle_z+d*2.4-.03)),[.011*H.k*(1-.7*i/13) for i in range(14)],w,8)
class Bull(Mammal):
    fur=(.17,.055,.018);light=(.82,.46,.32);ear=(.62,.25,.18);nose=(.10,.03,.025);muzzle=(.52,.36,.33);muzzle_z=-.32;tail_len=1.3;brow=(.03,.010,.004);tip=(.03,.010,.004);eyering=(.52,.23,.10)
    def earparts(s,H,ell):return [ell(H(q*(.88+.30*t),.08,.30-.16*t),((.20-.05*t)*H.k,.11*H.k,(.17-.07*t)*H.k),(0,q*R(25),0)) for q in(-1,1) for t in(0,.33,.66,1)]
    tail=Lion.tail
    def markings(s,H,q):return (1.18-math.sqrt((q.x/.56)**2+((q.z-s.muzzle_z)/.36)**2))*4 if q.y<-.35 else 0
    def bald(s,H,p):
        q=(Vector(p)-H.c)/H.k;return .22 if q.y<-.62 and (q.x/.54)**2+((q.z-s.muzzle_z)/.34)**2<1 else 1
    def tint(s,p,q,c):return mixc(c,s.ear,(1-math.hypot((abs(q.x)-1.06)/.20,(q.z-.22)/.10))*4) if q.y<.02 and q.z>0 and abs(q.x)>.86 and q.z<.5 else c
    def extra(s,H,M,G):
        k=H.k;g={1:.34,2:.55,3:.78,4:.92,5:1.12}[s.stage];horn=G['matte']('horn',(.80,.66,.46),.35,0,.2,nscale=9);tipm=G['matte']('hornt',(.06,.04,.03),.3)
        for q in(-1,1):
            c=G['bez'](H(q*.58,.04,.62),H(q*(.62+.72*g),.02,.60+.16*g),H(q*(.66+.60*g),-.10,.62+.92*g),22);r=[.185*k*(.55+.45*g)*(1-(i/22)**1.5)+.012 for i in range(22)]
            G['tube']('horn',c[:17],r[:17],horn,24);G['tube']('hornt',c[16:],r[16:],tipm,24)
        M['curl']=G['hairmat']('curl',(.05,.015,.005));sk=G['matte']('curls',(.03,.01,.004),1)
        if s.stage<5:G['fur'](balls(G,'curl',[(H(dx,y,z),.13*k) for dx,y,z in((-.24,-.50,.80),(-.08,-.60,.78),(.08,-.60,.80),(.24,-.50,.78),(-.10,-.42,.93),(.10,-.42,.93),(0,-.72,.66))]),sk,M['curl'],3500,.15*k,kids=12,down=.5)
    def face(s,H,M,G):
        s.extra(H,M,G);k=H.k;z=s.muzzle_z;ell,tube,bez=G['ell'],G['tube'],G['bez']
        for q in(-1,1):
            n=ell(H(q*.19,-1.13,z+.13),(.075*k,.05*k,.055*k),(0,q*R(28),0));n.data.materials.append(M['nose']);G['bpy'].ops.object.shade_smooth()
        tube('mo',bez(H(-.24,-1.06,z-.10),H(0,-1.18,z-.20),H(.24,-1.06,z-.10)),[.017*k]*14,M['mouth'],10)
        if s.stage>2:
            gold=G['matte']('ring',(.85,.50,.10),.18);gold.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=1
            tube('ring',[H(.135*math.sin(a),-1.20-.03*math.cos(a),z+.02+.13*math.cos(a)) for a in [2*math.pi*i/40 for i in range(41)]],[.026*k]*41,gold,14)
        G['blush'](M,.72*k,H(0,-.56,0).y,H(0,0,-.16).z)
    def feet(s,xs,y,k,M,G):
        ell,fuse,fur=G['ell'],G['fuse'],G['fur'];hoof=G['matte']('hoof',(.045,.028,.02),.35)
        for q in(-1,1):
            for d in(-1,1):
                h=fuse('hoof',[ell((q*xs+d*.17*k,y-.42*k,.20*k),(.18*k,.42*k,.20*k)),ell((q*xs+d*.15*k,y-.22*k,.32*k),(.17*k,.32*k,.15*k))],.025,3);h.data.materials.clear();h.data.materials.append(hoof)
            o=fuse('foot',[ell((q*xs*.98,y-.10*k,.50*k),(.34*k,.42*k,.18*k))],.03,3);coat(o.data,[s.fur]*len(o.data.vertices));fur(o,M['skin'],M['yel'],5000,.13*k,kids=10,down=.5,seed=5)
class Pitbull(Mammal):
    fur=(.40,.15,.055);light=(.95,.90,.82);ear=(.62,.28,.22);muzzle=(.46,.36,.32);muzzle_z=-.27;ear_x=.60;ear_z=.60;tail_len=1.05;brow=(.10,.035,.012)
    def earparts(s,H,ell):
        # upright at the root, then folded forward
        return [ell(H(q*(s.ear_x+a),b,s.ear_z+c),(r*H.k,r*.62*H.k,r*.75*H.k),(0,q*R(20),0)) for q in(-1,1) for a,b,c,r in((.0,.05,.04,.20),(.05,.02,.15,.19),(.10,-.04,.24,.165),(.15,-.13,.28,.13),(.20,-.24,.26,.11),(.24,-.34,.19,.085),(.27,-.41,.11,.06))]
    def tail(s,at,k,ell,cap):
        x,y,z=at;return [ell((x+k*.95*t*s.tail_len,y+k*(.28+.10*t),z+k*(.05+.75*t*t)),(.13*k*(1-.6*t),)*3) for t in [i/11 for i in range(12)]]
    def markings(s,H,q):
        if q.y>-.1:return 0
        m=1.3-math.sqrt((q.x/.52)**2+((q.z-s.muzzle_z)/.36)**2);blaze=1.25-abs(q.x)/(.10+.10*max(0,.6-q.z)) if q.z>-.2 else 0
        patch=1.3-math.hypot((q.x-.40)/.27,(q.z-.10)/.30);return max(m,blaze,patch)*3
class Doberman(Mammal):
    fur=(.016,.014,.015);light=(.62,.22,.055);ear=(.30,.12,.09);muzzle=(.33,.46,.23);muzzle_z=-.22;ear_x=.48;ear_z=.66;ear_h=.92;ear_r=.21;tail_len=.45;brow=(.62,.22,.055);tip=(.016,.014,.015);eyering=(.34,.115,.03)
    def markings(s,H,q):
        if q.y>-.15:return 0
        m=1.25-math.sqrt((q.x/.40)**2+((q.z-s.muzzle_z+.05)/.27)**2);cheek=1.15-math.sqrt(((abs(q.x)-.58)/.26)**2+((q.z+.36)/.26)**2);return max(m,cheek)*3
class Fish(Mammal):
    fur=(.03,.20,.74);light=(.62,.84,.95);ear=(.98,.40,.03);fin=(.98,.40,.03);muzzle=(.30,.16,.17);muzzle_z=-.28;brow=(.006,.03,.14);edge=(.95,.20,.02)
    def earparts(s,H,ell):
        out=[]
        for q in(-1,1):
            for j,(ang,l) in enumerate(((58,.62),(30,.86),(2,.86),(-26,.62))):
                for i in range(6):
                    t=i/5;a=R(ang);out.append(ell(H(q*(.80+l*t*math.cos(a)),.12+.10*t,.02+l*t*math.sin(a)),((.15-.04*t)*H.k,.07*H.k,(.15-.04*t)*H.k)))
        if s.stage<5:
            for j,(y,l) in enumerate(((-.42,.34),(-.18,.56),(.08,.70),(.34,.62),(.56,.42))):
                for i in range(6):
                    t=i/5;out.append(ell(H(0,y+.22*t,.80-.25*abs(y)+l*t),(.075*H.k,(.17-.05*t)*H.k,.13*H.k)))
        return out
    def tail(s,at,k,ell,cap):
        x,y,z=at;k*=1.75;P=[ell((x+k*.42*t,y+k*.30*t,z+k*.12*t),(.24*k*(1-.35*t),)*3) for t in(0,.25,.5,.75,1)]
        for ang,l in((78,.85),(45,.80),(12,.72),(-18,.62)):
            for i in range(8):
                t=i/7;a=R(ang);P.append(ell((x+k*(.40+l*t*math.cos(a)),y+k*(.30+.06*t),z+k*(.12+l*t*math.sin(a))),((.17-.03*t)*k,.075*k,(.17-.03*t)*k)))
        return P
    def bald(s,H,p):return 1
    def markings(s,H,q):return 0
    def paint(s,o,H,belly):
        C=[];kk=1.75*(.8 if H.k<1 else 1.1);tx=.40*kk
        for v in o.data.vertices:
            p=v.co;q=(p-H.c)/H.k;c=mixc(s.fur,s.light,belly(p)*1.6)
            # a paler snout, and fins that turn yellow and then orange at their rims
            if q.z>-.8 and abs(q.x)<1:c=mixc(c,s.light,(1.25-math.hypot(q.x/.50,(q.z+.32)/.36))*3 if q.y<-.3 else 0)
            f=0
            if q.z>-.62:f=max(f,(math.hypot(abs(q.x)-.80,q.z-.02)-.30)/.62 if .98<abs(q.x)<1.85 and q.y>-.03 else 0,(q.z-.93)/.62)
            if p.y>.62 and p.x>tx and q.z<-.3:f=max(f,(p.x-tx)/(.8*kk))
            if f>0:c=mixc(mixc(s.fur,s.fin,f*8),s.edge,(f-.55)*3)
            C.append(c)
        coat(o.data,C)
    def face(s,H,M,G):
        k=H.k;z=s.muzzle_z;lip=G['felt']('lip',(.85,.24,.10));pts=[H(.24*math.sin(a),-.99-.05*math.cos(a*2)+.10*abs(math.sin(a)),z+.10*math.cos(a)) for a in [2*math.pi*i/48 for i in range(49)]]
        G['tube']('lip',pts,[.062*k]*49,lip,16);d=G['ell'](H(0,-.955,z),(.19*k,.06*k,.07*k));d.data.materials.append(M['mouth']);G['blush'](M,.64*k,H(0,-.68,0).y,H(0,0,-.20).z)
    def feet(s,xs,y,k,M,G):
        ell,fuse,fur=G['ell'],G['fuse'],G['fur']
        for q in(-1,1):
            P=[ell((q*xs,y+.08*k,.40*k),(.22*k,.24*k,.32*k))]
            for a in(-34,-17,0,17,34):P+=[ell((q*xs+math.sin(R(a))*.72*k*t,y-math.cos(R(a))*.62*k*t,.13*k),((.17-.03*t)*k,(.17-.03*t)*k,.10*k)) for t in(0,.25,.5,.75,1)]
            o=fuse('foot',P,.028,3);coat(o.data,[mixc(s.fin,s.edge,((y-v.co.y)/k-.35)*3) for v in o.data.vertices]);fur(o,M['skin'],M['yel'],6000,.06*k,kids=10,down=.2,seed=5)
SPECIES={'lobito':Wolf(),'leoncito':Lion(),'gatito':Cat(),'toro':Bull(),'pitbull':Pitbull(),'doberman':Doberman(),'pececito':Fish()}
