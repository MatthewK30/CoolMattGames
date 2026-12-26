# Models and renders the objects in public/art, using Blender 4.2 or later:
#   blender -b -P scripts/art/toys.py -- OUT_FOLDER chess,felt 640 160      (names, pixels, quality)
# Writes <name>.webp (transparent) and <name>.json (its outline, which goes in public/hulls.js).
# To add one: write a T_yourgame() function and list it in TOYS near the end.
import bpy, sys, os, math, random, json
FONT='/System/Library/Fonts/Supplemental/Arial Black.ttf'
from math import pi, sin, cos, radians
from mathutils import Vector, Matrix, noise
import bmesh
ARGS=sys.argv[sys.argv.index('--')+1:]; OUT,NAMES,RES,SPP=ARGS[0],ARGS[1].split(','),int(ARGS[2]),int(ARGS[3])
C=lambda h:tuple(((int(h[i:i+2],16)/255)/12.92 if int(h[i:i+2],16)/255<=.04045 else ((int(h[i:i+2],16)/255+.055)/1.055)**2.4) for i in (1,3,5))+(1,)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
_m={}
def mat(col,rough=.32,metal=0,coat=.5,emit=0,trans=0,ior=1.45,sss=0):
    k=(col,rough,metal,coat,emit,trans,sss)
    if k in _m: return _m[k]
    m=bpy.data.materials.new(col); m.use_nodes=True
    b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    I=b.inputs; I['Base Color'].default_value=C(col); I['Roughness'].default_value=rough; I['Metallic'].default_value=metal
    I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.12; I['IOR'].default_value=ior
    I['Transmission Weight'].default_value=trans; I['Subsurface Weight'].default_value=sss
    if emit: I['Emission Color'].default_value=C(col); I['Emission Strength'].default_value=emit
    _m[k]=m; return m
def link(o,m=None,smooth=True,bev=0,seg=4,sub=0):
    if o.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(o)
    if m is not None: o.data.materials.clear(); o.data.materials.append(m)
    if bev:
        d=o.modifiers.new('b','BEVEL'); d.width=bev; d.segments=seg; d.limit_method='ANGLE'; d.angle_limit=radians(35); d.harden_normals=False
    if sub:
        d=o.modifiers.new('s','SUBSURF'); d.levels=sub; d.render_levels=sub
    if o.type=='MESH' and smooth:
        for p in o.data.polygons: p.use_smooth=True
        if bev: w=o.modifiers.new('w','WEIGHTED_NORMAL'); w.keep_sharp=False
    return o
def place(o,loc=(0,0,0),rot=(0,0,0),scale=(1,1,1)):
    o.location=loc; o.rotation_euler=[radians(a) for a in rot]; o.scale=scale if hasattr(scale,'__len__') else (scale,)*3; return o
def meshobj(bm,name='m'):
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return bpy.data.objects.new(name,me)
def box(sx,sy,sz,m,loc=(0,0,0),rot=(0,0,0),bev=.08):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(sx,sy,sz),verts=bm.verts)
    return place(link(meshobj(bm),m,bev=bev),loc,rot)
def cyl(r,h,m,loc=(0,0,0),rot=(0,0,0),bev=.04,r2=None,seg=72):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=h)
    return place(link(meshobj(bm),m,bev=bev),loc,rot)
def ball(r,m,loc=(0,0,0),scale=(1,1,1),rot=(0,0,0),sub=5):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=r)
    return place(link(meshobj(bm),m),loc,rot,scale)
def torus(R,r,m,loc=(0,0,0),rot=(0,0,0),scale=(1,1,1)):
    bm=bmesh.new(); N,M=96,24
    v=[[bm.verts.new(((R+r*cos(2*pi*j/M))*cos(2*pi*i/N),(R+r*cos(2*pi*j/M))*sin(2*pi*i/N),r*sin(2*pi*j/M))) for j in range(M)] for i in range(N)]
    for i in range(N):
        for j in range(M): bm.faces.new((v[i][j],v[(i+1)%N][j],v[(i+1)%N][(j+1)%M],v[i][(j+1)%M]))
    return place(link(meshobj(bm),m),loc,rot,scale)
def lathe(prof,m,loc=(0,0,0),rot=(0,0,0),N=96,sub=0):
    bm=bmesh.new(); rows=[]
    for r,z in prof: rows.append([bm.verts.new((max(r,1e-4)*cos(2*pi*i/N),max(r,1e-4)*sin(2*pi*i/N),z)) for i in range(N)])
    for a,b in zip(rows,rows[1:]):
        for i in range(N): bm.faces.new((a[i],a[(i+1)%N],b[(i+1)%N],b[i]))
    bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1])
    return place(link(meshobj(bm),m,bev=.02,seg=3),loc,rot)
def cr(pts,n=10,closed=False):
    out=[]; L=len(pts); rng=range(L if closed else L-1)
    g=lambda i: pts[i%L] if closed else pts[max(0,min(L-1,i))]
    for i in rng:
        p0,p1,p2,p3=map(Vector,(g(i-1),g(i),g(i+1),g(i+2)))
        for k in range(n):
            t=k/n; out.append(tuple(.5*((2*p1)+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3)))
    if not closed: out.append(tuple(pts[-1]))
    return out
