import * as THREE from 'three';
import { CONFIG } from './config.js';
import { PlayerControls } from './systems/controls.js';
import { FlashlightSystem } from './systems/flashlight.js';
import { AudioSystem } from './systems/audio.js';
import { InventorySystem } from './systems/inventory.js';
import { InteractSystem } from './systems/interact.js';
import { HorrorSystem } from './systems/horror.js';
import { GhostAI } from './systems/ghost.js';
import { SaveSystem } from './systems/save.js';

import { buildLobby } from './rooms/lobby.js';
import { buildCorridor } from './rooms/corridor.js';
import { buildWard } from './rooms/ward.js';
import { buildArchive } from './rooms/archive.js';
import { buildBasement } from './rooms/basement.js';
import { buildMorgue } from './rooms/morgue.js';
import { buildFinalDoor } from './rooms/finalDoor.js';

const ROOM_BUILDERS = { lobby: buildLobby, corridor: buildCorridor, ward: buildWard, archive: buildArchive, basement: buildBasement, morgue: buildMorgue, finalDoor: buildFinalDoor };

const container = document.getElementById('game-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020203);
scene.fog = new THREE.FogExp2(0x020203, 0.105); // 更浓黑雾，压迫感更强

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 45);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);
scene.add(new THREE.AmbientLight(0x16181e, 0.19));

const audio = new AudioSystem();
const controls = new PlayerControls(camera, renderer.domElement);
const flashlight = new FlashlightSystem(scene, camera, audio);
const inventory = new InventorySystem();
const interact = new InteractSystem(camera);
const horror = new HorrorSystem(flashlight, audio);
const ghost = new GhostAI(scene, audio, horror);
const saveSys = new SaveSystem();

controls.onStep = (sprint) => audio.playStep(sprint);

const orientationGuide = document.getElementById('orientation-guide');
const portraitContinue = document.getElementById('btn-portrait-continue');
function requestLandscapeMode() {
  document.body.classList.add('game-active');
  document.body.classList.remove('portrait-ok');
  // Android Chromium may support this after a user gesture; iOS Safari commonly does not.
  try {
    if (screen.orientation && typeof screen.orientation.lock === 'function') {
      screen.orientation.lock('landscape').catch(() => {});
    }
  } catch (e) {}
}
function stopGameOrientationGuide() {
  document.body.classList.remove('game-active', 'portrait-ok');
}
portraitContinue.addEventListener('click', () => document.body.classList.add('portrait-ok'));
window.addEventListener('orientationchange', () => {
  if (window.matchMedia('(orientation: landscape)').matches) document.body.classList.remove('portrait-ok');
});


const DIFFICULTIES = {
  lost: { label: '迷失', lives: 4, patrol: 0.78, chase: 0.78, detect: 0.78, hint: true },
  uneasy: { label: '不安', lives: 3, patrol: 1, chase: 1, detect: 1, hint: true },
  nightmare: { label: '梦魇', lives: 3, patrol: 1.12, chase: 1.12, detect: 1.12, hint: true },
  abyss: { label: '深渊', lives: 2, patrol: 1.24, chase: 1.25, detect: 1.22, hint: false },
  despair: { label: '绝望', lives: 1, patrol: 1.38, chase: 1.4, detect: 1.35, hint: false },
  endless: { label: '无尽', lives: 1, patrol: 1.5, chase: 1.55, detect: 1.48, hint: false }
};
const difficultySelect = document.getElementById('difficulty-select');
const difficultyDesc = document.getElementById('difficulty-desc');
const difficultyDescriptions = { lost:'提示较充足，敌人感知与追逐压力较低，适合初次体验。', uneasy:'标准生存体验，资源、探索与追逐保持平衡。', nightmare:'敌人更敏锐，追逐更紧迫，异常事件压力提升。', abyss:'机会减少，敌人感知范围扩大，提示功能关闭。', despair:'仅有一次初始机会，追逐压力显著提升。', endless:'隐藏挑战：高强度敌人参数与极少容错。' };
difficultySelect.addEventListener('change', () => { difficultyDesc.textContent = difficultyDescriptions[difficultySelect.value] || ''; });
let state = {
  difficulty: DIFFICULTIES[difficultySelect.value] ? difficultySelect.value : 'uneasy', room: 'lobby', pos: { x: 0, z: 3.2 }, yaw: 0, elapsed: 0, deaths: 0, lives: (DIFFICULTIES[difficultySelect.value] || DIFFICULTIES.uneasy).lives,
  flags: { chairMoved: false, corridorUnlocked: false, wardUnlocked: false, basementUnlocked: false, morgueUnlocked: false, powerOn: false }
};
let currentRoom = null;
let lastSpawn = { room: 'lobby', pos: { x: 0, z: 3.2 }, yaw: 0 };
let isPlaying = false; let isHiding = false; let preHidePos = null;

