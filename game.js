import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.engineOsc = null;
    this.engineGain = null;
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    this.engineOsc = this.ctx.createOscillator();
    this.engineGain = this.ctx.createGain();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 65;
    this.engineGain.gain.value = 0.0;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;

    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();
  }

  setEngine(active, boosting) {
    if (!this.ctx || !this.engineGain) return;
    if (!this.enabled || !active) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      return;
    }
    this.engineOsc.frequency.setTargetAtTime(boosting ? 115 : 70, this.ctx.currentTime, 0.1);
    this.engineGain.gain.setTargetAtTime(boosting ? 0.09 : 0.045, this.ctx.currentTime, 0.1);
  }

  playGun() {
    if (!this.enabled || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(55, this.ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.065);
  }

  playMissile() {
    if (!this.enabled || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(120, this.ctx.currentTime + 0.35);
    gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.36);
  }

  playExplosion() {
    if (!this.enabled || !this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 0.45;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.45);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start();
  }
}

function createProceduralPBRTextures(baseHex, accentHex) {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  aCtx.fillStyle = baseHex;
  aCtx.fillRect(0, 0, size, size);

  aCtx.fillStyle = accentHex;
  for (let i = 0; i < 14; i++) {
    aCtx.beginPath();
    aCtx.ellipse(
      Math.random() * size,
      Math.random() * size,
      20 + Math.random() * 45,
      12 + Math.random() * 25,
      Math.random() * Math.PI,
      0,
      Math.PI * 2
    );
    aCtx.fill();
  }

  aCtx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  aCtx.lineWidth = 2;
  for (let y = 0; y < size; y += 32) {
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(size, y);
    aCtx.stroke();
  }

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  rCtx.fillStyle = '#666666';
  rCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 400; i++) {
    const shade = 75 + Math.floor(Math.random() * 60);
    rCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    rCtx.fillRect(Math.random() * size, Math.random() * size, 6, 6);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  return { map, roughnessMap };
}

function buildFighterMesh(type, team) {
  const group = new THREE.Group();
  const isBlue = team === 'blue';
  const palette = isBlue
    ? { base: '#3b556e', accent: '#6488a8' }
    : { base: '#6e3b3b', accent: '#9e5454' };

  const pbr = createProceduralPBRTextures(palette.base, palette.accent);
  const bodyMat = new THREE.MeshStandardMaterial({
    map: pbr.map,
    roughnessMap: pbr.roughnessMap,
    metalness: 0.65,
    roughness: 0.42
  });

  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
    metalness: 0.9,
    roughness: 0.1
  });

  const fuselage = new THREE.Mesh(new THREE.ConeGeometry(1.1, 8.5, 8), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  group.add(fuselage);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 10), canopyMat);
  canopy.scale.set(0.85, 0.75, 2.2);
  canopy.position.set(0, 0.55, 1.1);
  group.add(canopy);

  const wingSpan = type === 'f22' ? 9.5 : type === 'mig29' ? 7.8 : 8.8;
  const wingGeo = new THREE.BoxGeometry(wingSpan, 0.14, 2.4);
  const wings = new THREE.Mesh(wingGeo, bodyMat);
  wings.position.set(0, 0, -0.4);
  group.add(wings);

  const tailLeft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 1.3), bodyMat);
  tailLeft.position.set(-0.9, 0.85, -3.2);
  tailLeft.rotation.z = 0.25;
  group.add(tailLeft);

  if (type !== 'mig29') {
    const tailRight = tailLeft.clone();
    tailRight.position.x = 0.9;
    tailRight.rotation.z = -0.25;
    group.add(tailRight);
  }

  const flameMat = new THREE.MeshBasicMaterial({
    color: isBlue ? 0x38bdf8 : 0xf97316
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.2, 8), flameMat);
  flame.rotation.x = -Math.PI / 2;
  flame.position.set(0, 0, -4.9);
  group.add(flame);

  return { group, flame };
}