def extr(pts,depth,m,loc=(0,0,0),rot=(0,0,0),bev=.08,seg=6,taper=1):
    """outline in XZ, extruded along Y"""
    cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'
    s=cu.splines.new('POLY'); s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(q[0],q[1],0,1)
    s.use_cyclic_u=True; cu.extrude=depth/2-bev; cu.bevel_depth=bev; cu.bevel_resolution=seg; cu.offset=-bev
    o=bpy.data.objects.new('e',cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(m)
    o.matrix_world=Matrix.Translation(loc)@Matrix.Rotation(radians(rot[2]),4,'Z')@Matrix.Rotation(radians(rot[1]),4,'Y')@Matrix.Rotation(radians(rot[0]),4,'X')@Matrix.Rotation(pi/2,4,'X')
    return o
def tube(pts,r,m,smooth=8,cyc=False):
    cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=8; cu.use_fill_caps=True
    q=cr(pts,smooth,cyc) if smooth else pts
    s=cu.splines.new('POLY'); s.points.add(len(q)-1)
    for p,v in zip(s.points,q): p.co=(*v,1)
    s.use_cyclic_u=cyc
    o=bpy.data.objects.new('t',cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(m)
    return o
def blob(els,m,res=.035):
    mb=bpy.data.metaballs.new('mb'); mb.resolution=res; mb.render_resolution=res; mb.threshold=.6
    for e in els:
        x=mb.elements.new(type='ELLIPSOID'); x.co=e[:3]; r=e[3]; x.radius=1.0*max(r)*1.55 if hasattr(r,'__len__') else r*1.55
        if hasattr(r,'__len__'):
            k=max(r); x.size_x,x.size_y,x.size_z=[a/k for a in r]
        else: x.size_x=x.size_y=x.size_z=1
        if len(e)>4:
            from mathutils import Euler
            x.rotation=Euler([radians(a) for a in e[4]]).to_quaternion()
        x.stiffness=2
    o=bpy.data.objects.new('mb%d'%len(bpy.data.metaballs),mb); bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    n=bpy.data.objects.new('blob',me); link(n,m)
    s=n.modifiers.new('sm','SMOOTH'); s.iterations=6; s.factor=.5
    return n
def heart(s=1): 
    return [(s*.0625*16*sin(t)**3/1.0, s*.0625*(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t))) for t in [2*pi*i/80 for i in range(80)]]
def spade(s=1):
    h=[(x*.95,-z*.95+.12*s) for x,z in heart(s)]
    return h
def text(t,size,m,loc,rot=(90,0,0),ext=.012):
    cu=bpy.data.curves.new('x','FONT'); cu.body=t; cu.size=size; cu.extrude=ext; cu.align_x='CENTER'; cu.align_y='CENTER'
    if os.path.exists(FONT): cu.font=bpy.data.fonts.load(FONT)
    o=bpy.data.objects.new('x',cu); link(o); cu.materials.append(m); return place(o,loc,rot)
def group(fn,loc=(0,0,0),rot=(0,0,0),scale=1):
    before=set(bpy.data.objects); fn(); e=bpy.data.objects.new('g',None); link(e)
    for o in set(bpy.data.objects)-before-{e}:
        if o.parent is None: o.parent=e
    return place(e,loc,rot,scale)
def cut(o,c):
    d=o.modifiers.new('cut','BOOLEAN'); d.object=c; d.operation='DIFFERENCE'; d.solver='EXACT'; c.hide_render=True; c.display_type='WIRE'
    # boolean before bevel
    while o.modifiers[0]!=d: bpy.context.view_layer.objects.active=o; o.modifiers.move(len(o.modifiers)-1,0)
def fib(n):
    g=pi*(3-math.sqrt(5)); return [Vector((math.sqrt(1-(1-2*(i+.5)/n)**2)*cos(g*i),math.sqrt(1-(1-2*(i+.5)/n)**2)*sin(g*i),1-2*(i+.5)/n)) for i in range(n)]
def golfball(r,m,loc,n=260,sub=7):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1)
    from mathutils.kdtree import KDTree
    P=fib(n); k=KDTree(n); [k.insert(p,i) for i,p in enumerate(P)]; k.balance(); R=.098
    for v in bm.verts:
        d=k.find(v.co.normalized())[2]
        if d<R: v.co=v.co.normalized()*(1-.034*(1-(d/R)**2)**1.0)
    return place(link(meshobj(bm),m),loc,scale=r)
