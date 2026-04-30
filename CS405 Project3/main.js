// ==========================================
// CS405 Project 3 — FINAL VERSION
// Heightmap Terrain:
//  - Procedural Noise (fBm)
//  - Image Upload Heightmap
//  - Orbit Camera
//  - Height-Based Coloring
// ==========================================

// ---------- WebGL setup ----------
const canvas = document.getElementById("glcanvas");
const gl = canvas.getContext("webgl2");
if (!gl) alert("WebGL2 not supported");

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  gl.viewport(0, 0, canvas.width, canvas.height);
}
window.addEventListener("resize", resize);
resize();
gl.enable(gl.DEPTH_TEST);

// ---------- Constants ----------
const RES = 128;
const TERRAIN_SIZE = 10;
const HEIGHT_SCALE = 3;

// ---------- Orbit camera ----------
let yaw = Math.PI / 4;
let pitch = Math.PI / 5;
let distance = 14;
let dragging = false, lastX = 0, lastY = 0;

canvas.addEventListener("mousedown", e => {
  dragging = true; lastX = e.clientX; lastY = e.clientY;
});
window.addEventListener("mouseup", () => dragging = false);
window.addEventListener("mousemove", e => {
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  yaw += dx * 0.005;
  pitch += dy * 0.005;
  const lim = Math.PI / 2 - 0.05;
  pitch = Math.max(-lim, Math.min(lim, pitch));
});
canvas.addEventListener("wheel", e => {
  distance = Math.max(4, Math.min(30, distance + e.deltaY * 0.01));
});

// ---------- Noise utilities ----------
let seed = Math.random() * 1000;
Math.fract = x => x - Math.floor(x);

function rand2(x, z) {
  return Math.fract(Math.sin(x * 127.1 + z * 311.7 + seed) * 43758.5453);
}
function smoothstep(t) { return t * t * (3 - 2 * t); }
function lerp(a, b, t) { return a + t * (b - a); }

function valueNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const v00 = rand2(xi, zi);
  const v10 = rand2(xi + 1, zi);
  const v01 = rand2(xi, zi + 1);
  const v11 = rand2(xi + 1, zi + 1);
  const u = smoothstep(xf);
  const v = smoothstep(zf);
  return lerp(lerp(v00, v10, u), lerp(v01, v11, u), v);
}

function fbm(x, z, oct = 5, pers = 0.5, lac = 2.0) {
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * valueNoise(x * freq, z * freq);
    norm += amp;
    amp *= pers;
    freq *= lac;
  }
  return sum / norm;
}

// ---------- Heightmap generators ----------
function createProceduralHeightmap(res) {
  const h = new Float32Array(res * res);
  const scale = 3.0;
  for (let z = 0; z < res; z++)
    for (let x = 0; x < res; x++)
      h[z * res + x] = fbm((x / res) * scale, (z / res) * scale);
  return h;
}

function createHeightmapFromImage(img) {
  const off = document.createElement("canvas");
  off.width = RES;
  off.height = RES;
  const ctx = off.getContext("2d");
  ctx.drawImage(img, 0, 0, RES, RES);
  const data = ctx.getImageData(0, 0, RES, RES).data;

  const h = new Float32Array(RES * RES);
  for (let i = 0; i < h.length; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    h[i] = (0.3 * r + 0.59 * g + 0.11 * b) / 255; // grayscale
  }
  return h;
}

// ---------- Terrain mesh ----------
function buildTerrainMesh(heightmap, res) {
  const positions = [], heights = [], indices = [];
  const cellSize = TERRAIN_SIZE / (res - 1);

  for (let z = 0; z < res; z++) {
    for (let x = 0; x < res; x++) {
      const i = z * res + x;
      const h = heightmap[i];
      positions.push(
        x * cellSize - TERRAIN_SIZE / 2,
        h * HEIGHT_SCALE,
        z * cellSize - TERRAIN_SIZE / 2
      );
      heights.push(h);
    }
  }

  for (let z = 0; z < res - 1; z++)
    for (let x = 0; x < res - 1; x++) {
      const tl = z * res + x;
      const tr = tl + 1;
      const bl = (z + 1) * res + x;
      const br = bl + 1;
      indices.push(tl, bl, tr, tr, bl, br);
    }

  return {
    positions: new Float32Array(positions),
    heights: new Float32Array(heights),
    indices: new Uint32Array(indices)
  };
}

