import * as THREE from "three";

const $ = (selector) => document.querySelector(selector);
const sceneHost = $("#scene");
const scene = new THREE.Scene();
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
sceneHost.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 240);
const hemiLight = new THREE.HemisphereLight(0xdde9d0, 0x304a32, 2.2);
scene.add(hemiLight);
const sun = new THREE.DirectionalLight(0xffe7b5, 3.1);
sun.position.set(-15, 25, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -27;
sun.shadow.camera.right = 27;
sun.shadow.camera.top = 24;
sun.shadow.camera.bottom = -24;
scene.add(sun);
scene.add(sun.target);

const courses = [
  { name: "Green Valley", location: "PINEHURST, NORTH CAROLINA", weather: "CLEAR · 21°", landscape: "PARKLAND", tint: 0x8daf78 },
  { name: "Tropical Island", location: "MAUI, HAWAII", weather: "BREEZY · 27°", landscape: "ISLAND", tint: 0x76ad88 },
  { name: "Desert Championship", location: "SCOTTSDALE, ARIZONA", weather: "SUNNY · 31°", landscape: "DESERT", tint: 0xb5a66c },
  { name: "Mountain Resort", location: "BANFF, CANADA", weather: "CLEAR · 16°", landscape: "MOUNTAIN", tint: 0x80a080 },
  { name: "Night Golf", location: "LAS VEGAS, NEVADA", weather: "NIGHT · 19°", landscape: "NIGHT", tint: 0x547d67 }
];
const clubs = [
  { name: "DRIVER", range: 230, power: 1.38, loft: 0.22, control: "DISTANCE" },
  { name: "3 WOOD", range: 205, power: 1.23, loft: 0.29, control: "DISTANCE" },
  { name: "5 IRON", range: 175, power: 1.05, loft: 0.42, control: "BALANCED" },
  { name: "7 IRON", range: 150, power: 0.9, loft: 0.57, control: "CONTROL" },
  { name: "9 IRON", range: 125, power: 0.76, loft: 0.73, control: "PRECISION" },
  { name: "WEDGE", range: 85, power: 0.58, loft: 1.0, control: "HIGH LOFT" },
  { name: "PUTTER", range: 30, power: 0.25, loft: 0.02, control: "ON THE GREEN" }
];
const ballSkins = [
  ["#f4f2e7", "Pearl"], ["#d8e879", "Lime"], ["#87c5e5", "Sky"], ["#ee9275", "Coral"],
  ["#f1c861", "Sunburst"], ["#ca92d6", "Orchid"], ["#e982a2", "Rose"], ["#83d4c1", "Lagoon"],
  ["#d6b68e", "Sandstone"], ["#aab5c7", "Silver"], ["#e45d53", "Crimson"], ["#8fce73", "Clover"]
];

const saved = (() => {
  try { return JSON.parse(localStorage.getItem("golf-legends-save") || "{}"); }
  catch { return {}; }
})();
const progress = {
  xp: Number(saved.xp) || 0,
  rounds: Number(saved.rounds) || 0,
  best: Number.isFinite(saved.best) ? saved.best : null,
  wins: Number(saved.wins) || 0,
  scores: Array.isArray(saved.scores) ? saved.scores : [],
  sound: saved.sound !== false,
  avatar: saved.avatar || "JD",
  ball: saved.ball || "#f4f2e7",
  playerColor: saved.playerColor || "#c6d89c"
};
let courseIndex = 0;
let selectedClub = 3;
let mode = "Quick Play";
let strokes = 0;
let power = 82;
let aim = 0;
let windAngle = 32;
let windSpeed = 6;
let ballMoving = false;
let won = false;
let weather = "Clear";
let dayNight = false;
let replayFrames = [];
let replaying = false;
let lastShotFrames = [];
let lastTime = 0;
let audioContext;
let bgOscillators = [];

const golfBall = new THREE.Group();
const ballMesh = new THREE.Mesh(
  new THREE.SphereGeometry(0.23, 24, 18),
  new THREE.MeshStandardMaterial({ color: progress.ball, roughness: 0.2, metalness: 0.04 })
);
ballMesh.castShadow = true;
golfBall.add(ballMesh);
scene.add(golfBall);

const golfer = new THREE.Group();
const golferMaterials = {
  shirt: new THREE.MeshStandardMaterial({ color: progress.playerColor, roughness: 0.83 }),
  pants: new THREE.MeshStandardMaterial({ color: 0x293a37, roughness: 0.92 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xc99470, roughness: 0.95 }),
  cap: new THREE.MeshStandardMaterial({ color: 0xe8e6d4, roughness: 0.78 })
};
function addGolferPart(geometry, material, position, rotation = [0, 0, 0]) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(...position);
  part.rotation.set(...rotation);
  part.castShadow = true;
  part.receiveShadow = true;
  golfer.add(part);
  return part;
}
addGolferPart(new THREE.CylinderGeometry(0.27, 0.38, 1.08, 12), golferMaterials.shirt, [0, 1.22, 0]);
addGolferPart(new THREE.CylinderGeometry(0.26, 0.31, 0.65, 10), golferMaterials.pants, [0, 0.37, 0]);
addGolferPart(new THREE.SphereGeometry(0.25, 16, 14), golferMaterials.skin, [0, 2.02, 0]);
addGolferPart(new THREE.SphereGeometry(0.28, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), golferMaterials.cap, [0, 2.14, -0.015]);
addGolferPart(new THREE.CylinderGeometry(0.07, 0.09, 0.74, 8), golferMaterials.shirt, [-0.35, 1.32, -0.02], [0, 0, 0.32]);
addGolferPart(new THREE.CylinderGeometry(0.07, 0.09, 0.74, 8), golferMaterials.shirt, [0.35, 1.32, -0.05], [0, 0, -0.22]);
addGolferPart(new THREE.CylinderGeometry(0.09, 0.11, 0.58, 8), golferMaterials.pants, [-0.16, 0.24, 0]);
addGolferPart(new THREE.CylinderGeometry(0.09, 0.11, 0.58, 8), golferMaterials.pants, [0.16, 0.24, 0]);
golfer.position.set(-1.25, 0, 12.8);
scene.add(golfer);

