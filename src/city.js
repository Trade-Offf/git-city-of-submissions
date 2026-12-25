// 城市场景：一个仓库一栋楼，一次提交一扇窗
import * as THREE from 'three'

const U = 1, FH = 1.05 // 窗距、层高
const PAINT = ['#dd8468', '#7d9fbe', '#e8bf80', '#8db3a4', '#d3a0ae', '#998bbb', '#e6dfd0', '#6a919c', '#cba277', '#aabf95', '#bd7a7c', '#a0afc0']
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const mix = (a, b, t) => a + (b - a) * t
const smooth = t => t * t * (3 - 2 * t)

// 一天的天光：[时刻, 天顶, 地平线, 日光, 日光强度, 环境强度, 窗灯强度]
const SKY = [
  [0, '#090d2b', '#262c63', '#8ea4ff', .75, .5, 1],
  [4.6, '#10173f', '#3f4180', '#8ea4ff', .75, .5, 1],
  [6.3, '#4d6fb0', '#f5bfa6', '#ffb38a', 2.2, 1.1, .55],
  [8.5, '#74b4d6', '#dcedec', '#fff0d8', 3.3, 1.7, .08],
  [15.5, '#6caed3', '#e6efe4', '#fff0d8', 3.3, 1.7, .08],
  [17.4, '#4565ab', '#ffb184', '#ffb07e', 2.9, 1.75, .85],
  [18.8, '#232c6b', '#d5707a', '#ff9a84', 1.6, 1.2, 1],
  [20.6, '#0e143d', '#3a3a78', '#8ea4ff', .85, .55, 1],
  [24, '#090d2b', '#262c63', '#8ea4ff', .75, .5, 1],
]
const cA = new THREE.Color(), cB = new THREE.Color()
export function sky(hour) {
  const h = ((hour % 24) + 24) % 24; let i = 0
  while (SKY[i + 1][0] < h) i++
  const a = SKY[i], b = SKY[i + 1], t = smooth((h - a[0]) / (b[0] - a[0]))
  const col = k => '#' + cA.set(a[k]).lerp(cB.set(b[k]), t).getHexString()
  return { h, top: col(1), low: col(2), sun: col(3), sunI: mix(a[4], b[4], t), hemi: mix(a[5], b[5], t), lamp: mix(a[6], b[6], t), dark: h < 7.4 || h > 16.4 }
}

function plan(repos) {
  const bs = repos.map((r, i) => {
    const n = r.log.length, per = Math.max(n > 150 ? 9 : n > 60 ? 7 : n > 30 ? 6 : n > 12 ? 5 : 4, Math.ceil(n / 34)), f = Math.ceil(per / 2), s = per - f
    return { r, i, n, per, f, s, w: f * U + .5, d: Math.max(s, 1) * U + .5, floors: Math.ceil(n / per), color: PAINT[i % PAINT.length] }
  })
  // 逐排摆放，高楼靠后，矮楼靠前，避免互相遮挡
  const gap = 2.1, area = bs.reduce((s, b) => s + (b.w + gap) * (b.d + gap), 0), limit = Math.max(Math.sqrt(area) * 1.35, bs[0].w + gap), rows = []
  for (const b of [...bs].sort((a, c) => c.floors - a.floors)) { let r = rows[rows.length - 1]; if (!r || r.w + b.w > limit) rows.push(r = { w: 0, d: 0, l: [] }); r.l.push(b); r.w += b.w + gap; r.d = Math.max(r.d, b.d) }
  const W = Math.max(...rows.map(r => r.w)) - gap, Dp = rows.reduce((s, r) => s + r.d + gap, 0) - gap; let z = -Dp / 2
  for (const r of rows) { const extra = r.l.length > 1 ? (W - (r.w - gap)) / (r.l.length - 1) : 0; let x = -W / 2; for (const b of r.l) { b.x = x + b.w / 2; b.z = z + r.d / 2; x += b.w + gap + Math.min(extra, 3) } z += r.d + gap }
  return { bs, W, D: Dp }
}

