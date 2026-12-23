import * as THREE from 'three';
import { CONFIG } from '../config.js';
export class FlashlightSystem {
 constructor(scene,camera,audio){this.scene=scene;this.camera=camera;this.audio=audio;this.isOn=true;const cfg=CONFIG.flashlight;this.light=new THREE.SpotLight(cfg.color,cfg.intensity,cfg.distance,cfg.angle,cfg.penumbra,cfg.decay);this.target=new THREE.Object3D();this.scene.add(this.light);this.scene.add(this.target);this.light.target=this.target;this._forward=new THREE.Vector3();this._right=new THREE.Vector3();this._desiredTarget=new THREE.Vector3();this._bindUI();}
 _bindUI(){this.btn=document.getElementById('btn-flashlight');if(this.btn){const handleToggle=e=>{e.stopPropagation();e.preventDefault();this.toggle();};this.btn.addEventListener('touchstart',handleToggle,{passive:false});this.btn.addEventListener('click',handleToggle);}window.addEventListener('keydown',e=>{if(e.code==='KeyF')this.toggle();});}
 toggle(forceState=null,silent=false){this.isOn=forceState!==null?forceState:!this.isOn;this.light.visible=this.isOn;if(!silent&&this.audio)this.audio.playClick();if(this.btn){this.btn.textContent=this.isOn?'手电筒: 开':'手电筒: 关';this.btn.classList.toggle('active',this.isOn);}}
 setIntensityMultiplier(mult){this.light.intensity=CONFIG.flashlight.intensity*mult;}
 update(dt){this.camera.getWorldDirection(this._forward);this._right.crossVectors(this._forward,this.camera.up).normalize();this.light.position.copy(this.camera.position).addScaledVector(this._right,.22).add(new THREE.Vector3(0,-.18,0));this._desiredTarget.copy(this.camera.position).addScaledVector(this._forward,8);this.target.position.lerp(this._desiredTarget,Math.min(1,dt*CONFIG.flashlight.followSmooth));}
}