const cup = new THREE.Group();
const flagpole = new THREE.Mesh(
  new THREE.CylinderGeometry(0.045, 0.055, 2.25, 8),
  new THREE.MeshStandardMaterial({ color: 0xe8e6d4, roughness: 0.42 })
);
flagpole.position.y = 1.35;
flagpole.castShadow = true;
cup.add(flagpole);
const flag = new THREE.Mesh(
  new THREE.PlaneGeometry(0.85, 0.46),
  new THREE.MeshStandardMaterial({ color: 0xb94d40, side: THREE.DoubleSide, roughness: 0.8 })
);
flag.position.set(0.42, 2.12, 0);
flag.rotation.y = 0.08;
cup.add(flag);
const cupRim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.37, 0.035, 28), new THREE.MeshStandardMaterial({ color: 0x17251b, roughness: 1 }));
cupRim.position.y = 0.025;
cup.add(cupRim);
scene.add(cup);

const courseObjects = new THREE.Group();
scene.add(courseObjects);
const particles = new THREE.Group();
scene.add(particles);
const weatherDrops = [];

const state = {
  ballPosition: new THREE.Vector3(0, 0.24, 12),
  velocity: new THREE.Vector3(),
  cameraTarget: new THREE.Vector3(0, 0, -3),
  cameraOffset: new THREE.Vector3(0, 18, 33),
  cameraZoom: 1,
  dragging: false,
  dragX: 0,
  dragY: 0,
  lastAimPointer: 0,
  aimDragRemainder: 0,
  replayIndex: 0,
  animateCelebration: 0
};

function persist() {
  try {
    localStorage.setItem("golf-legends-save", JSON.stringify({
      xp: progress.xp, rounds: progress.rounds, best: progress.best, wins: progress.wins, scores: progress.scores,
      sound: progress.sound, avatar: progress.avatar, ball: progress.ball, playerColor: progress.playerColor
    }));
  } catch { showToast("PROGRESS COULD NOT BE SAVED"); }
}

function makeMaterial(color, roughness = 1) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function addMesh(geometry, material, parent = courseObjects, position = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function clearCourse() {
  for (const child of [...courseObjects.children]) {
    child.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material.dispose();
      }
    });
    courseObjects.remove(child);
  }
}

function buildCourse(course) {
  clearCourse();
  const targetZ = mode === "Mini Golf" ? -6 : -14;
  scene.background = new THREE.Color(course.landscape === "NIGHT" || dayNight ? 0x142a36 : 0x9ab9b1);
  scene.fog = new THREE.Fog(scene.background, 48, 120);
  const groundColor = course.landscape === "DESERT" ? 0x9e9762 : course.tint;
  addMesh(new THREE.PlaneGeometry(150, 150), makeMaterial(course.landscape === "DESERT" ? 0x8a7951 : 0x567b5b), courseObjects, [0, -0.48, 0]).rotation.x = -Math.PI / 2;

  const fairwayShape = new THREE.Shape();
  fairwayShape.moveTo(-6, 19);
  fairwayShape.quadraticCurveTo(-9, 5, -6.5, -8);
  fairwayShape.quadraticCurveTo(-5, -15, -6, -24);
  fairwayShape.lineTo(6, -24);
  fairwayShape.quadraticCurveTo(5, -13, 6.5, -5);
  fairwayShape.quadraticCurveTo(8, 7, 6, 19);
  fairwayShape.closePath();
  const fairway = addMesh(new THREE.ShapeGeometry(fairwayShape, 24), makeMaterial(groundColor), courseObjects, [0, -0.02, 0]);
  fairway.rotation.x = -Math.PI / 2;
  fairway.material.side = THREE.DoubleSide;

  const greenShape = new THREE.Shape();
  greenShape.ellipse(0, targetZ, 7.2, 5.2, 0, 0, Math.PI * 2);
  const green = addMesh(new THREE.ShapeGeometry(greenShape, 48), makeMaterial(0x75a66c), courseObjects, [0, 0.02, 0]);
  green.rotation.x = -Math.PI / 2;
  green.material.side = THREE.DoubleSide;

  const fringe = addMesh(new THREE.CircleGeometry(8.1, 44), makeMaterial(0x6c9668), courseObjects, [0, -0.04, targetZ]);
  fringe.rotation.x = -Math.PI / 2;

  const sandMaterial = makeMaterial(course.landscape === "DESERT" ? 0xd1b477 : 0xd6c29a);
  for (const [x, z, sx, sz] of [[-8.1, -12.2, 2.8, 1.6], [7.5, -17.3, 2.2, 1.35]]) {
    const bunker = addMesh(new THREE.CircleGeometry(1, 24), sandMaterial.clone(), courseObjects, [x, -0.01, z]);
    bunker.scale.set(sx, 1, sz);
    bunker.rotation.z = -0.17;
  }
  if (course.landscape === "ISLAND") {
    const lake = addMesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: 0x397b80, roughness: 0.17, metalness: 0.3 }), courseObjects, [12, -0.39, -9]);
    lake.scale.set(8, 1, 12);
  }

  const roughMaterial = makeMaterial(course.landscape === "DESERT" ? 0x9d895a : 0x58734e);
  for (const [x, z, scale] of [[-8, 5, 3.5], [8, 9, 2.6], [-9, -21, 4], [9, -3, 3]]) {
    const mound = addMesh(new THREE.SphereGeometry(1, 18, 14), roughMaterial.clone(), courseObjects, [x, -0.9, z]);
    mound.scale.set(scale, 0.7, scale * 1.35);
  }

  const trunkMaterial = makeMaterial(0x554337);
  const leafColors = course.landscape === "DESERT" ? [0x708752, 0x7e945a] : [0x345a3a, 0x426b43, 0x52784a];
  const treePositions = [[-10, -2, 3.2], [11, 4, 3.6], [-12, -15, 4.1], [13, -19, 3.8], [-14, 13, 4.2], [14, 15, 4.5], [-4, -25, 3.2], [7, -27, 3.1]];
  treePositions.forEach(([x, z, scale], index) => {
    const trunk = addMesh(new THREE.CylinderGeometry(0.17 * scale, 0.28 * scale, 1.6 * scale, 8), trunkMaterial, courseObjects, [x, 0.3 * scale, z]);
    trunk.castShadow = true;
    const cone = addMesh(new THREE.ConeGeometry(1.05 * scale, 2.3 * scale, 8), makeMaterial(leafColors[index % leafColors.length]), courseObjects, [x, 1.8 * scale, z]);
    cone.castShadow = true;
    const top = addMesh(new THREE.ConeGeometry(0.79 * scale, 1.9 * scale, 8), makeMaterial(leafColors[(index + 1) % leafColors.length]), courseObjects, [x, 2.7 * scale, z]);
    top.castShadow = true;
  });

  for (let i = 0; i < 5; i++) {
    const mount = addMesh(new THREE.ConeGeometry(8 + (i % 2) * 4, 18 + (i % 3) * 4, 5), makeMaterial(course.landscape === "NIGHT" ? 0x36505a : 0x819d8c), courseObjects, [-34 + i * 17, 8, -45 - (i % 2) * 8]);
    mount.rotation.y = i * 0.7;
    mount.castShadow = true;
  }

  cup.position.set(0, -0.24, targetZ);
  golfBall.position.copy(state.ballPosition);
  if (course.landscape === "NIGHT" || dayNight) {
    hemiLight.intensity = 0.65;
    sun.intensity = 1.4;
    sun.color.set(0x9ab4ff);
    hemiLight.color.set(0x94a7d8);
    hemiLight.groundColor.set(0x203642);
  } else {
    hemiLight.intensity = 2.2;
    sun.intensity = 3.1;
    sun.color.set(0xffe7b5);
    hemiLight.color.set(0xdde9d0);
    hemiLight.groundColor.set(0x304a32);
  }
  updateFlagColor();
}

