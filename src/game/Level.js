import * as THREE from 'three';
import { StageData } from '../stages/StageData.js';

export default class Level {
  constructor(scene) {
    this.scene = scene;
    this.platforms = [];
    this.hazards = [];
    this.zones = [];
    this.obstacles = [];
    this.goal = null;
    this.meshes = [];
  }

  loadStage(stageNumber) {
    this.clear();
    const data = StageData[stageNumber];
    if (!data) {
      console.error(`Stage ${stageNumber} not found.`);
      return null;
    }

    // プラットフォーム（床・壁）の生成
    for (const p of data.platforms || []) {
      const group = new THREE.Group();

      // メインボディ（明るい発光スタイル）
      const geo = new THREE.BoxGeometry(p.w, p.h, 2);
      const baseColor = p.color || 0x00ccff;
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: 0.6,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      group.add(mesh);

      // エッジ発光（Z-fighting防止のため少し前面に配置）
      const edgeGeo = new THREE.EdgesGeometry(geo);
      const edgeMat = new THREE.LineBasicMaterial({
        color: 0xffffff,
      });
      const edgeLine = new THREE.LineSegments(edgeGeo, edgeMat);
      edgeLine.position.z = 0.05; // メインメッシュより少し手前に配置
      group.add(edgeLine);

      // 上面にネオンのストライプライン（足場の境界線を示す）
      const topGeo = new THREE.PlaneGeometry(p.w - 0.1, 0.08);
      const topMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.6,
      });
      const topPlane = new THREE.Mesh(topGeo, topMat);
      topPlane.position.y = p.h / 2 + 0.01;
      group.add(topPlane);

      group.position.set(p.x, p.y, 0);
      this.scene.add(group);
      this.meshes.push(group);
      