// ---------- GPU helpers ----------
function createBuffer(gl, target, data) {
  const b = gl.createBuffer();
  gl.bindBuffer(target, b);
  gl.bufferData(target, data, gl.STATIC_DRAW);
  return b;
}

// ---------- Shaders ----------
const vsSrc = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in float aHeight;
uniform mat4 uMVP;
out float vHeight;
void main(){
  vHeight = aHeight;
  gl_Position = uMVP * vec4(aPos,1.0);
}`;
const fsSrc = `#version 300 es
precision highp float;
in float vHeight;
out vec4 fragColor;
vec3 heightColor(float h){
  vec3 low = vec3(0.2,0.6,0.3);
  vec3 high = vec3(1.0);
  return mix(low, high, h);
}
void main(){ fragColor = vec4(heightColor(vHeight),1.0); }`;

function createProgram(gl, vs, fs) {
  const p = gl.createProgram();
  const sv = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(sv, vs); gl.compileShader(sv);
  const sf = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(sf, fs); gl.compileShader(sf);
  gl.attachShader(p, sv); gl.attachShader(p, sf);
  gl.linkProgram(p);
  return p;
}
const program = createProgram(gl, vsSrc, fsSrc);

// ---------- Matrices ----------
function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([
    f / aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,(2*far*near)*nf,0
  ]);
}
function multiply(a, b) {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++)
      o[j * 4 + i] =
        a[i] * b[j * 4] +
        a[i + 4] * b[j * 4 + 1] +
        a[i + 8] * b[j * 4 + 2] +
        a[i + 12] * b[j * 4 + 3];
  return o;
}
function lookAt(eye, target, up) {
  const zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  const zl = Math.hypot(zx, zy, zz);
  const z = [zx / zl, zy / zl, zz / zl];
  const xx = up[1]*z[2] - up[2]*z[1];
  const xy = up[2]*z[0] - up[0]*z[2];
  const xz = up[0]*z[1] - up[1]*z[0];
  const xl = Math.hypot(xx, xy, xz);
  const x = [xx / xl, xy / xl, xz / xl];
  const y = [
    z[1]*x[2] - z[2]*x[1],
    z[2]*x[0] - z[0]*x[2],
    z[0]*x[1] - z[1]*x[0]
  ];
  return new Float32Array([
    x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0,
    -(x[0]*eye[0]+x[1]*eye[1]+x[2]*eye[2]),
    -(y[0]*eye[0]+y[1]*eye[1]+y[2]*eye[2]),
    -(z[0]*eye[0]+z[1]*eye[1]+z[2]*eye[2]), 1
  ]);
}

// ---------- Build initial terrain ----------
let currentHeightmap = createProceduralHeightmap(RES);
let mesh = buildTerrainMesh(currentHeightmap, RES);
let posBuf = createBuffer(gl, gl.ARRAY_BUFFER, mesh.positions);
let hBuf = createBuffer(gl, gl.ARRAY_BUFFER, mesh.heights);
let iBuf = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, mesh.indices);

function rebuild(heightmap) {
  mesh = buildTerrainMesh(heightmap, RES);
  posBuf = createBuffer(gl, gl.ARRAY_BUFFER, mesh.positions);
  hBuf = createBuffer(gl, gl.ARRAY_BUFFER, mesh.heights);
  iBuf = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
}

// ---------- UI bindings ----------
document.getElementById("regen").onclick = () => {
  seed = Math.random() * 1000;
  rebuild(createProceduralHeightmap(RES));
};

document.getElementById("file").onchange = e => {
  const file = e.target.files[0];
  if (!file) return;
  const img = new Image();
  img.onload = () => rebuild(createHeightmapFromImage(img));
  img.src = URL.createObjectURL(file);
};

document.getElementById("clear").onclick = () => {
  seed = Math.random() * 1000;
  rebuild(createProceduralHeightmap(RES));
};

// ---------- Render ----------
function render() {
  gl.clearColor(0.08, 0.09, 0.11, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  const eye = [
    distance * Math.cos(pitch) * Math.sin(yaw),
    distance * Math.sin(pitch),
    distance * Math.cos(pitch) * Math.cos(yaw)
  ];

  const proj = perspective(Math.PI / 4, canvas.width / canvas.height, 0.1, 100);
  const view = lookAt(eye, [0,0,0], [0,1,0]);
  const mvp = multiply(proj, view);

  gl.useProgram(program);
  gl.uniformMatrix4fv(gl.getUniformLocation(program, "uMVP"), false, mvp);

  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, hBuf);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iBuf);
  gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_INT, 0);

  requestAnimationFrame(render);
}
render();