export function createCity(canvas, D) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 1, 600)
  const { bs, W, D: Dp } = plan(D.repos), year0 = Date.UTC(D.year, 0, 1), nd = (Date.UTC(D.year + 1, 0, 1) - year0) / 864e5
  const top = Math.max(...bs.map(b => b.floors)) * FH, geo = [], keep = x => (geo.push(x), x)
  const box = keep(new THREE.BoxGeometry(1, 1, 1)); box.translate(0, .5, 0)
  const tank = keep(new THREE.CylinderGeometry(.5, .5, 1, 14)), cone = keep(new THREE.ConeGeometry(.5, 1, 14)), ball = keep(new THREE.IcosahedronGeometry(.55, 1)); tank.translate(0, .5, 0); cone.translate(0, .5, 0); ball.translate(0, .35, 0)
  const std = (color, o) => keep(new THREE.MeshStandardMaterial({ color, roughness: .86, ...o }))
  const add = (g, m, x, y, z, sx, sy, sz, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o }

  // 底座：城区 + 前面的日历广场
  const cell = Math.max(.56, W / 53), calW = cell * 53, calD = cell * 7, PW = Math.max(W, calW) + 5, zCal = Dp / 2 + 3, PD = Dp + calD + 7.4, zc = (zCal + calD + 2 - Dp / 2 - 2.4) / 2
  const stone = std('#e9e2d3'), lawn = std('#9db98a'), road = std('#59616f'), pale = std('#f6f1e6')
  add(box, stone, 0, -1.7, zc, PW, 1.6, PD); add(box, std('#a98f78'), 0, -2.9, zc, PW - 1, 1.2, PD - 1)
  add(box, lawn, 0, -.1, 0, PW - 1.4, .12, Dp + 3.4, false)
  add(box, road, 0, -.1, zCal - 1, PW, .13, 1.2, false)
  const dash = new THREE.InstancedMesh(box, pale, Math.floor(PW / 1.6)); const m4 = new THREE.Matrix4()
  for (let i = 0; i < dash.count; i++) dash.setMatrixAt(i, m4.makeScale(.7, .02, .07).setPosition(-PW / 2 + .9 + i * 1.6, .035, zCal - 1))
  dash.receiveShadow = true; scene.add(dash)

  // 楼体、楼板、窗
  const N = bs.reduce((s, b) => s + b.n, 0), F = bs.reduce((s, b) => s + b.floors, 0)
  const ledge = new THREE.InstancedMesh(box, std('#ffffff'), F); ledge.castShadow = ledge.receiveShadow = true; scene.add(ledge)
  const wg = keep(new THREE.PlaneGeometry(.62, .68)), aT = new Float32Array(N), aH = new Float32Array(N), aK = new Float32Array(N), aB = new Float32Array(N), aR = new Float32Array(N)
  const un = { uYear: { value: 1 }, uHour: { value: 0 }, uOnly: { value: 0 }, uType: { value: 0 }, uLamp: { value: 1 }, uFocus: { value: -1 }, uDim: { value: 0 }, uDay: { value: new THREE.Color() } }
  const wm = keep(new THREE.ShaderMaterial({
    uniforms: un,
    vertexShader: `attribute float aT,aH,aK,aB,aR;varying float vH,vK,vB,vR;varying vec2 vUv;uniform float uYear;
      void main(){vH=aH;vK=aK;vB=aB;vR=aR;vUv=uv;float s=clamp((uYear-aT)*90.+1.,0.,1.);s=aT>uYear?0.:s;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position*s,1.);}`,
    fragmentShader: `varying float vH,vK,vB,vR;varying vec2 vUv;uniform float uHour,uOnly,uType,uLamp,uFocus,uDim;uniform vec3 uDay;
      void main(){
        float inH=mix(1.,1.-step(.5,abs(vH-uHour)),uOnly);
        vec3 warm=mix(vec3(1.,.72,.34),vec3(1.,.87,.58),vR);
        vec3 kind=vK>1.5?vec3(1.,.42,.33):vK>.5?vec3(.42,.93,.82):vec3(.13,.16,.29);
        vec3 lit=mix(warm,kind,uType);
        float glow=1.-.32*length((vUv-vec2(.5,.7))*vec2(1.,.9));
        float on=inH*max(uLamp,uOnly*.85)*(uFocus<0.?1.:abs(vB-uFocus)<.5?1.:1.-uDim);
        vec2 f=step(vec2(.09),vUv)*step(vUv,vec2(.91));float frame=f.x*f.y;float bar=1.-step(abs(vUv.x-.5),.03)*.35;
        vec3 day=uDay*(1.-.72*uOnly);vec3 glass=day*(.75+.4*vUv.y);
        vec3 c=mix(glass,lit*glow*1.08,on)*bar;c=mix(day*1.25,c,frame);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }))
  wg.setAttribute('aT', new THREE.InstancedBufferAttribute(aT, 1)); wg.setAttribute('aH', new THREE.InstancedBufferAttribute(aH, 1)); wg.setAttribute('aK', new THREE.InstancedBufferAttribute(aK, 1)); wg.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 1)); wg.setAttribute('aR', new THREE.InstancedBufferAttribute(aR, 1))
  const win = new THREE.InstancedMesh(wg, wm, N); win.frustumCulled = false; scene.add(win)
  const ry = new THREE.Matrix4().makeRotationY(Math.PI / 2); let wi = 0, li = 0
  const hour = D.late.t.slice(11, 13) * 1, lateDay = (Date.parse(D.late.t.slice(0, 10)) - year0) / 864e5
  let lateAt = null, lateSide = false
  for (const b of bs) {
    const tint = new THREE.Color(b.color)
    b.body = add(box, std(b.color), b.x, 0, b.z, b.w, 1, b.d); b.body.userData.b = b
    b.pad = add(box, pale, b.x, .02, b.z, b.w + .7, .1, b.d + .7, false)
    b.roof = [add(box, std(tint.clone().lerp(new THREE.Color('#fff'), .35)), b.x - b.w * .16, 0, b.z - b.d * .1, b.w * .42, .5, b.d * .42)]
    // 楼顶和立面各不相同，去掉颜色也分得出
    b.fins = []; const R4 = b.i % 4, F3 = b.i % 3, light = tint.clone().lerp(new THREE.Color('#fff'), .4), deep = tint.clone().multiplyScalar(.62)
    if (R4 === 0) { b.roof.push(add(box, pale, b.x + b.w * .22, 0, b.z - b.d * .2, .12, 3.2, .12)); b.roof.push(add(box, pale, b.x + b.w * .22, 0, b.z - b.d * .2, .7, 1.1, .12)) }
    if (R4 === 1) { b.roof.push(add(tank, std('#b98a63'), b.x + b.w * .2, 0, b.z + b.d * .12, 1.1, 1.5, 1.1)); b.roof.push(add(cone, std(deep), b.x + b.w * .2, 0, b.z + b.d * .12, 1.3, 2.1, 1.3)) }
    if (R4 === 2) for (const [u, w] of [[-.3, .3], [.05, .32], [.32, .2]]) b.roof.push(add(ball, std('#6d9a63', { flatShading: true }), b.x + b.w * u, 0, b.z + b.d * w, 1, 1, 1))
    if (R4 === 3) b.roof.push(add(box, std(light), b.x, 0, b.z, b.w * .72, 1.1, b.d * .72))
    if (F3 === 1) for (const [u, w] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) b.fins.push(add(box, std(light), b.x + u * b.w / 2, 0, b.z + w * b.d / 2, .28, 1, .28))
    if (F3 === 2) for (let c = 1; c < b.f; c++) b.fins.push(add(box, std(deep), b.x - b.w / 2 + .25 + c * U, 0, b.z + b.d / 2, .09, 1, .16))
    if (b.i < 3 && R4 === 3) b.roof.push(add(box, pale, b.x + b.w * .26, 0, b.z + b.d * .2, .5, .8, .5))
    b.t = b.r.log.map(c => (c[0] + c[1] / 24) / nd); b.l0 = li; li += b.floors
    ledge.setColorAt(b.l0, tint)
    for (let k = 0; k < b.floors; k++) ledge.setColorAt(b.l0 + k, tint.clone().lerp(new THREE.Color('#fff'), .28))
    const kinds = b.r.log.map(c => c[2]).sort((x, y) => [2, 0, 1][x] - [2, 0, 1][y])
    b.r.log.forEach(([d, h], j) => {
      const fl = Math.floor(j / b.per), c = j % b.per, y = fl * FH + .58
      if (c < b.f) m4.makeTranslation(b.x - b.w / 2 + .25 + (c + .5) * U, y, b.z + b.d / 2 + .012)
      else m4.copy(ry).setPosition(b.x + b.w / 2 + .012, y, b.z + b.d / 2 - .25 - (c - b.f + .5) * U)
      win.setMatrixAt(wi, m4); aT[wi] = b.t[j]; aH[wi] = h; aK[wi] = kinds[j]; aB[wi] = b.i; aR[wi] = (Math.sin(wi * 127.1) * 43758.5) % 1 * .5 + .5
      if (d === lateDay && h === hour && b.r.name === D.late.r) { lateAt = new THREE.Vector3().setFromMatrixPosition(m4); lateSide = c >= b.f }
      wi++
    })
  }
  // 日历广场：有提交的日子立起一根灯柱
  const off = (new Date(year0).getUTCDay() + 6) % 7, peak = Math.max(...Object.values(D.days))
  const tile = new THREE.InstancedMesh(box, std('#d9cfbb'), nd), days = Object.entries(D.days).map(([k, v]) => [(Date.parse(k) - year0) / 864e5, v]).sort((a, b) => a[0] - b[0])
  const postM = std('#ffffff', { emissive: '#ff9d3c', emissiveIntensity: 0, roughness: .5 }), post = new THREE.InstancedMesh(box, postM, days.length)
  const at = d => [-calW / 2 + (Math.floor((d + off) / 7) + .5) * cell, zCal + ((d + off) % 7 + .5) * cell]
  for (let d = 0; d < nd; d++) { const [x, z] = at(d); tile.setMatrixAt(d, m4.makeScale(cell * .84, .1, cell * .84).setPosition(x, -.06, z)) }
  days.forEach(([, v], i) => post.setColorAt(i, new THREE.Color(v === peak ? '#ff5a3a' : '#ffd38c')))
  tile.receiveShadow = post.castShadow = post.receiveShadow = true; post.frustumCulled = false; scene.add(tile, post)

  // 树
  let s = 11; const R = () => (s = s * 16807 % 2147483647) / 2147483647, spots = []
  for (let t = 0; t < 900 && spots.length < 70; t++) { const x = (R() - .5) * (PW - 2.6), z = (R() - .5) * (Dp + 2.8); if (bs.every(b => Math.abs(x - b.x) > b.w / 2 + .75 || Math.abs(z - b.z) > b.d / 2 + .75) && spots.every(p => Math.hypot(p[0] - x, p[1] - z) > .95)) spots.push([x, z, .7 + R() * .7]) }
  const crown = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(.52, 1)), std('#ffffff', { flatShading: true }), spots.length), trunk = new THREE.InstancedMesh(box, std('#7a5a45'), spots.length)
  spots.forEach(([x, z, k], i) => { crown.setMatrixAt(i, m4.makeScale(k, k * 1.25, k).setPosition(x, .55 + k * .5, z)); crown.setColorAt(i, new THREE.Color(['#5f9072', '#7fa569', '#4c7d6e', '#d99a56'][Math.floor(R() * 4)])); trunk.setMatrixAt(i, m4.makeScale(.12, .6, .12).setPosition(x, 0, z)) })
  crown.castShadow = trunk.castShadow = crown.receiveShadow = true; scene.add(crown, trunk)

  // 塔吊：盖楼时站在最高的一栋旁边
  const crane = new THREE.Group(), steel = std('#f2b035'), main = bs[0]
  const part = (x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(box, steel); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; crane.add(o); return o }
  const mast = part(0, 0, 0, .34, 1, .34), arm = new THREE.Group(); crane.add(arm)
  for (const [x, y, sx, sy] of [[2.6, 0, 9, .26], [0, 0, .5, 1.5], [-1.9, -.5, 1, .8], [5.6, -2.4, .05, 2.4], [5.6, -2.8, .7, .4]]) { const o = new THREE.Mesh(box, steel); o.position.set(x, y, 0); o.scale.set(sx, sy, .26); o.castShadow = true; arm.add(o) }
  crane.position.set(main.x - main.w / 2 - .8, 0, main.z - main.d / 2 + .2); scene.add(crane)

  const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#fff', '#8d8794', 1), R0 = Math.max(PW, PD, top) * .8
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05
  Object.assign(sun.shadow.camera, { left: -R0, right: R0, top: R0, bottom: -R0, near: 1, far: R0 * 6 }); scene.add(sun, hemi)
  const lamp = new THREE.PointLight('#ffb35c', 0, 9, 1.6); scene.add(lamp)
  const halo = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,196,110,.9)'); r.addColorStop(.25, 'rgba(255,170,80,.28)'); r.addColorStop(1, 'rgba(255,160,70,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return keep(new THREE.CanvasTexture(c)) })(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))); halo.scale.setScalar(3.4); scene.add(halo)
  if (lateAt) { const side = lateSide; lamp.position.copy(lateAt).add(new THREE.Vector3(side ? .8 : 0, 0, side ? 0 : .8)); halo.position.copy(lateAt).add(new THREE.Vector3(side ? .3 : 0, 0, side ? 0 : .3)) }

  // 找一个没有楼挡住这扇窗的机位
  let lateView = { a: .7, e: .2 }
  if (lateAt) {
    const own = D.late.r, clear = (a, e) => { const dx = Math.sin(a) * Math.cos(e), dy = Math.sin(e), dz = Math.cos(a) * Math.cos(e)
      for (let t = .6; t < 40; t += .3) { const x = lateAt.x + dx * t, y = lateAt.y + dy * t, z = lateAt.z + dz * t; if (bs.some(b => b.r.name !== own && y < b.floors * FH + 1.6 && Math.abs(x - b.x) < b.w / 2 + .9 && Math.abs(z - b.z) < b.d / 2 + .9)) return false } return true }
    const A = lateSide ? [1.02, .85, 1.2, .7, 1.35] : [.42, .25, .6, .05, .75, -.2, -.4]
    lateView = [.2, .3, .42, .55, .7].flatMap(e => A.map(a => ({ a, e }))).find(c => clear(c.a, c.e)) || { a: A[0], e: .7 }
  }

  const span = Math.max(PW * .92, top * 1.25), hub = new THREE.Vector3(0, top * .36, zc * .35)
  const spots3 = {
    city: hub, tower: new THREE.Vector3(main.x, main.floors * FH * .54, main.z), late: lateAt || new THREE.Vector3(main.x, top / 2, main.z), plaza: new THREE.Vector3(0, 1.6, zCal + calD * .4),
  }
  const target = new THREE.Vector3(), v = new THREE.Vector3(), ray = new THREE.Raycaster()
  let vw = 1, vh = 1, last = -1
  const grow = p => {
    if (p === last) return; last = p; let k = 0
    for (const b of bs) {
      let c = 0; while (c < b.n && b.t[c] <= p) c++
      const f = c / b.per, h = c >= b.n ? b.floors : Math.floor(f) + (f % 1 ? smooth(clamp((f % 1) * b.per * .7)) : 0), H = h * FH + (h ? .12 : 0)
      b.cnt = c; b.h = H; b.body.visible = h > 0; b.body.scale.y = Math.max(H, .001)
      for (const r of b.roof) { r.visible = h > 0; r.position.y = H }
      for (const r of b.fins) { r.visible = h > 0; r.scale.y = Math.max(H, .001) }
      for (let j = 0; j < b.floors; j++) ledge.setMatrixAt(b.l0 + j, m4.makeScale(j < h ? b.w + .14 : 0, .09, j < h ? b.d + .14 : 0).setPosition(b.x, Math.min(j * FH + FH, H), b.z))
      k += c
    }
    ledge.instanceMatrix.needsUpdate = true
    mast.scale.y = main.h + 2.6; arm.position.y = main.h + 2.6; arm.rotation.y = p * 14 - .5
    crane.visible = p > .002 && p < .985
  }
  let lastP = -1
  const raise = p => { // 灯柱从年初到年末依次升起
    if (p === lastP) return; lastP = p; post.visible = p > .001
    days.forEach(([d, n], i) => { const q = smooth(clamp((p * 1.25 - d / nd) / .25)), [x, z] = at(d), w = q ? cell * .34 : 0; post.setMatrixAt(i, m4.makeScale(w, (.25 + Math.sqrt(n / peak) * 3) * q, w).setPosition(x, .03, z)) }); post.instanceMatrix.needsUpdate = true
  }
  return {
    buildings: bs, total: N, hasLate: !!lateAt, lateView,
    size(w, h, dpr) { vw = w; vh = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false) },
    // 镜头状态：a 方位角 e 俯角 z 距离倍数 s 目标 ox/oy 画面偏移 hour 天光 year 盖到哪天 lit 只亮某小时 kind 按类型上色 one 特写灯
    render(o) {
      grow(o.year); raise(o.posts); const k = sky(o.hour)
      sun.color.set(k.sun); const soft = 1 - .62 * o.only * (1 - o.one * .6); sun.intensity = k.sunI * soft; hemi.intensity = k.hemi * soft; hemi.color.set(k.top).lerp(cB.set('#ffffff'), .45)
      const q = Math.PI * (k.h - 6) / 12, day = k.h > 5.2 && k.h < 19.6
      if (day) sun.position.set(Math.cos(q) * R0 * 1.4, Math.max(.32, Math.sin(q)) * R0 * 1.5, R0 * .95); else sun.position.set(-R0 * .7, R0 * 1.5, R0)
      un.uYear.value = o.year; un.uHour.value = Math.floor(k.h); un.uOnly.value = o.only; un.uType.value = o.kind; un.uLamp.value = k.lamp; un.uFocus.value = o.dim > 0 ? main.i : -1; un.uDim.value = o.dim
      un.uDay.value.set('#26345c').lerp(cB.set('#a9d0e2'), k.dark ? clamp((k.hemi - .5) / 2) : .85)
      postM.emissiveIntensity = .35 + k.lamp * .45; lamp.intensity = o.one * 5; halo.material.opacity = o.one * .6
      const asp = vw / vh, need = asp < 1 ? Math.min(1.9, 1.12 / asp) : Math.max(1, 1.45 / asp), T13 = 2 * Math.tan(13 * Math.PI / 180), dist = mix(span / T13 * 1.12 * mix(1, need, o.wide ?? 1) * o.z, calW * (asp < 1 ? 1.2 : 1.42) / T13 / asp, o.plaza)
      target.copy(spots3.city).lerp(spots3.tower, o.tower).lerp(spots3.late, o.late).lerp(spots3.plaza, o.plaza)
      cam.position.set(target.x + Math.sin(o.a) * Math.cos(o.e) * dist, target.y + Math.sin(o.e) * dist, target.z + Math.cos(o.a) * Math.cos(o.e) * dist)
      cam.aspect = asp; cam.lookAt(target); cam.setViewOffset(vw, vh, -o.ox * vw, -o.oy * vh, vw, vh)
      renderer.render(scene, cam); return k
    },
    project(b) { v.set(b.x, b.h + 1, b.z).project(cam); return [(v.x + 1) / 2 * vw, (1 - v.y) / 2 * vh] },
    dayXY(d, n = 0) { const [x, z] = at(d); v.set(x, n ? .4 + Math.sqrt(n / peak) * 3 : 0, n ? z : zCal + calD + .5).project(cam); return [(v.x + 1) / 2 * vw, (1 - v.y) / 2 * vh] },
    lateXY() { v.copy(spots3.late).project(cam); return [(v.x + 1) / 2 * vw, (1 - v.y) / 2 * vh] },
    pick(x, y) { ray.setFromCamera({ x: x / vw * 2 - 1, y: 1 - y / vh * 2 }, cam); return ray.intersectObjects(bs.map(b => b.body))[0]?.object.userData.b },
    dispose() { geo.forEach(g => g.dispose()); renderer.dispose() },
  }
}
