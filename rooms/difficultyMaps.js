import * as THREE from 'three';

// 六张独立关卡：共享渲染工具，但拥有各自的空间拓扑、材质、陈设与事件。
const MAPS = {
  lost: {
    name:'Ⅰ · 迷失 / 废弃综合医院', objective:'目标：搜寻三份病区记录，找到住院楼出口。',
    wall:'#66716d', tileA:'#a6aaa0', tileB:'#777f78', accent:'#8c9a91', light:0xd8e3d8, fog:0x18211f,
    rooms:[[0,0],[0,-15],[0,-30],[0,-45]], links:[[0,1],[1,2],[2,3]], prop:'ward', ghost:false, scene:'hospital'
  },
  uneasy: {
    name:'Ⅱ · 不安 / 封闭疗养院', objective:'目标：检查三处值班区域，找到疗养院外门钥匙。',
    wall:'#6d7770', tileA:'#a9aaa0', tileB:'#81877d', accent:'#8d9b88', light:0xd9dfc9, fog:0x1c211d,
    rooms:[[0,0],[0,-15],[-14,-15],[14,-15],[0,-30]], links:[[0,1],[1,2],[1,3],[1,4]], prop:'asylum', ghost:false, scene:'secure'
  },
  nightmare: {
    name:'Ⅲ · 梦魇 / 地下废弃城区', objective:'目标：启动三座供电节点，打开地铁检修出口。',
    wall:'#58636a', tileA:'#737d80', tileB:'#414c52', accent:'#4c9b9a', light:0xb7d5d4, fog:0x111b20,
    rooms:[[0,0],[0,-15],[-14,-15],[-14,-30],[0,-30],[14,-30]], links:[[0,1],[1,2],[2,3],[3,4],[4,5]], prop:'metro', ghost:true, scene:'city'
  },
  abyss: {
    name:'Ⅳ · 深渊 / 地下研究设施', objective:'目标：恢复三处实验终端，解锁隔离区出口。',
    wall:'#55534e', tileA:'#77746c', tileB:'#484945', accent:'#b08a55', light:0xc4b99b, fog:0x201b16,
    rooms:[[0,0],[0,-15],[14,-15],[14,0],[14,15],[0,15]], links:[[0,1],[1,2],[2,3],[3,4],[4,5]], prop:'lab', ghost:true, scene:'lab'
  },
  despair: {
    name:'Ⅴ · 绝望 / 封锁隔离区', objective:'目标：解除三道隔离锁，抵达隔离区外侧。',
    wall:'#6c625c', tileA:'#8b8177', tileB:'#514c48', accent:'#9d6254', light:0xd4c4b7, fog:0x211916,
    rooms:[[0,0],[-14,0],[-14,-15],[0,-15],[14,-15],[14,0]], links:[[0,1],[1,2],[2,3],[3,4],[4,5]], prop:'quarantine', ghost:true, scene:'quarantine'
  },
  endless: {
    name:'Ⅵ · 无尽 / 非线性异常迷宫', objective:'目标：寻找三个不稳定锚点。不要相信刚刚走过的路。',
    wall:'#62666a', tileA:'#9a9b98', tileB:'#666a6c', accent:'#777d8b', light:0xd2d9df, fog:0x171a20,
    rooms:[[0,0],[0,-15],[14,-15],[14,0],[28,0],[28,15],[14,15],[0,15]], links:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,0]], prop:'liminal', ghost:true, scene:'liminal'
  }
};