def soccer(r,loc,rot=(20,15,10)):
    phi=(1+5**.5)/2; ico=[Vector(p).normalized() for p in [(0,s,t*phi) for s in(1,-1) for t in(1,-1)]+[(s,t*phi,0) for s in(1,-1) for t in(1,-1)]+[(t*phi,0,s) for s in(1,-1) for t in(1,-1)]]
    dod=[]
    for i in range(12):
        for j in range(i):
            for k in range(j):
                if all((a-b).length<1.1 for a,b in((ico[i],ico[j]),(ico[j],ico[k]),(ico[i],ico[k]))): dod.append((ico[i]+ico[j]+ico[k]).normalized())
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=7,radius=1)
    seeds=[(p,.0) for p in ico]+[(p,.0) for p in dod]
    # weights so pentagons/hexagons share edge length
    wP,wH=.9393,.9149
    for f in bm.faces:
        c=f.calc_center_median().normalized(); a=max(p.dot(c)/1 for p in ico)*wH; b=max(p.dot(c) for p in dod)*wP; f.material_index=1 if a*1.0>b else 0
    for v in bm.verts:
        c=v.co.normalized(); s=sorted([p.dot(c)*wH for p in ico]+[p.dot(c)*wP for p in dod],reverse=True); d=s[0]-s[1]
        v.co=c*(1-.03*max(0,1-d/.022)**1.5)
    o=link(meshobj(bm)); o.data.materials.append(mat('#dfe3ee',.25,coat=1)); o.data.materials.append(mat('#0a0b10',.2,coat=1)); return place(o,loc,rot,r)
def wheel(x,y,z,r,w,rim,spokes=5):
    def f():
        cyl(r,w,mat('#17181d',.65,coat=0),bev=r*.2); cyl(r*.68,w*1.04,mat('#0d0e12',.5),bev=.01)
        torus(r*.64,r*.06,rim,(0,0,w*.5)); cyl(r*.17,w*1.16,rim,bev=.02)
        for i in range(spokes):
            a=i*360/spokes; box(r*.6,r*.17,w*.1,rim,(r*.34*cos(radians(a)),r*.34*sin(radians(a)),w*.5),(0,0,a),bev=.02)
    return group(f,(x,y,z),(90 if y<0 else -90,0,0))

def loft(st,m,n=48,e=4.5,sub=1):
    bm=bmesh.new(); rows=[]
    for x,w,zb,zt,*q in st:
        ee=q[0] if q else e; tw=q[1] if len(q)>1 else 1; row=[]
        for i in range(n):
            t=2*pi*(i+.5)/n; cy,sz=cos(t),sin(t)
            y=math.copysign(abs(cy)**(2/ee),cy)*w; z=math.copysign(abs(sz)**(2/ee),sz)
            k=(z+1)/2; row.append(bm.verts.new((x,y*(1+(tw-1)*k),zb+(zt-zb)*k)))
        rows.append(row)
    for a,b in zip(rows,rows[1:]):
        for i in range(n): bm.faces.new((a[i],b[i],b[(i+1)%n],a[(i+1)%n]))
    bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    return link(meshobj(bm),m,sub=sub)
def stations(keys,n=6):
    P=[tuple(k) for k in keys]; out=[]
    for i in range(len(P)-1):
        p0,p1,p2,p3=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,len(P)-1)]
        for k in range(n):
            t=k/n; out.append(tuple(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3) for a,b,c,d in zip(p0,p1,p2,p3)))
    return out+[P[-1]]
def arches(o,xs,r,w,z):
    for x in xs:
        for s in(1,-1):
            c=cyl(r,.7,None,(x,s*(w+.05),z),(90,0,0),bev=0); cut(o,c)
def supercar(B,rim,lamp):
    pass; G=mat('#0b0e1a',.05,coat=1); K=mat('#15161c',.5)
    b=loft(stations([(-1.86,.74,.36,.74),(-1.78,.84,.24,.86),(-1.2,.9,.18,.9),(-.5,.88,.18,.84),(.4,.86,.18,.74),(1.2,.84,.18,.62),(1.75,.74,.19,.46),(1.95,.6,.22,.36)]),B,e=5)
    arches(b,(-1.15,1.15),.44,.86,.36)
    loft(stations([(-1.35,.5,.6,.86,4,.8),(-.8,.62,.6,1.06,4,.76),(-.25,.66,.6,1.17,4,.74),(.25,.66,.6,1.1,4,.74),(.75,.64,.55,.86,4,.78),(1.1,.55,.5,.66,4,.85)]),G)
    loft(stations([(-1.0,.4,1.0,1.06,4,.9),(-.6,.45,1.08,1.145,4,.9),(-.2,.46,1.13,1.195,4,.9),(.12,.45,1.09,1.155,4,.9)]),B)
    for s in(1,-1):
        wheel(-1.15,s*.8,.38,.4,.26,rim); wheel(1.15,s*.8,.36,.38,.24,rim)
        box(.36,.2,.04,lamp,(1.62,s*.56,.5),(0,16,s*-18),bev=.015)
        box(.5,.05,.18,K,(-.55,s*.885,.52),(0,-14,0),bev=.02)
        box(.05,.07,.26,K,(-1.55,s*.6,.98),bev=.015)
        box(.16,.12,.08,B,(.42,s*.8,.86),bev=.03)
    box(.34,1.72,.05,B,(-1.62,0,1.13),(0,-8,0),bev=.02); box(.2,1.3,.05,K,(1.78,0,.2),bev=.02)
# ── Shared finishes ──────────────────────────────────────────
def ink(): return mat('#0b0c11',.16,coat=1)
def steel(): return mat('#565b68',.27,1,coat=0)
def chrome(): return mat('#d9dde8',.09,1,coat=0)
def candy(c,rough=.22): return mat(c,rough,.72,1)
def glow(c,e=3): return mat(c,.4,emit=e*.34 if e<6 else e*.6)   # low enough that colours stay rich
def plate(r,c):
    cyl(r,.2,ink(),(0,0,-.12),bev=.05,seg=128); torus(r-.03,.022,glow(c,4),(0,0,-.01)); torus(r+.005,.03,steel(),(0,0,-.12))
