// Minimal Three.js objects for testing mob logic without a renderer.
class Object3D {
  constructor() {
    this.children = [];
    this.position = { set() {} };
    this.rotation = { x: 0, y: 0, z: 0 };
    this.scale = { value: 1, setScalar(n) { this.value = n; } };
  }
  add(child) { this.children.push(child); }
  traverse(fn) { fn(this); for (const child of this.children) child.traverse(fn); }
}
export class Group extends Object3D {}
export class Color {
  constructor(hex) { this.setHex(hex); }
  setHex(hex) { this.hex = hex; this.r = this.g = this.b = 1; }
  getHex() { return this.hex; }
}
export class MeshLambertMaterial {
  constructor({ color }) { this.color = new Color(color); }
  clone() { return new MeshLambertMaterial({ color: this.color.getHex() }); }
  dispose() {}
}
export class MeshBasicMaterial extends MeshLambertMaterial {}
export class BoxGeometry { dispose() {} }
export class Mesh extends Object3D {
  constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; this.isMesh = true; }
}
