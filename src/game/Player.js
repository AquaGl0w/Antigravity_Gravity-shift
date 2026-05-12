import * as THREE from 'three';
import { Actions } from '../core/InputManager.js';

const PLAYER_SIZE = 1;
const MOVE_SPEED = 8;
const JUMP_FORCE = 15;
const GRAVITY = 40; // units/s^2
const MAX_FALL_SPEED = 20;

export default class Player {
  constructor(scene) {
    this.scene = scene;
    
    // プレイヤーのメッシュ（3層構造: ダークボディ + エッジ発光 + 内部コア）
    this.group = new THREE.Group();

    // 1. ボディ（明るい発光スタイル）
    const geo = new THREE.BoxGeometry(PLAYER_SIZE, PLAYER_SIZE, 0.5);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x44ffff,
      emissive: 0x00ddee,
      emissiveIntensity: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    this.bodyMesh = new THREE.Mesh(geo, mat);
    this.group.add(this.bodyMesh);

    // 2. エッジ発光（輪郭がネオンで光る）
    const edgeGeo = new THREE.EdgesGeometry(geo);
    this.edgeMat = new THREE.LineBasicMaterial({ color: 0x00ffff });
    this.edgeLine = new THREE.LineSegments(edgeGeo, this.edgeMat);
    this.edgeLine.position.z = 0.05; // Z-fighting防止
    this.group.add(this.edgeLine);

    // 3. 内部コア（小さな光の塊）
    const coreGeo = new THREE.SphereGeometry(PLAYER_SIZE * 0.2, 8, 8);
    this.coreMat = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0.9,
    });
    this.coreMesh = new THREE.Mesh(coreGeo, this.coreMat);
    this.group.add(this.coreMesh);

    // mesh はグループ全体を参照（既存の衝突判定やカメラ追従との互換性を保つ）
    this.mesh = this.group;
    this.scene.add(this.group);

    // プレイヤーのライト（コアの色に合わせて変化する）
    this.light = new THREE.PointLight(0x00ffff, 3, 8);
    this.scene.add(this.light);

    // 物理パラメータ
    this.velocity = { x: 0, y: 0 };
    this.gravityScale = 1; // 1: 通常, -1: 反転
    this.isGrounded = false;
    this.canFlip = true; // 空中での重力反転制限用
    
    // 当たり判定 (AABB: x, y, halfW, halfH)
    this.halfW = PLAYER_SIZE / 2;
    this.halfH = PLAYER_SIZE / 2;
    
    // 状態
    this.isDead = false;
    this.isGoal = false;
    
    // ダッシュブースト（慣性を持続させる）
    this.dashBoost = 0;
    
    // 現在重なっている重力ゾーンのID（再発動防止用）
    this.activeGravityZone = null;
  }

  spawn(x, y) {
    this.mesh.position.set(x, y, 0);
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.gravityScale = 1;
    this.isGrounded = false;
    this.canFlip = true;
    this.isDead = false;
    this.isGoal = false;
    this.mesh.rotation.z = 0;
    // プレイヤーの色をデフォルト（シアン）にリセット
    this._setPlayerColor(0x00ffff);
    // ダッシュブーストをリセット
    this.dashBoost = 0;
    this.activeGravityZone = null;
  }

  update(dt, input, level, particles, audio, postProcess) {
    if (this.isDead || this.isGoal) return;

    // 0. 前フレームで動く足場に乗っていた場合、その移動量（慣性）を最初に適用する
    // これを入力処理より先に行うことで、ジャンプしてisGroundedがfalseになる前に足場の動きに追従させ、ワープを防ぐ
    if (this.isGrounded && this.currentPlatform) {
      if (this.currentPlatform.vx !== undefined) this.mesh.position.x += this.currentPlatform.vx * dt;
      if (this.currentPlatform.vy !== undefined) this.mesh.position.y += this.currentPlatform.vy * dt;
    }

    // 1. 入力処理
    // ダッシュブーストの減衰（毎フレーム 5% 減衰）
    if (this.dashBoost !== 0) {
      this.dashBoost *= 0.95;
      if (Math.abs(this.dashBoost) < 0.5) this.dashBoost = 0;
    }
    
    // 左右移動
    let moveDir = 0;
    if (input.isPressed(Actions.LEFT)) moveDir -= 1;
    if (input.isPressed(Actions.RIGHT)) moveDir += 1;
    this.velocity.x = moveDir * MOVE_SPEED + this.dashBoost;

    // ジャンプ
    if (input.isJustPressed(Actions.JUMP) && this.isGrounded) {
      this.velocity.y = JUMP_FORCE * this.gravityScale;
      this.isGrounded = false;
      if (particles) particles.spawnSparks(this.mesh.position.x, this.mesh.position.y - this.halfH * this.gravityScale, 0x00ffff, 15);
      if (audio) audio.playJump();
    }

    // 重力反転 (空中で連続して反転できないように制限)
    if (input.isJustPressed(Actions.FLIP) && this.canFlip) {
      this.gravityScale *= -1;
      this.isGrounded = false;
      this.canFlip = false; // 次に接地するまで手動での反転は不可
      // 反転時に少し勢いをつけて床から離す
      this.velocity.y = 2 * this.gravityScale; 
      if (particles) particles.spawnSparks(this.mesh.position.x, this.mesh.position.y, 0xaa55ff, 30);
      if (audio) audio.playFlip();
      // コアの色を変更
      this._setPlayerColor(this.gravityScale === 1 ? 0x00ffff : 0xaa55ff);
    }

    // 2. 物理計算
    this.velocity.y -= GRAVITY * this.gravityScale * dt;
    
    // 落下速度制限
    if (this.gravityScale === 1 && this.velocity.y < -MAX_FALL_SPEED) this.velocity.y = -MAX_FALL_SPEED;
    if (this.gravityScale === -1 && this.velocity.y > MAX_FALL_SPEED) this.velocity.y = MAX_FALL_SPEED;

    // 3. 当たり判定と移動の分離 (ワープ対策)
    this.isGrounded = false;
    
    // 衝突解決「前」の位置を保存（ゾーン判定に使用）
    const rawX = this.mesh.position.x + this.velocity.x * dt;
    const rawY = this.mesh.position.y + this.velocity.y * dt;
    
    // --- X軸の移動と判定 ---
    let newX = rawX;
    let newY = this.mesh.position.y; // まだYは進めない

    for (const p of level.platforms) {
      if (this.checkCollision(newX, newY, p)) {
        if (this.velocity.x > 0) { // 右へ移動中
          newX = p.left - this.halfW;
          this.velocity.x = 0;
        } else if (this.velocity.x < 0) { // 左へ移動中
          newX = p.right + this.halfW;
          this.velocity.x = 0;
        }
      }
    }

    // --- Y軸の移動と判定 ---
    newY = this.mesh.position.y + this.velocity.y * dt;
    this.currentPlatform = null; // リセットして再判定

    for (const p of level.platforms) {
      if (this.checkCollision(newX, newY, p)) {
        if (this.velocity.y < 0) { // 下へ移動中
          newY = p.top + this.halfH;
          this.velocity.y = 0;
          if (this.gravityScale === 1) {
            this.isGrounded = true;
            this.canFlip = true;
            this.currentPlatform = p;
          }
        } else if (this.velocity.y > 0) { // 上へ移動中
          newY = p.bottom - this.halfH;
          this.velocity.y = 0;
          if (this.gravityScale === -1) {
            this.isGrounded = true;
            this.canFlip = true;
            this.currentPlatform = p;
          }
        }
      }
    }

    this.mesh.position.x = newX;
    this.mesh.position.y = newY;
    this.light.position.copy(this.mesh.position);
    // アニメーション (反転時の回転)
    const targetRotZ = this.gravityScale === 1 ? 0 : Math.PI;
    // 簡単な補間
    this.mesh.rotation.z += (targetRotZ - this.mesh.rotation.z) * 10 * dt;

    // 4. ハザード（トゲ、レーザー）との衝突判定
    if (level.hazards) {
      for (const h of level.hazards) {
        if (h.active === false) continue; // 消灯中は当たらない
        if (this.checkCollision(newX, newY, h)) {
          this.isDead = true;
          return;
        }
      }
    }

    // 5. ゾーン（特殊領域）判定
    // 衝突解決後の位置「または」解決前の位置でゾーンに触れていれば発動
    // → 足場衝突で押し出されても、移動経路上でゾーンを通過していれば確実に反応する
    let inGravityZone = false;
    if (level.zones) {
      for (let i = 0; i < level.zones.length; i++) {
        const z = level.zones[i];
        if (z.type === 'gravity') {
          // 重力反転: 進入方向不発防止のため拡大判定を使用
          const hitPost = this.checkZoneCollision(newX, newY, z);
          const hitPre  = this.checkZoneCollision(rawX, rawY, z);
          if (hitPost || hitPre) {
            inGravityZone = true;
            if (this.activeGravityZone !== i) {
              this.activeGravityZone = i;
              // トグル方式: 現在の重力方向を反転する
              this.gravityScale *= -1;
              this.isGrounded = false;
              this.canFlip = true;
              this.velocity.y = 4 * this.gravityScale;
              if (particles) particles.spawnSparks(this.mesh.position.x, this.mesh.position.y, 0xaa55ff, 30);
              if (audio) audio.playFlip();
              this._setPlayerColor(this.gravityScale === 1 ? 0x00ffff : 0xaa55ff);
            }
          }
        } else if (z.type === 'dash') {
          // ダッシュパッド: 見た目通りのぴったり判定
          if (this.checkCollision(newX, newY, z)) {
            this.dashBoost = z.forceX;
            if (particles && Math.random() < 0.3) {
              particles.spawnSparks(this.mesh.position.x, this.mesh.position.y, 0x00ff66, 8);
            }
          }
        }
      }
    }
    if (!inGravityZone) {
      this.activeGravityZone = null;
    }

    // 5. ゴール判定
    if (level.goal && this.checkCollision(newX, newY, level.goal)) {
      this.isGoal = true;
    }

    // 6. 落下・ミス判定
    if (newY < -15 || newY > 15) {
      this.isDead = true;
    }

    this.mesh.position.x = newX;
    this.mesh.position.y = newY;
    this.light.position.copy(this.mesh.position);
  }

  checkCollision(px, py, box) {
    const pLeft = px - this.halfW;
    const pRight = px + this.halfW;
    const pTop = py + this.halfH;
    const pBottom = py - this.halfH;

    // 極小の誤差を許容 (微小な浮動小数点誤差による壁への引っ掛かり防止)
    const margin = 0.001;

    return (
      pLeft < box.right - margin &&
      pRight > box.left + margin &&
      pBottom < box.top - margin &&
      pTop > box.bottom + margin
    );
  }

  /**
   * 重力ゾーン用の当たり判定（拡大判定）
   * 進入方向による不発を防ぐため、プレイヤーの当たり判定を少し拡大する
   * ダッシュパッドには使わない（見た目通りのcheckCollisionを使う）
   */
  checkZoneCollision(px, py, box) {
    const expand = 0.2; // 重力反転のみ: 判定を四方に0.2単位拡大
    const pLeft = px - this.halfW - expand;
    const pRight = px + this.halfW + expand;
    const pTop = py + this.halfH + expand;
    const pBottom = py - this.halfH - expand;

    return (
      pLeft < box.right &&
      pRight > box.left &&
      pBottom < box.top &&
      pTop > box.bottom
    );
  }

  /**
   * プレイヤーの発光色を変更する
   * @param {number} color - Three.jsの色コード
   */
  _setPlayerColor(color) {
    this.edgeMat.color.setHex(color);
    this.coreMat.color.setHex(color);
    this.light.color.setHex(color);
  }

  destroy() {
    this.scene.remove(this.group);
    this.scene.remove(this.light);
    this.group.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
  }
}