def T_felt():
    K=ink(); G=mat('#e8b64c',.2,1,coat=0); R=candy('#c3122c')
    def card(rank,pip,m,edge):
        def f():
            pts=[]; w,h,r=.72,1.02,.11
            for cx,cz,a0 in((w-r,h-r,0),(-w+r,h-r,90),(-w+r,-h+r,180),(w-r,-h+r,270)):
                pts+=[(cx+r*cos(radians(a0+a)),cz+r*sin(radians(a0+a))) for a in range(0,91,9)]
            extr(pts,.05,K,bev=.015); tube([(x*.93,-.027,z*.95) for x,z in pts],.012,edge,0,True)
            text(rank,.36,m,(-.44,-.03,.7))
            if pip=='h': extr(heart(.46),.05,m,(.04,-.03,-.12),bev=.016)
            else:
                extr(spade(.46),.05,m,(.04,-.03,-.06),bev=.016); extr([(-.17,-.54),(.17,-.54),(.03,-.1),(-.03,-.1)],.05,m,(.04,-.03,-.06),bev=.008)
        return f
    group(card('K','h',R,G),(-.42,.12,.5),(-8,-16,0)); group(card('A','s',G,G),(.4,-.05,.52),(-8,12,0))
    def chip(c,e):
        def f():
            cyl(.52,.15,c,bev=.03)
            for i in range(6): box(.17,.2,.156,e,(.46*cos(i*pi/3),.46*sin(i*pi/3),0),(0,0,i*60),bev=.03)
            torus(.33,.02,e,(0,0,.075))
        return f
    for i,(c,e) in enumerate(((K,G),(R,K),(K,G),(G,K))): group(chip(c,e),(-.62+.03*(i%2),-.75,-.7+i*.155),(0,0,i*23))
    for i,(c,e) in enumerate(((K,G),(R,K))): group(chip(c,e),(.55-.02*i,-.85,-.7+i*.155),(0,0,i*17+8))
    group(chip(K,G),(1.2,-.65,-.4),(62,0,28))
def T_tour_golf():
    plate(.95,'#3dff9a'); lathe([(.05,-.05),(.055,.32),(.1,.42),(.2,.5),(.2,.53)],chrome()); golfball(.8,mat('#eef0f6',.24,coat=1),(0,0,1.27))
def T_mini_golf():
    L='#b8ff2e'; plate(1.25,L)
    cyl(.17,.02,mat('#000000',.9,coat=0),(.5,.25,-.012),bev=0); torus(.18,.022,chrome(),(.5,.25,-.01))
    cyl(.024,2.1,chrome(),(.5,.25,1.04),bev=.005); extr([(0,0),(.78,.26),(0,.54)],.05,candy('#7fd400'),(.52,.25,1.5),bev=.015)
    ball(.21,mat('#eef0f6',.2,coat=1),(-.12,-.55,.2))
    def putter():
        box(.78,.2,.24,steel(),(0,0,.14),bev=.05); box(.3,.22,.03,glow(L,3),(0,0,.262),bev=.008)
        tube([(-.3,0,.24),(-.34,0,.5),(-.52,.05,2.05)],.034,chrome(),6); tube([(-.52,.05,2.0),(-.62,.08,2.75)],.07,ink(),0)
    group(putter,(-.55,-.35,0),(0,0,62))
def T_drift_heist():
    supercar(candy('#b8085c',.16),steel(),glow('#ffd3ea',7))
    P=glow('#ff2d95',5)
    for s in(1,-1): box(1.5,.03,.035,P,(0,s*.9,.2),bev=.01)
    box(.03,1.3,.05,P,(-1.84,0,.66),bev=.01)
def T_tokyo_drift():
    def wh():
        T=mat('#0d0e12',.55,coat=.2); cyl(1.0,.62,T,bev=.2,seg=128)
        for i in range(40):
            a=i*9; box(.05,.2,.38,T,(1.0*cos(radians(a)),1.0*sin(radians(a)),.13),(0,30,a),bev=.012); box(.05,.2,.28,T,(1.0*cos(radians(a+4.5)),1.0*sin(radians(a+4.5)),-.16),(0,-30,a+4.5),bev=.012)
        torus(.83,.016,glow('#ff2a1c',4),(0,0,.315)); R=chrome()
        cyl(.72,.5,ink(),(0,0,.04),bev=.01); torus(.69,.055,R,(0,0,.31))
        cyl(.5,.05,mat('#ff3a12',.45,emit=1.5),(0,0,.24),bev=.01)
        for r in(.3,.38,.45): torus(r,.008,ink(),(0,0,.27))
        box(.2,.36,.12,candy('#d1140c'),(.42,.12,.28),(0,0,16),bev=.04)
        for i in range(6):
            for d in(-8,8):
                a=i*60+d; box(.58,.07,.1,R,(.38*cos(radians(a)),.38*sin(radians(a)),.35),(0,0,i*60+d*.4),bev=.022)
        cyl(.17,.16,steel(),(0,0,.36),bev=.03); cyl(.07,.2,glow('#ff2a1c',3),(0,0,.37),bev=.02)
    group(wh,(0,0,1.0),(78,0,-28))