function updateFlagColor() {
  flag.material.color.set(courseIndex === 1 ? 0xe1af4f : courseIndex === 4 ? 0x72c7db : 0xb94d40);
}

function resize() {
  const width = Math.max(1, sceneHost.clientWidth);
  const height = Math.max(1, sceneHost.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function groundHeight(x, z) {
  const inBunker = (x < -6.4 && x > -9.7 && z < -10 && z > -14.5) || (x > 5.7 && x < 9.1 && z < -15.3 && z > -19.5);
  return { height: 0, terrain: inBunker ? "sand" : "grass" };
}

function resetHole() {
  strokes = 0;
  won = false;
  ballMoving = false;
  state.ballPosition.set(0, 0.24, 12);
  state.velocity.set(0, 0, 0);
  state.cameraTarget.set(0, 0, -3);
  state.cameraOffset.set(0, 18, 33);
  lastShotFrames = [];
  $("#stroke-count").textContent = strokes;
  $("#shot-status-text").textContent = "READY TO PLAY";
  $("#celebration").classList.remove("visible");
  $("#celebration").setAttribute("aria-hidden", "true");
  $("#hit-button").disabled = false;
  $("#replay-button").disabled = lastShotFrames.length === 0;
  $("#replay-button").disabled = true;
  $("#distance-value").textContent = Math.round(distanceToPin());
  $("#drag-hint").style.opacity = "1";
}

function distanceToPin() {
  return Math.hypot(state.ballPosition.x, state.ballPosition.z - holeTargetZ()) * 5.7;
}

function holeTargetZ() {
  return mode === "Mini Golf" ? -6 : -14;
}

function setAim(value) {
  aim = Math.max(-35, Math.min(35, Math.round(Number(value) || 0)));
  $("#aim-slider").value = aim;
  $("#aim-value").textContent = Math.abs(aim) < 1 ? "0" : `${Math.abs(aim)}${aim < 0 ? "L" : "R"}`;
  const guide = $("#aim-guide");
  guide.style.left = `${50 + aim * 0.52}%`;
  guide.style.transform = `translateX(-50%) rotate(${aim * 0.34}deg)`;
  const input = $("#aim-slider");
  const percentage = ((aim + 35) / 70) * 100;
  input.style.background = `linear-gradient(90deg, #b6d895 ${percentage}%, rgba(223,230,215,.19) ${percentage}%)`;
}

function updateSlider(input, value, min, max) {
  const percent = ((value - min) / (max - min)) * 100;
  input.style.background = `linear-gradient(90deg, #b6d895 ${percent}%, rgba(223,230,215,.19) ${percent}%)`;
}

function setPower(value) {
  power = Math.max(10, Math.min(100, Number(value) || 0));
  $("#power-value").textContent = Math.round(power);
  updateSlider($("#power-slider"), power, 10, 100);
}

function renderClub() {
  const club = clubs[selectedClub];
  $("#club-name").textContent = club.name;
  $("#club-range").textContent = `${club.range} YDS · ${club.control}`;
  $("#club-icon").textContent = selectedClub === 6 ? "⌁" : selectedClub >= 4 ? "╱" : "╲";
  $("#club-dots").replaceChildren(...clubs.map((_, index) => {
    const dot = makeElement("span", index === selectedClub ? "active" : "");
    return dot;
  }));
}

function setClub(direction) {
  selectedClub = (selectedClub + direction + clubs.length) % clubs.length;
  renderClub();
}

function getWindVector() {
  const radians = windAngle * Math.PI / 180;
  return new THREE.Vector3(Math.sin(radians), 0, Math.cos(radians)).multiplyScalar(windSpeed * 0.003);
}

function hitBall() {
  if (ballMoving || won) return;
  if (weather === "Rain") {
    $("#shot-status-text").textContent = "RAIN-SLICK FAIRWAY";
  } else {
    $("#shot-status-text").textContent = "BALL IN FLIGHT";
  }
  $("#hit-button").disabled = true;
  $("#drag-hint").style.opacity = "0";
  strokes += 1;
  $("#stroke-count").textContent = strokes;
  const club = clubs[selectedClub];
  const radians = aim * Math.PI / 180;
  const velocityPower = (power / 100) * club.power * 26;
  const verticalFactor = 0.07 + club.loft * 0.54;
  const horizontalSpeed = velocityPower * Math.sqrt(1 - verticalFactor * verticalFactor);
  state.velocity.set(
    Math.sin(radians) * horizontalSpeed,
    velocityPower * verticalFactor,
    -Math.cos(radians) * horizontalSpeed
  );
  state.velocity.add(getWindVector());
  ballMoving = true;
  lastShotFrames = [];
  playSound("hit");
}

function playSound(type) {
  if (!progress.sound) return;
  try {
    audioContext ||= new AudioContext();
    if (audioContext.state === "suspended") audioContext.resume();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type === "hit" ? "triangle" : "sine";
    oscillator.frequency.value = type === "hit" ? 155 : type === "win" ? 700 : 440;
    gain.gain.setValueAtTime(type === "hit" ? 0.055 : 0.035, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + (type === "hit" ? 0.14 : 0.5));
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.5);
  } catch { /* Audio is optional when the browser blocks sound. */ }
}

function startAmbientMusic() {
  if (!progress.sound || bgOscillators.length) return;
  try {
    audioContext ||= new AudioContext();
    if (audioContext.state === "suspended") audioContext.resume();
    [110, 164.81, 220].forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.value = index === 0 ? 0.012 : 0.006;
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start();
      bgOscillators.push({ oscillator, gain });
    });
  } catch { /* The game remains playable without audio support. */ }
}