const areaLabel = document.getElementById('area-label');
const objectiveLabel = document.getElementById('objective-label');
const livesVal = document.getElementById('lives-val');
const hideOverlay = document.getElementById('hide-overlay');
const jumpscareEl = document.getElementById('jumpscare-overlay');
const toastEl = document.getElementById('toast-msg');
let toastTimer = null;
let nextWhisperAt = 42 + Math.random() * 24;
let lastPlayerPosition = null;
let stillnessTimer = 0;
let roomVisitCounts = {};
let hintPanelOpens = 0;
let resumeCount = 0;

// 二周目记忆：只保存游戏内房间访问记录，不读取设备隐私或浏览器其他数据。
const MEMORY_KEY = 'project_no_exit_memory_v1';
let campaignMemory = { playthroughs: 0, lastRunRooms: [], currentRunRooms: [] };
try {
  const savedMemory = JSON.parse(localStorage.getItem(MEMORY_KEY) || 'null');
  if (savedMemory && Number.isFinite(savedMemory.playthroughs)) {
    campaignMemory = {
      playthroughs: Math.max(0, Math.floor(savedMemory.playthroughs)),
      lastRunRooms: Array.isArray(savedMemory.lastRunRooms) ? savedMemory.lastRunRooms.filter(key => ROOM_BUILDERS[key]) : [],
      currentRunRooms: Array.isArray(savedMemory.currentRunRooms) ? savedMemory.currentRunRooms.filter(key => ROOM_BUILDERS[key]) : []
    };
  }
} catch (e) {}
function saveCampaignMemory() {
  try { localStorage.setItem(MEMORY_KEY, JSON.stringify(campaignMemory)); } catch (e) {}
}
function memoryWhisper(roomKey) {
  if (campaignMemory.playthroughs < 2) return '';
  const visitedBefore = campaignMemory.lastRunRooms.includes(roomKey);
  if (visitedBefore) {
    const rememberedLines = {
      lobby: '你又站在这张桌子旁边了。上一次，你也在这里犹豫。',
      corridor: '这条走廊你走过。上一次，你没有走到最后。',
      ward: '病床边的灰尘没有变。你上次留下的脚步却不见了。',
      archive: '档案里多了一行字：此人曾经来过，并且声称是第一次。',
      basement: '电闸还在原处。你上次离开时，明明听见它响了一声。',
      morgue: '解剖台旁边空着。记录却写着：物品已被你取走过。',
      finalDoor: '门记得你。它不确定这次要不要让你出去。'
    };
    return rememberedLines[roomKey] || '这里认得你。你却不记得这里。';
  }
  return '档案备注：本轮首次到访。上一轮记录中，没有这一段。';
}

function updateLivesUI() {
  if (livesVal) livesVal.textContent = state.lives > 0 ? '♥'.repeat(state.lives) : '已耗尽';
}
function toast(msg) {
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}
function showNote(title, body) {
  document.getElementById('note-title').textContent = title;
  document.getElementById('note-body').textContent = body;
  document.getElementById('note-panel').classList.remove('hidden');
}

const WALLET_KEY = 'project_no_exit_wallet_v1';

