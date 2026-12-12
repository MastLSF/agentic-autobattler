"use strict";
const Paint = (() => {
  const teams=[{plate:"#347f87",light:"#8cc3bb",shade:"#20545d",signal:"#5be6d4"},{plate:"#b36042",light:"#e3ac83",shade:"#793e34",signal:"#ff9864"}];
  const ink="#293431",gun="#4c5551",bright="#b9c5b5";
  function poly(c,points,fill,stroke=ink,width=1.4){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
    if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  function line(c,x,y,xx,yy,col,width=1){c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke()}
  function circ(c,x,y,r,fill,stroke,width=1){c.beginPath();c.arc(x,y,r,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
  function box(c,x,y,w,h,fill,stroke){c.fillStyle=fill;c.fillRect(x,y,w,h);if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.strokeRect(x,y,w,h)}}
  function plate(c,x,y,w,h,color,trim=3){
    poly(c,[[x+trim,y],[x+w-trim,y],[x+w,y+trim],[x+w,y+h-trim],[x+w-trim,y+h],[x+trim,y+h],[x,y+h-trim],[x,y+trim]],color);
    line(c,x+trim,y+1,x+w-trim,y+1,"#e4e6ce80",1.3);
  }
  function barrel(c,x,y,l,w,p){
    box(c,x,y-w/2,l,w,ink);box(c,x+2,y-w/2+1,l-4,w*.45,bright);
    plate(c,x+l-7,y-w/2-1,8,w+2,p.shade,1.3);
  }
  function fortressPortrait(c,p){
    plate(c,-31,5,23,20,p.shade,3);plate(c,3,5,24,20,gun,3);
    plate(c,-34,23,27,6,ink,2);plate(c,0,23,30,6,ink,2);
    plate(c,-36,-22,25,22,p.shade,4);
    poly(c,[[-39,-13],[-28,-23],[15,-23],[29,-15],[27,8],[-31,10],[-40,3]],p.plate);
    poly(c,[[-31,-18],[14,-20],[23,-15],[17,-9],[-35,-9]],p.light);
    plate(c,-40,-8,26,20,p.shade,5);plate(c,-13,-9,30,18,p.plate,4);
    poly(c,[[12,-11],[28,-13],[26,-3],[13,-1]],ink);
    line(c,15,-7,25,-9,p.signal,2.4);
    barrel(c,7,8,25,7,p);
    c.beginPath();c.moveTo(31,-24);c.quadraticCurveTo(49,-21,46,-12);c.lineTo(45,21);
    c.quadraticCurveTo(39,28,28,26);c.lineTo(30,-17);c.closePath();
    c.fillStyle=p.plate;c.globalAlpha=.78;c.fill();c.globalAlpha=1;c.strokeStyle=ink;c.lineWidth=3.4;c.stroke();
    c.beginPath();c.moveTo(31,-23);c.quadraticCurveTo(44,-24,46,-15);c.moveTo(29,25);c.quadraticCurveTo(40,25,45,20);
    c.strokeStyle=p.signal;c.lineWidth=2.8;c.stroke();line(c,38,-19,37,23,p.light,2.1);
  }
  function shockPortrait(c,p){
    const legs=[{hip:[-2,7],knee:[12,12],hock:[-7,20],toe:[10,23]},
      {hip:[-14,7],knee:[-2,13],hock:[-24,23],toe:[-8,27]}];
    for(const {hip,knee,hock,toe} of legs){
      line(c,...hip,...knee,ink,8);line(c,...knee,...hock,ink,7);line(c,...hock,...toe,ink,6);
      line(c,...hip,...knee,p.plate,4);line(c,...knee,...hock,p.light,3);line(c,...hock,...toe,p.shade,3);
      circ(c,...hock,2.5,bright,ink);
    }
    for(const s of [0,8]){
      poly(c,[[-38+s,-13],[-22+s,-26],[-13+s,-22],[-26+s,-6]],p.shade);
      line(c,-38+s,-12,-32+s,-8,"#ffad58",3);
    }
    poly(c,[[-24,-9],[-8,-19],[14,-17],[22,-9],[4,7],[-12,11],[-23,3]],p.plate);
    poly(c,[[-14,-7],[4,-17],[12,-12],[5,-4],[-6,3]],p.light);
    c.beginPath();c.moveTo(1,-14);c.quadraticCurveTo(6,-32,23,-24);c.quadraticCurveTo(31,-20,27,-12);c.lineTo(15,-9);c.closePath();
    c.fillStyle=p.shade;c.fill();c.strokeStyle=ink;c.lineWidth=1.5;c.stroke();line(c,18,-16,27,-20,p.signal,2.4);
    plate(c,10,-2,31,9,gun,2);plate(c,37,-5,11,14,p.shade,2);line(c,46,-2,46,6,bright,2);
    circ(c,26,10,6.5,"#bf7549",ink,2);circ(c,26,10,3.4,bright,ink);line(c,24,10,28,10,"#f9a759",2);
  }
  function sprite(c,key,x,y,face,gunAngle,side,scale=1,phase=0,planted=false){
    const p=teams[side];c.save();c.translate(x,y);c.scale(scale,scale);
    if(key==="anvil"||key==="breach"){
      c.fillStyle="#25282255";c.beginPath();c.ellipse(0,25,40,6,0,0,Math.PI*2);c.fill();
      if(key==="anvil")fortressPortrait(c,p);else shockPortrait(c,p);
      c.restore();return;
    }
    c.save();c.translate(2,4);c.rotate(face);c.fillStyle="rgba(34,35,27,.26)";c.beginPath();c.ellipse(0,0,key==="car"?25:21,key==="spider"?22:17,0,0,Math.PI*2);c.fill();c.restore();
    c.rotate(face);
    if(key==="spider"||key==="beacon"){
      for(const s of [-1,1])for(let i=-1;i<=1;i++){
        const step=planted?0:Math.sin(phase+(i+2)*2.2+s)*2.4,ex=i*(key==="beacon"?19:22)+step,ey=s*(i===0?(key==="beacon"?23:26):(key==="beacon"?19:22));
        const ax=i*7,ay=s*6,bx=i*15+step,by=s*13;
        line(c,ax,ay,bx,by,ink,key==="beacon"?5.5:7);line(c,bx,by,ex,ey,ink,key==="beacon"?4:5);
        line(c,ax,ay,bx,by,p.plate,key==="beacon"?3.5:4.5);line(c,bx,by,ex,ey,bright,2);circ(c,bx,by,2.5,p.light,ink);
        box(c,ex-2,ey-1.5,5,3,ink);
      }
      plate(c,-14,-10,26,20,p.shade,5);
    }else if(key==="mortar"||key==="vortex"){
      for(const s of [-1,1]){
        plate(c,-21,s*14-5,42,10,ink,3);
        for(let px=-17;px<=15;px+=6)line(c,px,s*14-4,px,s*14+4,"#68706a",1.5);
      }
      plate(c,-18,-10,36,20,p.shade,4);
      plate(c,-13,-8,26,16,p.plate,3);
    }else if(key==="car"){
      for(const s of [-1,1])for(const px of [-16,7]){
        plate(c,px,s*13-4,12,8,ink,2);
        for(let k=2;k<=10;k+=3)line(c,px+k,s*13-3,px+k,s*13+2,"#717772",1.3)
      }
      poly(c,[[-23,-9],[-15,-13],[11,-12],[23,-7],[23,7],[12,12],[-16,12],[-23,8]],p.plate);
      poly(c,[[0,-8],[11,-7],[16,-4],[16,4],[10,7],[0,8]],p.light);for(let j=-6;j<=6;j+=4)line(c,-22,j,-12,j,bright);
    }else{
      for(const s of [-1,1]){
        const gait=Math.sin(phase+s*Math.PI/2)*2;
        plate(c,-11+gait,s*11-5,22,10,gun,3);
        plate(c,-7+gait,s*12-4,13,8,p.shade,2);box(c,4+gait,s*12-3,6,6,bright);
        plate(c,-8,s*8-4,14,8,p.plate);
      }
      plate(c,-15,-9,29,18,p.shade,4);
      for(const s of [-1,1]){plate(c,-11,s*13-4,16,9,p.plate,2);box(c,-9,s*13-2,4,2,p.light)}
    }
    c.rotate(gunAngle-face);
    switch(key){
      case "rail":barrel(c,-1,0,36,7,p);line(c,7,-1,29,-1,p.signal,1.5);
        for(let i=0;i<3;i++)box(c,5+i*4,-5,2,10,p.plate);break;
      case "spider":for(const s of [-1,1])barrel(c,0,s*8,25,5,p);break;
      case "mortar":plate(c,-8,-9,21,18,p.plate,4);circ(c,7,0,10,p.light,ink,2);circ(c,7,0,6,ink,p.shade,2);break;
      case "blade":for(const s of [-1,1])poly(c,[[0,s*12],[7,s*16],[24,s*15],[13,s*10],[4,s*9]],p.light);break;
      case "hook":for(const s of [-1,1])poly(c,[[4,s*6],[14,s*11],[26,s*7],[28,s*2],[19,s*5],[10,s*3]],gun);break;
      case "car":barrel(c,0,1,25,5,p);break;
      case "vortex":
        circ(c,-1,0,12,p.shade,"#b28bff",2.2);
        circ(c,-1,0,6.5,"#78e8ff",ink,1.6);
        barrel(c,5,0,22,5.5,p);break;
      case "beacon":
        barrel(c,4,0,20,3.5,p);
        circ(c,-2,0,10,p.plate,"#ffd875",2);
        poly(c,[[-2,-7],[5,0],[-2,7],[-9,0]],"#ffe899",ink);break;
    }
    if(key!=="mortar"&&key!=="vortex"&&key!=="beacon"){
      plate(c,-12,-7,key==="rail"?16:20,14,p.plate,4);
      poly(c,[[-8,-5],[0,-5],[5,-2],[4,2],[-8,3]],p.light,null);
      box(c,1,-3,4,5,ink);box(c,2,-2,2,3,p.signal);
      for(let j=-3;j<=3;j+=3)line(c,-11,j,-7,j,ink,1.6);
    }
    c.restore();
  }
  const font=(size,weight=600)=>weight+" "+size+"px 'Cascadia Code','Consolas','Microsoft YaHei',monospace";
  function label(c,t,x,y,size,col,align="left"){c.font=font(size);c.fillStyle=col;c.textAlign=align;c.fillText(t,x,y)}

  function portrait(canvas,key,large=false,side=0){
    const w=large?270:132,h=large?130:88;canvas.width=w*2;canvas.height=h*2;
    const c=canvas.getContext("2d");c.scale(2,2);
    if(large){
      for(let x=5;x<w;x+=14)for(let y=5;y<h;y+=14)box(c,x,y,1.4,1.4,"#aaba9d39");
      circ(c,w*.5,h*.51,48,null,"#a3b7a13b");c.setLineDash([3,6]);circ(c,w*.5,h*.51,55,null,"#a3b7a12c");c.setLineDash([]);
      line(c,9,h/2,w-9,h/2,"#b1c2aa21");line(c,w/2,5,w/2,h-5,"#b1c2aa21");
    }
    sprite(c,key,w*.5,h*.52,-.64,-.64,side,large?1.98:1.3,.4);
  }


  const T=THREE;
  const {W,H}=Arena, halfW=W/2, halfH=H/2;
  const FOV=32, minDistance=600, maxDistance=6800;
  const railMuzzle={length:76,height:36};
  const clamp=Arena.clamp, yAxis=new T.Vector3(0,1,0);
  const clampDistance=dist=>clamp(dist,minDistance,maxDistance);
  const worldPoint=(v,x,y,h=0)=>v.set(x-halfW,h,y-halfH);
  const ground=new T.Plane(yAxis,0), ray=new T.Raycaster(), pointer=new T.Vector2();
  const camera=new T.PerspectiveCamera(FOV,1,80,18000);
  const scratch=new T.Vector3(), delta=new T.Vector3(), projected=new T.Vector3();
  const a3=new T.Vector3(), b3=new T.Vector3(), c3=new T.Vector3();
  const rigs=[], rigCache=new Map();
  let stage, unavailable=false;

  const geo={
    box:new T.BoxGeometry(), globe:new T.SphereGeometry(1,16,9),
    dome:new T.SphereGeometry(1,24,12,0,Math.PI*2,0,Math.PI/2),
    tube:new T.CylinderGeometry(1,1,1,12), joint:new T.CylinderGeometry(1,1,1,8),
    taper:new T.CylinderGeometry(1,.65,1,10), tip:new T.ConeGeometry(1,1,6),
    torus:new T.TorusGeometry(1,.085,6,42), thickRing:new T.RingGeometry(.89,1,48),
    ring:new T.RingGeometry(.965,1,64), plane:new T.PlaneGeometry(1,1),
    diamond:new T.OctahedronGeometry(1)
  };
  const physical=(color,metalness=.26,roughness=.61)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const light=(color,intensity=1)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.48});
  const flat=(color,opacity=1,additive=false)=>new T.MeshBasicMaterial({
    color,opacity,transparent:opacity<1,depthWrite:opacity===1,
    side:T.DoubleSide,blending:additive?T.AdditiveBlending:T.NormalBlending
  });
  const metal=physical("#242d31",.5), edge=physical("#606966",.57), joint=physical("#141b1d",.35);
  const rubber=physical("#1b1e1c",.05,.94), burnt=physical("#343532",.24,.93), glass=physical("#142b32",.33,.26);
  const smoke=flat("#595548",.20);
  const palettes=teams.map(t=>({
    armor:physical(t.plate), trim:physical(t.light), shade:physical(t.shade), lamp:light(t.signal,.9),
    energy:light(t.signal,1.7), core:flat("#fff1ce"), trail:flat(t.signal,.52,true),
    aura:flat(t.signal,.24,true), ring:flat(t.signal,.80)
  }));
  const fire=light("#ffa44d",1.45);

  function group(parent,x=0,y=0,z=0){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  function part(parent,geometry,material,x=0,y=0,z=0,sx=1,sy=1,sz=1,shadow=false){
    const m=new T.Mesh(geometry,material);
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=shadow;
    parent.add(m);return m;
  }
  function armor(g,m,x,y,z,w,h,d,tilt=0,shadow=true){
    const mesh=part(g,geo.box,m,x,y,z,w,h,d,shadow);mesh.rotation.z=tilt;return mesh;
  }
  function hull(g,m,profile,depth,z=0){
    const shape=new T.Shape();
    shape.moveTo(...profile[0]);
    for(const point of profile.slice(1))shape.lineTo(...point);
    shape.closePath();
    const geometry=new T.ExtrudeGeometry(shape,{depth,bevelThickness:1.1,bevelSize:1.1,bevelSegments:1,steps:1});
    return part(g,geometry,m,0,0,z-depth/2,1,1,1,true);
  }
  function axle(g,geometry,m,x,y,z,r,length,axis="z",shadow=false){
    const mesh=part(g,geometry,m,x,y,z,r,length,r,shadow);
    if(axis==="x")mesh.rotation.z=-Math.PI/2;
    if(axis==="z")mesh.rotation.x=Math.PI/2;
    return mesh;
  }
  function connect(mesh,a,b,r=1,r2=r){
    delta.subVectors(b,a);
    const length=delta.length();
    mesh.visible=length>.001;
    if(!mesh.visible)return;
    mesh.position.copy(a).addScaledVector(delta,.5);
    mesh.quaternion.setFromUnitVectors(yAxis,delta.divideScalar(length));
    mesh.scale.set(r,length,r2);
  }
  function beam(g,m){return part(g,geo.tube,m)}
  function disc(g,m,y=1,geometry=geo.ring){
    const mesh=part(g,geometry,m,0,y);mesh.rotation.x=-Math.PI/2;return mesh;
  }
  function rim(g,m,x,y,z,r){
    const mesh=part(g,geo.torus,m,x,y,z,r,r,r);mesh.rotation.y=Math.PI/2;return mesh;
  }
  function restedRig(parent,key,side){
    const p=palettes[side], root=group(parent), frame=group(root), body=group(frame);
    const rig={key,side,root,frame,body,top:60,muzzle:undefined,legs:[],wheels:[],boosters:[],wreck:false};
    rig.laser=[beam(root,p.aura),beam(root,p.core)];
    for(const mesh of rig.laser)mesh.visible=false;
    rig.smoke=group(root,0,14);
    for(let i=0;i<3;i++)part(rig.smoke,geo.globe,smoke,0,0,0,5,6,5);
    rig.smoke.visible=false;
    if(key==="car")buildCar(rig,p);
    else if(key==="spider")buildSpider(rig,p);
    else if(key==="beacon")buildBeacon(rig,p);
    else if(key==="mortar")buildMortarTank(rig,p);
    else if(key==="vortex")buildVortex(rig,p);
    else if(key==="anvil")buildAnvil(rig,p);
    else if(key==="breach")buildBreach(rig,p);
    else buildBiped(rig,p);
    root.traverse(mesh=>{if(mesh.isMesh)mesh.userData.unit=rig});
    return rig;
  }
  function leg(rig,z,x,hipY,fat,footLength,p){
    const socket=part(rig.frame,geo.globe,joint,x,hipY,z,fat*.85,fat*.85,fat*.85);
    const upper=part(rig.frame,geo.joint,p.shade,0,0,0,1,1,1,true);
    const lower=part(rig.frame,geo.joint,p.armor,0,0,0,1,1,1,true);
    const piston=beam(rig.frame,edge);
    const knee=axle(rig.frame,geo.joint,edge,0,0,0,fat*.76,fat*1.7);
    const foot=group(rig.frame);
    armor(foot,metal,3,4,0,footLength,8,fat*1.9);
    armor(foot,p.trim,footLength*.33,7,0,footLength*.43,4,fat*1.72,-.16,false);
    rig.legs.push({z,x,hipY,fat,socket,upper,lower,piston,knee,foot});
  }
  const frames={
    rail:{torso:[-8,52,0,21,25,22],hip:36,fat:5,head:68,top:79,lean:.05,shoulder:17},
    mortar:{torso:[-4,42,0,27,24,34],hip:28,fat:6.7,head:56,top:80,lean:-.09,shoulder:22},
    blade:{torso:[9,36,0,30,17,21],hip:25,fat:4.5,head:48,top:55,lean:-.34,shoulder:17},
    hook:{torso:[1,45,0,29,26,39],hip:29,fat:7,head:61,top:72,lean:-.10,shoulder:26}
  };
  function buildBiped(rig,p){
    const f=frames[rig.key], g=rig.body, [x,y,z,w,h,d]=f.torso;
    rig.top=f.top;
    for(const sign of [-1,1])leg(rig,sign*d*.29,-5,f.hip,f.fat,rig.key==="blade"?17:21,p);
    armor(g,metal,-5,f.hip+1,0,18,11,d*.78);
    armor(g,p.armor,...f.torso,f.lean);
    armor(g,p.trim,x+w*.36,y+4,0,w*.45,8,d*.86,f.lean-.20);
    armor(g,p.shade,x-w*.43,y-2,0,8,h*.8,d*.81,f.lean);
    armor(g,glass,x+4,f.head,0,14,11,16,f.lean);
    armor(g,p.trim,x+2,f.head+6,0,16,5,18,-.13,false);
    armor(g,p.lamp,x+11,f.head+1,0,2,2.7,12,0,false);
    for(const s of [-1,1]){
      axle(g,geo.joint,joint,x-2,y+2,s*f.shoulder,8,12);
      const size=rig.key==="hook"?[22,16,20]:[17,10,13];
      armor(g,p.armor,x-3,y+9,s*f.shoulder,...size,f.lean);
      armor(g,p.trim,x-2,y+size[1]*.54+9,s*f.shoulder,Math.max(13,size[0]*.67),3,size[2]*.81,f.lean,false);
      armor(g,metal,x+1,y-8,s*f.shoulder,12,16,10,-.23);
    }
    rig.weapon=group(rig.key==="rail"?rig.frame:g);
    switch(rig.key){
      case "rail":buildRail(rig,p);break;
      case "mortar":buildMortar(rig,p);break;
      case "blade":buildBlade(rig,p);break;
      case "hook":buildHook(rig,p);break;
    }
  }
  function buildAnvil(rig,p){
    const g=rig.body;
    rig.top=67;
    for(const s of [-1,1])leg(rig,s*20,-5,24,9.8,27,p);
    armor(g,metal,-5,24,0,26,13,51);
    hull(g,p.armor,[[-26,30],[17,30],[23,42],[13,58],[-21,58],[-28,49]],53);
    armor(g,p.trim,-4,59,0,34,3,53,0,false);
    armor(g,p.shade,-22,57,0,21,19,36);
    for(const z of [-12,0,12])armor(g,edge,-23,67,z,18,2,5,0,false);
    armor(g,joint,18.6,50.3,0,2.6,6,36,.53,false);
    armor(g,p.lamp,20,50.1,0,1.7,2.15,29,.53,false);
    hull(g,p.trim,[[13,55],[17,55],[21,52],[19,51]],40);
    for(const s of [-1,1]){
      hull(g,p.shade,[[-25,26],[8,26],[12,34],[8,51],[-20,53],[-28,45]],24,s*34);
      armor(g,p.armor,-7,49,s*35,28,6,23,-.10);
      armor(g,p.trim,-12,53,s*34,16,2.4,13,-.10,false);
      for(const dz of [-5,5])armor(g,edge,-1,38,s*34+dz,14,2.3,3,0,false);
    }
    rig.weapon=group(g);
    armor(rig.weapon,p.armor,18,32,31,27,14,17);
    armor(rig.weapon,p.trim,19,40,31,17,3,13,0,false);
    axle(rig.weapon,geo.tube,metal,31,33,31,5.1,22,"x",true);
    axle(rig.weapon,geo.joint,edge,41,33,31,6.4,7,"x");
    axle(rig.weapon,geo.tube,joint,44.6,33,31,3.9,.8,"x");
    rig.muzzle=group(rig.weapon,45,33,31);
    const shield=rig.shield=group(rig.root);
    const radius=33, arc=2.3, start=Math.PI/2-arc/2;
    const panel=new T.CylinderGeometry(radius,radius,55,36,1,true,start,arc);
    const band=new T.CylinderGeometry(radius+.8,radius+.8,2.1,36,1,true,start,arc);
    const steel=new T.CylinderGeometry(radius+.45,radius+.45,6.3,36,1,true,start,arc);
    const cap=new T.RingGeometry(radius-2.2,radius+1.4,36,1,-arc/2,arc);
    const emitter=physical(teams[rig.side].shade,.48);emitter.side=T.DoubleSide;
    const shieldLight=flat(teams[rig.side].signal);
    part(shield,panel,flat(teams[rig.side].plate,.46),0,33);
    for(const y of [5.5,60.5]){
      part(shield,steel,emitter,0,y);
      part(shield,cap,emitter,0,y+3.15).rotation.x=Math.PI/2;
      part(shield,band,shieldLight,0,y);
    }
    for(let i=0;i<=4;i++){
      const a=-arc/2+arc*i/4,x=radius*Math.cos(a),z=radius*Math.sin(a),outer=i===0||i===4;
      armor(shield,emitter,x,33,z,3.5,54,outer?4.6:2.5,0,false).rotation.y=-a;
      armor(shield,shieldLight,x*1.017,33,z*1.017,2.5,49,outer?2.6:1.3,0,false).rotation.y=-a;
    }
  }
  function buildBreach(rig,p){
    const g=rig.body;
    rig.top=68;
    for(const s of [-1,1]){
      leg(rig,s*12,-6,32,4.5,17,p);
      const l=rig.legs[rig.legs.length-1];
      l.hock=axle(rig.frame,geo.joint,edge,0,0,0,4.3,8);
      l.ankle=part(rig.frame,geo.joint,p.shade,0,0,0,1,1,1,true);
      const pod=group(g,-18,45,s*11);pod.rotation.z=.92;
      hull(pod,p.shade,[[-13,-6],[8,-6],[14,-2],[11,6],[-12,6]],12);
      armor(pod,p.trim,-1,7,0,15,2.5,10,0,false);
      axle(pod,geo.joint,metal,-14,0,0,5.7,5,"x");
      rim(pod,fire,-17,0,0,4.1);
      const jet=part(pod,geo.diamond,p.trail,-22,0,0,7,2.8,2.8);
      rig.boosters.push(jet);
      armor(g,p.armor,6,43,s*15,15,8,9,-.43);
      armor(g,metal,12,34,s*14,17,7,6,-.27);
    }
    armor(g,metal,-5,31,0,14,10,22);
    hull(g,p.armor,[[-15,32],[7,32],[22,45],[14,51],[-3,49],[-13,44]],22);
    hull(g,p.trim,[[4,50],[14,54],[24,46],[19,44]],16);
    const helmet=group(g,10,52);helmet.rotation.z=-.23;
    part(helmet,geo.globe,p.shade,3,4,0,12,8,9.3,true);
    part(helmet,geo.dome,p.trim,3,5,0,11.7,7.5,9.1);
    armor(helmet,glass,12.4,4,0,4.4,5.5,12.4,.31,false);
    armor(helmet,p.lamp,14.5,4.5,0,1.6,2.1,10.2,.31,false);
    rig.weapon=group(g);
    const gun=rig.weapon;
    armor(gun,p.shade,22,34,0,25,10,14);
    axle(gun,geo.tube,metal,38,34,0,4.9,21,"x",true);
    axle(gun,geo.tube,edge,25,25,0,8,14,"z",true);
    for(const z of [-7.5,7.5]){
      axle(gun,geo.joint,fire,25,25,z,7,1.8,"z");
      axle(gun,geo.joint,metal,25,25,z*1.17,4.8,1.4,"z");
    }
    armor(gun,edge,48,34,0,12,12,18);
    armor(gun,joint,54.2,34,0,.8,8.2,13,0,false);
    for(const z of [-4,0,4])armor(gun,metal,49,40.1,z,6,1,2.3,0,false);
    armor(gun,fire,53,38.8,0,3,1.2,12,0,false);
    rig.muzzle=group(gun,55,34,0);
  }
  function buildRail(rig,p){
    const g=rig.weapon;
    armor(g,p.armor,0,38,0,36,17,19);
    armor(g,metal,29,34,0,67,8,14);
    for(const z of [-6,6]){
      armor(g,edge,43,37,z,64,5,4.6);
      armor(g,p.trim,55,40,z,37,2,3,0,false);
      armor(g,p.energy,69,37,z*1.34,11,2,2,0,false);
    }
    armor(g,p.shade,43,33,0,11,11,19);
    rig.muzzle=group(g,railMuzzle.length,railMuzzle.height,0);
    rig.capacitor=light(teams[rig.side].signal,.15);
    for(const z of [-8,8]){
      armor(rig.body,p.shade,-18,63,z,13,24,9,-.16);
      for(let i=0;i<4;i++){
        armor(rig.body,metal,-20,55+i*6.6,z,16,4.2,13,0,false);
        armor(rig.body,rig.capacitor,-23,56+i*6.6,z,11,2.1,14,0,false);
      }
    }
  }
  function buildMortar(rig,p){
    const g=rig.weapon;
    g.position.set(-7,42,0);
    axle(g,geo.joint,p.shade,0,0,0,12,21,"z",true);
    const tube=group(g);tube.rotation.z=55*Math.PI/180;
    axle(tube,geo.tube,p.armor,17,0,0,10,37,"x",true);
    axle(tube,geo.joint,edge,31,0,0,12,8,"x",true);
    axle(tube,geo.tube,joint,35.25,0,0,8.2,1,"x");
    rim(tube,p.trim,35.8,0,0,9.1);
    rig.muzzle=group(tube,36,0,0);
    rig.dish=group(rig.body,-12,65,20);
    axle(rig.body,geo.joint,metal,-12,60,20,3,13,"y");
    const dish=group(rig.dish);dish.rotation.z=-.66;
    part(dish,geo.dome,edge,0,0,0,10,4.8,10);
    const lip=part(dish,geo.torus,p.trim,0,.3,0,10,10,10);lip.rotation.x=Math.PI/2;
    rig.uplink=light(teams[rig.side].signal,.55);
    part(dish,geo.globe,rig.uplink,0,5,0,3.7,2.3,3.7);
  }
  function buildBlade(rig,p){
    rig.blades=[];
    for(const s of [-1,1]){
      const arm=group(rig.weapon,7,29,s*23);
      armor(arm,p.shade,-1,0,0,19,10,9,-.3);
      const slash=group(arm,5,0,0);slash.rotation.y=-s*.24;slash.rotation.z=.16;
      armor(slash,p.trail,-11,0,0,40,7,6,0,false);
      const point=axle(slash,geo.tip,p.energy,-33,0,0,4,20,"x");point.rotation.z=Math.PI/2;
      armor(slash,p.energy,-11,0,0,38,2.8,2.8,0,false);
      rig.blades.push(arm);
      const booster=group(rig.body,-15,45,s*10);booster.rotation.z=.25;
      axle(booster,geo.joint,p.armor,0,0,0,7,19,"x",true);
      rim(booster,p.trim,-10,0,0,5);
      rig.boosters.push(part(booster,geo.diamond,p.trail,-15,0,0,9,4,4));
    }
  }
  function buildHook(rig,p){
    const g=rig.weapon;
    armor(g,p.armor,16,36,26,37,19,20,.09);
    armor(g,p.shade,13,35,-25,16,17,15,-.08);
    axle(g,geo.joint,edge,3,55,26,12,12,"z",true);
    axle(g,geo.tube,joint,3,55,33,9,3,"z");
    for(const x of [1,6,11])armor(g,p.trim,x,55,35,2,13,2,0,false);
    axle(g,geo.tube,metal,36,35,26,7,19,"x",true);
    rim(g,p.energy,45,35,26,5);
    for(const s of [-1,1])armor(g,p.trim,44,35,26+s*8,16,7,4,-s*.08);
    rig.muzzle=group(g,50,35,26);
  }


  function buildTreads(rig,p,length=58,width=46){
    const g=rig.body;
    const zTrack=width/2;
    for(const s of [-1,1]){
      armor(g,rubber,0,10,s*zTrack,length,14,13);
      armor(g,p.shade,0,17,s*zTrack,length+4,6,15);
      armor(g,p.trim,0,20,s*(zTrack+2),length-6,2.2,8,0,false);
      for(const rx of [-length*.36,-length*.12,length*.12,length*.36]){
        const wheel=group(rig.frame,rx,7.5,s*zTrack);
        axle(wheel,geo.tube,edge,0,0,0,6.5,14,"z");
        axle(wheel,geo.joint,p.armor,0,0,s*7.2,3.4,1.6,"z");
        rig.wheels.push(wheel);
      }
    }
    armor(g,metal,0,15,0,length-8,12,width-10);
    armor(g,p.armor,0,24,0,length-6,12,width-8);
    armor(g,p.trim,length*.32,26,0,14,5,width-14,-.22);
    armor(g,p.lamp,length*.45,23,0,2.2,3.5,width-20,0,false);
  }
  function buildMortarTank(rig,p){
    rig.top=62;
    buildTreads(rig,p,58,46);
    rig.weapon=group(rig.body,-3,32,0);
    const g=rig.weapon;
    axle(g,geo.joint,metal,0,-1,0,16,7,"y");
    armor(g,p.armor,-4,7,0,30,15,28);
    armor(g,p.trim,-6,15,0,22,3,24,0,false);
    axle(g,geo.joint,p.shade,3,10,0,11,22,"z",true);
    const tube=group(g,3,10,0);tube.rotation.z=54*Math.PI/180;
    axle(tube,geo.tube,p.armor,17,0,0,9.5,36,"x",true);
    axle(tube,geo.joint,edge,31,0,0,11.5,8,"x",true);
    axle(tube,geo.tube,joint,35,0,0,7.8,1,"x");
    rim(tube,p.trim,35.6,0,0,8.8);
    rig.muzzle=group(tube,36,0,0);
    rig.dish=group(rig.body,-21,44,16);
    axle(rig.body,geo.joint,metal,-21,37,16,2.8,14,"y");
    const dish=group(rig.dish);dish.rotation.z=-.66;
    part(dish,geo.dome,edge,0,0,0,9.5,4.6,9.5);
    const lip=part(dish,geo.torus,p.trim,0,.3,0,9.5,9.5,9.5);lip.rotation.x=Math.PI/2;
    rig.uplink=light(teams[rig.side].signal,.55);
    part(dish,geo.globe,rig.uplink,0,5,0,3.5,2.2,3.5);
  }
  function buildVortex(rig,p){
    rig.top=56;
    buildTreads(rig,p,62,52);
    rig.weapon=group(rig.body,2,32,0);
    const g=rig.weapon;
    axle(g,geo.joint,metal,0,-1,0,17,7,"y");
    armor(g,p.armor,-2,8,0,28,15,30);
    armor(g,p.shade,-10,12,0,16,13,34);
    const coilMat=light("#a87bff",1.55),coreMat=light("#68f2ff",1.8);
    rig.coils=[];
    for(const s of [-1,1]){
      const ring=part(g,geo.torus,coilMat,-4,13,s*19,10,10,10);
      ring.rotation.y=Math.PI/2;
      rig.coils.push(ring);
    }
    const orb=part(g,geo.globe,coreMat,-2,22,0,7.5,7.5,7.5);
    rig.coils.push(orb);
    axle(g,geo.tube,metal,20,7,0,5.2,26,"x",true);
    axle(g,geo.joint,edge,30,7,0,6.8,7,"x");
    rim(g,coilMat,34,7,0,5.2);
    rig.muzzle=group(g,36,7,0);
  }
  function buildBeacon(rig,p){
    const g=rig.body;
    rig.top=72;
    part(g,geo.globe,p.armor,-2,24,0,18,11,18,true);
    armor(g,p.shade,-2,18,0,30,8,30);
    const gold=light("#ffd56b",1.45);
    rig.prism=group(g,-2,42,0);
    axle(g,geo.joint,metal,-2,31,0,6,14,"y");
    const halo1=part(rig.prism,geo.torus,gold,0,0,0,14,14,14);halo1.rotation.x=Math.PI/2;
    const halo2=part(rig.prism,geo.torus,p.energy,0,8,0,10,10,10);halo2.rotation.x=Math.PI/2;
    part(rig.prism,geo.diamond,gold,0,10,0,7,14,7);
    rig.prismLight=gold;
    rig.weapon=group(g,4,29,0);
    armor(rig.weapon,p.trim,4,2,0,12,6,10);
    axle(rig.weapon,geo.tube,edge,18,2,0,2.5,20,"x",true);
    rig.muzzle=group(rig.weapon,28,2,0);
    for(const sign of [-1,1])for(const row of [-1,0,1]){
      const x=row*10,z=sign*14;
      const upper=part(rig.frame,geo.joint,p.armor,0,0,0,1,1,1,true);
      const lower=part(rig.frame,geo.joint,metal,0,0,0,1,1,1,true);
      const piston=beam(rig.frame,edge);
      const knee=axle(rig.frame,geo.joint,p.trim,0,0,0,4.5,6.5);
      const socket=part(g,geo.globe,joint,x,22,z,4.8,4.8,4.8);
      const foot=group(rig.frame);
      armor(foot,p.shade,0,3.5,0,9,6.5,8,-.16);
      const claw=part(foot,geo.tip,p.energy,0,4,sign*2,2.6,6,2.6);
      claw.visible=false;
      rig.legs.push({x,z,row,sign,upper,lower,piston,knee,socket,foot,claw});
    }
  }
  function buildSpider(rig,p){
    const g=rig.body;
    rig.top=48;
    part(g,geo.globe,p.armor,-4,24,0,23,13,22,true);
    armor(g,p.shade,-5,17,0,38,9,38);
    armor(g,p.trim,-18,26,0,12,7,29,.12,false);
    rig.weapon=group(g,0,31);
    axle(rig.weapon,geo.joint,metal,0,-2,0,15,8,"y");
    part(rig.weapon,geo.dome,p.armor,-5,0,0,17,16,16,true);
    armor(rig.weapon,p.trim,-4,11,0,17,5,16,-.12,false);
    armor(rig.weapon,p.lamp,9,7,0,4,3.5,16,0,false);
    for(const z of [-9,9]){
      axle(rig.weapon,geo.joint,p.shade,13,3,z,6.7,19,"x",true);
      axle(rig.weapon,geo.tube,metal,27,3,z,4.5,28,"x",true);
      axle(rig.weapon,geo.joint,edge,37,3,z,5.3,7,"x");
      rim(rig.weapon,p.trim,41,3,z,3.9);
    }
    rig.muzzle=group(rig.weapon,41,3,0);
    for(const sign of [-1,1])for(const row of [-1,0,1]){
      const x=row*11,z=sign*16;
      const upper=part(rig.frame,geo.joint,p.armor,0,0,0,1,1,1,true);
      const lower=part(rig.frame,geo.joint,metal,0,0,0,1,1,1,true);
      const piston=beam(rig.frame,edge);
      const knee=axle(rig.frame,geo.joint,p.trim,0,0,0,5.7,8);
      const socket=part(g,geo.globe,joint,x,22,z,5.8,5.8,5.8);
      const foot=group(rig.frame);
      armor(foot,p.shade,0,4,0,11,8,10,-.19);
      const claw=part(foot,geo.tip,p.energy,0,5,sign*2,3.4,9,3.4);
      claw.rotation.z=Math.PI;
      rig.legs.push({x,z,row,sign,upper,lower,piston,knee,socket,foot,claw});
    }
  }
  function buildCar(rig,p){
    const g=rig.body;rig.top=45;
    armor(g,metal,-3,13,0,67,13,38);
    armor(g,p.armor,4,22,0,52,11,38);
    armor(g,p.trim,25,24,0,28,8,35,-.20);
    armor(g,metal,34,16,0,11,7,44,-.08);
    armor(g,glass,3,28,0,19,12,26,-.30);
    armor(g,p.shade,-17,27,0,17,9,29,.15);
    for(const s of [-1,1]){
      armor(g,p.shade,-3,20,s*21,49,8,5,-.04);
      armor(g,p.trim,-6,24,s*16,29,3,3,-.12,false);
      armor(g,p.trim,-16,30,s*16,10,3,3,.42,false);
      armor(g,p.lamp,38,19,s*13,2.5,3.8,8,0,false);
      axle(g,geo.tube,metal,-32,22,s*12,5.5,13,"x");
      rim(g,fire,-38,22,s*12,4);
      rig.boosters.push(part(g,geo.diamond,p.trail,-48,22,s*12,15,5,5));
      for(const x of [-24,25]){
        const wheel=group(rig.frame,x,11,s*24);
        axle(wheel,geo.tube,rubber,0,0,0,10.7,12,"z",true);
        axle(wheel,geo.joint,edge,0,0,s*6.1,6.2,2,"z");
        axle(wheel,geo.joint,p.armor,0,0,s*7.4,3.5,2,"z");
        for(let i=0;i<10;i++){
          const a=i*Math.PI/5;
          const tread=armor(wheel,rubber,10.3*Math.cos(a),10.3*Math.sin(a),0,2.7,3.5,12.6,a,false);
          tread.rotation.y=i%2?.1:-.1;
        }
        rig.wheels.push(wheel);
      }
    }
    rig.weapon=group(g,-7,34);
    axle(rig.weapon,geo.joint,metal,0,0,0,11,7,"y");
    armor(rig.weapon,p.armor,1,4,0,16,9,16,-.10);
    axle(rig.weapon,geo.tube,edge,16,3,0,3,22,"x",true);
    axle(rig.weapon,geo.joint,metal,26,3,0,3.9,7,"x");
    rig.muzzle=group(rig.weapon,30,3,0);
  }

  function bipedPose(rig,u,gait,stride){
    const stomp=rig.key==="anvil"?1.4:rig.key==="blade"?2.8:2;
    const bob=(1-Math.cos(gait*2))*stomp*.55*stride;
    rig.body.position.y=bob;
    rig.body.rotation.x=Math.sin(gait)*.055*stride;
    for(const [i,l] of rig.legs.entries()){
      const cycle=gait+i*Math.PI, swing=Math.sin(cycle)*stride;
      l.socket.position.y=l.hipY+bob;
      a3.copy(l.socket.position);
      b3.set(l.x+7+swing*6,l.hipY*.55+bob*.5,l.z);
      c3.set(l.x+swing*13,Math.max(0,Math.cos(cycle))*7*stride,l.z);
      connect(l.upper,a3,b3,l.fat);
      l.knee.position.copy(b3);l.foot.position.copy(c3);
      c3.y+=5;
      connect(l.lower,b3,c3,l.fat*.83);
      b3.z+=Math.sign(l.z)*l.fat*.74;c3.z=b3.z;
      connect(l.piston,b3,c3,1.4);
    }
  }
  function breachPose(rig,gait,stride){
    const bob=(1-Math.cos(2*gait))*.95*stride;
    rig.body.position.y=bob;
    rig.body.rotation.z=-.11*stride;
    for(const [i,l] of rig.legs.entries()){
      const phase=gait+i*Math.PI;
      const swing=Math.sin(phase)*stride*13;
      const lift=Math.max(0,Math.cos(phase))*stride*9;
      a3.set(l.x,l.hipY+bob,l.z);
      b3.set(5+swing*.45,22+lift*.3,l.z);
      c3.set(-10+swing*.75,12+lift*.7,l.z);
      l.socket.position.copy(a3);
      l.knee.position.copy(b3);
      l.hock.position.copy(c3);
      connect(l.upper,a3,b3,l.fat);
      connect(l.lower,b3,c3,3.6);
      l.foot.position.set(1+swing,lift,l.z);
      a3.copy(l.foot.position);a3.y+=5;
      connect(l.ankle,c3,a3,3.4);
      b3.z+=Math.sign(l.z)*3.2;c3.z=b3.z;
      connect(l.piston,b3,c3,1.2);
    }
    for(const jet of rig.boosters){
      jet.visible=true;jet.scale.x=4.5+stride*(5+Math.sin(gait*3)*1.6);
    }
  }
  function spiderPose(rig,u,gait,stride){
    const planted=u.anchor!=="mobile", crouch=planted?-8:0;
    rig.body.position.y=crouch;
    for(const l of rig.legs){
      const cycle=gait+(l.row+1+(l.sign>0?1:0))*Math.PI;
      const swing=planted?0:Math.sin(cycle)*stride*7;
      const lift=planted?0:Math.max(0,Math.cos(cycle))*6*stride;
      a3.set(l.x,22+crouch,l.z);
      b3.set(l.x*1.67+swing*.5,27+crouch*.65,l.sign*(30+(planted?3:0)));
      c3.set(l.x*2.3+swing,lift,l.sign*(l.row===0?46:39)+(planted?l.sign*5:0));
      l.knee.position.copy(b3);l.foot.position.copy(c3);
      l.claw.visible=planted;l.claw.position.y=3.8+Math.sin(u.setup*8)*.5;
      connect(l.upper,a3,b3,5.1);
      c3.y+=4;
      connect(l.lower,b3,c3,3.7);
      b3.x+=3;c3.x+=3;
      connect(l.piston,b3,c3,1.25);
    }
    rig.top=48+crouch;
  }
  function wreckPose(rig,dead){
    if(rig.wreck===dead)return;
    rig.wreck=dead;
    rig.frame.scale.y=dead?.38:1;
    rig.frame.rotation.z=dead?-.19:0;
    rig.frame.traverse(mesh=>{
      if(!mesh.isMesh)return;
      if(dead){mesh.userData.armor=mesh.material;mesh.material=burnt}
      else mesh.material=mesh.userData.armor;
    });
    rig.smoke.visible=dead;
    if(dead){
      if(rig.shield)rig.shield.visible=false;
      if(rig.flash)rig.flash.visible=false;
      for(const mesh of rig.laser)mesh.visible=false;
      for(const m of rig.boosters)m.visible=false;
    }
  }
  function updateRig(rig,u,w,advance){
    worldPoint(rig.root.position,u.x,u.y);
    rig.root.rotation.y=-u.face;
    const dead=u.hp<=0;
    wreckPose(rig,dead);
    if(dead){
      rig.smoke.children.forEach((m,i)=>{
        const p=(w.time*.7+i/3)%1;
        m.position.set(-p*9,p*24,i*4-p*8);m.scale.setScalar(4+p*8);
      });
      return;
    }
    const speed=Math.hypot(u.vx,u.vy), stride=Math.min(1,speed/64);
    if(rig.weapon)rig.weapon.rotation.y=u.face-u.gun;
    if(u.m.frame==="轮式"||u.m.frame==="履带"){
      const rolling=u.vx*Math.cos(u.face)+u.vy*Math.sin(u.face);
      rig.spin=(rig.spin-rolling/11*advance)%(2*Math.PI);
      for(const wheel of rig.wheels)wheel.rotation.z=rig.spin;
      for(const m of rig.boosters){m.visible=speed>30;m.scale.x=5+speed*.075+Math.sin(w.time*55)*2}
    }else if(u.m.frame==="六足")spiderPose(rig,u,u.travel*.115,stride);
    else if(u.key==="breach"){
      breachPose(rig,u.travel*.138,stride);
      if(u.dash?.breach)for(const jet of rig.boosters)jet.scale.x=18+Math.sin(w.time*60)*4;
    }
    else bipedPose(rig,u,u.travel*(u.key==="anvil"?.092:.124),stride);
    if(rig.coils){
      const spinning=w.time*(u.skill>4?7:2.4);
      rig.coils[0].rotation.x=spinning;rig.coils[1].rotation.x=-spinning;
      rig.coils[2].scale.setScalar(7.5+Math.sin(w.time*8)*1.1);
    }
    if(rig.prism){
      const linked=u.linkTarget!=null;
      rig.prism.rotation.y=w.time*(linked?4.8:1.4);
      rig.prism.position.y=42+Math.sin(w.time*(linked?6:2.5))*(linked?2.8:1.2);
      rig.prismLight.emissiveIntensity=linked?2.2+Math.sin(w.time*14)*.6:1.0;
    }
    if(rig.shield)rig.shield.visible=u.shield>0&&(u.shield/u.shieldMax>.18||Math.sin(w.time*51)>-.62);
    if(rig.capacitor)rig.capacitor.emissiveIntensity=.12+u.charge*3.5;
    if(rig.dish){
      rig.dish.rotation.y=w.time*(w.marks[u.side]?5:2);
      rig.uplink.emissiveIntensity=w.marks[u.side]?1.4+Math.sin(w.time*19):.42;
    }
    if(rig.blades){
      const striking=u.cd>u.m.reload*.57, swing=striking?(u.cd/u.m.reload-.57)/.43:0;
      for(let i=0;i<2;i++){
        rig.blades[i].rotation.y=(i?1:-1)*(u.dash?-.24:swing*2.45);
        rig.blades[i].rotation.z=u.dash?.1:-swing*.36;
      }
      for(const m of rig.boosters)m.visible=!!u.dash;
    }
    if(rig.muzzle){
      // Projectiles use Arena positions. The short initial segment bridges the
      // engine's centre launch point to the visible muzzle, then rejoins its path.
      const elapsed=u.m.reload-u.cd;
      rig.flash.visible=u.stats.shots>0&&elapsed>=0&&elapsed<.065;
      if(rig.flash.visible)rig.flash.scale.setScalar(1+(.065-elapsed)*12);
    }
  }

  function landscape(){
    const canvas=document.createElement("canvas");
    canvas.width=Math.round(W*1.5);canvas.height=Math.round(H*1.5);
    const c=canvas.getContext("2d");c.scale(canvas.width/W,canvas.height/H);
    const sand=c.createLinearGradient(0,0,W,H);
    sand.addColorStop(0,"#ac9c77");sand.addColorStop(.48,"#d3bd92");sand.addColorStop(1,"#b5a17a");
    box(c,0,0,W,H,sand);
    let seed=92458;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<43000;i++){
      const x=random()*W,y=random()*H;
      box(c,x,y,random()*3.6+.6,random()*1.7+.5,random()<.5?"#5744262c":"#fff4d335");
    }
    for(let n=0;n<21;n++){
      const x=random()*W,y=random()*H,r=random()*110+34,aspect=1.3+random()*.8;
      for(let i=0;i<7;i++){
        c.beginPath();
        for(let a=0;a<=64;a++){
          const angle=a*Math.PI/32,size=r+i*11+12*Math.sin(3*angle+n)+7*Math.cos(5*angle-n);
          const px=x+Math.cos(angle)*size*aspect,py=y+Math.sin(angle)*size*.75;
          if(a)c.lineTo(px,py);else c.moveTo(px,py);
        }
        c.strokeStyle="#55483128";c.lineWidth=1.25;c.stroke();
      }
    }
    for(let x=100;x<W;x+=100)line(c,x,0,x,H,x%200?"#48473626":"#48473647",x%200?1.2:1.8);
    for(let y=100;y<H;y+=100)line(c,0,y,W,y,y%200?"#48473626":"#48473647",y%200?1.2:1.8);
    c.setLineDash([13,14]);
    line(c,W/2,34,W/2,H-34,"#4c48388a",2.4);
    c.setLineDash([]);
    c.strokeStyle="#534d3b91";c.lineWidth=2;c.strokeRect(30,29,W-60,H-58);
    for(let i=0;i<Math.floor(W/200);i++){
      const char=String.fromCharCode(65+i),x=100+i*200;
      for(const y of [22,H-12])label(c,char,x,y,17,"#504a38","center");
    }
    for(let i=0;i<Math.floor(H/200);i++){
      const s=String(i+1).padStart(2,"0");
      for(const x of [15,W-15])label(c,s,x,106+i*200,15,"#504a38","center");
    }
    for(const r of [52,83,113])circ(c,W/2,H/2,r,null,"#5147316e",r===83?3:1.9);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=Math.cos(a),y=Math.sin(a);
      line(c,W/2+x*117,H/2+y*117,W/2+x*132,H/2+y*132,"#51473191",2.5);
    }
    line(c,W/2-28,H/2,W/2+28,H/2,"#51473191",2);
    line(c,W/2,H/2-28,W/2,H/2+28,"#51473191",2);
    const sx=58,sy=H-60;
    for(let i=0;i<4;i++)box(c,sx+i*50,sy-4,50,8,i%2?"#e2cda1":"#504a38");
    c.strokeStyle="#504a38";c.strokeRect(sx,sy-4,200,8);
    label(c,"200 m · 全场 "+W+" × "+H+" m",sx+217,sy+6,18,"#504a38");
    return canvas;
  }
  function texture(canvas){
    const map=new T.CanvasTexture(canvas);
    map.encoding=T.sRGBEncoding;
    map.anisotropy=Math.min(8,stage.renderer.capabilities.getMaxAnisotropy());
    return map;
  }
  function groundText(g,value,x,y,width,color,size=29){
    const c=document.createElement("canvas");c.width=1024;c.height=128;
    const ctx=c.getContext("2d");
    label(ctx,value,512,81,size*3,color,"center");
    const m=new T.MeshBasicMaterial({map:texture(c),transparent:true,depthWrite:false});
    const mesh=part(g,geo.plane,m,x-halfW,1.6,y-halfH,width,width/8);
    mesh.rotation.x=-Math.PI/2;
  }
  function deployment(scene){
    const g=group(scene),d=Arena.deployZone;
    const width=d.maxX-d.minX,depth=d.maxY-d.minY;
    for(const side of [0,1]){
      const x=side?W-(d.minX+d.maxX)/2:(d.minX+d.maxX)/2,z=(d.maxY+d.minY)/2;
      const zone=group(g,x-halfW,0,z-halfH),p=palettes[side];
      const mat=flat(teams[side].shade,.14);
      const tint=part(zone,geo.plane,mat,0,.9,0,width,depth);
      tint.rotation.x=-Math.PI/2;
      for(const s of [-1,1]){
        armor(zone,p.aura,0,1,s*depth/2,width+8,.65,11,0,false);
        armor(zone,p.aura,s*width/2,1,0,11,.65,depth,0,false);
        armor(zone,p.ring,0,1.35,s*depth/2,width+2,.65,2.8,0,false);
        armor(zone,p.ring,s*width/2,1.35,0,2.8,.65,depth,0,false);
        for(const t of [-1,1]){
          armor(zone,p.ring,s*(width/2-17),1.6,t*depth/2,35,.8,7,0,false);
          armor(zone,p.ring,s*width/2,1.6,t*(depth/2-17),7,.8,35,0,false);
        }
      }
      groundText(g,side?"敌方部署区  /  DEPLOYMENT":"我方部署区  /  DEPLOYMENT",x,d.maxY-53,475,side?"#67361f":"#224b46",26);
      groundText(g,side?"后方机动纵深  →":"←  后方机动纵深",side?W-d.minX/2:d.minX/2,z,390,"#5d513d",25);
      groundText(g,d.minX+" m",side?W-d.minX/2:d.minX/2,z+49,240,"#5d513d",20);
    }
    return g;
  }
  function buildGround(scene){
    const sand=physical("#ffffff",.02,.94);
    sand.map=texture(landscape());
    // Sample the original canvas even when both side panels shrink the battlefield.
    sand.map.generateMipmaps=false;
    sand.map.minFilter=T.LinearFilter;
    sand.map.anisotropy=1;
    const floor=part(scene,geo.plane,sand,0,0,0,W,H);
    floor.receiveShadow=true;floor.rotation.x=-Math.PI/2;
    const frame=physical("#46483a",.45,.65), bevel=physical("#827356",.57,.56), base=physical("#30362e",.35,.83);
    base.polygonOffset=true;base.polygonOffsetFactor=2;base.polygonOffsetUnits=2;
    armor(scene,base,0,-28,0,W+41,28,H+41,0,false);
    for(const s of [-1,1]){
      armor(scene,frame,0,-7,s*(halfH+8),W+32,14,16,0,false);
      armor(scene,frame,s*(halfW+8),-7,0,16,14,H+32,0,false);
      const long=armor(scene,bevel,0,-.5,s*(halfH+8),W+22,4,11,0,false);long.rotation.x=s*.3;
      armor(scene,bevel,s*(halfW+8),-.5,0,11,4,H+22,-s*.3,false);
    }
    const basin=part(scene,geo.plane,physical("#514e3b",.02,1),0,-38,0,23000,23000);
    basin.rotation.x=-Math.PI/2;
    let seed=273;
    const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const strata=[physical("#565140",.02,1),physical("#625944",.02,1),physical("#414438",.02,1)];
    const duneGeo=new T.IcosahedronGeometry(1,0);
    for(let i=0;i<42;i++){
      const angle=i*2.39996, radius=1880+rng()*5400;
      const peak=part(scene,duneGeo,strata[i%3],Math.cos(angle)*radius,-62,Math.sin(angle)*radius,180+rng()*650,50+rng()*260,130+rng()*450);
      peak.rotation.y=angle+rng();
    }
    for(const c of Arena.cover)armor(scene,frame,c.x+c.w/2-halfW,20,c.y+c.h/2-halfH,c.w,40,c.h);
  }


  function pool(parent,make){
    const items=[];
    let used=0;
    return {
      reset(){used=0},
      take(){
        if(used===items.length)items.push(make(parent));
        const item=items[used++];item.root.visible=true;return item;
      },
      hide(){for(let i=used;i<items.length;i++)items[i].root.visible=false}
    };
  }
  function makeEffectPools(scene,side){
    const p=palettes[side], impact=flat("#ffaf56",.48,true);
    return {
      shot:pool(scene,g=>{
        const root=group(g), head=part(root,geo.diamond,p.core), glow=part(root,geo.globe,p.aura);
        return {root,head,glow,tail:beam(root,p.trail),cord:beam(root,p.trail),hook:group(root)};
      }),
      shell:pool(scene,g=>{
        const root=group(g);
        return {root,head:part(root,geo.globe,p.core),halo:part(root,geo.globe,impact),
          danger:disc(root,p.ring,2,geo.thickRing),pulse:disc(root,p.trail,2.3),
          warning:disc(root,flat("#cd692e",.15),1.65,new T.CircleGeometry(1,40)),
          coreFill:disc(root,flat("#ff5a2b",.28),1.82,new T.CircleGeometry(1,32)),
          coreRing:disc(root,flat("#ffd08a",.92),2.15,geo.ring),
          trail:Array.from({length:7},()=>beam(root,impact))};
      }),
      beam:pool(scene,g=>{
        const root=group(g);
        return {root,glow:beam(root,p.aura),core:beam(root,p.core),
          ribbons:Array.from({length:4},()=>beam(root,p.trail)),
          shock:disc(root,p.trail,2,geo.thickRing),cut:rim(root,p.trail,0,0,0,1)};
      }),
      blast:pool(scene,g=>{
        const root=group(g);
        return {root,ring:disc(root,p.ring,1.4,geo.thickRing),echo:disc(root,impact,1.7,geo.thickRing),
          dome:part(root,geo.dome,impact),spark:part(root,geo.diamond,p.core)};
      }),
      well:pool(scene,g=>{
        const root=group(g);
        return {root,area:disc(root,flat("#8e5cff",.18),1.55,new T.CircleGeometry(1,48)),
          outer:disc(root,flat("#b88cff",.85),2.05,geo.thickRing),
          inner:disc(root,flat("#66f0ff",.78),2.3,geo.ring),
          core:part(root,geo.globe,flat("#a685ff",.72,true))};
      }),
      link:pool(scene,g=>{
        const root=group(g);
        return {root,glow:beam(root,flat("#ffd96e",.34,true)),core:beam(root,flat("#fff6c4",.92,true))};
      })
    };
  }
  function addFlash(rig){
    const p=palettes[rig.side];
    rig.flash=group(rig.muzzle);
    axle(rig.flash,geo.tip,rig.key==="breach"||rig.key==="mortar"?fire:p.energy,7,0,0,6,16,"x");
    part(rig.flash,geo.globe,p.aura,3,0,0,10,8,8);
  }
  function shellPoint(v,s,t){
    return worldPoint(v,s.ox+(s.x-s.ox)*t,s.oy+(s.y-s.oy)*t,67*(1-t)+940*t*(1-t));
  }
  function showShell(s){
    const e=stage.effects[s.side].shell.take();
    const total=s.totalDelay||(typeof Atlas!=="undefined"&&Atlas.mortarBlast?Atlas.mortarBlast.delay:1.15);
    const p=clamp(1-s.left/total,0,1);
    const inner=s.innerRadius||(typeof Atlas!=="undefined"&&Atlas.mortarBlast?Atlas.mortarBlast.innerRadius:24);
    shellPoint(e.head.position,s,p);e.head.scale.set(4,5.3,4);
    e.halo.position.copy(e.head.position);e.halo.scale.setScalar(10);
    worldPoint(e.warning.position,s.x,s.y,1.65);
    worldPoint(e.coreFill.position,s.x,s.y,1.82);
    worldPoint(e.coreRing.position,s.x,s.y,2.15);
    worldPoint(e.danger.position,s.x,s.y,2);
    worldPoint(e.pulse.position,s.x,s.y,2.4);
    e.warning.scale.setScalar(s.radius);e.danger.scale.setScalar(s.radius);
    e.coreFill.scale.setScalar(inner);e.coreRing.scale.setScalar(inner);
    e.pulse.scale.setScalar(s.radius*(.2+p*.8));
    for(let i=0;i<e.trail.length;i++){
      shellPoint(a3,s,Math.max(0,p-i*.038));shellPoint(b3,s,Math.max(0,p-(i+1)*.038));
      connect(e.trail[i],a3,b3,4-i*.41);
    }
  }
  function showShot(p,u){
    const rig=rigs[p.owner], e=stage.effects[u.side].shot.take(), grapple=p.kind==="hook";
    const m=rig.muzzle;
    const speed=Math.hypot(p.dx,p.dy), ux=p.dx/speed, uz=p.dy/speed;
    const traveled=(grapple?500:u.m.range)-p.left;
    const muzzleX=rig.key==="car"?23:rig.key==="spider"?41:rig.key==="anvil"?45:rig.key==="breach"?55:rig.key==="vortex"?36:rig.key==="beacon"?28:50;
    const lead=Math.max(0,muzzleX-(u.r-2)-traveled);
    const blend=clamp(1-traveled/56,0,1);
    if(m)m.getWorldPosition(c3);else worldPoint(c3,u.x,u.y,32);
    const lateral=rig.key==="anvil"?31:rig.key==="hook"?26:0;
    const spread=p.kind==="twin"?9:0;
    const barrel=Math.sign(uz*Math.cos(u.gun)-ux*Math.sin(u.gun))*spread+lateral;
    const h=m?c3.y:32;
    worldPoint(b3,p.x+ux*lead-uz*barrel*blend,p.y+uz*lead+ux*barrel*blend,h);
    a3.copy(b3).addScaledVector(scratch.set(-ux,0,-uz),p.kind==="pellet"?11:19);
    connect(e.tail,a3,b3,grapple?2.7:p.kind==="pellet"?1.7:2.25);
    e.head.position.copy(b3);
    e.head.scale.setScalar(grapple?4.9:p.kind==="pellet"?2.3:3.1);
    e.glow.position.copy(b3);e.glow.scale.setScalar(grapple?7:4.8);
    e.cord.visible=grapple;e.hook.visible=grapple;
    if(grapple){
      connect(e.cord,c3,b3,1.55);
      if(!e.hook.children.length){
        for(const s of [-1,1]){
          armor(e.hook,palettes[u.side].core,-1,0,s*5,10,2,2,0,false).rotation.y=s*.42;
          armor(e.hook,palettes[u.side].trail,-6,0,s*6,6,2.8,2.8,0,false).rotation.y=-s*.42;
        }
      }
      e.hook.position.copy(b3);e.hook.rotation.y=-Math.atan2(uz,ux);
    }
  }
  function showPull(u,w){
    const owner=w.units[u.pull.id];
    if(!owner||owner.hp<=0)return;
    const rig=rigs[owner.id], e=stage.effects[owner.side].beam.take();
    rig.muzzle.getWorldPosition(a3);worldPoint(b3,u.x,u.y,21);
    connect(e.glow,a3,b3,3.5);connect(e.core,a3,b3,1.15);
    for(const item of e.ribbons)item.visible=false;
    e.cut.visible=e.shock.visible=false;
  }
  function railPoints(x,y,hitX,hitY){
    worldPoint(a3,x,y,railMuzzle.height);worldPoint(b3,hitX,hitY,railMuzzle.height);
    scratch.subVectors(b3,a3);
    // A close intercept can occur before the model's muzzle overhang.
    if(scratch.length()>railMuzzle.length)a3.addScaledVector(scratch.normalize(),railMuzzle.length);
  }
  function showLineEffect(f,k){
    const e=stage.effects[f.side].beam.take(), rail=f.kind==="rail", phase=f.kind==="phase";
    const slash=f.kind==="slash", height=phase?14:slash?26:35;
    const fade=1-k;
    if(rail)railPoints(f.x,f.y,f.x2,f.y2);
    else{worldPoint(a3,f.x,f.y,height);worldPoint(b3,f.x2,f.y2,height)}
    connect(e.core,a3,b3,(rail?5.3:phase?1.2:2.1)*fade+.34);
    connect(e.glow,a3,b3,(rail?16:phase?6:5)*fade+.4);
    for(let i=0;i<e.ribbons.length;i++){
      const m=e.ribbons[i];m.visible=phase||slash;
      if(!m.visible)continue;
      // Cross-section strips bank outward from the dash path and two blade tips.
      scratch.subVectors(b3,a3).normalize();
      scratch.set(-scratch.z,0,scratch.x);
      const side=(i%2?1:-1)*(i<2?5:11);
      c3.copy(a3).addScaledVector(scratch,side*(1+k));c3.y+=i*3;
      const end=projected.copy(b3).addScaledVector(scratch,side*.45);end.y+=i*5;
      connect(m,c3,end,(slash?3.2:2.5)*fade+.15,phase?.65:2);
    }
    e.cut.visible=rail;
    if(rail){
      e.cut.position.copy(a3).lerp(b3,.06+k*.23);
      e.cut.scale.setScalar(10+k*27);
      scratch.subVectors(b3,a3).normalize();
      e.cut.quaternion.setFromUnitVectors(c3.set(0,0,1),scratch);
    }
    e.shock.visible=rail;
    if(rail){worldPoint(e.shock.position,f.x2,f.y2,1.9);e.shock.scale.setScalar(7+k*57)}
  }
  function showBlast(f,k){
    const e=stage.effects[f.side].blast.take(), mortar=f.kind==="burst", impact=f.kind==="impact";
    worldPoint(e.root.position,f.x,f.y);
    const radius=mortar?f.x2:impact?14:f.kind==="slam"?47:42;
    const size=(.22+.84*k)*radius;
    e.ring.scale.setScalar(size);e.echo.scale.setScalar(size*.73);
    e.echo.visible=!impact;
    e.dome.visible=!impact;
    e.dome.position.y=1+k*7;e.dome.scale.set(size,Math.max(.1,Math.sin(k*Math.PI)*radius*.64),size);
    e.spark.position.y=impact?27:7+k*36;
    e.spark.scale.setScalar((impact?7:11)*(1-k)+.3);
  }
  function showWell(g,w){
    const e=stage.effects[g.side].well.take();
    worldPoint(e.root.position,g.x,g.y,0);
    if(!g.active){
      const p=clamp(1-g.delay/.45,0,1);
      e.area.scale.setScalar(g.radius);
      e.outer.scale.setScalar(g.radius);
      e.inner.scale.setScalar(g.radius*(1-p*.65));
      e.core.visible=false;
    }else{
      const pulse=(w.time*1.6)%1;
      e.area.scale.setScalar(g.radius);
      e.outer.scale.setScalar(g.radius);
      e.inner.scale.setScalar(g.radius*(1-pulse*.85));
      e.core.visible=true;e.core.position.y=12;
      e.core.scale.setScalar(9+Math.sin(w.time*16)*2.5);
    }
  }
  function showLink(u,ally,w){
    const e=stage.effects[u.side].link.take();
    const stacks=Math.floor(ally.buff||0);
    worldPoint(a3,u.x,u.y,52);
    worldPoint(b3,ally.x,ally.y,34);
    const pulse=1+Math.sin(w.time*12)*.14;
    connect(e.glow,a3,b3,(3.8+stacks*.85)*pulse);
    connect(e.core,a3,b3,(1.2+stacks*.28)*pulse);
  }
  function updateEffects(w){
    for(const set of stage.effects)for(const p of Object.values(set))p.reset();
    for(const s of w.shells)showShell(s);
    for(const g of w.wells||[])showWell(g,w);
    for(const p of w.shots)showShot(p,w.units[p.owner]);
    for(const u of w.units){
      if(u.hp<=0)continue;
      if(u.pull)showPull(u,w);
      if(u.linkTarget!=null){
        const ally=w.units[u.linkTarget];
        if(ally&&ally.hp>0)showLink(u,ally,w);
      }
    }
    for(const f of w.fx){
      const k=clamp(1-f.life/f.total,0,1);
      if(f.kind==="rail"||f.kind==="phase"||f.kind==="slash"||f.kind==="hook"||f.kind==="boost")showLineEffect(f,k);
      else showBlast(f,k);
    }
    if(stage.shrinkZone){
      const zr=Arena.zoneRadius?Arena.zoneRadius(w.time):Infinity;
      const on=Number.isFinite(zr);
      stage.shrinkZone.root.visible=on;
      if(on){
        stage.shrinkZone.edge.scale.setScalar(zr);
        stage.shrinkZone.glow.scale.setScalar(zr);
      }
    }
    for(const set of stage.effects)for(const p of Object.values(set))p.hide();
  }
  function updateLaser(rig,u,w){
    for(const mesh of rig.laser)mesh.visible=u.hp>0&&u.charging;
    if(u.hp<=0||!u.charging)return;
    const dx=Math.cos(u.gun)*u.m.range,dz=Math.sin(u.gun)*u.m.range;
    const hit=Arena.intercept(w,u,u.x,u.y,dx,dz);
    railPoints(u.x,u.y,hit.x,hit.y);
    rig.root.worldToLocal(a3);rig.root.worldToLocal(b3);
    connect(rig.laser[0],a3,b3,2.3+u.charge*4.5);
    connect(rig.laser[1],a3,b3,.46+u.charge*.8);
  }

  function buildSelection(scene){
    const root=group(scene);
    const board=[new T.Plane(new T.Vector3(1,0,0),halfW),new T.Plane(new T.Vector3(-1,0,0),halfW),
      new T.Plane(new T.Vector3(0,0,1),halfH),new T.Plane(new T.Vector3(0,0,-1),halfH)];
    function clipped(color,opacity){
      const m=flat(color,opacity);m.clippingPlanes=board;return m;
    }
    const colors=teams.map(t=>({fill:clipped(t.plate,.105),edge:clipped(t.signal,.93)}));
    const fill=disc(root,colors[0].fill,1.6,new T.CircleGeometry(1,128));
    const weapon=disc(root,colors[0].edge,1.67);
    const skill=disc(root,clipped("#ffba64",.89),1.74);
    const minFill=disc(root,clipped("#ff5e5e",.14),1.78,new T.CircleGeometry(1,96));
    const minEdge=disc(root,clipped("#ff6b6b",.90),1.82);
    const marker=disc(root,colors[0].edge,2.05,geo.thickRing);marker.scale.setScalar(39);
    fill.renderOrder=1;weapon.renderOrder=skill.renderOrder=minFill.renderOrder=minEdge.renderOrder=marker.renderOrder=2;
    minFill.visible=minEdge.visible=false;
    return {root,fill,weapon,skill,minFill,minEdge,marker,colors,outlines:new Map()};
  }
  function buildShrinkZone(scene){
    const root=group(scene);
    const board=[new T.Plane(new T.Vector3(1,0,0),halfW),new T.Plane(new T.Vector3(-1,0,0),halfW),
      new T.Plane(new T.Vector3(0,0,1),halfH),new T.Plane(new T.Vector3(0,0,-1),halfH)];
    const clipped=(color,opacity)=>{const m=flat(color,opacity);m.clippingPlanes=board;return m};
    const edge=disc(root,clipped("#ff5e4d",.92),2.1,new T.RingGeometry(.988,1,128));
    const glow=disc(root,clipped("#ff944d",.24),1.95,new T.RingGeometry(1,1.06,128));
    edge.renderOrder=glow.renderOrder=2;
    root.visible=false;
    return {root,edge,glow};
  }
  function showSelection(u){
    const s=stage.selected;
    s.root.visible=u?.hp>0;
    if(!s.root.visible)return;
    worldPoint(s.root.position,u.x,u.y);
    if(s.mech===u.m&&s.side===u.side)return;
    s.mech=u.m;s.side=u.side;
    const paint=s.colors[u.side];
    const setOutline=(mesh,radius)=>{
      if(!s.outlines.has(radius))s.outlines.set(radius,new T.RingGeometry(radius-3.5,radius,128));
      mesh.geometry=s.outlines.get(radius);
    };
    s.fill.scale.setScalar(u.m.range);s.fill.material=paint.fill;
    s.weapon.material=s.marker.material=paint.edge;
    setOutline(s.weapon,u.m.range);
    const secondary=u.m.dossier.skillRange;
    s.skill.visible=!!secondary;
    if(secondary)setOutline(s.skill,secondary.meters);
    const minR=u.m.minRange||0;
    s.minFill.visible=s.minEdge.visible=minR>0;
    if(minR>0){s.minFill.scale.setScalar(minR);setOutline(s.minEdge,minR)}
  }

  function init(canvas){
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance"})}
    catch{
      document.getElementById("fieldError").hidden=false;
      unavailable=true;return;
    }
    renderer.outputEncoding=T.sRGBEncoding;
    renderer.localClippingEnabled=true;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    const scene=new T.Scene(), atmosphere="#2d322c";
    scene.background=new T.Color(atmosphere);
    scene.fog=new T.Fog(atmosphere,5200,14500);
    scene.add(new T.HemisphereLight("#dee9f9","#79705a",1.2));
    const sun=new T.DirectionalLight("#ffe5b7",1.57);
    sun.position.set(-710,1200,460);sun.castShadow=true;
    sun.shadow.mapSize.set(2048,2048);
    const shadowSpan=Math.max(W,H)*.70;
    sun.shadow.camera.left=-shadowSpan;sun.shadow.camera.right=shadowSpan;
    sun.shadow.camera.top=shadowSpan;sun.shadow.camera.bottom=-shadowSpan;
    sun.shadow.camera.far=3450;sun.shadow.normalBias=1.35;sun.shadow.bias=-.00015;
    sun.shadow.camera.updateProjectionMatrix();
    scene.add(sun);
    const rimLight=new T.DirectionalLight("#b7e3ed",.62);
    rimLight.position.set(450,360,-900);scene.add(rimLight);
    const hud=document.getElementById("hud2d");
    stage={renderer,scene,hud,ctx:hud.getContext("2d"),width:0,height:0,ratio:0,time:0};
    buildGround(scene);
    stage.deploy=deployment(scene);
    stage.selected=buildSelection(scene);
    stage.shrinkZone=buildShrinkZone(scene);
    stage.effects=[makeEffectPools(scene,0),makeEffectPools(scene,1)];
  }
  function syncRigs(w){
    if(stage.world===w)return;
    for(const rig of rigs)if(rig)rig.root.visible=false;
    rigs.length=0;
    for(const u of w.units){
      const id=u.id+":"+u.key;
      if(!rigCache.has(id)){
        const rig=restedRig(stage.scene,u.key,u.side);rig.spin=0;
        if(rig.muzzle)addFlash(rig);
        rigCache.set(id,rig);
      }
      const rig=rigCache.get(id);
      rig.root.visible=true;rigs[u.id]=rig;rig.spin=0;
    }
    stage.world=w;
    stage.time=w.time;
  }

  function aimCamera(w,h,cam,insets){
    const dist=clampDistance(cam.dist), radius=dist*Math.cos(cam.pitch);
    camera.position.set(cam.x+Math.sin(cam.yaw)*radius,dist*Math.sin(cam.pitch),cam.z+Math.cos(cam.yaw)*radius);
    camera.lookAt(cam.x,0,cam.z);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=(insets.right-insets.left)/w;
    camera.projectionMatrix.elements[9]=(insets.top-insets.bottom)/h;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  }
  function fitDistance(canvas,cam,insets){
    const {width:w,height:h}=canvas.getBoundingClientRect();
    const focal=h/(2*Math.tan(FOV*Math.PI/360));
    const horizontal=Math.max(1,(w-insets.left-insets.right)/2-12);
    const vertical=Math.max(1,(h-insets.top-insets.bottom)/2-12);
    const cx=Math.cos(cam.yaw),sz=Math.sin(cam.yaw),sin=Math.sin(cam.pitch),cos=Math.cos(cam.pitch);
    let dist=minDistance;
    // Fit the nearest and farthest corners in camera space with the same lens shift as aimCamera.
    for(const x of [-halfW-36,halfW+36])for(const z of [-halfH-28,halfH+28]){
      const forward=x*sz+z*cx, right=x*cx-z*sz;
      const depth=Math.max(8,Math.abs(right)*focal/horizontal,Math.abs(forward*sin)*focal/vertical);
      dist=Math.max(dist,forward*cos+depth);
    }
    return clampDistance(dist);
  }
  function cast(canvas,clientX,clientY){
    const r=canvas.getBoundingClientRect();
    pointer.set((clientX-r.left)*2/r.width-1,1-(clientY-r.top)*2/r.height);
    ray.setFromCamera(pointer,camera);
  }
  function pickGround(canvas,x,y,cam,insets){
    if(!stage)return null;
    if(cam){
      const rect=canvas.getBoundingClientRect();
      aimCamera(rect.width,rect.height,cam,insets);
    }
    cast(canvas,x,y);
    const p=ray.ray.intersectPlane(ground,scratch);
    return p?{x:p.x+halfW,y:p.z+halfH}:null;
  }
  function pickUnit(canvas,x,y,w,side){
    if(stage?.world!==w)return null;
    cast(canvas,x,y);
    const hits=[];
    for(const u of w.units){
      if((side!==undefined&&u.side!==side)||u.hp<=0)continue;
      ray.intersectObject(rigs[u.id].root,true,hits);
    }
    for(const {object} of hits){
      const rig=object.userData.unit;
      if(!rig||rig.laser.includes(object))continue;
      let node=object;
      while(node&&node.visible)node=node.parent;
      if(!node)return rig.id;
    }
    return null;
  }

  function project(v,x,h,z,w,screenH){
    v.set(x,h,z);
    scratch.copy(v).applyMatrix4(camera.matrixWorldInverse);
    if(scratch.z>=-camera.near)return false;
    v.project(camera);
    if(v.z < -1 || v.z > 1)return false;
    v.x=(v.x+1)*w*.5;v.y=(1-v.y)*screenH*.5;
    return true;
  }
  const topPoint=new T.Vector3(), basePoint=new T.Vector3();
  const rangeLabelAngles=[0,1,-1,2,-2,3,-3,4,-4,5,-5,6].map(i=>i*Math.PI/6);
  function drawRangeLabel(c,u,w,h,bounds){
    if(!u||u.hp<=0)return;
    const {skillRange,melee}=u.m.dossier;
    const tx=s=>typeof I18n!=="undefined"?I18n.tr(s):s;
    const main=tx((melee?"近战 ":"射程 ")+u.m.range+" m");
    const extra=tx((u.m.minRange?" / 盲区 "+u.m.minRange+" m":"")+(skillRange?" / "+skillRange.label+" "+skillRange.meters+" m":""));
    c.font=font(12,700);c.textAlign="left";
    const mainWidth=c.measureText(main).width, width=Math.ceil(mainWidth+c.measureText(extra).width)+14;
    const x=u.x-halfW,z=u.y-halfH,r=Math.max(u.m.range,skillRange?.meters??0);
    const away=Math.atan2(z-camera.position.z,x-camera.position.x);
    let y;
    for(const offset of rangeLabelAngles){
      const px=x+r*Math.cos(away+offset),pz=z+r*Math.sin(away+offset);
      if(Math.abs(px)>halfW||Math.abs(pz)>halfH)continue;
      if(project(topPoint,px,1.6,pz,w,h)&&topPoint.x>bounds.l+width/2&&topPoint.x<bounds.r-width/2&&topPoint.y>bounds.t+22&&topPoint.y<bounds.b){
        y=topPoint.y-21;break;
      }
    }
    if(y===undefined){
      if(!project(topPoint,x,rigs[u.id].top+3,z,w,h)||topPoint.x<bounds.l||topPoint.x>bounds.r||topPoint.y<bounds.t||topPoint.y>bounds.b)return;
      y=topPoint.y-32;
    }
    const left=clamp(topPoint.x-width/2,bounds.l,bounds.r-width), top=clamp(y,bounds.t,bounds.b-20);
    box(c,left,top,width,18,"#192520ef");
    box(c,left,top,2,18,teams[u.side].signal);
    c.fillStyle="#fff4dc";c.fillText(main,left+7,top+13);
    if(extra){c.fillStyle="#ffc77b";c.fillText(extra,left+7+mainWidth,top+13)}
  }
  const arrowEnd=new T.Vector3();
  function drawArrow2D(c,x1,y1,x2,y2,color,width=2){
    const dx=x2-x1,dy=y2-y1,d=Math.hypot(dx,dy);
    if(d<4)return;
    const a=Math.atan2(dy,dx),head=Math.min(11,Math.max(6,d*.28));
    c.save();c.strokeStyle=color;c.fillStyle=color;c.lineWidth=width;c.lineCap="round";
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
    c.beginPath();c.moveTo(x2,y2);
    c.lineTo(x2-Math.cos(a-.42)*head,y2-Math.sin(a-.42)*head);
    c.lineTo(x2-Math.cos(a+.42)*head,y2-Math.sin(a+.42)*head);
    c.closePath();c.fill();c.restore();
  }
  function forceColor(v){
    if(v.veto||v.kind==="sidestep")return "#ffb84d";
    if(v.kind==="orbit")return "#5ed8ff";
    if(v.kind==="repel")return "#ff6b6b";
    return "#5ef0a8";
  }
  function drawBrainOverlay(c,u,prep,w,h,bounds){
    if(prep||!u||u.hp<=0)return;
    const st=u.steerDebug,ut=u.utilityDebug;
    if(st){
      const ux=u.x-halfW,uz=u.y-halfH;
      if(project(basePoint,ux,4.5,uz,w,h)){
        if(st.compass){
          for(let k=0;k<st.compass.length;k++){
            const val=st.compass[k],a=k*Math.PI*2/st.compass.length;
            const r=val<0?44:clamp(34+Math.max(0,val)*28,34,115);
            if(project(arrowEnd,ux+Math.cos(a)*r,4.5,uz+Math.sin(a)*r,w,h)){
              c.save();c.strokeStyle=val<0?"#ff5e5e88":"#66e8d444";c.lineWidth=val<0?2:1.5;
              c.beginPath();c.moveTo(basePoint.x,basePoint.y);c.lineTo(arrowEnd.x,arrowEnd.y);c.stroke();
              if(val<0){c.fillStyle="#ff6b6b";c.beginPath();c.arc(arrowEnd.x,arrowEnd.y,2.5,0,Math.PI*2);c.fill()}
              c.restore();
            }
          }
        }
        for(const v of st.vectors||[]){
          const vl=Math.hypot(v.vx,v.vy);if(vl<1e-3)continue;
          const distM=clamp(36+vl*38,36,155);
          if(project(arrowEnd,ux+v.vx/vl*distM,5,uz+v.vy/vl*distM,w,h)){
            const col=forceColor(v);
            drawArrow2D(c,basePoint.x,basePoint.y,arrowEnd.x,arrowEnd.y,col,2);
            c.font=font(10,600);c.textAlign="center";c.fillStyle=col;
            c.fillText(v.name,arrowEnd.x,arrowEnd.y-5);
          }
        }
        if(Math.hypot(st.fx,st.fy)>.05&&project(arrowEnd,ux+st.fx*128,5.5,uz+st.fy*128,w,h)){
          drawArrow2D(c,basePoint.x,basePoint.y,arrowEnd.x,arrowEnd.y,"#fff8dc",3.2);
        }
      }
    }
    if(ut?.scores?.length){
      const rows=ut.scores.slice(0,4),cardW=206,cardH=26+rows.length*20;
      const left=clamp(bounds.l+10,8,bounds.r-cardW-8),top=clamp(bounds.t+10,8,bounds.b-cardH-8);
      box(c,left,top,cardW,cardH,"#16201de8");
      box(c,left,top,3,cardH,"#68e2d0");
      c.font=font(11,700);c.textAlign="left";c.fillStyle="#89e8d8";
      const tx=s=>typeof I18n!=="undefined"?I18n.tr(s):s;
      c.fillText(tx("效用决策 · "+u.m.name+(st?" · "+(st.solver==="compass"?"罗盘":"叠加"):"")),left+9,top+16);
      const maxS=Math.max(40,...rows.map(r=>Math.abs(r.score??0)));
      rows.forEach((r,idx)=>{
        const y=top+24+idx*20,win=r.name===ut.winner&&!r.gated;
        box(c,left+9,y+11,cardW-18,4,"#27332e");
        if(!r.gated&&r.score>0)box(c,left+9,y+11,(cardW-18)*clamp(r.score/maxS,0,1),4,win?"#68e2d0":"#8aa89f");
        c.font=font(10,win?700:500);c.textAlign="left";c.fillStyle=r.gated?"#7c8a83":win?"#fff7de":"#c6d4cd";
        c.fillText((win?"▶ ":"")+tx(r.name),left+9,y+9,cardW-60);
        c.textAlign="right";c.fillStyle=r.gated?"#7c8a83":win?"#68e2d0":"#a7b9b0";
        c.fillText(r.gated?tx("未满"):String(r.score),left+cardW-9,y+9);
      });
    }
  }
  function drawTelemetry(w,prep,sel,insets){
    const {ctx:c,width,height,ratio}=stage;
    c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,width,height);
    const bounds={l:Math.max(4,insets.left),r:width-insets.right,t:insets.top,b:height-insets.bottom};
    drawBrainOverlay(c,w.units[sel],prep,width,height,bounds);
    const visible=[];
    for(const u of w.units){
      if(u.hp<=0)continue;
      const rig=rigs[u.id],x=u.x-halfW,z=u.y-halfH;
      if(!project(topPoint,x,rig.top+3,z,width,height)||!project(basePoint,x,4,z,width,height))continue;
      if(topPoint.x<bounds.l-12||topPoint.x>bounds.r+12||basePoint.y<bounds.t-14||topPoint.y>bounds.b+14)continue;
      const p=teams[u.side], chosen=sel===u.id, bar=chosen?56:46;
      const cx=clamp(topPoint.x,bounds.l+bar/2+1,bounds.r-bar/2-1);
      const hpY=clamp(topPoint.y-11,bounds.t+13,bounds.b-23);
      const y=clamp(Math.max(basePoint.y+5,hpY+12),bounds.t+27,bounds.b-20);
      const tx=s=>typeof I18n!=="undefined"?I18n.tr(s):s;
      const stacks=Math.floor(u.buff||0);
      const statusParts=[];
      if(u.charging)statusParts.push(Math.round(u.charge*100)+"%");
      if(u.key==="spider"&&u.anchor!=="mobile")statusParts.push(tx(({deploy:"架设中",planted:"已架设",pack:"收腿中"})[u.anchor]));
      if(stacks>0)statusParts.push("×"+stacks);
      if(u.slow>0)statusParts.push(tx("减速"));
      const status=statusParts.join(" ");
      const barLeft=Math.round(cx-bar/2),barTop=Math.round(hpY),innerWidth=bar-2;
      box(c,barLeft,barTop,bar,6,"#151f1eee");
      box(c,barLeft+1,barTop+1,innerWidth*u.hp/u.max,4,p.signal);
      for(let hp=50;hp<u.max;hp+=50){
        const tickX=barLeft+1+Math.round(innerWidth*hp/u.max);
        box(c,tickX,barTop+1,1,hp%100===0?4:2,hp<=u.hp?"#16221edb":"#73817b");
      }
      if(u.shieldMax){
        box(c,cx-bar/2,hpY+7,bar,3,"#18252be8");
        box(c,cx-bar/2+1,hpY+7,(bar-2)*u.shield/u.shieldMax,2,"#c1e6fa");
      }
      if(w.marks[1-u.side]?.id===u.id){
        c.font=font(14);c.lineWidth=2.4;c.strokeStyle="#342622";c.textAlign="center";
        const mx=clamp(cx+bar/2+9,bounds.l+8,bounds.r-8);
        c.strokeText("◆",mx,hpY+8);c.fillStyle="#ffb470";c.fillText("◆",mx,hpY+8);
      }
      if(status){
        c.font=font(11);c.textAlign="center";c.lineWidth=3;c.strokeStyle="#1c2624";
        c.strokeText(status,cx,hpY-4);c.fillStyle=p.signal;c.fillText(status,cx,hpY-4);
      }
      const message=prep?tx(u.m.name):(u.stun>0?tx("中断"):tx(u.ruleName))+" "+u.ms+" ms";
      c.font=font(prep?12:11,chosen?700:600);
      const max=Math.min(170,bounds.r-bounds.l-8);
      const tag=Math.min(max,Math.ceil(c.measureText(message).width)+14);
      visible.push({u,p,message,tag,y,chosen,cx:clamp(basePoint.x,bounds.l+tag/2,bounds.r-tag/2)});
    }
    // Stagger intersecting nameplates while keeping their order on screen.
    visible.sort((a,b)=>a.y-b.y);
    for(let i=0;i<visible.length;i++){
      const item=visible[i];
      for(let j=0;j<i;j++){
        const prev=visible[j];
        if(Math.abs(item.cx-prev.cx)<(item.tag+prev.tag)*.5+3&&Math.abs(item.y-prev.y)<19){
          item.y=Math.min(bounds.b-16,prev.y+19);
        }
      }
      const {u,p,message,tag,y,chosen,cx}=item;
      const left=Math.round(cx-tag/2),top=Math.round(y);
      box(c,left,top,tag,16,chosen?"#1b3936f2":"#202823eb");
      box(c,left,top,2,16,p.signal);
      c.font=font(prep?12:11,chosen?700:600);c.textAlign="center";c.fillStyle="#fff8e4";
      c.fillText(message,cx+1,top+12,tag-9);
      if(!prep){
        box(c,left,top+16,tag,2,"#333c35");
        box(c,left,top+16,tag*clamp(u.think/(u.ms/1000||1),0,1),2,p.signal);
      }
    }
    drawRangeLabel(c,w.units[sel],width,height,bounds);
  }
  function draw(canvas,w,prep,sel,cam,insets){
    if(unavailable)return;
    if(!stage)init(canvas);
    if(!stage)return;
    const rect=canvas.getBoundingClientRect(), width=rect.width,height=rect.height;
    if(width<1||height<1)return;
    const ratio=Math.min(window.devicePixelRatio||1,1.75);
    if(stage.width!==width||stage.height!==height||stage.ratio!==ratio){
      stage.width=width;stage.height=height;stage.ratio=ratio;
      stage.renderer.setPixelRatio(ratio);stage.renderer.setSize(width,height,false);
      stage.hud.width=Math.round(width*ratio);stage.hud.height=Math.round(height*ratio);
    }
    aimCamera(width,height,cam,insets);
    syncRigs(w);
    const advance=w.time-stage.time;
    for(const u of w.units){
      const rig=rigs[u.id];rig.id=u.id;updateRig(rig,u,w,advance);
      rig.root.updateMatrixWorld(true);
      updateLaser(rig,u,w);
    }
    stage.time=w.time;
    stage.deploy.visible=prep;
    showSelection(w.units[sel]);
    updateEffects(w);
    stage.renderer.render(stage.scene,camera);
    drawTelemetry(w,prep,sel,insets);
  }

  return {draw,portrait,pickGround,pickUnit,fitDistance,clampDistance};
})();