function stopAmbientMusic() {
  for (const { oscillator } of bgOscillators) oscillator.stop();
  bgOscillators = [];
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("visible"), 2200);
}

function createBurst() {
  particles.clear();
  const geometry = new THREE.BufferGeometry();
  const positions = [];
  const colors = [];
  const palette = [0xd5edaf, 0xe7d28e, 0xf3f0d6, 0xa8d6bd];
  for (let i = 0; i < 80; i++) {
    positions.push(state.ballPosition.x, state.ballPosition.y + 0.4, state.ballPosition.z);
    const color = new THREE.Color(palette[i % palette.length]);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, opacity: 1 });
  const points = new THREE.Points(geometry, material);
  points.userData.velocities = Array.from({ length: 80 }, () => new THREE.Vector3((Math.random() - 0.5) * 0.16, Math.random() * 0.2 + 0.04, (Math.random() - 0.5) * 0.16));
  points.userData.life = 1.3;
  particles.add(points);
}

function finishHole() {
  ballMoving = false;
  won = true;
  state.ballPosition.set(0, 0.18, holeTargetZ());
  state.velocity.set(0, 0, 0);
  golfBall.position.copy(state.ballPosition);
  const score = strokes - 3;
  let label = score <= -2 ? "EAGLE!" : score === -1 ? "BIRDIE!" : score === 0 ? "PAR!" : score === 1 ? "BOGEY!" : score === 2 ? "DOUBLE BOGEY!" : "HOLE COMPLETE";
  if (strokes === 1) label = "HOLE IN ONE!";
  const detail = strokes === 1 ? "A once-in-a-lifetime shot. Legendary!" : score <= -1 ? "A moment for the history books." : score === 0 ? "Smooth, steady, and right on par." : "The next round is yours to conquer.";
  $("#celebration-title").textContent = label;
  $("#celebration-subtitle").textContent = detail;
  $("#celebration").classList.add("visible");
  $("#celebration").setAttribute("aria-hidden", "false");
  $("#shot-status-text").textContent = "HOLE COMPLETE";
  $("#distance-value").textContent = "0";
  const earnedXp = Math.max(40, 110 - strokes * 12) + (mode === "Challenge Mode" && score < 0 ? 50 : 0);
  const unlockedBefore = unlockedBallCount();
  if (mode !== "Practice Mode") {
    progress.xp += earnedXp;
    progress.rounds += 1;
    progress.wins += 1;
    progress.scores.unshift({ course: courses[courseIndex].name, strokes, mode, date: new Date().toLocaleDateString() });
    progress.scores = progress.scores.slice(0, 10);
    if (progress.best === null || strokes < progress.best) progress.best = strokes;
  }
  persist();
  $("#replay-button").disabled = lastShotFrames.length === 0;
  createBurst();
  playSound("win");
  const labelText = mode === "Practice Mode" ? "PRACTICE COMPLETE" : strokes === 1 ? `ACE! · +${earnedXp} XP` : `${label.replace("!", "")} · +${earnedXp} XP`;
  showToast(unlockedBallCount() > unlockedBefore ? "NEW GOLF BALL UNLOCKED" : labelText);
}

