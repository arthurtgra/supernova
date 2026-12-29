import { Container, Mesh, MeshGeometry, Shader, Sprite, type Texture } from "pixi.js";
import { ATLAS_CELL, ELEMENTS, FUSION } from "../config.ts";

const VERTEX = `#version 300 es
in vec2 aPosition;
out vec2 vPoint;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 transform = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((transform * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vPoint = aPosition;
}`;

// Não usar o nome `uColor`: o PixiJS tem um uniforme próprio com ele e sobrescreve o valor.
// Dois círculos unidos por mínimo suave: é ele que forma o pescoço.
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vPoint;
out vec4 finalColor;
uniform vec4 uShape; // meia distância, raio, pescoço, meio lado do quadro
uniform vec2 uStretch;
uniform vec4 uFill; // cor e intensidade do clarão
void main() {
  vec2 p = vPoint * uShape.w / uStretch;
  float a = length(p - vec2(uShape.x, 0.0)) - uShape.y;
  float b = length(p + vec2(uShape.x, 0.0)) - uShape.y;
  float neck = max(uShape.z, 1e-4);
  float h = max(neck - abs(a - b), 0.0) / neck;
  float d = min(a, b) - h * h * neck * 0.25;
  float edge = fwidth(d);
  float alpha = 1.0 - smoothstep(-edge, 0.0, d);
  float glow = uFill.a * exp(-dot(p, p) / (uShape.y * uShape.y * 0.5));
  finalColor = vec4(mix(uFill.rgb, vec3(1.0), glow), 1.0) * alpha;
}`;

const COLORS = ELEMENTS.map(({ color }) =>
  [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255),
);

const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};

class Fusion {
  /** Partícula criada; 0 = livre. */
  id = 0;
  drawn = false;
  parent = 0;
  radius = 0;
  angle = 0;
  halfDistance = 0;
  readonly shape = new Float32Array(4);
  readonly stretch = new Float32Array(2);
  readonly color = new Float32Array(4);
  readonly mesh: Mesh<MeshGeometry, Shader>;
  readonly symbols: [Sprite, Sprite, Sprite];

  constructor(geometry: MeshGeometry, texture: Texture) {
    const shader = Shader.from({
      gl: { vertex: VERTEX, fragment: FRAGMENT },
      resources: {
        fusion: {
          uShape: { value: this.shape, type: "vec4<f32>" },
          uStretch: { value: this.stretch, type: "vec2<f32>" },
          uFill: { value: this.color, type: "vec4<f32>" },
        },
      },
    });
    this.mesh = new Mesh({ geometry, shader });
    const symbol = (): Sprite => {
      const sprite = new Sprite(texture);
      sprite.anchor.set(0.5);
      return sprite;
    };
    this.symbols = [symbol(), symbol(), symbol()];
    this.show(false);
  }

  show(visible: boolean): void {
    this.mesh.visible = visible;
    for (const symbol of this.symbols) symbol.visible = visible;
  }
}

/** Partículas recém-criadas, desenhadas como duas gotas que se juntam. */
export class FusionLayer {
  readonly container = new Container();
  readonly #textures: Texture[];
  readonly #pool: Fusion[] = [];

  constructor(symbols: Texture[]) {
    this.#textures = symbols;
    const geometry = new MeshGeometry({
      positions: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]),
      uvs: new Float32Array(8),
      indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    });
    for (let i = 0; i < FUSION.max; i++) this.#pool.push(new Fusion(geometry, symbols[0]!));
    for (const { mesh } of this.#pool) this.container.addChild(mesh);
    for (const { symbols: sprites } of this.#pool) this.container.addChild(...sprites);
  }

  #find(id: number): Fusion | null {
    for (const fusion of this.#pool) if (fusion.id === id) return fusion;
    return null;
  }

  add(floats: Float32Array, at: number): void {
    const fusion = this.#find(0);
    if (!fusion) return;
    const dx = floats[at + 6]! - floats[at + 4]!;
    const dy = floats[at + 7]! - floats[at + 5]!;
    fusion.id = floats[at + 1]!;
    fusion.parent = floats[at + 2]!;
    fusion.radius = floats[at + 3]!;
    fusion.halfDistance = Math.hypot(dx, dy) / 2;
    fusion.angle = Math.atan2(dy, dx);
  }

  begin(): void {
    for (const fusion of this.#pool) fusion.drawn = false;
  }

  /** Devolve `false` se a partícula não tem animação e deve ser desenhada normalmente. */
  draw(floats: Float32Array, at: number): boolean {
    const fusion = this.#find(floats[at]!);
    if (!fusion) return false;
    fusion.drawn = true;
    fusion.show(true);

    const kind = floats[at + 1]!;
    const x = floats[at + 2]!;
    const y = floats[at + 3]!;
    const progress = floats[at + 6]!;
    const apart = 1 - smooth(0, FUSION.joined, progress);
    const half = fusion.halfDistance * apart;
    const radius = fusion.radius + (floats[at + 4]! - fusion.radius) * smooth(0, 1, progress);

    // Ao se unir, a gota passa do ponto, achata e volta a ser redonda.
    const after = Math.max(progress - FUSION.joined * 0.75, 0) / (1 - FUSION.joined * 0.75);
    const wobble = FUSION.wobble * Math.sin(after * Math.PI * 2) * (1 - after);
    fusion.stretch[0] = 1 - wobble;
    fusion.stretch[1] = 1 + wobble;

    const extent = (half + radius) * 1.3;
    fusion.shape[0] = half;
    fusion.shape[1] = radius;
    fusion.shape[2] = fusion.radius * FUSION.neck * smooth(0, 0.25, progress) * apart;
    fusion.shape[3] = extent;

    const blend = smooth(0.2, 0.8, progress);
    const from = COLORS[fusion.parent]!;
    const to = COLORS[kind]!;
    for (let i = 0; i < 3; i++) fusion.color[i] = from[i]! + (to[i]! - from[i]!) * blend;
    fusion.color[3] = FUSION.flash * Math.sin(Math.PI * progress) ** 2;

    fusion.mesh.position.set(x, y);
    fusion.mesh.rotation = fusion.angle;
    fusion.mesh.scale.set(extent);

    const [first, second, born] = fusion.symbols;
    const dx = Math.cos(fusion.angle) * half;
    const dy = Math.sin(fusion.angle) * half;
    const fading = 1 - smooth(0.1, 0.5, progress);
    this.#symbol(first, fusion.parent, x - dx, y - dy, fusion.radius, fading);
    this.#symbol(second, fusion.parent, x + dx, y + dy, fusion.radius, fading);
    this.#symbol(born, kind, x, y, radius, smooth(0.5, 0.9, progress));
    return true;
  }

  #symbol(sprite: Sprite, kind: number, x: number, y: number, radius: number, alpha: number): void {
    sprite.texture = this.#textures[kind]!;
    sprite.position.set(x, y);
    sprite.scale.set((radius * 2) / ATLAS_CELL);
    sprite.alpha = alpha;
  }

  /** Libera as animações cujas partículas terminaram de crescer ou sumiram. */
  end(): void {
    for (const fusion of this.#pool) {
      if (fusion.id === 0 || fusion.drawn) continue;
      fusion.id = 0;
      fusion.show(false);
    }
  }
}
