import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RGBShiftShader } from 'three/addons/shaders/RGBShiftShader.js';

export default class PostProcess {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.composer = new EffectComposer(renderer);

    // 通常のレンダリングパス
    const renderPass = new RenderPass(scene, camera);
    this.composer.addPass(renderPass);

    // ブルーム（発光）パス
    const resolution = new THREE.Vector2(window.innerWidth, window.innerHeight);
    this.bloomPass = new UnrealBloomPass(resolution, 0.6, 0.3, 0.6);
    this.bloomPass.strength = 0.6;  // 控えめな発光強度
    this.bloomPass.radius = 0.3;    // 光の広がり
    this.bloomPass.threshold = 0.6; // 高輝度のみ発光
    this.composer.addPass(this.bloomPass);

    // RGB Shift（色収差 — ごく微量のサイバーパンク感）
    this.rgbShiftPass = new ShaderPass(RGBShiftShader);
    this.rgbShiftPass.uniforms['amount'].value = 0.0008;
    this.composer.addPass(this.rgbShiftPass);
  }

  resize(width, height) {
    this.composer.setSize(width, height);
  }

  render() {
    this.composer.render();
  }
}