function updatePhysics(delta) {
  if (!ballMoving) return;
  const frames = Math.min(delta, 0.04);
  const steps = Math.max(1, Math.ceil(frames / 0.012));
  const dt = frames / steps;
  for (let i = 0; i < steps && ballMoving; i++) {
    const terrain = groundHeight(state.ballPosition.x, state.ballPosition.z);
    state.velocity.addScaledVector(getWindVector(), dt);
    state.velocity.y -= 9.8 * dt;
    state.ballPosition.addScaledVector(state.velocity, dt);
    if (state.ballPosition.y < terrain.height + 0.23) {
      state.ballPosition.y = terrain.height + 0.23;
      if (Math.abs(state.velocity.y) > 0.8) state.velocity.y *= -0.32;
      else state.velocity.y = 0;
      const friction = terrain.terrain === "sand" ? 0.93 : state.ballPosition.z < -8 ? 0.94 : 0.95;
      state.velocity.x *= Math.pow(friction, dt * 60);
      state.velocity.z *= Math.pow(friction, dt * 60);
      state.velocity.y *= Math.pow(0.8, dt * 60);
    }
    const pinDistance = Math.hypot(state.ballPosition.x, state.ballPosition.z - holeTargetZ());
    const speed = state.velocity.length();
    if (pinDistance < 0.75 && state.ballPosition.y < 0.65 && speed < 23) {
      finishHole();
      break;
    }
    if (Math.hypot(state.velocity.x, state.velocity.z) < 0.08 && state.ballPosition.y <= 0.25) {
      ballMoving = false;
      state.velocity.set(0, 0, 0);
      $("#hit-button").disabled = false;
      $("#shot-status-text").textContent = pinDistance < 1.2 ? "ON THE GREEN" : "READY FOR NEXT SHOT";
      showToast(pinDistance < 1.2 ? "GREAT APPROACH · PUTT FOR PAR" : terrain.terrain === "sand" ? "IN THE BUNKER · SAND WEDGE RECOMMENDED" : "BALL AT REST");
    }
    if (Math.abs(state.ballPosition.x) > 23 || state.ballPosition.z < -34 || state.ballPosition.z > 27) {
      state.ballPosition.set(0, 0.24, 12);
      state.velocity.set(0, 0, 0);
      state.cameraTarget.set(0, 0, -3);
      ballMoving = false;
      strokes += 1;
      $("#stroke-count").textContent = strokes;
      $("#hit-button").disabled = false;
      $("#replay-button").disabled = lastShotFrames.length === 0;
      $("#distance-value").textContent = Math.round(distanceToPin());
      $("#shot-status-text").textContent = "PENALTY STROKE · BALL RESET";
      showToast("OUT OF BOUNDS · +1 PENALTY");
      break;
    }
    if (courseIndex === 1 && state.ballPosition.x > 5 && state.ballPosition.z < 2 && state.ballPosition.z > -22 && state.ballPosition.y < 0.45) {
      state.ballPosition.set(0, 0.24, 12);
      state.velocity.set(0, 0, 0);
      state.cameraTarget.set(0, 0, -3);
      ballMoving = false;
      strokes += 1;
      $("#stroke-count").textContent = strokes;
      $("#hit-button").disabled = false;
      $("#replay-button").disabled = lastShotFrames.length === 0;
      $("#distance-value").textContent = Math.round(distanceToPin());
      $("#shot-status-text").textContent = "WATER HAZARD · BALL RESET";
      showToast("WATER HAZARD · +1 PENALTY");
      break;
    }
    if (lastShotFrames.length < 700) lastShotFrames.push(state.ballPosition.clone());
  }
  golfBall.position.copy(state.ballPosition);
  ballMesh.rotation.x += state.velocity.z * delta * 1.8;
  ballMesh.rotation.z -= state.velocity.x * delta * 1.8;
  state.cameraTarget.lerp(new THREE.Vector3(state.ballPosition.x * 0.35, 0, state.ballPosition.z - 4.5), 1 - Math.exp(-delta * 2.1));
  $("#distance-value").textContent = Math.max(0, Math.round(distanceToPin()));
}

function updateCamera(delta) {
  const target = state.cameraTarget;
  const offset = state.cameraOffset.clone().multiplyScalar(state.cameraZoom);
  const desired = target.clone().add(offset);
  camera.position.lerp(desired, 1 - Math.exp(-delta * (state.dragging ? 12 : 2)));
  camera.lookAt(target);
}

function updateParticles(delta) {
  for (const points of [...particles.children]) {
    const positions = points.geometry.attributes.position;
    const velocities = points.userData.velocities;
    points.userData.life -= delta;
    for (let i = 0; i < positions.count; i++) {
      const velocity = velocities[i];
      positions.setXYZ(i, positions.getX(i) + velocity.x, positions.getY(i) + velocity.y, positions.getZ(i) + velocity.z);
      velocity.y -= 0.3 * delta;
    }
    positions.needsUpdate = true;
    points.material.opacity = Math.max(0, points.userData.life);
    if (points.userData.life <= 0) {
      points.geometry.dispose();
      points.material.dispose();
      particles.remove(points);
    }
  }
  for (const drop of weatherDrops) {
    drop.position.y -= delta * 11;
    if (drop.position.y < 0) drop.position.y = 18 + Math.random() * 9;
  }
}