const HINT_KEY = 'project_no_exit_hints_v1';
const SECRET_CODE = '特朗普高市早苗99';
const roomHints = {
  lobby: '别急着找门。西侧那张小桌上，有东西一直在等你。',
  corridor: '墙上的数字缺了两位。把散落的记录拼起来，答案就在里面。',
  ward: '床边比病床上更值得检查。钥匙和保险丝都在那里。',
  archive: '别只盯着书架。门卡就在档案室里，仔细查看周围。',
  basement: '你需要两根保险丝。少一根，电力就不会恢复。',
  morgue: '出口密钥就在解剖台附近。别把那张记录当成普通废纸。',
  finalDoor: '你已经拿到需要的东西了。回想病房与停尸间留下的数字。'
};
const eerieWhispers = [
  '别回头。刚才那一步，不是你走出来的。',
  '你刚刚经过的那扇门……刚才明明是关着的。',
  '不要数脚步声。这里只有你一个人，对吧？',
  '有人把你的名字写在了下一页。你还没翻开它。',
  '灯灭的时候，别确认身后有没有人。',
  '你听见的不是回声。回声不会比你慢半拍。',
  '监控里只有你。可画面里有两道影子。',
  '你可以继续走。它知道你会这么选。',
  '刚才那句话不是系统提示。至少，不是我写的。',
  '如果你觉得这里很安静，那就说明它已经停下来了。',
  '你刚才是不是想打开菜单？别担心，我没有拦你。',
  '有一扇门没有出现在地图上。你还没发现它。',
  '请忽略上一条提示。它不是写给你的。',
  '你记得自己是从哪扇门进来的吗？',
  '别担心，存档正常。至少，这一份是。',
  '刚刚有人替你走了一步。你可能没注意。',
  '这里的灯一直亮着吗？',
  '你已经读过这句话了。只是这次顺序不一样。',
  '如果听见有人叫你，不必回答。游戏里没有语音识别。',
  '你不是第一个来到这里的人。也不是第一个认为自己是第一个的人。',
  '系统记录：玩家仍在探索。附注：走廊不承认这一点。'
];
let hintData = { available: 0, codeCount: 0 };
try {
  const savedHints = JSON.parse(localStorage.getItem(HINT_KEY) || 'null');
  if (savedHints && Number.isFinite(savedHints.available) && Number.isFinite(savedHints.codeCount)) {
    hintData = { available: Math.max(0, savedHints.available), codeCount: Math.max(0, savedHints.codeCount) };
  }
} catch (e) {}
function saveHints() {
  try { localStorage.setItem(HINT_KEY, JSON.stringify(hintData)); } catch (e) {}
}
function renderHintStatus() {
  document.getElementById('hint-count').textContent = hintData.available;
  document.getElementById('btn-use-hint').disabled = hintData.available < 1;
}
function openHintPanel() {
  if (!(DIFFICULTIES[state.difficulty] || DIFFICULTIES.uneasy).hint) { toast('当前难度不提供提示。'); return; }
  hintPanelOpens += 1;
  renderHintStatus();
  document.getElementById('hint-panel').classList.remove('hidden');
  if (hintPanelOpens === 3) {
    document.getElementById('hint-output').textContent = '记录已更新：你第三次打开了这个窗口。奇怪，后台显示它刚刚已经打开过四次。';
  } else if (hintPanelOpens >= 5) {
    document.getElementById('hint-output').textContent = '别一直看着这个窗口。你真正该看的，是窗口外面。';
  }
}
document.getElementById('btn-hint').addEventListener('click', openHintPanel);
document.getElementById('btn-submit-code').addEventListener('click', () => {
  const input = document.getElementById('hint-code-input');
  if (input.value.trim() !== SECRET_CODE) {
    document.getElementById('hint-output').textContent = '密令不正确。嘘……它好像听见你输入的声音了。';
    audio.playLocked();
    return;
  }
  hintData.available += 1;
  hintData.codeCount += 1;
  saveHints(); renderHintStatus(); input.value = '';
  const output = document.getElementById('hint-output');
  if (hintData.codeCount === 3) {
    output.textContent = '提示已到账。彩蛋：你输入第三次的时候，屏幕另一边也有人跟着念了一遍。';
    toast('你确定只有你在输入吗？');
  } else {
    output.textContent = '提示次数 +1。别高兴得太早——有些答案并不想被找到。';
    toast('获得一次提示。它似乎也知道了密令。');
  }
  audio.playClick();
});
document.getElementById('hint-code-input').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') document.getElementById('btn-submit-code').click();
});
document.getElementById('btn-use-hint').addEventListener('click', () => {
  if (hintData.available < 1) return;
  hintData.available -= 1; saveHints(); renderHintStatus();
  const hint = roomHints[state.room] || '仔细观察当前区域。你忽略的东西，可能一直都在那里。';
  document.getElementById('hint-output').textContent = '【当前区域提示】' + hint;
  audio.playClick();
});

