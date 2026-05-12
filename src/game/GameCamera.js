import * as THREE from 'three';

export default class GameCamera {
  constructor(camera) {
    this.camera = camera;
    this.target = new THREE.Vector3();
    
    // カメラの基本Z位置
    this.baseZ = 20;
    this.camera.position.z = this.baseZ;
  }

  update(dt, player) {
    // プレイヤーの位置を追従
    this.target.x = player.mesh.position.x;
    
    // Y軸は少しプレイヤーより上（または反転時は下）を見る
    this.target.y = player.mesh.position.y + (player.gravityScale * 2);

    // 追従をLerpで滑らかに
    const lerpSpeed = 5;
    this.camera.position.x += (this.target.x - this.camera.position.x) * lerpSpeed * dt;
    this.camera.position.y += (this.target.y - this.camera.position.y) * lerpSpeed * dt;

    // カメラのZ回転 (重力反転用)
    const targetRotZ = player.gravityScale === 1 ? 0 : Math.PI;
    
    // Math.PIの境界をまたぐ補間のための調整
    let currentRotZ = this.camera.rotation.z;
    if (targetRotZ === Math.PI && currentRotZ < 0) currentRotZ += Math.PI * 2;
    if (targetRotZ === 0 && currentRotZ > Math.PI) currentRotZ -= Math.PI * 2;
    
    this.camera.rotation.z += (targetRotZ - currentRotZ) * 8 * dt;
  }
}