function animate(time) {
  requestAnimationFrame(animate);
  const delta = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0.016;
  lastTime = time;
  updatePhysics(delta);
  updateCamera(delta);
  updateParticles(delta);
  if (replaying && replayFrames.length) {
    state.ballPosition.copy(replayFrames.shift());
    golfBall.position.copy(state.ballPosition);
    state.cameraTarget.lerp(new THREE.Vector3(state.ballPosition.x * 0.35, 0, state.ballPosition.z - 4.5), 0.18);
    $("#distance-value").textContent = Math.max(0, Math.round(distanceToPin()));
    if (!replayFrames.length) replaying = false;
  }
  renderer.render(scene, camera);
}

function showCelebrationForReplay() {
  replayFrames = lastShotFrames.slice();
  if (!replayFrames.length) return showToast("TAKE A SHOT TO UNLOCK REPLAY");
  replaying = true;
  $("#celebration").classList.remove("visible");
  showToast("SLOW-MOTION REPLAY");
  state.cameraZoom = 0.82;
}

function makeElement(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== "") element.textContent = text;
  return element;
}

function makeModalButton(text, id, onClick) {
  const button = makeElement("button", "button button-primary modal-action", text);
  button.id = id;
  button.addEventListener("click", onClick);
  return button;
}

function makeStatRow(label, value, detail = "") {
  const row = makeElement("div", "stat-row");
  const labelElement = makeElement("span", "", label);
  if (detail) labelElement.append(makeElement("small", "score-meta", detail));
  row.append(labelElement, makeElement("strong", "", value));
  return row;
}

function makeSettingRow(label, control) {
  const row = makeElement("label", "setting-row");
  row.append(makeElement("span", "", label), control);
  return row;
}

function makeSelect(id, options) {
  const select = makeElement("select");
  select.id = id;
  for (const { value, label, disabled = false, selected = false } of options) {
    const option = makeElement("option", "", label);
    option.value = value;
    option.disabled = disabled;
    option.selected = selected;
    select.append(option);
  }
  return select;
}

function makeCheckbox(id, checked) {
  const input = makeElement("input");
  input.type = "checkbox";
  input.id = id;
  input.checked = checked;
  return input;
}

function openModal(title, eyebrow, content) {
  $("#modal-title").textContent = title;
  $("#modal-eyebrow").textContent = eyebrow;
  $("#modal-content").replaceChildren(content);
  $("#modal-backdrop").hidden = false;
  $("#modal-close").focus();
}

function closeModal() {
  $("#modal-backdrop").hidden = true;
}

function startMode(selectedMode) {
  mode = selectedMode;
  courseIndex = Number($("#course-choice")?.value ?? courseIndex);
  const course = courses[courseIndex];
  $("#course-name").textContent = course.name;
  $("#course-location").textContent = course.location;
  $("#weather-detail").textContent = course.landscape === "NIGHT" ? "NIGHT LIGHTS" : "GOLDEN HOUR";
  buildCourse(course);
  setWeather(weather);
  resetHole();
  closeModal();
  showToast(`${mode.toUpperCase()} · ${course.name.toUpperCase()}`);
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.screen === "play"));
}

function openPlayMenu(selectedMode = "Quick Play") {
  const modes = [
    ["Quick Play", "A relaxed round, one hole at a time.", "◉"],
    ["Career Mode", "Build your legacy. Earn XP every round.", "♜"],
    ["Practice Mode", "Free swings, zero pressure.", "◎"],
    ["Mini Golf", "A playful short-course challenge.", "⛳"],
    ["Challenge Mode", "Beat par to earn a bonus.", "✦"]
  ];
  const content = makeElement("div");
  content.dataset.selectedMode = selectedMode;
  const grid = makeElement("div", "modal-grid");
  for (const [name, text, icon] of modes) {
    const card = makeElement("button", `choice-card ${selectedMode === name ? "selected" : ""}`);
    card.type = "button";
    card.dataset.mode = name;
    card.append(makeElement("span", "choice-icon", icon), makeElement("strong", "", name), makeElement("small", "", text));
    card.addEventListener("click", () => {
      content.dataset.selectedMode = name;
      grid.querySelectorAll("[data-mode]").forEach((candidate) => candidate.classList.toggle("selected", candidate === card));
    });
    grid.append(card);
  }
  const courseSelect = makeSelect("course-choice", courses.map((course, index) => ({
    value: String(index), label: course.name, selected: index === courseIndex
  })));
  const startButton = makeModalButton("START ROUND →", "start-round", () => startMode(content.dataset.selectedMode));
  content.append(grid, makeSettingRow("COURSE", courseSelect), startButton);
  openModal("Choose your round", "FIVE WAYS TO PLAY", content);
}

function openProfile() {
  const best = progress.best === null ? "—" : `${progress.best} strokes`;
  const content = makeElement("div");
  content.append(
    makeStatRow("PLAYER", "JORDAN DAVIS · LVL 04"),
    makeStatRow("EXPERIENCE", `${progress.xp} XP`),
    makeStatRow("ROUNDS COMPLETED", String(progress.rounds)),
    makeStatRow("PERSONAL BEST", best),
    makeStatRow("UNLOCKED BALLS", `${unlockedBallCount()} / ${ballSkins.length}`),
    makeElement("p", "modal-copy", "Your career progress and scores are saved locally on this device. Keep playing to unlock more gear and achievements."),
    makeModalButton("VIEW LOCAL LEADERBOARD", "leaderboard-open", openLeaderboard),
    makeModalButton("BACK TO THE COURSE", "profile-play", closeModal)
  );
  openModal("Player profile", "THE PLAYER", content);
}