def T_block_blast():
    u=.63; V=candy('#5a2cff'); I=candy('#1fa8ff'); K=ink(); H=candy('#c21fd8')
    def cell(x,z,m,lit=None):
        def f():
            box(.6,.6,.6,m,bev=.05); box(.36,.04,.36,glow(lit,2.2) if lit else m,(0,-.3,0),bev=.014)
        group(f,(x,0,z))
    for x,z,m,l in((0,0,K,'#7a5cff'),(1,0,V,None),(2,0,V,None),(3,0,K,'#7a5cff'),(0,1,I,None),(1,1,K,'#22c4ff'),(2,1,V,None),(3,1,I,None),(0,2,I,None),(3,2,K,'#22c4ff')): cell((x-1.5)*u,z*u,m,l)
    def l():
        for x,z in((0,0),(1,0),(1,1)): cell((x-.5)*u,(z-.5)*u,H)
    group(l,(0,-.05,2.12),(0,16,0))
def T_neon_drop():
    def cell(x,z,c):
        def f():
            box(.58,.58,.58,mat('#080a14',.12,coat=1),bev=.03); e=glow(c,3); h=.285
            for a in(-h,h):
                for b in(-h,h):
                    for o,s in(((0,a,b),(.6,.032,.032)),((a,0,b),(.032,.6,.032)),((a,b,0),(.032,.032,.6))): box(*s,e,o,bev=.008)
            box(.2,.02,.2,e,(0,-.3,0),bev=.006)
        group(f,(x*.64,0,z*.64))
    group(lambda:[cell(x,z,'#00d8ff') for x,z in((-1,0),(0,0),(1,0),(0,-1))],(.02,0,1.46),(0,-13,0)); group(lambda:[cell(x,z,'#ff1f8f') for x,z in((-1,0),(0,0),(1,0),(1,1))],(.05,0,-.35))
def T_brawl():
    R=mat('#8c0414',.42,coat=.35); K=mat('#0c0d12',.38,coat=.5)
    for m in(R,K):   # leather grain
        t=m.node_tree; n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=26; n.inputs['Detail'].default_value=5; b=t.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.16; b.inputs['Distance'].default_value=.05
        t.links.new(n.outputs[0],b.inputs['Height']); t.links.new(b.outputs[0],next(q for q in t.nodes if q.type=='BSDF_PRINCIPLED').inputs['Normal'])
    def gl():
        blob([(0,0,.55,(.72,.6,.62)),(.0,-.1,.85,(.7,.56,.46)),(.02,-.3,.62,(.62,.42,.46)),(0,.02,0,(.5,.48,.5)),(0,.02,-.3,(.46,.45,.4))],R,.03)
        blob([(-.66,-.3,.3,(.24,.27,.36),(0,18,0)),(-.6,-.42,.62,(.22,.24,.26)),(-.5,-.16,.04,(.24,.28,.26))],R,.03)
        cyl(.52,.62,K,(0,.02,-.72),bev=.08,r2=.48); torus(.5,.03,chrome(),(0,.02,-.44)); torus(.53,.022,glow('#ff2b45',4),(0,.02,-.92))
        box(.62,.06,.2,steel(),(0,-.47,-.7),bev=.03); text('BRAWL',.15,ink(),(0,-.507,-.7),ext=.012)
    group(gl,(0,0,1),(0,20,-14),1.15)
def T_prism():
    P=[mat(c,.2,.55,1,emit=.14) for c in('#12d0f0','#6a2cff','#f01f9e','#8fe9ff','#2456ff')]
    def gem(R,h1,h2,n,k=0,g=.42):
        bm=bmesh.new(); a=lambda i,o=0:2*pi*(i+o)/n
        top=bm.verts.new((0,0,h1)); bot=bm.verts.new((0,0,-h2)); A=[bm.verts.new((R*cos(a(i)),R*sin(a(i)),g*h1)) for i in range(n)]; B=[bm.verts.new((R*.92*cos(a(i,.5)),R*.92*sin(a(i,.5)),-g*h2*.6)) for i in range(n)]; F=[]
        for i in range(n):
            j=(i+1)%n; F+=[bm.faces.new(q) for q in((A[i],A[j],top),(A[i],B[i],A[j]),(B[i],B[j],A[j]),(B[j],B[i],bot))]
        for q,f in enumerate(F): f.material_index=(q*3+q//4+k)%5
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces); o=link(meshobj(bm),None,smooth=False,bev=0); [o.data.materials.append(m) for m in P]; return o
    place(gem(.82,1.5,1.5,7),(0,0,0),(0,10,8))
    for i,(x,y,z,s,r) in enumerate(((-1.25,-.3,.55,.3,(20,-30,0)),(1.2,-.25,-.5,.34,(-15,28,40)),(1.05,.2,.95,.2,(40,20,10)),(-1.05,-.1,-.85,.22,(10,40,70)))): place(gem(.8,1.4,1.4,5,i),(x,y,z),r,s)
    torus(1.42,.022,glow('#22e6ff',4),(0,0,-.05),(68,16,0)); torus(1.52,.012,chrome(),(0,0,-.05),(68,16,0))