const rechargeTiers = [1, 6, 30, 68, 98, 128, 328, 648];
const shopGoods = [
  { id: 'battery', name: '应急电池', desc: '立即恢复 35% 手电电量。', price: 18, buy: () => { flashlight.battery = Math.min(100, flashlight.battery + 35); } },
  { id: 'medkit', name: '急救包', desc: '恢复 1 次机会，最多 3 次。', price: 60, buy: () => { if (state.lives >= 3) return false; state.lives += 1; updateLivesUI(); } },
  { id: 'stamina', name: '肾上腺素', desc: '立即恢复全部奔跑体力。', price: 12, buy: () => { controls.stamina = 100; if (controls.staminaFill) controls.staminaFill.style.width = '100%'; } }
];
let wallet = { wood: 0, coins: 0 };
try {
  const storedWallet = JSON.parse(localStorage.getItem(WALLET_KEY) || 'null');
  if (storedWallet && Number.isFinite(storedWallet.wood) && Number.isFinite(storedWallet.coins)) {
    wallet = { wood: Math.max(0, storedWallet.wood), coins: Math.max(0, storedWallet.coins) };
  }
} catch (e) {}
function saveWallet() {
  try { localStorage.setItem(WALLET_KEY, JSON.stringify(wallet)); } catch (e) {}
}
function renderShop() {
  document.getElementById('wood-balance').textContent = wallet.wood.toLocaleString('zh-CN');
  document.getElementById('coin-balance').textContent = wallet.coins.toLocaleString('zh-CN');
  const rechargeList = document.getElementById('recharge-list');
  rechargeList.innerHTML = '';
  rechargeTiers.forEach((wood) => {
    const coins = wood * 6;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'recharge-option';
    btn.innerHTML = '<strong>' + wood + ' 棍木</strong><span>获得 ' + coins.toLocaleString('zh-CN') + ' 蒋介币</span><em>演示领取 · 不扣款</em>';
    btn.addEventListener('click', () => {
      wallet.wood += wood; wallet.coins += coins; saveWallet(); renderShop();
      toast('演示到账：+' + wood + ' 棍木 / +' + coins + ' 蒋介币');
    });
    rechargeList.appendChild(btn);
  });
  const goodsList = document.getElementById('shop-items');
  goodsList.innerHTML = '';
  shopGoods.forEach((good) => {
    const row = document.createElement('div'); row.className = 'shop-item';
    const info = document.createElement('div');
    info.innerHTML = '<strong>' + good.name + '</strong><span>' + good.desc + '</span><span>售价：' + good.price + ' 蒋介币</span>';
    const buyBtn = document.createElement('button'); buyBtn.type = 'button'; buyBtn.textContent = '兑换';
    buyBtn.addEventListener('click', () => {
      if (wallet.coins < good.price) { toast('蒋介币不足，先领取演示补给'); return; }
      if (good.buy() === false) { toast('当前状态不需要该道具'); return; }
      wallet.coins -= good.price; saveWallet(); renderShop(); saveGame();
      toast('兑换成功：' + good.name);
    });
    row.append(info, buyBtn); goodsList.appendChild(row);
  });
}
function openShop() {
  renderShop();
  document.getElementById('shop-panel').classList.remove('hidden');
}
document.getElementById('btn-shop-start').addEventListener('click', openShop);
document.getElementById('btn-shop').addEventListener('click', openShop);
document.getElementById('btn-shop-pause').addEventListener('click', openShop);

function toggleHide(lockerPos, rotY) {
  isHiding = !isHiding; audio.playClick();
  if (isHiding) {
    preHidePos = camera.position.clone(); controls.lockedPosition = true;
    flashlight.toggle(false, true); hideOverlay.classList.remove('hidden');
    camera.position.set(lockerPos.x, CONFIG.player.eyeHeight, lockerPos.z); controls.setLook(rotY, 0);
    // 玩家位于柜体内部时，射线可能无法命中柜门；提供明确的“离开”交互目标，避免被困在柜中。
    interact.currentTarget = { label: '离开铁皮柜', onInteract: () => toggleHide(lockerPos, rotY) };
    interact.btn.textContent = '离开铁皮柜';
    interact.btn.classList.add('visible');
    toast('已躲进铁皮柜，屏住呼吸…');
  } else {
    controls.lockedPosition = false; hideOverlay.classList.add('hidden');
    if (preHidePos) camera.position.copy(preHidePos);
    interact.currentTarget = null;
    interact.btn.classList.remove('visible');
  }
}

let keypadTargetCode = ''; let keypadOnSuccess = null; let keypadInput = '';
function openKeypad(title, code, onSuccess) {
  keypadTargetCode = code; keypadOnSuccess = onSuccess; keypadInput = '';
  document.getElementById('keypad-title').textContent = title;
  document.getElementById('keypad-display').textContent = '----';
  document.getElementById('keypad-panel').classList.remove('hidden');
}
document.querySelectorAll('.kp-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.playClick(); const key = btn.dataset.key;
    if (key === 'C') keypadInput = '';
    else if (key === 'OK') {
      if (keypadInput === keypadTargetCode) { document.getElementById('keypad-panel').classList.add('hidden'); if (keypadOnSuccess) keypadOnSuccess(); }
      else { audio.playLocked(); keypadInput = ''; toast('密码错误'); }
    } else if (keypadInput.length < 4) keypadInput += key;
    document.getElementById('keypad-display').textContent = keypadInput.padEnd(4, '-');
  });
});
document.querySelectorAll('.close-btn').forEach((btn) => {
  btn.addEventListener('click', () => document.getElementById(btn.dataset.close).classList.add('hidden'));
});

function saveGame(positionOverride = null) {
  if (speedrunActive) return;
  const savePosition = positionOverride || camera.position;
  state.pos = { x: savePosition.x, z: savePosition.z }; state.yaw = controls.yaw;
  saveSys.save({ state, items: inventory.items, battery: flashlight.battery });
}