function openLeaderboard() {
  const content = makeElement("div");
  if (progress.scores.length) {
    progress.scores.slice(0, 5).forEach((score, index) => {
      const entry = score && typeof score === "object" ? score : {};
      content.append(makeStatRow(
        `${String(index + 1).padStart(2, "0")} · ${String(entry.course ?? "Unknown course")}`,
        `${String(entry.strokes ?? "—")} STROKES`,
        `${String(entry.mode ?? "Quick Play")} · ${String(entry.date ?? "")}`
      ));
    });
  } else {
    content.append(makeElement("p", "modal-copy", "Complete a round to record your first score on this device."));
  }
  content.append(makeElement("p", "modal-copy", "Scores are stored only in this browser and are not shared online."));
  openModal("Local leaderboard", "YOUR BEST ROUNDS", content);
}

function openSettings() {
  const content = makeElement("div");
  const weatherSelect = makeSelect("weather-choice", ["Clear", "Windy", "Rain"].map((value) => ({ value, label: value, selected: weather === value })));
  const nightToggle = makeCheckbox("night-choice", dayNight);
  const soundToggle = makeCheckbox("sound-choice", progress.sound);
  const ballSelect = makeSelect("ball-choice", ballSkins.map(([value, name], index) => ({
    value,
    label: `${name}${index >= unlockedBallCount() ? " · LOCKED" : ""}`,
    disabled: index >= unlockedBallCount(),
    selected: progress.ball === value
  })));
  const outfitSelect = makeSelect("outfit-choice", [
    { value: "#c6d89c", label: "Fairway Green" },
    { value: "#d99a78", label: "Terracotta" },
    { value: "#91b8d3", label: "Coastal Blue" },
    { value: "#dfd9c2", label: "Classic Cream" }
  ]);
  outfitSelect.value = progress.playerColor;
  content.append(
    makeSettingRow("WEATHER", weatherSelect),
    makeSettingRow("DAY / NIGHT", nightToggle),
    makeSettingRow("AMBIENT SOUND", soundToggle),
    makeSettingRow("GOLF BALL", ballSelect),
    makeSettingRow("GOLFER OUTFIT", outfitSelect),
    makeElement("p", "modal-copy", "Changes apply immediately and your preferences are saved on this device."),
    makeModalButton("DONE", "settings-done", closeModal)
  );
  openModal("Course settings", "MAKE IT YOURS", content);
  $("#weather-choice").addEventListener("change", (event) => setWeather(event.target.value));
  $("#night-choice").addEventListener("change", (event) => {
    dayNight = event.target.checked;
    buildCourse(courses[courseIndex]);
    $("#weather-detail").textContent = dayNight ? "NIGHT LIGHTS" : "GOLDEN HOUR";
  });
  $("#sound-choice").addEventListener("change", (event) => {
    progress.sound = event.target.checked;
    if (progress.sound) startAmbientMusic();
    else stopAmbientMusic();
    $("#sound-button").classList.toggle("muted", !progress.sound);
    persist();
  });
  $("#outfit-choice").addEventListener("change", (event) => {
    progress.playerColor = event.target.value;
    golferMaterials.shirt.color.set(progress.playerColor);
    persist();
  });
  $("#ball-choice").addEventListener("change", (event) => {
    progress.ball = event.target.value;
    ballMesh.material.color.set(progress.ball);
    persist();
  });
}

function setWeather(value) {
  weather = value;
  windSpeed = value === "Windy" ? 15 : value === "Rain" ? 9 : 6;
  $("#course-weather").textContent = value === "Clear" ? courses[courseIndex].weather : `${value.toUpperCase()} · ${value === "Rain" ? "18°" : "21°"}`;
  $("#wind-speed").textContent = windSpeed;
  $("#wind-label").textContent = value === "Windy" ? "MPH · GUSTY" : value === "Rain" ? "MPH · WET" : "MPH · NE";
  createWeather(value);
}

function unlockedBallCount() {
  return Math.min(ballSkins.length, 3 + Math.floor(progress.xp / 250));
}

function createWeather(value) {
  for (const drop of weatherDrops) {
    scene.remove(drop);
    drop.geometry.dispose();
    drop.material.dispose();
  }
  weatherDrops.length = 0;
  if (value !== "Rain") return;
  const geometry = new THREE.BufferGeometry();
  const positions = [];
  for (let i = 0; i < 350; i++) positions.push((Math.random() - 0.5) * 55, Math.random() * 20, (Math.random() - 0.5) * 55);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: 0xc3d9e6, size: 0.045, transparent: true, opacity: 0.6 });
  const rain = new THREE.Points(geometry, material);
  rain.userData.isRain = true;
  scene.add(rain);
  weatherDrops.push(...Array.from({ length: 30 }, () => {
    const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 3), new THREE.MeshBasicMaterial({ color: 0xd5e4eb, transparent: true, opacity: 0.35 }));
    drop.position.set((Math.random() - 0.5) * 40, Math.random() * 20, (Math.random() - 0.5) * 35);
    scene.add(drop);
    return drop;
  }));
  weatherDrops.unshift(rain);
}

function toggleSound() {
  progress.sound = !progress.sound;
  $("#sound-button").classList.toggle("muted", !progress.sound);
  if (progress.sound) startAmbientMusic();
  else stopAmbientMusic();
  persist();
  showToast(progress.sound ? "AMBIENT SOUND ON" : "AMBIENT SOUND OFF");
}

function openAwards() {
  const awards = [
    ["First Swing", "Complete your first round", progress.rounds > 0],
    ["Green in Regulation", "Reach the green in one shot", false],
    ["Ace!", "Score a hole in one", progress.best === 1],
    ["The Collector", "Unlock 3 golf balls", true],
    ["Course Regular", "Complete 10 rounds", progress.rounds >= 10]
  ];
  const content = makeElement("div");
  for (const [name, detail, unlocked] of awards) {
    const description = makeElement("span");
    description.append(
      makeElement("strong", "", `${name}${unlocked ? " · UNLOCKED" : ""}`),
      makeElement("small", "", detail)
    );
    const achievement = makeElement("div", "achievement");
    achievement.append(makeElement("span", "achievement-icon", unlocked ? "✧" : "◌"), description);
    content.append(achievement);
  }
  openModal("Your achievements", "MILESTONES", content);
}