def T_courtside():
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=8,radius=1)
    for v in bm.verts:
        c=v.co.normalized(); d=min(abs(c.x),abs(c.z),abs(abs(c.x)-(.55+.42*c.z*c.z))); k=max(0,1-d/.026); v.co=c*(1-.035*min(1,k*1.8))+c*noise.noise(c*46)*.0045*(k==0)
    for f in bm.faces:
        c=f.calc_center_median().normalized(); f.material_index=1 if min(abs(c.x),abs(c.z),abs(abs(c.x)-(.55+.42*c.z*c.z)))<.021 else 0
    o=link(meshobj(bm)); o.data.materials.append(mat('#15110f',.42,coat=.45)); o.data.materials.append(glow('#ff6a14',4)); place(o,(0,0,0),(18,24,30))
def T_interrogation():
    Y=mat('#1a1c23',.25,.6,1); K=ink(); S_=chrome(); W='#ffb347'
    cyl(.72,.16,K,(.35,0,.08),bev=.05); torus(.7,.014,steel(),(.35,0,.15)); cyl(.14,.12,S_,(.35,0,.2),bev=.03)
    A,B_,H=(.35,0,.22),(.95,0,1.35),(.12,0,2.2)
    for y in(-.08,.08): tube([(A[0],y,A[2]),(B_[0],y,B_[2])],.032,S_,0); tube([(B_[0],y,B_[2]),(H[0],y,H[2])],.032,S_,0)
    for q in(A,B_,H): cyl(.12,.3,steel(),q,(90,0,0),bev=.03)
    def head():
        lathe([(.12,.42),(.24,.4),(.3,.25),(.42,.0),(.72,-.42),(.75,-.46),(.71,-.46),(.4,-.02),(.24,.2),(.1,.3)],Y); ball(.27,glow(W,9),(0,0,-.22)); torus(.735,.016,glow(W,3),(0,0,-.455)); cyl(.09,.16,S_,(0,0,.48),bev=.03)
    group(head,(-.22,-.05,2.02),(-22,32,0))
    def folder():
        box(1.25,.9,.05,K,bev=.02); box(1.12,.78,.05,mat('#c9ccd6',.6,coat=0),(.03,-.04,.04),(0,0,3),bev=.01); box(1.25,.9,.03,mat('#17181f',.45),(0,.02,.09),(0,0,-3),bev=.012); text('CLASSIFIED',.145,glow('#ff2b45',2),(0,-.05,.108),(0,0,8),.003)
    group(folder,(-.75,-.55,.04),(0,0,-10),.95)
def T_nitrokick():
    B=candy('#1a49ff',.18); D=ink(); G=mat('#05060a',.05,coat=1)
    def car():
        b=loft(stations([(-1.35,.62,.42,.98),(-1.2,.74,.34,1.04),(-.5,.8,.3,1.0),(.3,.78,.3,.92),(1.0,.7,.3,.76),(1.35,.56,.34,.6)]),B,e=4); arches(b,(-.85,.85),.5,.78,.42)
        loft(stations([(-.95,.42,.85,1.1,4,.8),(-.6,.54,.85,1.42,4,.74),(-.1,.56,.85,1.48,4,.72),(.4,.52,.8,1.15,4,.78),(.65,.42,.8,.92,4,.8)]),G)
        loft(stations([(-.68,.36,1.36,1.45,4),(-.35,.41,1.43,1.51,4),(.0,.4,1.4,1.49,4)]),D)
        box(1.5,.24,.03,D,(.62,0,.87),(0,12.5,0),bev=.01); box(.4,1.62,.07,D,(-1.3,0,1.5),(0,-10,0),bev=.03)
        for s in(1,-1):
            wheel(-.85,s*.76,.42,.46,.34,chrome()); wheel(.85,s*.72,.4,.43,.32,chrome()); box(.07,.08,.5,steel(),(-1.25,s*.5,1.24),bev=.02); box(.1,.3,.05,glow('#cfe6ff',7),(1.27,s*.38,.6),(0,20,s*-16),bev=.015)
            box(.9,.03,.035,glow('#2f7bff',5),(0,s*.8,.33),bev=.01); cyl(.17,.4,steel(),(-1.42,s*.26,.72),(0,90,0),bev=.04)
            for r,l,c,e in((.14,1.0,'#1f5bff',4),(.08,.66,'#bfe4ff',9)): lathe([(r*.8,0),(r,.12),(r*.7,l*.5),(0,l)],mat(c,.5,emit=e*.5),(-1.6,s*.26,.72),(0,-90,0))
    group(car,(-.55,0,0),(0,-9,0)); soccer(.8,(1.75,-.35,.8))