function makeGrimeTexture(base, seed, repeatX=1, repeatY=1) {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=512;
  const c=canvas.getContext('2d'); c.fillStyle=base; c.fillRect(0,0,512,512);
  let n=seed>>>0;
  const rand=()=>{ n=(n*1664525+1013904223)>>>0; return n/4294967296; };
  for(let i=0;i<18000;i++){
    const x=rand()*512,y=rand()*512,r=0.4+rand()*3.2,a=0.025+rand()*0.12;
    c.fillStyle=rand()>.48?`rgba(235,235,220,${a})`:`rgba(8,10,10,${a*1.5})`;
    c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
  }
  // 细长水渍与纵向污痕
  for(let i=0;i<42;i++){
    const x=rand()*512,y=rand()*512,h=18+rand()*150;
    c.fillStyle=`rgba(10,15,14,${0.035+rand()*0.08})`; c.fillRect(x,y,1+rand()*4,h);
  }
  const t=new THREE.CanvasTexture(canvas); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(repeatX,repeatY); t.anisotropy=4; return t;
}
function buildMap(ctx) {
  const spec=MAPS[ctx.state.difficulty]||MAPS.uneasy;
  const group=new THREE.Group(), colliders=[], interactables=[], lights=[];
  const wallMat=new THREE.MeshStandardMaterial({map:makeGrimeTexture(spec.wall,ctx.state.difficulty.length*981,2,1),color:0xffffff,roughness:.96});
  const floorMat=new THREE.MeshStandardMaterial({map:makeGrimeTexture(spec.tileA,ctx.state.difficulty.length*421,5,5),roughness:.92});
  const tileMat=new THREE.MeshStandardMaterial({map:makeGrimeTexture(spec.tileB,ctx.state.difficulty.length*217,3,3),roughness:.94});
  const metalMat=new THREE.MeshStandardMaterial({color:0x414747,metalness:.68,roughness:.72});
  const darkMat=new THREE.MeshStandardMaterial({color:0x171b1c,roughness:.98});
  const accentMat=new THREE.MeshStandardMaterial({color:spec.accent,metalness:.28,roughness:.78});
  const add=(w,h,d,x,y,z,mat,solid=true)=>{
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); group.add(m);
    if(solid) colliders.push(new THREE.Box3().setFromObject(m)); return m;
  };
  const half=4.6, height=3.75, gap=2.25;
  const nodeLinks=spec.rooms.map(()=>({n:false,s:false,e:false,w:false}));
  const lastIndex=spec.rooms.length-1;
  const [prevX,prevZ]=spec.rooms[lastIndex-1];
  const [lastX,lastZ]=spec.rooms[lastIndex];
  const exitDx=lastX-prevX, exitDz=lastZ-prevZ;
  const exitSide=Math.abs(exitDx)>Math.abs(exitDz)?(exitDx>0?'e':'w'):(exitDz>0?'s':'n');
  nodeLinks[lastIndex][exitSide]=true;
  for(const [a,b] of spec.links){
    const p=spec.rooms[a],q=spec.rooms[b];
    if(Math.abs(p[0]-q[0])>Math.abs(p[1]-q[1])) {nodeLinks[a][q[0]>p[0]?'e':'w']=true;nodeLinks[b][q[0]>p[0]?'w':'e']=true;}
    else {nodeLinks[a][q[1]>p[1]?'s':'n']=true;nodeLinks[b][q[1]>p[1]?'n':'s']=true;}
  }
  spec.rooms.forEach(([x,z],i)=>{
    add(9.2,.22,9.2,x,-.11,z,floorMat,false);
    add(9.2,.16,9.2,x,height,z,darkMat,false);
    const wall=(side,offset,width)=>{
      if(side==='n'||side==='s'){
        const zz=z+(side==='n'?-half:half);
        if(nodeLinks[i][side]){
          const seg=(9.2-gap)/2; add(seg,height,.28,x-(gap+seg)/2,height/2,zz,wallMat); add(seg,height,.28,x+(gap+seg)/2,height/2,zz,wallMat);
          add(gap,.18,.34,x,height-.18,zz,metalMat,false);
        } else add(9.2,height,.28,x,height/2,zz,wallMat);
      } else {
        const xx=x+(side==='e'?half:-half);
        if(nodeLinks[i][side]){
          const seg=(9.2-gap)/2; add(.28,height,seg,xx,height/2,z-(gap+seg)/2,wallMat); add(.28,height,seg,xx,height/2,z+(gap+seg)/2,wallMat);
          add(.34,.18,gap,xx,height-.18,z,metalMat,false);
        } else add(.28,height,9.2,xx,height/2,z,wallMat);
      }
    };
    ['n','s','e','w'].forEach(s=>wall(s));
    // 天花板分格与老化灯具
    for(let k=-1;k<=1;k++){
      const panel=add(2.85,.035,2.85,x+k*3.05,height-.1,z,darkMat,false);
      panel.material=wallMat;
    }
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(1.25,.08,.42),new THREE.MeshStandardMaterial({color:0xd9e4df,emissive:spec.light,emissiveIntensity:.55}));
    lamp.position.set(x,3.48,z-1.1); group.add(lamp);
    const light=new THREE.PointLight(spec.light,i===0?3.4:2.5,12,1.7); light.position.set(x,3.22,z-1.1); group.add(light); lights.push({light,baseIntensity:light.intensity});
    // 污渍地砖、踢脚线与局部墙面补丁
    for(let k=0;k<7;k++){
      const px=x+(Math.random()-.5)*7.4,pz=z+(Math.random()-.5)*7.4;
      const stain=add(.25+Math.random()*.65,.012,.18+Math.random()*.55,px,.012,pz,tileMat,false);
      stain.rotation.y=Math.random()*Math.PI;
    }
    add(8.9,.16,.12,x,.22,z+half-.18,metalMat,false);
    // 各地图的专属陈设
    if(spec.prop==='ward'||spec.prop==='asylum'||spec.prop==='quarantine'){
      const bed=add(1.45,.34,2.5,x-2.25,.55,z+.4,metalMat,true);
      add(1.32,.12,2.28,x-2.25,.79,z+.4,new THREE.MeshStandardMaterial({color:0x8c918b,roughness:1}),false);
      add(.5,.62,.5,x+2.55,.34,z-2.1,metalMat,true);
      if(spec.prop!=='ward') add(.7,1.15,.12,x+2.55,1.05,z-2.45,accentMat,false);
    } else if(spec.prop==='lab'){
      add(2.4,1.1,.8,x-2.6,.55,z+2.1,metalMat,true);
      for(let k=0;k<3;k++) add(.42,.9,.12,x+1.8+k*.58,1.25,z-2.7,accentMat,false);
      add(.7,1.4,.7,x+2.7,.7,z+2.4,darkMat,true);
    } else if(spec.prop==='metro'){
      add(3.6,.35,.55,x-2.3,.28,z+2.9,metalMat,true);
      for(let k=0;k<4;k++) add(.18,.9,.18,x+2.1+k*.45,.45,z-2.7,metalMat,true);
      add(1.4,1.8,.16,x+2.6,.9,z+2.4,darkMat,true);
    } else {
      add(1.8,1.2,.65,x-2.6,.6,z+2.6,metalMat,true);
      add(.22,2.2,.22,x+2.8,1.1,z-2.4,accentMat,true);
      add(1.5,.08,1.5,x+2.0,2.7,z+2.2,darkMat,false);
    }
    // 破碎吊顶边角、散落文件和小型杂物
    for(let k=0;k<5;k++){
      const debris=add(.18+Math.random()*.38,.025,.12+Math.random()*.34,x+(Math.random()-.5)*6,.025,z+(Math.random()-.5)*6,metalMat,false);
      debris.rotation.y=Math.random()*Math.PI;
    }
  });

  // 写实环境细节：窗框、铁门、管线、污水反光与可识别的场景道具。
  const rustMat=new THREE.MeshStandardMaterial({color:0x55483c,metalness:.62,roughness:.88});
  const glassMat=new THREE.MeshStandardMaterial({color:0x71817e,transparent:true,opacity:.2,metalness:.15,roughness:.18});
  const puddleMat=new THREE.MeshStandardMaterial({color:0x303c3b,metalness:.35,roughness:.12,transparent:true,opacity:.78});
  const clothMat=new THREE.MeshStandardMaterial({color:0x77766c,roughness:1});
  const yellowMat=new THREE.MeshStandardMaterial({color:0xb69b35,roughness:.86});
  const addWindow=(x,y,z,w=1.45,h=1.45,rotation=0)=>{
    const frame=new THREE.Group(); frame.position.set(x,y,z); frame.rotation.y=rotation; group.add(frame);
    const piece=(pw,ph,pd,px,py,pz,mat)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(pw,ph,pd),mat);mesh.position.set(px,py,pz);frame.add(mesh);return mesh;};
    piece(w,h,.12,0,0,0,rustMat);
    piece(w-.18,h-.18,.035,0,0,-.075,glassMat);
    piece(.07,h,.12,-w/2,0,0,rustMat); piece(.07,h,.12,w/2,0,0,rustMat);
    piece(w,.07,.12,0,-h/2,0,rustMat); piece(w,.07,.12,0,h/2,0,rustMat);
    piece(.045,h-.1,.1,0,0,0,rustMat);
    piece(w,.035,.1,0,0,0,rustMat);
  };
  const addBed=(x,z)=>{
    add(1.35,.18,2.15,x,.38,z,rustMat,true);
    add(1.28,.12,1.95,x,.52,z,clothMat,false);
    for(const dx of [-.57,.57]) for(const dz of [-.88,.88]) add(.07,.48,.07,x+dx,.24,z+dz,rustMat,true);
    add(1.28,.3,.12,x,.68,z-1.02,clothMat,false);
    add(.54,.12,.5,x,.64,z+.65,clothMat,false);
  };
  const addWheelchair=(x,z)=>{
    add(.72,.12,.78,x,.48,z,rustMat,true);
    add(.08,.72,.08,x-.32,.82,z-.28,rustMat,true);
    add(.08,.72,.08,x+.32,.82,z-.28,rustMat,true);
    add(.06,.5,.06,x-.32,.74,z+.28,rustMat,true);
    add(.06,.5,.06,x+.32,.74,z+.28,rustMat,true);
    for(const side of [-1,1]){
      const wheel=new THREE.Mesh(new THREE.TorusGeometry(.42,.045,8,24),rustMat); wheel.position.set(x+side*.43,.43,z); wheel.rotation.y=Math.PI/2; group.add(wheel);
    }
  };
  spec.rooms.forEach(([x,z],i)=>{
    if(spec.scene==='hospital'){
      // 病区右侧高窗、床位和散落的轮椅；保留中间行走通道。
      addWindow(x+4.35,2.25,z-2.6,1.18,1.45,Math.PI/2);
      if(i%2===0){addBed(x-2.8,z+1.4);addWheelchair(x+2.5,z+1.6);}
      const puddle=add(2.3,.018,1.4,x+.8,.018,z+2.8,puddleMat,false); puddle.rotation.y=.17;
    } else if(spec.scene==='secure'){
      // 安全病区的厚重铁门、窄观察窗与高位防护窗。
      for(const sideX of [-3.9,3.9]){
        add(.16,2.7,.18,x+sideX,1.35,z-4.42,rustMat,false);
        add(.72,2.25,.12,x+sideX,1.35,z-4.35,metalMat,false);
        add(.28,.34,.04,x+sideX,1.75,z-4.27,glassMat,false);
      }
      addWindow(x-3.4,3.0,z+4.42,1.8,.72);
      add(2.6,.018,1.4,x,.018,z+2.8,puddleMat,false);
    } else if(spec.scene==='city'){
      // 室外街区立面、商铺卷帘门、路灯与废弃车辆轮廓。
      for(const sideX of [-4.2,4.2]){
        add(.16,2.7,2.2,x+sideX,1.35,z-2.7,rustMat,false);
        add(1.9,1.5,.08,x+sideX,1.1,z-4.38,darkMat,false);
        add(.12,3.3,.12,x+sideX,1.65,z+1.2,metalMat,false);
      }
      add(2.8,.42,1.25,x+1.5,.48,z+2.4,darkMat,true);
      for(const wx of [x+.35,x+2.65]) for(const wz of [z+1.9,z+2.9]){
        const wheel=new THREE.Mesh(new THREE.TorusGeometry(.28,.07,8,18),rustMat); wheel.position.set(wx,.3,wz); wheel.rotation.y=Math.PI/2; group.add(wheel);
      }
      const streetLamp=add(.12,3.4,.12,x-3.4,1.7,z+2.7,rustMat,true);
      add(1.15,.1,.1,x-3.0,3.3,z+2.7,yellowMat,false);
    } else if(spec.scene==='lab'){
      // 地下实验室：顶棚粗管线、控制柜、试验台与红色警示灯。
      for(let k=0;k<3;k++){
        const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,8.4,10),rustMat); pipe.rotation.z=Math.PI/2; pipe.position.set(x,3.3-k*.16,z-2.8+k*.35); group.add(pipe);
      }
      for(let k=0;k<3;k++){
        add(.8,1.35,.65,x-3.3+k*1.0,.68,z+2.9,metalMat,true);
        add(.58,.32,.05,x-3.3+k*1.0,1.2,z+2.55,accentMat,false);
      }
      add(2.2,.025,1.2,x+1.7,.02,z+2.5,puddleMat,false);
    } else if(spec.scene==='quarantine'){
      // 黄色隔离帘、警戒条和双层封锁门。
      for(const sideX of [-3.9,3.9]){
        add(.12,2.8,.12,x+sideX,1.4,z-2.8,yellowMat,false);
        add(.12,2.8,.12,x+sideX,1.4,z+2.8,yellowMat,false);
        add(1.1,2.4,.045,x+sideX,1.25,z-2.82,yellowMat,false);
        add(1.1,2.4,.045,x+sideX,1.25,z+2.82,yellowMat,false);
      }
      add(2.5,.02,1.8,x,.025,z+2.8,puddleMat,false);
      add(2.4,.16,.18,x,2.85,z-4.25,yellowMat,false);
    } else {
      // 异常迷宫：重复门框与错位的灯箱，制造空间不可信感。
      for(let k=0;k<3;k++) add(.18,2.8,.18,x-3+k*3,1.4,z+3.9,accentMat,false);
      add(2.6,.025,1.8,x,.025,z+2.7,puddleMat,false);
    }
  });

  // 房间之间的独立连接廊道；每条通道都有自己的侧墙和灯位。
  spec.links.forEach(([a,b],idx)=>{
    const p=spec.rooms[a],q=spec.rooms[b],dx=q[0]-p[0],dz=q[1]-p[1];
    const horizontal=Math.abs(dx)>Math.abs(dz),len=Math.hypot(dx,dz)-9.2;
    if(len<=0.1)return;
    const mx=(p[0]+q[0])/2,mz=(p[1]+q[1])/2;
    if(horizontal){
      add(len,.22,2.25,mx,-.11,mz,floorMat,false); add(len,height,.2,mx,height/2,mz-1.24,wallMat); add(len,height,.2,mx,height/2,mz+1.24,wallMat);
    } else {
      add(2.25,.22,len,mx,-.11,mz,floorMat,false); add(.2,height,len,mx-1.24,height/2,mz,wallMat); add(.2,height,len,mx+1.24,height/2,mz,wallMat);
    }
    const ceiling=add(horizontal?len:.2,.12,horizontal?.2:len,mx,height-.06,mz,darkMat,false);
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(.75,.07,.32),new THREE.MeshStandardMaterial({color:0xdde1d7,emissive:spec.light,emissiveIntensity:.35}));
    lamp.position.set(mx,3.48,mz); group.add(lamp);
    const l=new THREE.PointLight(spec.light,1.45,8,1.8); l.position.set(mx,3.15,mz); group.add(l); lights.push({light:l,baseIntensity:1.45});
  });
  // 三个可调查的关键物件，放在不同区域，互动后触发独立环境事件。
  const collected=Array.isArray(ctx.state.flags.mapCollected)?[...new Set(ctx.state.flags.mapCollected.filter(v=>Number.isInteger(v)&&v>=0&&v<3))]:[];
  ctx.state.flags.mapCollected=collected;
  const itemNodes=[1,Math.max(2,Math.floor((spec.rooms.length-1)/2)),spec.rooms.length-1];
  const itemNames=spec.prop==='lab'?['实验记录','样本编号','门禁芯片']:spec.prop==='metro'?['供电保险','检修日志','控制钥匙']:spec.prop==='quarantine'?['隔离门禁卡','警戒区记录','外侧解锁器']:spec.prop==='liminal'?['异常锚点Ⅰ','异常锚点Ⅱ','异常锚点Ⅲ']:spec.prop==='asylum'?['值班登记','隔离室记录','外门钥匙']:['病区记录','值班日志','出口钥匙'];
  itemNodes.forEach((node,index)=>{
    const [x,z]=spec.rooms[node],px=x+(index%2?2.3:-2.2),pz=z+(index===1?2.2:-2.1);
    const mesh=add(.38,.08,.28,px,.92,pz,index===2?accentMat:metalMat,false);
    mesh.rotation.y=.2+index*.45;
    if(collected.includes(index)) mesh.visible=false;
    interactables.push({mesh,label:collected.includes(index)?'已检查':'调查 '+itemNames[index],onInteract:()=>{
      const next=ctx.state.flags.mapCollected||[]; if(!next.includes(index)) next.push(index); ctx.state.flags.mapCollected=next;
      mesh.visible=false; ctx.audio.playPickup(); ctx.toast('已记录：'+itemNames[index]+'（'+next.length+'/3）');
      if(index===1 && spec.ghost) { ctx.horror.triggerFace(.52); }
      ctx.saveGame();
    }});
  });

  const hiddenNotePos=spec.rooms[0];
  const hiddenNote=add(.42,.06,.3,hiddenNotePos[0]+3.25,.9,hiddenNotePos[1]+3.05,accentMat,false);
  interactables.push({mesh:hiddenNote,label:'查看被压住的纸条',onInteract:()=>{
    ctx.showNote('未归档的现场记录',(spec.scene==='hospital'?'“值班表上有四个人。今晚却只有三盏灯亮着。”\\n\\n纸条背面有一行被反复描过的数字：8462。': '“铁门外的脚步声总比门内多一步。”\\n\\n值班记录的最后一页被撕走了，剩下的编号是 04-17。')+'\\n\\n【机关记录】'+mechanic.clue);
    ctx.audio.playClick();
  }});


  // 每张地图独有的三段式机关；顺序线索写在本地图的隐藏纸条中。
  const mechanicSpecs = {
    lost: { labels:['病床呼叫器','护士站总机','走廊警报器'], order:[0,1,2], clue:'呼叫器巡检顺序：病床 → 护士站 → 走廊。' },
    uneasy: { labels:['内门门禁','观察窗控制器','外门门禁'], order:[1,0,2], clue:'门禁巡检顺序：观察窗 → 内门 → 外门。' },
    nightmare: { labels:['变电箱','街道路灯','地铁闸机'], order:[0,2,1], clue:'供电恢复顺序：变电箱 → 闸机 → 路灯。' },
    abyss: { labels:['样本舱终端','压力阀终端','主控台终端'], order:[2,0,1], clue:'终端校准顺序：主控台 → 样本舱 → 压力阀。' },
    despair: { labels:['缓冲区锁','消毒区锁','外侧隔离闸'], order:[0,1,2], clue:'解除封锁顺序：缓冲区 → 消毒区 → 外侧隔离闸。' },
    endless: { labels:['异常锚点Ⅰ','异常锚点Ⅱ','异常锚点Ⅲ'], order:[2,0,1], clue:'稳定锚点顺序：Ⅲ → Ⅰ → Ⅱ。' }
  };
  const mechanic = mechanicSpecs[ctx.state.difficulty] || mechanicSpecs.uneasy;
  const mechanicNodes = [0, Math.floor((spec.rooms.length - 1) / 2), lastIndex];
  let mechanicProgress = Number.isInteger(ctx.state.flags.mapMechanicProgress) ? Math.max(0, Math.min(3, ctx.state.flags.mapMechanicProgress)) : 0;
  let mechanicDone = ctx.state.flags.mapMechanicDone === true;
  mechanic.labels.forEach((label,index)=>{
    const [mx,mz] = spec.rooms[mechanicNodes[index]];
    const panelMat = new THREE.MeshStandardMaterial({color:mechanicDone?0x477d59:0x252d2c,emissive:mechanicDone?0x174b28:0x101817,emissiveIntensity:.42,metalness:.55,roughness:.62});
    const panel = new THREE.Mesh(new THREE.BoxGeometry(.48,.62,.12),panelMat);
    panel.position.set(mx+(index===1?3.45:-3.45),1.28,mz+3.92);
    group.add(panel);
    const indicator = new THREE.Mesh(new THREE.BoxGeometry(.18,.07,.035),new THREE.MeshBasicMaterial({color:mechanicDone?0x73ff9b:0xb34a3d}));
    indicator.position.set(panel.position.x,1.48,panel.position.z-.08); group.add(indicator);
    interactables.push({mesh:panel,label:mechanicDone?'已校准 · '+label:'操作 '+label,onInteract:()=>{
      if(mechanicDone){ctx.toast('机关已全部校准。');return;}
      const expected=mechanic.order[mechanicProgress];
      if(index!==expected){
        mechanicProgress=0; ctx.state.flags.mapMechanicProgress=0;
        ctx.audio.playLocked(); ctx.toast('顺序错误，机关已复位。重新阅读纸条上的巡检记录。');
        ctx.saveGame(); return;
      }
      mechanicProgress+=1; ctx.state.flags.mapMechanicProgress=mechanicProgress;
      panelMat.color.setHex(0x477d59); panelMat.emissive.setHex(0x174b28);
      indicator.material.color.setHex(0x73ff9b);
      ctx.audio.playPickup();
      if(mechanicProgress>=3){
        mechanicDone=true; ctx.state.flags.mapMechanicDone=true;
        ctx.toast('专属机关已解除。出口门禁现在可以响应。');
      } else {
        ctx.toast('机关进度 '+mechanicProgress+'/3。继续寻找下一处控制器。');
      }
      ctx.saveGame();
    }});
  });

  // 迁移旧走廊的墙面彩蛋入口：隐藏的褪色涂鸦可调查，并指向原有密令系统。
  if(spec.scene==='secure'){
    const [gx,gz]=spec.rooms[1];
    const graffiti=add(.045,.34,2.35,gx-4.43,2.18,gz-2.05,darkMat,false);
    interactables.push({mesh:graffiti,label:'检查墙上褪色的涂鸦',onInteract:()=>{
      ctx.showNote('褪色的墙面涂鸦','这串旧密令仍然有效。前往“提示 / 密令”面板，输入你曾经发现的那串文字。');
      ctx.audio.playClick();
    }});
  }


  // 出生点正前方的醒目密令牌：六张地图均可见，保留原密令输入机制。
  {
    const plaque=add(4.25,.78,.14,0,3.02,-4.43,metalMat,false);
    const codeCanvas=document.createElement('canvas'); codeCanvas.width=1280; codeCanvas.height=240;
    const codeCtx=codeCanvas.getContext('2d');
    codeCtx.fillStyle='#171b1b'; codeCtx.fillRect(0,0,1280,240);
    codeCtx.strokeStyle='#9c7742'; codeCtx.lineWidth=12; codeCtx.strokeRect(12,12,1256,216);
    codeCtx.textAlign='center'; codeCtx.textBaseline='middle';
    codeCtx.shadowColor='#ffc96b'; codeCtx.shadowBlur=20;
    codeCtx.fillStyle='#f5d58a'; codeCtx.font='bold 104px "Noto Sans SC","Microsoft YaHei",sans-serif';
    codeCtx.fillText('特朗普高市早苗99',640,120);
    const codeTexture=new THREE.CanvasTexture(codeCanvas); codeTexture.anisotropy=8;
    const codeMaterial=new THREE.MeshBasicMaterial({map:codeTexture,side:THREE.DoubleSide});
    const codeSign=new THREE.Mesh(new THREE.PlaneGeometry(3.98,.66),codeMaterial);
    codeSign.position.set(0,3.02,-4.345); group.add(codeSign);
    interactables.push({mesh:codeSign,label:'查看出生点墙上的密令',onInteract:()=>{
      ctx.showNote('出生点墙面密令','特朗普高市早苗99\\n\\n记住这串文字。打开“提示 / 密令”面板，输入后可以领取隐藏提示。');
      ctx.audio.playClick();
    }});
  }

  // 最终出口固定在路线末端，必须完成三处调查。
  const [ex,ez]=spec.rooms[lastIndex];
  const exitOnX=exitSide==='e'||exitSide==='w';
  const exitSign=(exitSide==='e'||exitSide==='s')?1:-1;
  const exitX=ex+(exitOnX?exitSign*4.46:0);
  const exitZ=ez+(!exitOnX?exitSign*4.46:0);
  const exit=add(exitOnX?.22:2.25,2.65,exitOnX?2.25:.22,exitX,1.32,exitZ,accentMat,true);
  const exitLight=new THREE.PointLight(0x9b2929,.7,4); exitLight.position.set(exitX-exitSign*(exitOnX?.8:0),2.1,exitZ-exitSign*(exitOnX?0:.8)); group.add(exitLight);
  interactables.push({mesh:exit,label:'检查出口门',onInteract:()=>{
    const count=(ctx.state.flags.mapCollected||[]).length;
    if(count<3){ctx.audio.playLocked();ctx.toast('探索记录未完成：还需要检查 '+(3-count)+' 处区域。');return;}
    if(!mechanicDone){ctx.audio.playLocked();ctx.toast('专属机关尚未解除：请按现场记录操作三处控制器。');return;}
    ctx.audio.playDoorOpen();ctx.triggerEnding();
  }});
  // 仅第3至第6张地图启用巡逻追逐；前两张完全没有追逐AI。
  const ghost=spec.ghost?{enabled:true,type:'shadow',speedPatrol:1.25,speedChase:2.15,waypoints:spec.rooms.filter((_,i)=>i%2===1).map(([x,z])=>({x,z}))}:{enabled:false};
  return {name:spec.name,objective:spec.objective,group,colliders,interactables,lights,ghost};
}
export function buildDifficultyMap(ctx){return buildMap(ctx);}