function clubGuide() {
  const content = makeElement("div");
  for (const club of clubs) content.append(makeStatRow(`${club.name} · ${club.control}`, `${club.range} YDS`));
  content.append(makeElement("p", "modal-copy", "Club distance is a guide. Terrain, wind, and shot power change how far the ball travels."));
  openModal("Club guide", "CHOOSE YOUR SHOT", content);
}

$("#aim-slider").addEventListener("input", (event) => setAim(event.target.value));
$("#power-slider").addEventListener("input", (event) => setPower(event.target.value));
$("#aim-left").addEventListener("click", () => setAim(aim - 1));
$("#aim-right").addEventListener("click", () => setAim(aim + 1));
$("#club-prev").addEventListener("click", () => setClub(-1));
$("#club-next").addEventListener("click", () => setClub(1));
$("#hit-button").addEventListener("click", () => { startAmbientMusic(); hitBall(); });
$("#restart-button").addEventListener("click", () => { resetHole(); showToast("HOLE RESTARTED"); });
$("#next-hole-button").addEventListener("click", () => { resetHole(); showToast("READY FOR ANOTHER ROUND"); });
$("#replay-button").addEventListener("click", showCelebrationForReplay);
$("#zoom-in").addEventListener("click", () => { state.cameraZoom = Math.max(0.55, state.cameraZoom - 0.12); });
$("#zoom-out").addEventListener("click", () => { state.cameraZoom = Math.min(1.6, state.cameraZoom + 0.12); });
$("#profile-button").addEventListener("click", openProfile);
$("#sound-button").addEventListener("click", toggleSound);
$("#club-info").addEventListener("click", clubGuide);
$("#modal-close").addEventListener("click", closeModal);
$("#modal-backdrop").addEventListener("click", (event) => { if (event.target === $("#modal-backdrop")) closeModal(); });
$("#mobile-menu-button").addEventListener("click", () => $("#play-panel").classList.toggle("open"));
$("#close-panel").addEventListener("click", () => $("#play-panel").classList.remove("open"));
$("#panel-heading")?.addEventListener("click", () => $("#play-panel").classList.toggle("open"));
document.querySelectorAll(".nav-item").forEach((item) => item.addEventListener("click", () => {
  document.querySelectorAll(".nav-item").forEach((nav) => nav.classList.toggle("active", nav === item));
  const screen = item.dataset.screen;
  if (screen === "play") openPlayMenu();
  else if (screen === "career") openPlayMenu("Career Mode");
  else if (screen === "practice") openPlayMenu("Practice Mode");
  else if (screen === "achievements") openAwards();
  else if (screen === "settings") openSettings();
}));

sceneHost.addEventListener("pointerdown", (event) => {
  if (event.target.closest("button")) return;
  state.dragging = true;
  state.dragX = event.clientX;
  state.dragY = event.clientY;
  state.lastAimPointer = event.clientX;
  state.aimDragRemainder = 0;
  sceneHost.setPointerCapture(event.pointerId);
});
sceneHost.addEventListener("pointermove", (event) => {
  if (!state.dragging) return;
  const dx = event.clientX - state.dragX;
  const dy = event.clientY - state.dragY;
  if (Math.abs(dx) > Math.abs(dy) * 1.15) {
    if (!ballMoving) {
      const movement = (event.clientX - state.lastAimPointer) * 0.14 + state.aimDragRemainder;
      const aimSteps = Math.trunc(movement);
      state.aimDragRemainder = movement - aimSteps;
      if (aimSteps) setAim(aim + aimSteps);
    }
    state.lastAimPointer = event.clientX;
  } else {
    state.cameraOffset.x = Math.max(-13, Math.min(13, state.cameraOffset.x - dx * 0.035));
    state.cameraOffset.y = Math.max(7, Math.min(22, state.cameraOffset.y + dy * 0.045));
  }
  state.dragX = event.clientX;
  state.dragY = event.clientY;
});
sceneHost.addEventListener("pointerup", () => { state.dragging = false; });
sceneHost.addEventListener("pointercancel", () => { state.dragging = false; });
sceneHost.addEventListener("wheel", (event) => {
  state.cameraZoom = Math.max(0.55, Math.min(1.6, state.cameraZoom + Math.sign(event.deltaY) * 0.08));
}, { passive: true });
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeModal();
  if (event.key === "ArrowLeft") setAim(aim - 1);
  if (event.key === "ArrowRight") setAim(aim + 1);
  if (event.code === "Space" && !event.repeat && $("#modal-backdrop").hidden) {
    event.preventDefault();
    startAmbientMusic();
    hitBall();
  }
  if (event.key === "+" || event.key === "=") state.cameraZoom = Math.max(0.55, state.cameraZoom - 0.1);
  if (event.key === "-") state.cameraZoom = Math.min(1.6, state.cameraZoom + 0.1);
});
window.addEventListener("resize", resize);
document.addEventListener("visibilitychange", () => {
  lastTime = 0;
  if (document.hidden && audioContext?.state === "running") audioContext.suspend();
  else if (!document.hidden && progress.sound && audioContext?.state === "suspended") audioContext.resume();
});

$("#sound-button").classList.toggle("muted", !progress.sound);
renderClub();
setAim(0);
setPower(power);
buildCourse(courses[courseIndex]);
resetHole();
resize();
requestAnimationFrame(animate);