def T_chess():
    K=ink(); S_=chrome(); lathe([(.72,0),(.74,.1),(.7,.2),(.58,.26),(.6,.34),(.5,.42),(.42,.52),(.4,.6),(0,.61)],K)
    kn=cr([(-.4,.4),(-.46,.85),(-.26,1.2),(-.3,1.46),(-.62,1.34),(-.84,1.27),(-1.0,1.42),(-.95,1.62),(-.66,1.95),(-.42,2.2),(-.14,2.4),(.1,2.62),(.14,2.34),(.36,2.14),(.56,1.8),(.62,1.35),(.52,.9),(.4,.4)],8)
    extr(kn,.6,K,bev=.13,seg=5)
    extr(cr([(.14,2.4),(.3,2.32),(.5,2.1),(.68,1.75),(.74,1.35),(.66,.85),(.5,.45),(.5,1.0),(.5,1.4),(.4,1.8),(.2,2.16)],8,True),.2,S_,bev=.05)
    for s in(1,-1): extr([(-.13,0),(.0,.055),(.12,.03),(0,-.03)],.05,glow('#8fa2ff',5),(-.42,s*.3,1.86),(0,25,0),bev=.01)
    torus(.46,.04,S_,(0,0,.6)); torus(.725,.02,glow('#7f93ff',4),(0,0,.12))
    def pawn(): lathe([(.42,0),(.43,.08),(.36,.16),(.3,.22),(.18,.5),(.15,.7),(.27,.76),(.27,.8),(.12,.84),(0,.85)],S_); ball(.27,S_,(0,0,1.04))
    group(pawn,(1.0,-.42,0),scale=1.05)
def T_paintball():
    L='#c6ff1f'; K=ink(); R=mat('#2b2e37',.3,.8,1); S_=steel()
    def gun():
        box(1.25,.3,.36,R,(0,0,0),bev=.05); box(.7,.32,.14,K,(.05,0,.12),bev=.03); box(.8,.325,.03,glow(L,4),(.0,0,-.02),bev=.008)
        cyl(.11,1.35,K,(-1.2,0,.04),(0,90,0),bev=.03); cyl(.14,.3,S_,(-1.78,0,.04),(0,90,0),bev=.04); torus(.125,.02,glow(L,4),(-1.6,0,.04),(0,90,0)); cyl(.15,.26,S_,(-.72,0,.04),(0,90,0),bev=.04)
        extr(cr([(.2,-.1),(.5,-.1),(.62,-.75),(.56,-.88),(.32,-.86),(.26,-.5)],6,True),.24,K,bev=.05); tube([(-.08,0,-.16),(-.1,0,-.42),(.1,0,-.52),(.3,0,-.46)],.035,S_); tube([(.14,0,-.16),(.08,0,-.3),(.13,0,-.4)],.04,chrome())
        extr(cr([(-.62,-.1),(-.4,-.1),(-.36,-.62),(-.46,-.7),(-.6,-.62)],6,True),.2,K,bev=.05)
        cyl(.23,1.0,S_,(1.05,0,-.42),(0,112,0),bev=.14); cyl(.12,.24,K,(.6,0,-.2),(0,112,0),bev=.03); cyl(.13,.24,S_,(-.05,0,.3),bev=.03)
        blob([(-.0,0,.72,(.62,.36,.32)),(.35,0,.76,(.36,.32,.3))],K)
    group(gun,(.1,0,1.0),(0,8,0))
    for x,y,z in((-1.2,-.3,.12),(-.65,-.42,.12),(-.9,-.16,.55)): ball(.27,mat('#a4e000',.1,coat=1,emit=.12),(x,y,z))
def T_joystick():
    K=ink(); box(2.0,1.5,.55,K,(0,0,.28),bev=.1); box(1.84,1.34,.12,mat('#1b1d25',.3,.7,1),(0,0,.56),bev=.03); box(2.02,1.52,.03,glow('#ff2b45',4),(0,0,.2),bev=.01)
    lathe([(.36,.6),(.34,.68),(.2,.76),(.12,.8)],steel(),(-.38,.05,0))
    def st(): cyl(.075,1.1,chrome(),(0,0,.5),bev=.02); ball(.4,candy('#e0122e',.12),(0,0,1.2))
    group(st,(-.38,.05,.7),(-6,-12,0))
    for x,y in((.38,-.3),(.68,.08),(.3,.24)): cyl(.17,.12,steel(),(x,y,.63),bev=.02); cyl(.13,.14,glow('#ff5a3d',2.2),(x,y,.7),bev=.04)