function enterRoom(roomKey, spawnPos, spawnYaw = 0) {
  if (isHiding) toggleHide(camera.position, controls.yaw);
  if (currentRoom) scene.remove(currentRoom.group);
  state.room = roomKey; lastSpawn = { room: roomKey, pos: { ...spawnPos }, yaw: spawnYaw };
  if (!speedrunActive && !campaignMemory.currentRunRooms.includes(roomKey)) {
    campaignMemory.currentRunRooms.push(roomKey);
    saveCampaignMemory();
  }
  roomVisitCounts[roomKey] = (roomVisitCounts[roomKey] || 0) + 1;
  const rememberedMessage = memoryWhisper(roomKey);
  if (rememberedMessage) {
    setTimeout(() => {
      if (isPlaying && state.room === roomKey && document.querySelectorAll('.modal:not(.hidden)').length === 0) toast(rememberedMessage);
    }, 1500);
  }
  if (roomVisitCounts[roomKey] === 2) {
    setTimeout(() => { if (isPlaying && state.room === roomKey) toast('……你又回来了。刚才那次，不算数吗？'); }, 900);
  } else if (roomVisitCounts[roomKey] >= 3) {
    setTimeout(() => { if (isPlaying && state.room === roomKey) toast('档案备注：该区域访问次数与玩家记忆不一致。'); }, 900);
  }
  const builder = ROOM_BUILDERS[roomKey] || buildLobby;
  currentRoom = builder({ state, inventory, audio, horror, flashlight, toast, showNote, openKeypad, saveGame, enterRoom, toggleHide, triggerEnding, startChapterSpeedrun });
  scene.add(currentRoom.group);
  areaLabel.textContent = currentRoom.name; objectiveLabel.textContent = currentRoom.objective || '';
  camera.position.set(spawnPos.x, CONFIG.player.eyeHeight, spawnPos.z); controls.setLook(spawnYaw, 0);
  const difficulty = DIFFICULTIES[state.difficulty] || DIFFICULTIES.uneasy;
  const ghostConfig = currentRoom.ghost ? { ...currentRoom.ghost, speedPatrol: (currentRoom.ghost.speedPatrol || 1.75) * difficulty.patrol, speedChase: (currentRoom.ghost.speedChase || 2.95) * difficulty.chase, detectMultiplier: difficulty.detect } : currentRoom.ghost;
  ghost.configure(ghostConfig); updateLivesUI(); saveGame();
  if (speedrunActive && currentRoom.name && /第\s*3章/.test(currentRoom.name)) speedrunReachedChapter3 = true;
  if (speedrunActive && speedrunReachedChapter3 && currentRoom.name && /第\s*[4-9]章/.test(currentRoom.name)) finishSpeedrun();
}

function onPlayerCaught() {
  stopGameOrientationGuide();
  isPlaying = false; controls.enabled = false; interact.enabled = false; controls.resetInput();
  state.deaths += 1; state.lives = Math.max(0, state.lives - 1); updateLivesUI();
  audio.playJumpscare(); jumpscareEl.classList.remove('hidden');
  setTimeout(() => {
    jumpscareEl.classList.add('hidden');
    if (state.lives <= 0) {
      document.getElementById('death-title').textContent = '彻底迷失';
      document.getElementById('death-desc').textContent = '你的理智耗尽了，将从入口大厅重新开始。';
      document.getElementById('btn-retry').textContent = '重新开始逃生';
    } else {
      document.getElementById('death-title').textContent = '她找到你了';
      document.getElementById('death-desc').textContent = `剩余机会：${state.lives} 次。你将在当前区域重新醒来。`;
      document.getElementById('btn-retry').textContent = '继续挑战本区域';
    }
    document.getElementById('death-screen').classList.remove('hidden');
  }, 650);
}