      // 当たり判定用データの保持（AABB）と動的プロパティ
      this.platforms.push({
        mesh: group,
        x: p.x, y: p.y, w: p.w, h: p.h,
        left: p.x - p.w/2, right: p.x + p.w/2,
        top: p.y + p.h/2, bottom: p.y - p.h/2,
        move: p.move ? { ...p.move, startX: p.x, startY: p.y, timer: 0 } : null,
        vx: 0, vy: 0
      });
    }

    // ハザード（トゲ等の危険物）の生成
    for (const h of data.hazards || []) {
      const isLaser = !!h.interval;
      
      if (isLaser) {
        // レーザー: 極細ビーム + グロー
        const group = new THREE.Group();
        
        // コアビーム（極細で超高輝度）
        const coreW = h.w > h.h ? h.w : 0.05;
        const coreH = h.h > h.w ? h.h : 0.05;
        const coreGeo = new THREE.PlaneGeometry(coreW, coreH);
        const coreMat = new THREE.MeshBasicMaterial({
          color: 0xff4444,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
        });
        const core = new THREE.Mesh(coreGeo, coreMat);
        group.add(core);

        // グロー（コアの周囲にぼんやりと広がる赤い光）
        const glowW = h.w > h.h ? h.w : 0.6;
        const glowH = h.h > h.w ? h.h : 0.6;
        const glowGeo = new THREE.PlaneGeometry(glowW, glowH);
        const glowMat = new THREE.MeshBasicMaterial({
          color: 0xff0044,
          transparent: true,
          opacity: 0.2,
          side: THREE.DoubleSide,
        });
        const glow = new THREE.Mesh(glowGeo, glowMat);
        group.add(glow);

        group.position.set(h.x, h.y, 0);
        this.scene.add(group);
        this.meshes.push(group);

        const laserInterval = h.interval;
        const laserOffset = (h.offset || 0) % laserInterval;
        // タイマーが interval の前半なら ON、後半なら OFF で初期化
        const laserActive = laserOffset < laserInterval / 2;

        this.hazards.push({
          mesh: group,
          coreMat, glowMat, // アニメーション用に参照保持
          x: h.x, y: h.y, w: h.w, h: h.h,
          left: h.x - h.w/2, right: h.x + h.w/2,
          top: h.y + h.h/2, bottom: h.y - h.h/2,
          laser: { interval: laserInterval, timer: laserOffset },
          active: laserActive
        });
      } else {
        // 通常トゲ: 赤く脈動するコア + 危険を示すワイヤーフレーム
        const group = new THREE.Group();

        const geo = new THREE.BoxGeometry(h.w, h.h, 2);
        
        // 赤い光のコア（控えめの発光）
        const coreMat = new THREE.MeshStandardMaterial({
          color: 0x330000,
          emissive: 0xff0022,
          emissiveIntensity: 0.3,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        });
        const core = new THREE.Mesh(geo, coreMat);
        group.add(core);

        // 赤いワイヤーフレーム（Z-fighting防止）
        const edgeGeo = new THREE.EdgesGeometry(geo);
        const edgeMat = new THREE.LineBasicMaterial({ color: 0xff3344 });
        const edge = new THREE.LineSegments(edgeGeo, edgeMat);
        edge.position.z = 0.05;
        group.add(edge);

        group.position.set(h.x, h.y, 0);
        this.scene.add(group);
        this.meshes.push(group);

        this.hazards.push({
          mesh: group,
          x: h.x, y: h.y, w: h.w, h: h.h,
          left: h.x - h.w/2, right: h.x + h.w/2,
          top: h.y + h.h/2, bottom: h.y - h.h/2,
          laser: null,
          active: true
        });
      }
    }

    // ゾーン（特殊領域）の生成
    for (const z of data.zones || []) {
      const group = new THREE.Group();
      const isDash = z.type === 'dash';
      const zoneColor = isDash ? 0x00ff66 : 0xbb00ff;

      // ワイヤーフレームの外枠（光の檻）
      const geo = new THREE.BoxGeometry(z.w, z.h, 2);
      const edgeGeo = new THREE.EdgesGeometry(geo);
      const edgeMat = new THREE.LineBasicMaterial({
        color: zoneColor,
        linewidth: 2,
      });
      const edge = new THREE.LineSegments(edgeGeo, edgeMat);
      group.add(edge);

      // 内部の半透明グロー
      const glowMat = new THREE.MeshBasicMaterial({
        color: zoneColor,
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
      });
      const glow = new THREE.Mesh(geo, glowMat);
      group.add(glow);

      // ダッシュパッドの場合: 進行方向を示す矢印ライン
      if (isDash) {
        const arrowPoints = [
          new THREE.Vector3(-z.w * 0.3, 0, 0.5),
          new THREE.Vector3(z.w * 0.3, 0, 0.5),
          new THREE.Vector3(z.w * 0.15, z.h * 0.2, 0.5),
          new THREE.Vector3(z.w * 0.3, 0, 0.5),
          new THREE.Vector3(z.w * 0.15, -z.h * 0.2, 0.5),
        ];
        const arrowGeo = new THREE.BufferGeometry().setFromPoints(arrowPoints);
        const arrowMat = new THREE.LineBasicMaterial({ color: 0x00ff66 });
        const arrow = new THREE.LineSegments(arrowGeo, arrowMat);
        group.add(arrow);
      }

      group.position.set(z.x, z.y, 0);
      this.scene.add(group);
      this.meshes.push(group);
      
      this.zones.push({
        mesh: group,
        glowMat, edgeMat, // アニメーション用に参照保持
        type: z.type,
        forceScale: z.forceScale, // 重力反転用
        forceX: z.forceX,         // ダッシュ用
        left: z.x - z.w/2, right: z.x + z.w/2,
        top: z.y + z.h/2, bottom: z.y - z.h/2,
        baseX: z.x, // 振動用の基準座標
        timer: 0 // アニメーション用
      });
    }

    // ゴールの生成
    if (data.goal) {
      const g = data.goal;
      const group = new THREE.Group();

      // ゴールのコア（金色に控えめに輝く）
      const geo = new THREE.BoxGeometry(g.width, g.height, 2);
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x332200,
        emissive: 0xffdd00,
        emissiveIntensity: 0.3,
        transparent: true,
        opacity: 0.5,
      });
      const core = new THREE.Mesh(geo, coreMat);
      group.add(core);

      // ゴールのワイヤーフレーム（金色に光る枠線）
      const edgeGeo = new THREE.EdgesGeometry(geo);
      const edgeMat = new THREE.LineBasicMaterial({ color: 0xffdd00 });
      const edge = new THREE.LineSegments(edgeGeo, edgeMat);
      group.add(edge);

      // ゴールのポイントライト（周囲を控えめに照らす）
      const light = new THREE.PointLight(0xffdd00, 1, 5);
      group.add(light);

      group.position.set(g.x, g.y, 0);
      this.scene.add(group);
      this.meshes.push(group);

      this.goal = {
        mesh: group,
        coreMat, // アニメーション用
        x: g.x, y: g.y, w: g.width, h: g.height,
        left: g.x - g.width/2, right: g.x + g.width/2,
        top: g.y + g.height/2, bottom: g.y - g.height/2,
        timer: 0
      };
    }

    return data;
  }

  clear() {
    for (const mesh of this.meshes) {
      this.scene.remove(mesh);
      // Group内の子要素を再帰的に破棄
      mesh.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
      });
    }
    this.meshes = [];
    this.platforms = [];
    this.hazards = [];
    this.zones = [];
    this.obstacles = [];
    this.goal = null;
  }

  update(dt) {
    // 1. 動く足場のアニメーション
    for (const p of this.platforms) {
      if (p.move) {
        // sin波を使って往復運動させる（dx, dyは振幅）
        p.move.timer += dt * p.move.speed;
        const phase = Math.sin(p.move.timer);
        
        const newX = p.move.startX + p.move.dx * phase;
        const newY = p.move.startY + p.move.dy * phase;
        
        // プレイヤーに加算するための速度ベクトル
        p.vx = (newX - p.x) / dt;
        p.vy = (newY - p.y) / dt;
        
        p.x = newX;
        p.y = newY;
        p.mesh.position.x = newX;
        p.mesh.position.y = newY;
        
        p.left = p.x - p.w/2;
        p.right = p.x + p.w/2;
        p.top = p.y + p.h/2;
        p.bottom = p.y - p.h/2;
      }
    }

    // 2. レーザー（点滅トゲ）のアニメーション
    for (const h of this.hazards) {
      if (h.laser) {
        h.laser.timer += dt;
        if (h.laser.timer >= h.laser.interval) {
          h.laser.timer -= h.laser.interval;
          h.active = !h.active;
        }
        // コア＆グローの透明度を制御
        if (h.coreMat) {
          h.coreMat.opacity = h.active ? 1.0 : 0.0;
          h.glowMat.opacity = h.active ? 0.4 : 0.0;
        }
      }
    }

    // 3. ゾーン（自動重力反転、ダッシュ）のアニメーション
    for (const z of this.zones) {
      z.timer += dt;
      if (z.type === 'dash') {
        // ダッシュパッド: 激しく点滅させ、進行方向に微妙に振動させる
        const pulse = Math.abs(Math.sin(z.timer * 20));
        z.glowMat.opacity = 0.05 + pulse * 0.2;
        z.edgeMat.color.setHSL(0.35, 1.0, 0.3 + pulse * 0.4);
        z.mesh.position.x = z.baseX + Math.sin(z.timer * 30) * 0.1;
      } else if (z.type === 'gravity') {
        // 重力反転ゾーン: ゆっくりとスケールを脈打たせる
        const pulse = Math.abs(Math.sin(z.timer * 5));
        const scaleY = 1.0 + Math.sin(z.timer * 5) * 0.1;
        z.mesh.scale.set(1, scaleY, 1);
        z.glowMat.opacity = 0.05 + pulse * 0.15;
        z.edgeMat.color.setHSL(0.78, 1.0, 0.3 + pulse * 0.3);
      }
    }

    // 4. ゴールのアニメーション
    if (this.goal && this.goal.coreMat) {
      this.goal.timer += dt;
      const pulse = Math.abs(Math.sin(this.goal.timer * 3));
      this.goal.coreMat.opacity = 0.15 + pulse * 0.25;
    }
  }
}