# name: (model, camera angle, camera height, main light, second light)
TOYS={'felt':(T_felt,-10,8,'#ffc766','#ff3a4d'),'tour-golf':(T_tour_golf,0,14,'#4dffa6','#5fa8ff'),'mini-golf':(T_mini_golf,6,20,'#c4ff4d','#3dd6ff'),'drift-heist':(T_drift_heist,38,18,'#ff4fae','#6a5cff'),'tokyo-drift':(T_tokyo_drift,0,10,'#ff5a3a','#8a9cff'),'block-blast':(T_block_blast,-22,18,'#8a6cff','#2fc9ff'),'neon-drop':(T_neon_drop,-24,14,'#28dcff','#ff3aa0'),'cool-matt-brawl':(T_brawl,0,6,'#ff5060','#ff9a4d'),'prism-clash':(T_prism,12,8,'#3fe8ff','#ff4fd0'),'courtside':(T_courtside,0,8,'#ff8a3d','#ff4d6a'),'live-interrogation':(T_interrogation,8,16,'#ffbe66','#6f8cff'),'nitrokick':(T_nitrokick,42,14,'#4d8dff','#4de8ff'),'chess':(T_chess,14,10,'#93a4ff','#c58aff'),'2stepsaheadpb':(T_paintball,-16,12,'#ccff4d','#4dffb0'),'joystick':(T_joystick,-24,28,'#ff5060','#ff9a4d')}
def area(loc,size,power,col,tgt,sy=None):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=power; l.color=col
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new('a',l); link(o); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
def hull(img):
    """Outline (0-1) of what is visible, for the physics on the home page"""
    import numpy as np
    w,h=img.size; a=np.array(img.pixels[:]).reshape(h,w,4)[::-1,:,3]; s=max(1,w//200); ys,xs=np.nonzero(a[::s,::s]>.45); p=sorted(set(zip(xs.tolist(),ys.tolist()))); n=w/s
    def half(q):
        r=[]
        for t in q:
            while len(r)>1 and (r[-1][0]-r[-2][0])*(t[1]-r[-2][1])-(r[-1][1]-r[-2][1])*(t[0]-r[-2][0])<=0: r.pop()
            r.append(t)
        return r[:-1]
    H=half(p)+half(p[::-1])
    while len(H)>14:
        ar=[abs((H[i][0]-H[i-1][0])*(H[(i+1)%len(H)][1]-H[i-1][1])-(H[i][1]-H[i-1][1])*(H[(i+1)%len(H)][0]-H[i-1][0])) for i in range(len(H))]; H.pop(ar.index(min(ar)))
    return [[round(x/n,3),round(y/n,3)] for x,y in H]
def render(name):
    fn,az,el,c1,c2=TOYS[name]; reset(); _m.clear(); sc=bpy.context.scene; fn(); bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); pts=[]
    for o in bpy.data.objects:
        if o.hide_render or o.type not in('MESH','CURVE','FONT'): continue
        e=o.evaluated_get(dg); me=e.to_mesh(); M=e.matrix_world; st=max(1,len(me.vertices)//4000); pts+=[M@me.vertices[i].co for i in range(0,len(me.vertices),st)]; e.to_mesh_clear()
    R=Matrix.Rotation(radians(az),3,'Z')@Matrix.Rotation(radians(90-el),3,'X'); X,Y,Z=R.col
    c=sum(pts,Vector())/len(pts); D=14; lens=85
    cam=bpy.data.cameras.new('c'); cam.lens=lens; cam.sensor_width=36; co=bpy.data.objects.new('c',cam); link(co); co.rotation_euler=R.to_euler()
    scale=max(max(abs((p-c).dot(X)),abs((p-c).dot(Y))) for p in pts)
    for _ in range(8):
        pos=c+Z*D; f=lambda p:((p-pos).dot(X)/-(p-pos).dot(Z),(p-pos).dot(Y)/-(p-pos).dot(Z)); q=[f(p) for p in pts]
        x0,x1=min(a for a,b in q),max(a for a,b in q); y0,y1=min(b for a,b in q),max(b for a,b in q)
        c=c+X*((x0+x1)/2*D)+Y*((y0+y1)/2*D); h=max(x1-x0,y1-y0)*1.05; D=D*h/(36/lens)
    co.location=c+Z*D; sc.camera=co; k=scale/1.6
    P=lambda x,y,z:c+(X*x+Y*y+Z*z)*k
    A,B_=C(c1)[:3],C(c2)[:3]; W=(1,1,1)
    area(P(-3.2,5.5,4),2.2*k,520*k*k,W,c,5*k)            # soft key
    area(P(4.6,1.2,3.2),.7*k,260*k*k,W,c,6*k)            # thin strip: the long highlight
    area(P(5,2.5,-3.4),3*k,1500*k*k,A,c,5*k)             # rim in the game's colour
    area(P(-5,.5,-3),3*k,1300*k*k,B_,c,5*k)              # rim in its second colour
    area(P(0,-5,1.5),4*k,220*k*k,A,c)                    # bounce from below
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(.35,.4,.55,1); bg.inputs[1].default_value=.22
    sc.render.engine='CYCLES'; sc.cycles.samples=SPP; sc.cycles.use_denoising=True; sc.cycles.max_bounces=8; sc.cycles.use_adaptive_sampling=True
    try:
        pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices(); [setattr(d,'use',True) for d in pr.devices]; sc.cycles.device='GPU'
    except Exception: sc.cycles.device='CPU'
    sc.render.film_transparent=True; sc.render.resolution_x=sc.render.resolution_y=RES; sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'; sc.view_settings.exposure=-.1
    s=sc.render.image_settings; s.file_format='WEBP'; s.color_mode='RGBA'; s.quality=88; f=OUT+'/'+name+'.webp'; sc.render.filepath=f; bpy.ops.render.render(write_still=True)
    json.dump(hull(bpy.data.images.load(f)),open(OUT+'/'+name+'.json','w'))
import time,traceback
for n in (list(TOYS) if NAMES==["all"] else NAMES):
    t=time.time()
    try: render(n); print('DONE',n,round(time.time()-t,1),flush=True)
    except Exception: print('FAIL',n); traceback.print_exc()
