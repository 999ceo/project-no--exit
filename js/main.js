import * as THREE from 'three';
import { CONFIG } from './config.js';
import { PlayerControls } from './systems/controls.js';
import { FlashlightSystem } from './systems/flashlight.js';
import { AudioSystem } from './systems/audio.js';
import { InventorySystem } from './systems/inventory.js';
import { InteractSystem } from './systems/interact.js';
import { HorrorSystem } from './systems/horror.js';
import { SaveSystem } from './systems/save.js';
import { buildLobby } from './rooms/lobby.js';
import { buildCorridor } from './rooms/corridor.js';
import { buildWard } from './rooms/ward.js';
import { buildBasement } from './rooms/basement.js';
import { buildFinalDoor } from './rooms/finalDoor.js';
const ROOM_BUILDERS={lobby:buildLobby,corridor:buildCorridor,ward:buildWard,basement:buildBasement,finalDoor:buildFinalDoor};
const container=document.getElementById('game-container'),scene=new THREE.Scene();scene.background=new THREE.Color(0x020203);scene.fog=new THREE.FogExp2(0x020203,.095);
const camera=new THREE.PerspectiveCamera(68,window.innerWidth/window.innerHeight,.1,42),renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setSize(window.innerWidth,window.innerHeight);renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));container.appendChild(renderer.domElement);scene.add(new THREE.AmbientLight(0x1b1e24,.24));
const audio=new AudioSystem(),controls=new PlayerControls(camera,renderer.domElement),flashlight=new FlashlightSystem(scene,camera,audio),inventory=new InventorySystem(),interact=new InteractSystem(camera),horror=new HorrorSystem(flashlight,audio),saveSys=new SaveSystem();controls.onStep=()=>audio.playStep();
let state={room:'lobby',pos:{x:0,z:3.2},yaw:0,elapsed:0,flags:{chairMoved:false,corridorUnlocked:false,wardUnlocked:false,basementUnlocked:false,powerOn:false}},currentRoom=null,isPlaying=false;
const areaLabel=document.getElementById('area-label'),toastEl=document.getElementById('toast-msg');let toastTimer=null;
function toast(msg){toastEl.textContent=msg;toastEl.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('show'),2600);}
function showNote(title,body){document.getElementById('note-title').textContent=title;document.getElementById('note-body').textContent=body;document.getElementById('note-panel').classList.remove('hidden');}
let keypadTargetCode='',keypadOnSuccess=null,keypadInput='';
function openKeypad(title,code,onSuccess){keypadTargetCode=code;keypadOnSuccess=onSuccess;keypadInput='';document.getElementById('keypad-title').textContent=title;document.getElementById('keypad-display').textContent='----';document.getElementById('keypad-panel').classList.remove('hidden');}
document.querySelectorAll('.kp-btn').forEach(btn=>btn.addEventListener('click',()=>{audio.playClick();const key=btn.dataset.key;if(key==='C')keypadInput='';else if(key==='OK'){if(keypadInput===keypadTargetCode){document.getElementById('keypad-panel').classList.add('hidden');if(keypadOnSuccess)keypadOnSuccess();}else{audio.playLocked();keypadInput='';toast('密码错误');}}else if(keypadInput.length<4)keypadInput+=key;document.getElementById('keypad-display').textContent=keypadInput.padEnd(4,'-');}));
document.querySelectorAll('.close-btn').forEach(btn=>btn.addEventListener('click',()=>document.getElementById(btn.dataset.close).classList.add('hidden')));
function saveGame(){state.pos={x:camera.position.x,z:camera.position.z};state.yaw=controls.yaw;saveSys.save({state,items:inventory.items});}
function enterRoom(roomKey,spawnPos,spawnYaw=0){if(currentRoom)scene.remove(currentRoom.group);state.room=roomKey;const builder=ROOM_BUILDERS[roomKey]||buildLobby;currentRoom=builder({state,inventory,audio,horror,toast,showNote,openKeypad,saveGame,enterRoom,triggerEnding});scene.add(currentRoom.group);areaLabel.textContent=currentRoom.name;camera.position.set(spawnPos.x,CONFIG.player.eyeHeight,spawnPos.z);controls.setLook(spawnYaw,0);saveGame();}
function triggerEnding(){isPlaying=false;controls.enabled=false;interact.enabled=false;controls.resetInput();saveSys.clear();const mins=Math.floor(state.elapsed/60),secs=Math.floor(state.elapsed%60);document.getElementById('ending-stats').textContent=`用时：${mins} 分 ${secs} 秒`;document.getElementById('ending-screen').classList.remove('hidden');}
const startScreen=document.getElementById('start-screen'),pauseScreen=document.getElementById('pause-screen'),endingScreen=document.getElementById('ending-screen'),btnContinue=document.getElementById('btn-continue');if(saveSys.hasSave())btnContinue.classList.remove('hidden');
function startNewGame(){audio.init();saveSys.clear();state={room:'lobby',pos:{x:0,z:3.2},yaw:0,elapsed:0,flags:{chairMoved:false,corridorUnlocked:false,wardUnlocked:false,basementUnlocked:false,powerOn:false}};inventory.loadItems([]);enterRoom('lobby',state.pos,state.yaw);startScreen.classList.add('hidden');pauseScreen.classList.add('hidden');endingScreen.classList.add('hidden');isPlaying=true;controls.enabled=true;interact.enabled=true;}
function continueGame(){audio.init();const saved=saveSys.load();if(!saved){startNewGame();return;}state=saved.state;inventory.loadItems(saved.items);enterRoom(state.room,state.pos,state.yaw);startScreen.classList.add('hidden');isPlaying=true;controls.enabled=true;interact.enabled=true;toast('已读取上次进度');}
document.getElementById('btn-new-game').addEventListener('click',startNewGame);btnContinue.addEventListener('click',continueGame);document.getElementById('btn-play-again').addEventListener('click',startNewGame);document.getElementById('btn-restart').addEventListener('click',startNewGame);
document.getElementById('btn-menu').addEventListener('click',e=>{e.stopPropagation();isPlaying=false;controls.enabled=false;controls.resetInput();pauseScreen.classList.remove('hidden');});document.getElementById('btn-resume').addEventListener('click',()=>{pauseScreen.classList.add('hidden');isPlaying=true;controls.enabled=true;});
const btnToggleAudio=document.getElementById('btn-toggle-audio');btnToggleAudio.addEventListener('click',()=>{audio.setEnabled(!audio.enabled);btnToggleAudio.textContent=audio.enabled?'音效: 开':'音效: 关';});
window.addEventListener('resize',()=>{camera.aspect=window.innerWidth/window.innerHeight;camera.updateProjectionMatrix();renderer.setSize(window.innerWidth,window.innerHeight);});enterRoom('lobby',state.pos,state.yaw);
const clock=new THREE.Clock();function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);if(isPlaying){state.elapsed+=dt;controls.update(dt,currentRoom?currentRoom.colliders:[]);interact.update(currentRoom?currentRoom.interactables:[]);horror.update(dt,currentRoom?currentRoom.lights:[]);}flashlight.update(dt);renderer.render(scene,camera);}animate();