const SPEEDRUN_KEY = 'project_no_exit_chapter_speedrun_records_v2';
let speedrunActive = false;
let speedrunFinished = false;
let speedrunChapter = 1;
const speedrunNames = { lost:'迷失', uneasy:'不安', nightmare:'梦魇', abyss:'深渊', despair:'绝望', endless:'无尽' };
const chapterNames = { 1:'入口大厅', 2:'无尽走廊', 3:'废弃病房' };
function readSpeedrunRecords() {
  try { const value = JSON.parse(localStorage.getItem(SPEEDRUN_KEY) || '{}'); return value && typeof value === 'object' ? value : {}; }
  catch (e) { return {}; }
}
function formatRunTime(seconds) {
  const n = Math.max(0, Number(seconds) || 0); const m = Math.floor(n / 60); const s = Math.floor(n % 60); const ms = Math.floor((n % 1) * 1000);
  return String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0') + '.' + String(ms).padStart(3,'0');
}
function renderChapterRecords() {
  const records = readSpeedrunRecords();
  const difficulty = DIFFICULTIES[difficultySelect.value] ? difficultySelect.value : 'uneasy';
  [1,2,3].forEach((chapter) => {
    const count = Number(records[String(chapter)] && records[String(chapter)][difficulty]) || 0;
    const node = document.getElementById('chapter-record-' + chapter);
    if (node) node.textContent = '本难度完成：' + count + ' 次';
  });
}
function startChapterSpeedrun(chapter) {
  const selectedChapter = Math.max(1, Math.min(3, Number(chapter) || 1));
  audio.init();
  speedrunActive = true; speedrunFinished = false; speedrunChapter = selectedChapter;
  stopGameOrientationGuide();
  isPlaying = false; controls.enabled = false; interact.enabled = false; controls.resetInput();
  state = {
    mode: 'chapter-speedrun', difficulty: DIFFICULTIES[difficultySelect.value] ? difficultySelect.value : 'uneasy',
    chapter: selectedChapter, room: ['lobby','corridor','ward'][selectedChapter - 1],
    pos: { x: 0, z: 3.2 }, yaw: 0, elapsed: 0, deaths: 0,
    lives: (DIFFICULTIES[difficultySelect.value] || DIFFICULTIES.uneasy).lives,
    flags: { chairMoved: false, corridorUnlocked: false, wardUnlocked: false, basementUnlocked: false, morgueUnlocked: false, powerOn: false }
  };
  // 章节速通不触碰剧情存档；原有普通进度必须保留。
  document.getElementById('start-screen').classList.add('hidden');
  document.getElementById('pause-screen').classList.add('hidden');
  document.getElementById('death-screen').classList.add('hidden');
  document.getElementById('ending-screen').classList.add('hidden');
  // 章节速通入口代表该章已成功逃离：不加载关卡、不进入正常流程，直接结算。
  finishSpeedrun();
}
let speedrunCinematicTimers = [];
function closeSpeedrunCinematic() {
  speedrunCinematicTimers.forEach(clearTimeout);
  speedrunCinematicTimers = [];
  const cinematic = document.getElementById('speedrun-cinematic');
  if (cinematic) cinematic.classList.add('hidden');
  endingScreen.classList.remove('hidden');
}
function playSpeedrunCinematic() {
  const cinematic = document.getElementById('speedrun-cinematic');
  const stages = ['signal','results','hallway','logo'];
  cinematic.classList.remove('hidden');
  stages.forEach((stage, index) => cinematic.classList.toggle('stage-' + stage, index === 0));
  speedrunCinematicTimers = [
    setTimeout(() => { stages.forEach(s => cinematic.classList.remove('stage-' + s)); cinematic.classList.add('stage-results'); }, 7000),
    setTimeout(() => { cinematic.classList.remove('stage-results'); cinematic.classList.add('stage-hallway'); }, 18000),
    setTimeout(() => { cinematic.classList.remove('stage-hallway'); cinematic.classList.add('stage-logo'); }, 27000),
    setTimeout(closeSpeedrunCinematic, 30000)
  ];
}
document.getElementById('btn-cinematic-skip').addEventListener('click', closeSpeedrunCinematic);

function finishSpeedrun() {
  if (!speedrunActive || speedrunFinished) return;
  speedrunFinished = true; speedrunActive = false; isPlaying = false; controls.enabled = false; interact.enabled = false; controls.resetInput();
  ghost.configure({ enabled: false });
  const records = readSpeedrunRecords();
  const chapterKey = String(speedrunChapter);
  if (!records[chapterKey] || typeof records[chapterKey] !== 'object') records[chapterKey] = {};
  const key = state.difficulty;
  const previous = Number(records[chapterKey][key]) || 0;
  const clearCount = previous + 1;
  const isBest = previous === 0;
  records[chapterKey][key] = clearCount;
  try { localStorage.setItem(SPEEDRUN_KEY, JSON.stringify(records)); } catch (e) {}
  renderChapterRecords();
  const chapterLabel = '第 ' + String(speedrunChapter).padStart(2,'0') + ' 章 · ' + chapterNames[speedrunChapter];
  document.getElementById('ending-sub').textContent = 'CHAPTER ' + String(speedrunChapter).padStart(2,'0') + ' · ESCAPE SUCCESSFUL';
  document.getElementById('ending-text').textContent = chapterLabel + ' 速通完成。系统已确认逃离成功。' + (isBest ? '\\n\\n首次完成记录已保存。' : '\\n\\n本难度累计完成 ' + clearCount + ' 次。');
  document.getElementById('ending-stats').textContent = '章节：' + chapterNames[speedrunChapter] + ' · 难度：' + (DIFFICULTIES[key] || DIFFICULTIES.uneasy).label + ' · 本难度完成次数：' + clearCount + ' 次 · 被抓次数：0';
  document.getElementById('cinematic-time').textContent = 'ESCAPE SUCCESS';
  document.getElementById('cinematic-difficulty').textContent = (DIFFICULTIES[key] || DIFFICULTIES.uneasy).label;
  document.getElementById('cinematic-deaths').textContent = '0';
  document.getElementById('cinematic-record').textContent = isBest ? 'FIRST CLEAR' : 'CLEAR #' + clearCount;
  document.querySelector('.cinema-results h2').textContent = chapterLabel.toUpperCase() + ' · COMPLETED';
  playSpeedrunCinematic();
}