class AirCombatGame {
  constructor() {
    this.container = document.getElementById('game-container');
    this.sound = new SoundEngine();

    this.selectedAircraft = 'su57';
    this.selectedMode = 'tdm';
    this.selectedStage = 'ocean';
    this.graphicsQuality = 'high';

    this.running = false;
    this.blueScore = 0;
    this.redScore = 0;
    this.wave = 1;

    this.joyVec = { x: 0, y: 0 };
    this.controls = { fire: false, missile: false, boost: false };
    this.lastGunTime = 0;
    this.lastMissileTime = 0;

    this.units = [];
    this.projectiles = [];
    this.particles = [];
    this.groundTargets = [];

    this.initThree();
    this.bindUI();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  initThree() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 2500);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.container.appendChild(this.renderer.domElement);

    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.75,
      0.4,
      0.85
    );
    this.composer.addPass(this.bloomPass);

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.composer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  clearWorld() {
    while (this.scene.children.length > 0) {
      this.scene.remove(this.scene.children[0]);
    }
    this.units = [];
    this.projectiles = [];
    this.particles = [];
    this.groundTargets = [];
  }

  setupEnvironment() {
    const configs = {
      ocean: { sky: 0x0c4a6e, fog: 0x0e7490, sun: 0xfffbeb, ground: 0x0369a1, label: 'المحيط والجزر' },
      desert: { sky: 0xd97706, fog: 0xf59e0b, sun: 0xfef3c7, ground: 0xb45309, label: 'الصحراء والجبال' },
      sunset: { sky: 0x3b0764, fog: 0x9d174d, sun: 0xfb7185, ground: 0x1e1b4b, label: 'غروب المدينة' }
    };
    const cfg = configs[this.selectedStage];
    document.getElementById('stage-badge').textContent = cfg.label;

    this.scene.background = new THREE.Color(cfg.sky);
    this.scene.fog = new THREE.FogExp2(cfg.fog, 0.00085);

    const hemi = new THREE.HemisphereLight(0xffffff, cfg.ground, 0.9);
    this.scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(cfg.sun, 2.2);
    sunLight.position.set(250, 420, -300);
    this.scene.add(sunLight);

    // Volumetric Light Shafts (God Rays)
    if (this.graphicsQuality === 'high') {
      const rayGeo = new THREE.ConeGeometry(90, 650, 16, 1, true);
      const rayMat = new THREE.MeshBasicMaterial({
        color: cfg.sun,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      for (let i = 0; i < 4; i++) {
        const ray = new THREE.Mesh(rayGeo, rayMat);
        ray.position.set(-150 + i * 110, 220, -250);
        ray.rotation.z = -0.35;
        this.scene.add(ray);
      }
    }

    // Planar Reflections or Terrain
    if (this.selectedStage === 'ocean' && this.graphicsQuality === 'high') {
      const waterReflector = new Reflector(new THREE.PlaneGeometry(4000, 4000), {
        clipBias: 0.003,
        textureWidth: 512,
        textureHeight: 512,
        color: 0x0c4a6e
      });
      waterReflector.rotation.x = -Math.PI / 2;
      this.scene.add(waterReflector);
    } else {
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(4000, 4000),
        new THREE.MeshStandardMaterial({ color: cfg.ground, roughness: 0.85, metalness: 0.15 })
      );
      ground.rotation.x = -Math.PI / 2;
      this.scene.add(ground);
    }

    // Procedural Instancing: Clouds & Terrain Props
    const cloudCount = 120;
    const cloudGeo = new THREE.DodecahedronGeometry(14, 1);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      roughness: 1
    });
    const cloudsInstanced = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < cloudCount; i++) {
      dummy.position.set(
        (Math.random() - 0.5) * 2400,
        140 + Math.random() * 180,
        (Math.random() - 0.5) * 2400
      );
      dummy.scale.set(1 + Math.random() * 2.5, 0.6 + Math.random() * 0.8, 1 + Math.random() * 2);
      dummy.updateMatrix();
      cloudsInstanced.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(cloudsInstanced);

    const propCount = 90;
    const propGeo =
      this.selectedStage === 'sunset'
        ? new THREE.BoxGeometry(28, 95, 28)
        : new THREE.ConeGeometry(45, 85, 7);
    const propMat = new THREE.MeshStandardMaterial({
      color: this.selectedStage === 'sunset' ? 0x334155 : 0x57534e,
      roughness: 0.8
    });
    const propsInstanced = new THREE.InstancedMesh(propGeo, propMat, propCount);
    for (let i = 0; i < propCount; i++) {
      dummy.position.set((Math.random() - 0.5) * 2400, 35, (Math.random() - 0.5) * 2400);
      dummy.scale.set(0.7 + Math.random() * 1.4, 0.6 + Math.random() * 1.8, 0.7 + Math.random() * 1.4);
      dummy.updateMatrix();
      propsInstanced.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(propsInstanced);
  }

  spawnUnits() {
    const stats = {
      su57: { speed: 68, turn: 1.85, hp: 120 },
      f22: { speed: 76, turn: 1.65, hp: 110 },
      mig29: { speed: 72, turn: 2.1, hp: 95 }
    }[this.selectedAircraft];

    const playerVisual = buildFighterMesh(this.selectedAircraft, 'blue');
    playerVisual.group.position.set(0, 120, 220);
    this.scene.add(playerVisual.group);

    this.player = {
      isPlayer: true,
      team: 'blue',
      mesh: playerVisual.group,
      flame: playerVisual.flame,
      hp: stats.hp,
      maxHp: stats.hp,
      speed: stats.speed,
      turnSpeed: stats.turn,
      cooldown: 0
    };
    this.units.push(this.player);

    // Allies
    for (let i = 0; i < 3; i++) {
      this.spawnAI('blue', (i - 1) * 90, 130 + i * 15, 200);
    }

    // Enemies
    const enemyCount = this.selectedMode === 'survival' ? 3 + this.wave : 4;
    for (let i = 0; i < enemyCount; i++) {
      this.spawnAI('red', (i - 1.5) * 110, 140 + (i % 3) * 20, -280);
    }

    // Strike targets
    if (this.selectedMode === 'strike') {
      for (let i = 0; i < 4; i++) {
        const targetMesh = new THREE.Mesh(
          new THREE.BoxGeometry(24, 14, 55),
          new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xdc2626,
            emissiveIntensity: 0.45
          })
        );
        targetMesh.position.set((i - 1.5) * 180, 8, -360);
        this.scene.add(targetMesh);
        this.groundTargets.push({ mesh: targetMesh, hp: 80 });
      }
    }
  }

  spawnAI(team, x, y, z) {
    const types = ['su57', 'f22', 'mig29'];
    const t = types[Math.floor(Math.random() * types.length)];
    const vis = buildFighterMesh(t, team);
    vis.group.position.set(x, y, z);
    if (team === 'blue') vis.group.rotation.y = Math.PI;
    this.scene.add(vis.group);

    this.units.push({
      isPlayer: false,
      team,
      mesh: vis.group,
      flame: vis.flame,
      hp: 75,
      maxHp: 75,
      speed: 58 + Math.random() * 10,
      turnSpeed: 1.35,
      cooldown: Math.random() * 2
    });
  }

  startGame() {
    this.sound.init();
    this.clearWorld();
    this.blueScore = 0;
    this.redScore = 0;
    this.wave = 1;
    this.updateScoreUI();

    this.bloomPass.enabled = this.graphicsQuality === 'high';
    this.setupEnvironment();
    this.spawnUnits();

    document.getElementById('menu-overlay').classList.add('hidden');
    document.getElementById('gameover-overlay').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    this.running = true;
  }

  fireProjectile(unit, isMissile) {
    const geo = isMissile
      ? new THREE.CylinderGeometry(0.22, 0.22, 2.4, 6)
      : new THREE.SphereGeometry(0.32, 6, 6);
    if (isMissile) geo.rotateX(Math.PI / 2);

    const mat = new THREE.MeshBasicMaterial({
      color: isMissile ? 0xfbbf24 : unit.team === 'blue' ? 0x38bdf8 : 0xf87171
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(unit.mesh.position);
    mesh.quaternion.copy(unit.mesh.quaternion);

    const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(unit.mesh.quaternion);
    mesh.position.addScaledVector(dir, 5.5);
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      dir,
      team: unit.team,
      speed: isMissile ? 165 : 230,
      damage: isMissile ? 55 : 14,
      life: isMissile ? 3.2 : 1.5
    });

    if (unit.isPlayer) {
      if (isMissile) this.sound.playMissile();
      else this.sound.playGun();
    }
  }

  spawnExplosion(pos, scale = 1) {
    this.sound.playExplosion();
    for (let i = 0; i < 18; i++) {
      const p = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.9 * scale, 0),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xf97316 : 0xfacc15 })
      );
      p.position.copy(pos);
      this.scene.add(p);
      this.particles.push({
        mesh: p,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 45 * scale,
          (Math.random() - 0.5) * 45 * scale,
          (Math.random() - 0.5) * 45 * scale
        ),
        life: 0.75
      });
    }
  }

  updateScoreUI() {
    document.getElementById('blue-score').textContent = this.blueScore;
    document.getElementById('red-score').textContent = this.redScore;
    if (this.player) {
      const pct = Math.max(0, Math.round((this.player.hp / this.player.maxHp) * 100));
      document.getElementById('player-hp-bar').style.width = `${pct}%`;
      document.getElementById('player-hp-text').textContent = `الدرع: ${pct}%`;
    }
  }

  endGame(title) {
    this.running = false;
    this.sound.setEngine(false, false);
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('gameover-title').textContent = title;
    document.getElementById('gameover-summary').textContent =
      `الفريق الأزرق: ${this.blueScore} — الفريق الأحمر: ${this.redScore}`;
    document.getElementById('gameover-overlay').classList.remove('hidden');
  }

  drawRadar() {
    const canvas = document.getElementById('radar-canvas');
    const ctx = canvas.getContext('2d');
    const r = canvas.width / 2;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.25)';
    ctx.beginPath();
    ctx.arc(r, r, r * 0.65, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(r, r, 3.5, 0, Math.PI * 2);
    ctx.fill();

    if (!this.player) return;
    const scale = 0.075;

    for (const u of this.units) {
      if (u === this.player) continue;
      const dx = (u.mesh.position.x - this.player.mesh.position.x) * scale;
      const dz = (u.mesh.position.z - this.player.mesh.position.z) * scale;
      if (Math.hypot(dx, dz) > r - 6) continue;
      ctx.fillStyle = u.team === 'blue' ? '#60a5fa' : '#f87171';
      ctx.beginPath();
      ctx.arc(r + dx, r + dz, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const gt of this.groundTargets) {
      const dx = (gt.mesh.position.x - this.player.mesh.position.x) * scale;
      const dz = (gt.mesh.position.z - this.player.mesh.position.z) * scale;
      if (Math.hypot(dx, dz) > r - 6) continue;
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(r + dx - 3, r + dz - 3, 6, 6);
    }
  }

  update(dt, now) {
    if (!this.running || !this.player) return;

    // Player flight
    const boosting = this.controls.boost;
    this.sound.setEngine(true, boosting);

    const pitch = -this.joyVec.y * this.player.turnSpeed * dt;
    const yaw = -this.joyVec.x * this.player.turnSpeed * dt;
    this.player.mesh.rotateX(pitch);
    this.player.mesh.rotateY(yaw);
    this.player.mesh.rotation.z = THREE.MathUtils.lerp(
      this.player.mesh.rotation.z,
      -this.joyVec.x * 0.65,
      0.12
    );

    const currentSpeed = this.player.speed * (boosting ? 1.65 : 1.0);
    this.player.flame.scale.setScalar(boosting ? 1.6 : 0.9);
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.player.mesh.quaternion);
    this.player.mesh.position.addScaledVector(forward, currentSpeed * dt);

    // Ground collision
    if (this.player.mesh.position.y <= 3) {
      this.spawnExplosion(this.player.mesh.position, 1.8);
      this.endGame('تحطمت طائرتك!');
      return;
    }

    // Weapons
    if (this.controls.fire && now - this.lastGunTime > 120) {
      this.fireProjectile(this.player, false);
      this.lastGunTime = now;
    }
    if (this.controls.missile && now - this.lastMissileTime > 1100) {
      this.fireProjectile(this.player, true);
      this.lastMissileTime = now;
    }

    // Camera follow
    const camOffset = new THREE.Vector3(0, 5.2, -18).applyQuaternion(this.player.mesh.quaternion);
    const desiredCamPos = this.player.mesh.position.clone().add(camOffset);
    this.camera.position.lerp(desiredCamPos, 0.14);
    const lookTarget = this.player.mesh.position.clone().addScaledVector(forward, 25);
    this.camera.lookAt(lookTarget);

    // AI units
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (u.isPlayer) continue;

      const target = this.units.find((other) => other.team !== u.team);
      if (target) {
        const toTarget = target.mesh.position.clone().sub(u.mesh.position).normalize();
        const currentDir = new THREE.Vector3(0, 0, 1).applyQuaternion(u.mesh.quaternion);
        currentDir.lerp(toTarget, dt * u.turnSpeed).normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), currentDir);
        u.mesh.quaternion.slerp(quat, 0.1);

        u.cooldown -= dt;
        if (u.cooldown <= 0 && u.mesh.position.distanceTo(target.mesh.position) < 420) {
          this.fireProjectile(u, false);
          u.cooldown = 1.4 + Math.random() * 1.2;
        }
      }

      const uForward = new THREE.Vector3(0, 0, 1).applyQuaternion(u.mesh.quaternion);
      u.mesh.position.addScaledVector(uForward, u.speed * dt);
      if (u.mesh.position.y < 18) u.mesh.position.y = 18;
    }

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.dir, p.speed * dt);

      let hit = false;
      for (let j = this.units.length - 1; j >= 0; j--) {
        const u = this.units[j];
        if (u.team === p.team) continue;
        if (u.mesh.position.distanceTo(p.mesh.position) < 6.5) {
          u.hp -= p.damage;
          hit = true;
          if (u.hp <= 0) {
            this.spawnExplosion(u.mesh.position, 1.4);
            if (u.isPlayer) {
              this.endGame('تم إسقاط طائرتك!');
              return;
            }
            this.scene.remove(u.mesh);
            this.units.splice(j, 1);
            if (p.team === 'blue') this.blueScore += 100;
            else this.redScore += 100;
          }
          break;
        }
      }

      if (!hit && p.team === 'blue') {
        for (let k = this.groundTargets.length - 1; k >= 0; k--) {
          const gt = this.groundTargets[k];
          if (gt.mesh.position.distanceTo(p.mesh.position) < 26) {
            gt.hp -= p.damage;
            hit = true;
            if (gt.hp <= 0) {
              this.spawnExplosion(gt.mesh.position, 2.2);
              this.scene.remove(gt.mesh);
              this.groundTargets.splice(k, 1);
              this.blueScore += 250;
            }
            break;
          }
        }
      }

      if (hit || p.life <= 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      pt.mesh.scale.setScalar(Math.max(0.01, pt.life));
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }

    // Check win/wave conditions
    const remainingEnemies = this.units.filter((u) => u.team === 'red').length;
    if (this.selectedMode === 'survival' && remainingEnemies === 0) {
      this.wave += 1;
      for (let i = 0; i < 3 + this.wave; i++) {
        this.spawnAI('red', (i - 1.5) * 110, 140 + (i % 3) * 20, -320);
      }
    } else if (this.selectedMode === 'tdm' && remainingEnemies === 0) {
      this.endGame('انتصر الفريق الأزرق!');
    } else if (this.selectedMode === 'strike' && this.groundTargets.length === 0) {
      this.endGame('تم تدمير جميع أهداف العدو!');
    }

    this.updateScoreUI();
    this.drawRadar();
  }

  animate(now) {
    requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, (now - (this.lastTime || now)) / 1000);
    this.lastTime = now;

    this.update(dt, now);
    this.composer.render();
  }

  bindUI() {
    const setupSelector = (containerId, attr, prop) => {
      const container = document.getElementById(containerId);
      container.querySelectorAll('.option-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          container.querySelectorAll('.option-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this[prop] = btn.dataset[attr];
        });
      });
    };

    setupSelector('aircraft-options', 'aircraft', 'selectedAircraft');
    setupSelector('mode-options', 'mode', 'selectedMode');
    setupSelector('stage-options', 'stage', 'selectedStage');

    document.getElementById('graphics-select').addEventListener('change', (e) => {
      this.graphicsQuality = e.target.value;
    });

    document.getElementById('start-btn').addEventListener('click', () => this.startGame());
    document.getElementById('restart-btn').addEventListener('click', () => this.startGame());

    document.getElementById('pause-menu-btn').addEventListener('click', () => {
      this.running = false;
      this.sound.setEngine(false, false);
      document.getElementById('hud').classList.add('hidden');
      document.getElementById('menu-overlay').classList.remove('hidden');
    });

    document.getElementById('sound-toggle').addEventListener('click', (e) => {
      this.sound.enabled = !this.sound.enabled;
      e.target.textContent = this.sound.enabled ? '🔊' : '🔇';
    });

    // Virtual Joystick
    const zone = document.getElementById('joystick-zone');
    const stick = document.getElementById('joystick-stick');
    let activeTouchId = null;

    const updateStick = (clientX, clientY) => {
      const rect = zone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width / 2 - 22;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      stick.style.transform = `translate(${dx}px, ${dy}px)`;
      this.joyVec.x = dx / maxR;
      this.joyVec.y = dy / maxR;
    };

    const resetStick = () => {
      activeTouchId = null;
      stick.style.transform = 'translate(0px, 0px)';
      this.joyVec.x = 0;
      this.joyVec.y = 0;
    };

    zone.addEventListener('pointerdown', (e) => {
      activeTouchId = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId === activeTouchId) updateStick(e.clientX, e.clientY);
    });
    zone.addEventListener('pointerup', (e) => {
      if (e.pointerId === activeTouchId) resetStick();
    });
    zone.addEventListener('pointercancel', resetStick);

    // Action Buttons
    const bindHold = (id, key) => {
      const el = document.getElementById(id);
      el.addEventListener('pointerdown', () => (this.controls[key] = true));
      el.addEventListener('pointerup', () => (this.controls[key] = false));
      el.addEventListener('pointerleave', () => (this.controls[key] = false));
    };
    bindHold('fire-btn', 'fire');
    bindHold('missile-btn', 'missile');
    bindHold('boost-btn', 'boost');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new AirCombatGame();
});
