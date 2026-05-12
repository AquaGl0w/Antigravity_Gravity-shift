import * as THREE from 'three';

export default class Particles {
  constructor(scene) {
    this.scene = scene;
    this.systems = [];

    // 常時漂うアンビエントパーティクル（塵）
    this._createAmbientParticles();
  }

  _createAmbientParticles() {
    const particleCount = 800;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = [];

    for (let i = 0; i < particleCount; i++) {
      // 画面全体に広く分布させる
      positions[i * 3] = (Math.random() - 0.5) * 80;     // x
      positions[i * 3 + 1] = (Math.random() - 0.5) * 40; // y
      positions[i * 3 + 2] = (Math.random() - 0.5) * 20 - 5; // z (少し奥)

      velocities.push({
        x: (Math.random() - 0.5) * 0.5,
        y: (Math.random() - 0.5) * 0.5,
      });
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: 0x00ffff,
      size: 0.15,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
    });

    this.ambientParticles = new THREE.Points(geometry, material);
    this.ambientParticles.userData.velocities = velocities;
    this.scene.add(this.ambientParticles);
  }

  /**
   * 特定の座標でスパーク（火花）エフェクトを発生させる
   * @param {number} x 
   * @param {number} y 
   * @param {number} color 
   * @param {number} count 
   */
  spawnSparks(x, y, color = 0xffffff, count = 20) {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const velocities = [];
    const lifetimes = [];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = 0;

      // 放射状に広がる速度
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 8 + 2;
      velocities.push({
        x: Math.cos(angle) * speed,
        y: Math.sin(angle) * speed,
      });

      lifetimes.push(Math.random() * 0.4 + 0.2); // 0.2〜0.6秒で消える
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: color,
      size: 0.3,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
    });

    const sparkSystem = new THREE.Points(geometry, material);
    this.scene.add(sparkSystem);
    this.systems.push({
      mesh: sparkSystem,
      velocities,
      lifetimes,
      age: 0,
    });
  }

  /**
   * ステージクリア時の大規模パーティクルバースト（金色＋白）
   */
  spawnClearBurst(x, y) {
    // 金色の大爆発
    this._spawnBurst(x, y, 0xffdd00, 60, 12, 1.0);
    // 白い光の粒
    this._spawnBurst(x, y, 0xffffff, 30, 8, 0.6);
    // シアンのアクセント
    this._spawnBurst(x, y, 0x00ffff, 20, 6, 0.5);
  }

  /**
   * ゲームオーバー時の爆発パーティクル（赤＋オレンジ）
   */
  spawnDeathBurst(x, y) {
    // 赤い爆発
    this._spawnBurst(x, y, 0xff2222, 40, 10, 0.8);
    // オレンジの火花
    this._spawnBurst(x, y, 0xff6600, 20, 6, 0.5);
  }

  /**
   * 汎用バーストエフェクト（内部メソッド）
   */
  _spawnBurst(x, y, color, count, maxSpeed, maxLife) {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const velocities = [];
    const lifetimes = [];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = 0;

      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * maxSpeed + 1;
      velocities.push({
        x: Math.cos(angle) * speed,
        y: Math.sin(angle) * speed,
      });

      lifetimes.push(Math.random() * maxLife + 0.3);
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: color,
      size: 0.4,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
    });

    const burstSystem = new THREE.Points(geometry, material);
    this.scene.add(burstSystem);
    this.systems.push({
      mesh: burstSystem,
      velocities,
      lifetimes,
      age: 0,
    });
  }

  update(dt, cameraX = 0) {
    // アンビエントパーティクルの更新
    if (this.ambientParticles) {
      const positions = this.ambientParticles.geometry.attributes.position.array;
      const vels = this.ambientParticles.userData.velocities;
      for (let i = 0; i < vels.length; i++) {
        positions[i * 3] += vels[i].x * dt;
        positions[i * 3 + 1] += vels[i].y * dt;

        // カメラのX座標に合わせてループ範囲を動かす（常にカメラの周囲にパーティクルが存在するように）
        const relativeX = positions[i * 3] - cameraX;
        
        if (relativeX > 40) positions[i * 3] -= 80;
        if (relativeX < -40) positions[i * 3] += 80;
        if (positions[i * 3 + 1] > 20) positions[i * 3 + 1] = -20;
        if (positions[i * 3 + 1] < -20) positions[i * 3 + 1] = 20;
      }
      this.ambientParticles.geometry.attributes.position.needsUpdate = true;
    }

    // スパークパーティクルの更新と削除
    for (let i = this.systems.length - 1; i >= 0; i--) {
      const sys = this.systems[i];
      sys.age += dt;

      const maxLifetime = sys.lifetimes[0]; // 簡易的に最初の粒子の寿命を基準にする

      if (sys.age > maxLifetime) {
        this.scene.remove(sys.mesh);
        sys.mesh.geometry.dispose();
        sys.mesh.material.dispose();
        this.systems.splice(i, 1);
        continue;
      }

      const positions = sys.mesh.geometry.attributes.position.array;
      for (let j = 0; j < sys.velocities.length; j++) {
        positions[j * 3] += sys.velocities[j].x * dt;
        positions[j * 3 + 1] += sys.velocities[j].y * dt;
        // 摩擦（減速）
        sys.velocities[j].x *= 0.92;
        sys.velocities[j].y *= 0.92;
      }
      sys.mesh.geometry.attributes.position.needsUpdate = true;

      // フェードアウト
      sys.mesh.material.opacity = 1.0 - (sys.age / maxLifetime);
    }
  }

  destroy() {
    if (this.ambientParticles) {
      this.scene.remove(this.ambientParticles);
      this.ambientParticles.geometry.dispose();
      this.ambientParticles.material.dispose();
    }
    for (const sys of this.systems) {
      this.scene.remove(sys.mesh);
      sys.mesh.geometry.dispose();
      sys.mesh.material.dispose();
    }
    this.systems = [];
  }
}