function triggerEnding() {
  stopGameOrientationGuide();
  isPlaying = false; controls.enabled = false; interact.enabled = false; controls.resetInput();
  ghost.configure({ enabled: false }); saveSys.clear();
  const mins = Math.floor(state.elapsed / 60); const secs = Math.floor(state.elapsed % 60);
  document.getElementById('ending-stats').textContent = `难度：${(DIFFICULTIES[state.difficulty] || DIFFICULTIES.uneasy).label} · 通关用时：${mins} 分 ${secs} 秒 · 被抓次数：${state.deaths}`;
  document.getElementById('ending-text').textContent = '门开了。你确实走了出去。\n\n但出口监控的最后一帧里，你仍站在入口大厅。\n\n记录时间：比你开始游戏早 00:17。';
  document.getElementById('ending-screen').classList.remove('hidden');
}

const startScreen = document.getElementById('start-screen');
const pauseScreen = document.getElementById('pause-screen');

// 离开页面或切到后台时保存当前位置；若正在躲藏，则保存进柜前的位置，避免读档后卡在柜体碰撞箱内。
function saveBeforeLeaving() {
  const gameIsActive = isPlaying || !pauseScreen.classList.contains('hidden');
  if (!currentRoom || !gameIsActive) return;
  saveGame(isHiding && preHidePos ? preHidePos : camera.position);
}
window.addEventListener('pagehide', saveBeforeLeaving);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveBeforeLeaving();
});
const deathScreen = document.getElementById('death-screen');
const endingScreen = document.getElementById('ending-screen');
const btnContinue = document.getElementById('btn-continue');
if (saveSys.hasSave()) btnContinue.classList.remove('hidden');

function startNewGame() {
  speedrunActive = false; speedrunFinished = false;
  audio.init(); saveSys.clear();
  roomVisitCounts = {}; stillnessTimer = 0; lastPlayerPosition = null;
  if (campaignMemory.playthroughs > 0 && campaignMemory.currentRunRooms.length) campaignMemory.lastRunRooms = [...campaignMemory.currentRunRooms];
  campaignMemory.currentRunRooms = [];
  campaignMemory.playthroughs += 1;
  saveCampaignMemory();
  state = {
    difficulty: DIFFICULTIES[difficultySelect.value] ? difficultySelect.value : 'uneasy',
    room: 'lobby', pos: { x: 0, z: 3.2 }, yaw: 0, elapsed: 0, deaths: 0, lives: (DIFFICULTIES[difficultySelect.value] || DIFFICULTIES.uneasy).lives,
    flags: { chairMoved: false, corridorUnlocked: false, wardUnlocked: false, basementUnlocked: false, morgueUnlocked: false, powerOn: false }
  };
  flashlight.battery = 100; flashlight.toggle(true, true); inventory.loadItems([]);
  enterRoom('lobby', state.pos, state.yaw);
  startScreen.classList.add('hidden'); pauseScreen.classList.add('hidden'); deathScreen.classList.add('hidden'); endingScreen.classList.add('hidden');
  isPlaying = true; controls.enabled = true; interact.enabled = true;
  requestLandscapeMode();
  if (campaignMemory.playthroughs === 2) {
    setTimeout(() => { if (isPlaying) toast('欢迎回来。奇怪，档案里写着你还没有离开过。'); }, 3400);
  } else if (campaignMemory.playthroughs > 2) {
    setTimeout(() => { if (isPlaying) toast('第 ' + campaignMemory.playthroughs + ' 次记录已建立。它已经不再询问你是谁。'); }, 3400);
  }
}

function continueGame() {
  audio.init();
  roomVisitCounts = {}; stillnessTimer = 0; lastPlayerPosition = null;
  const saved = saveSys.load();
  if (!saved || !saved.state || typeof saved.state !== 'object') {
    toast('存档无法读取，已为你开启新游戏');
    startNewGame();
    return;
  }

  // 兼容旧版本或字段不完整的存档，避免读取后因缺少 flags / 坐标而卡死。
  const raw = saved.state;
  if (DIFFICULTIES[raw.difficulty]) difficultySelect.value = raw.difficulty;
  const validRoom = ROOM_BUILDERS[raw.room] ? raw.room : 'lobby';
  const finite = (value, fallback) => Number.isFinite(value) ? value : fallback;
  state = {
    room: validRoom,
    pos: {
      x: finite(raw.pos && raw.pos.x, 0),
      z: finite(raw.pos && raw.pos.z, 3.2)
    },
    yaw: finite(raw.yaw, 0),
    elapsed: Math.max(0, finite(raw.elapsed, 0)),
    deaths: Math.max(0, finite(raw.deaths, 0)),
    difficulty: DIFFICULTIES[raw.difficulty] ? raw.difficulty : 'uneasy',
    lives: Math.max(0, Math.min(4, finite(raw.lives, (DIFFICULTIES[raw.difficulty] || DIFFICULTIES.uneasy).lives))),
    flags: {
      chairMoved: false, corridorUnlocked: false, wardUnlocked: false,
      basementUnlocked: false, morgueUnlocked: false, powerOn: false,
      ...(raw.flags && typeof raw.flags === 'object' ? raw.flags : {})
    }
  };

  flashlight.battery = Math.max(0, Math.min(100, finite(saved.battery, 100)));
  inventory.loadItems(Array.isArray(saved.items) ? saved.items : []);
  enterRoom(state.room, state.pos, state.yaw);
  startScreen.classList.add('hidden'); isPlaying = true; controls.enabled = true; interact.enabled = true;
  requestLandscapeMode();
  toast('已读取上次进度');
}

document.getElementById('btn-new-game').addEventListener('click', startNewGame);
renderChapterRecords();
difficultySelect.addEventListener('change', renderChapterRecords);
document.querySelectorAll('.chapter-speedrun-btn').forEach((button) => { button.addEventListener('click', () => startChapterSpeedrun(button.dataset.chapter)); });
document.getElementById('btn-continue').addEventListener('click', continueGame);
document.getElementById('btn-play-again').addEventListener('click', () => { speedrunFinished = false; startScreen.classList.remove('hidden'); endingScreen.classList.add('hidden'); document.getElementById('speedrun-cinematic').classList.add('hidden'); controls.enabled = true; controls.resetInput(); });
document.getElementById('btn-restart').addEventListener('click', startNewGame);
document.getElementById('btn-retry').addEventListener('click', () => {
  deathScreen.classList.add('hidden');
  if (state.lives <= 0) { startNewGame(); }
  else { enterRoom(lastSpawn.room, lastSpawn.pos, lastSpawn.yaw); isPlaying = true; controls.enabled = true; interact.enabled = true; requestLandscapeMode(); }
});
document.getElementById('btn-menu').addEventListener('click', (e) => {
  e.stopPropagation(); isPlaying = false; controls.enabled = false; controls.resetInput(); stopGameOrientationGuide(); pauseScreen.classList.remove('hidden');
});
document.getElementById('btn-resume').addEventListener('click', () => {
  pauseScreen.classList.add('hidden'); isPlaying = true; controls.enabled = true;
  requestLandscapeMode();
  resumeCount += 1;
  if (resumeCount === 1) toast('暂停期间，走廊没有暂停。');
  else if (resumeCount === 4) toast('你暂停了四次。它每次都站在原地等你。');
});
const btnToggleAudio = document.getElementById('btn-toggle-audio');
btnToggleAudio.addEventListener('click', () => {
  audio.setEnabled(!audio.enabled); btnToggleAudio.textContent = audio.enabled ? '音效: 开' : '音效: 关';
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight);
});

enterRoom('lobby', state.pos, state.yaw);
// Title menu camera preview: touch-drag rotates the background only; gameplay movement
// remains inactive because isPlaying is false and controls.update() is not called.
controls.enabled = true;
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (isPlaying) {
    state.elapsed += dt;
    // 追踪玩家是否长时间停在原地；只改变叙事，不影响移动或关卡判定。
    if (lastPlayerPosition) {
      const dx = camera.position.x - lastPlayerPosition.x;
      const dz = camera.position.z - lastPlayerPosition.z;
      if (dx * dx + dz * dz < 0.000025) stillnessTimer += dt;
      else stillnessTimer = 0;
    }
    lastPlayerPosition = { x: camera.position.x, z: camera.position.z };
    if (stillnessTimer > 24 && !isHiding && document.querySelectorAll('.modal:not(.hidden)').length === 0) {
      toast('你已经站在这里很久了。刚才那个脚步声，却没有停。');
      stillnessTimer = -999;
    }
    nextWhisperAt -= dt;
    if (nextWhisperAt <= 0 && !isHiding && document.querySelectorAll('.modal:not(.hidden)').length === 0) {
      const line = eerieWhispers[Math.floor(Math.random() * eerieWhispers.length)];
      toast('……' + line);
      nextWhisperAt = 42 + Math.random() * 48;
    }
    controls.update(dt, currentRoom ? currentRoom.colliders : []);
    // 躲藏时保留“离开铁皮柜”按钮，不让普通场景射线检测清空它。
    if (!isHiding) interact.update(currentRoom ? currentRoom.interactables : []);
    horror.update(dt, currentRoom ? currentRoom.lights : []);
    ghost.update(dt, camera.position, isHiding, flashlight.isOn, controls.isSprinting, onPlayerCaught);
  }
  flashlight.update(dt, isPlaying && !isHiding);
  renderer.render(scene, camera);
}
animate();
