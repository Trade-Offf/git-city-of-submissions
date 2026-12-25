import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { createCity, sky } from './city.js'
gsap.registerPlugin(ScrollTrigger)

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const still = matchMedia('(prefers-reduced-motion:reduce)').matches
const fmt = n => Number(n).toLocaleString('en-US'), pad = n => String(n).padStart(2, '0')
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t)
const cn = d => `${+d.slice(5, 7)} 月 ${+d.slice(8, 10)} 日`, dayOf = (y, d) => new Date(Date.UTC(y, 0, 1 + d)).toISOString().slice(0, 10)

function sample() {
  let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647, year = new Date().getFullYear()
  const H = [10, 10, 11, 11, 14, 15, 15, 16, 16, 16, 17, 17, 18, 19, 20, 21, 22]
  const repos = [['web-app', 0, 350, 190], ['admin', 60, 280, 92], ['mobile', 170, 330, 70], ['design-kit', 110, 355, 44], ['docs', 30, 200, 20], ['infra', 230, 350, 14], ['playground', 300, 340, 6]].map(([name, a, b, n]) => {
    const log = []; while (log.length < n) { const d = a + Math.floor(R() * (b - a)), w = new Date(Date.UTC(year, 0, 1 + d)).getUTCDay(); if ((w === 0 || w === 6) && R() < .9) continue; log.push([d, H[Math.floor(R() * H.length)], R() < .42 ? 1 : R() < .7 ? 2 : 0]) }
    return { name, commits: n, lines: n * 210, log: log.sort((x, y) => x[0] - y[0] || x[1] - y[1]) }
  })
  repos[0].log[repos[0].log.findIndex(c => c[0] > 250)][1] = 2
  const all = repos.flatMap(r => r.log), late = repos[0].log.find(c => c[1] === 2), days = {}, hours = Array(24).fill(0)
  for (const [d, h] of all) { const k = dayOf(year, d); days[k] = (days[k] || 0) + 1; hours[h]++ }
  const n = k => all.filter(c => c[2] === k).length
  return { v: 2, year, name: 'Demo', until: `${year}-12-26`, commits: all.length, lines: all.length * 210, repos, days, hours, types: { feat: n(1), fix: n(2), other: n(0) }, repeats: [['fix: bug', 9]], late: { t: `${dayOf(year, late[0])} 02:14`, s: 'fix: 这次真的好了', r: 'web-app' } }
}
function check(d) {
  const num = Number.isFinite
  if (!d || d.v !== 2 || !Number.isInteger(d.year) || !num(d.commits) || !num(d.lines) || !Array.isArray(d.repos) || !d.repos.length || !d.repos.every(r => typeof r.name === 'string' && Array.isArray(r.log) && r.log.length && r.log.every(c => c.length === 3 && c.every(num))) || !Array.isArray(d.hours) || d.hours.length !== 24 || !d.hours.every(num) || !d.days || !Object.values(d.days).every(num) || typeof d.late?.t !== 'string' || !d.types) throw new Error('这个文件不是年度数据，请选择脚本生成的 git-annual-年份.json')
  return d
}
function derive(d) {
  const keys = Object.keys(d.days).sort(); let streak = 0, cur = 0, prev = 0
  for (const k of keys) { const t = Date.parse(k) / 864e5; cur = t - prev === 1 ? cur + 1 : 1; streak = Math.max(streak, cur); prev = t }
  const sum = a => a.reduce((x, y) => x + y, 0), pct = x => Math.round(x * 100) + '%'
  const peak = keys.reduce((a, b) => d.days[b] > d.days[a] ? b : a), hour = d.hours.indexOf(Math.max(...d.hours))
  const wk = sum(keys.filter(k => [0, 6].includes(new Date(k).getUTCDay())).map(k => d.days[k])) / d.commits, night = (sum(d.hours.slice(22)) + sum(d.hours.slice(0, 6))) / d.commits
  const feat = d.types.feat || 0, fix = d.types.fix || 0
  const [title, why] = night > .2 ? ['守夜人', `${pct(night)} 的提交发生在晚上 10 点以后`] : wk > .15 ? ['周末工头', `${pct(wk)} 的提交落在周末`]
    : d.repos.length >= 8 ? ['总包工头', `一年盖了 ${d.repos.length} 栋楼`] : fix > feat * 1.3 ? ['修缮队长', `修补 ${fix} 次，新建 ${feat} 次`]
    : feat > fix * 1.3 ? ['拓荒者', `新建 ${feat} 次，修补 ${fix} 次`] : ['准点工程师', `最常在 ${hour} 点动工`]
  return { keys, streak, peak, hour, feat, fix, title, why }
}

let D, X, isDemo, city, host = '', ctx, clockHour = null, dirty = true
const hidden = () => $('#hide').checked, label = b => hidden() ? `${b.i + 1} 号楼` : b.r.name

function render() {
  ctx?.revert(); document.title = `${D.name} 的 ${D.year}，盖成一座城`; $('#demo').hidden = !isDemo
  const top = D.repos[0], L = D.late.t, night = +L.slice(11, 13) < 6
  $('#app').innerHTML = `
<section id="c0"><h1 style="position:absolute;opacity:0;pointer-events:none">${D.commits} 次提交，盖成一座城</h1><div class="pane"><p>${esc(D.name)} 的 ${D.year}：<br>${fmt(D.commits)} 次提交，${D.repos.length} 个仓库。<br>一个仓库是一栋楼，<br>一次提交是一扇窗。</p><button class="btn" data-go="make">做一座我的</button></div></section>
<section id="c1"><div class="pane"><div class="mon" id="mon">1月</div><div class="stat low"><span><b id="cnt">0</b>扇窗亮起</span><span><b id="bld">0</b>栋楼开工</span></div><p id="news" style="min-height:3.5em"></p></div></section>
<section id="c2"><div class="pane"><h2>最高的<br>一栋</h2><p class="say" id="tall"></p><div class="stat"><span><b>${fmt(top.log.length)}</b>次提交</span><span><b>${fmt(top.lines)}</b>行新增代码</span></div></div></section>
<section id="c3"><div class="pane"><h2 id="nh"></h2><p class="say" id="np"></p><label class="clock"><b id="ch"></b><input type="range" min="0" max="23" step="1" id="clock" aria-label="拖动时钟，查看每小时的提交"><span id="cc"></span></label></div></section>
<section id="c4"><div class="pane"><h2>${X.fix > X.feat ? '修的窗<br>比新的多' : X.feat > X.fix ? '新的窗<br>比修的多' : '修一扇<br>新一扇'}</h2><p>每栋楼从下往上：修补、新建、其他。</p><div class="stat key"><span><b>${X.fix}</b><i style="background:#ff6b54"></i>修补</span><span><b>${X.feat}</b><i style="background:#6bedd1"></i>新建</span></div></div></section>
<section id="c5"><div id="marks" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i>${i + 1}<u>月</u></i>`).join('')}<b>${cn(X.peak)}，${D.days[X.peak]} 次</b></div><div class="pane"><div><h2>广场上 ${X.keys.length} 根灯柱</h2><p>有提交的日子立一根，越高提交越多。</p></div><div class="stat"><span><b>${X.streak} 天</b>最长连续开工</span><span><b>${D.days[X.peak]} 次</b>${cn(X.peak)}，全年最忙</span></div></div></section>
<section id="c6"><div class="pane"><div><h2>年终<br>验收</h2><p>${X.why}，称号“${X.title}”。</p><button class="btn" id="save" style="margin-top:28px">保存海报</button></div><canvas id="poster" width="1080" height="1440" role="img" aria-label="年度海报：${X.title}"></canvas></div></section>
<section id="make"><div class="mk"><div><h2>盖一座<br>你的</h2><ol><li>复制提示词，发给 Cursor、Claude Code 或 Codex。</li><li>它在你电脑上统计已克隆仓库里的提交，生成你的城市。</li></ol><form class="form"><label>Git 域名<input name="host" value="${esc(host)}" placeholder="留空统计全部" spellcheck="false"></label><label>年份<input name="year" value="${D.year}" inputmode="numeric"></label></form><button class="btn" id="copy">复制提示词</button><p class="note">只读取本地 Git 记录，不改仓库，也不上传。</p></div>
<div><pre class="code" id="prompt" tabindex="0"></pre><label class="drop" id="drop"><input type="file" accept=".json,application/json">页面没有自动生成？把 git-annual-年份.json 拖到这里，或点击选择</label><p class="err" id="err" role="alert"></p></div></div></section>`
  $('#title').textContent = '盖成一座城'
  const lateN = D.hours[+L.slice(11, 13)]
  const lateHtml = `${cn(L)}${hidden() ? '' : '，' + esc(D.late.r)}<br>${hidden() ? '提交内容已隐藏' : '「' + esc(D.late.s) + '」'}`

  /* 镜头：每章给出目标状态，滚动只负责在它们之间推进，倒着滚也成立 */
  const base = { a: .72, e: .2, z: 1, ox: 0, oy: .13, hour: 17.75, year: 1, kind: 0, dim: 0, one: 0, only: 0, tower: 0, late: 0, plaza: 0, posts: 0 }
  const lh = +L.slice(11, 13) + +L.slice(14, 16) / 60, end = lh < X.hour ? lh + 24 : lh
  const shot = [
    p => ({ ...base, a: .72 + p * .1, e: .2 + p * .04 }),
    p => ({ ...base, year: p, a: .42 + p * .62, e: .4, z: 1.03, ox: .13, oy: .07, hour: 8.6 + p * 8.4 }),
    p => ({ ...base, a: 1.0 - p * .25, e: .03 + p * .2, z: .66 + p * .16, tower: 1, ox: .17, oy: .04, hour: 19.1, dim: .93 }),
    p => { const q = ease(clamp((p - .12) / .5)), c = ease(clamp((p - .6) / .25)); return { ...base, only: 1, a: mix(.8, city?.lateView.a ?? .7, c), e: mix(.26, city?.lateView.e ?? .2, c), z: mix(.98, .3, c), ox: .17, oy: .05, hour: mix(X.hour + .2, end, q), late: city?.hasLate ? c : 0, one: city?.hasLate ? c : 0 } },
    p => ({ ...base, kind: 1, a: .12 + p * .3, e: .07 + p * .05, z: .84, ox: .13, oy: .1, hour: 27 }),
    p => ({ ...base, plaza: 1, posts: clamp(p * 1.7), a: -.16 + p * .16, e: .52, z: .64, ox: 0, oy: .04, hour: 42.7 + p * .3 }),
    p => ({ ...base, a: .72, e: .2, z: 1.1, oy: 1.15, hour: 41.75 }),
    p => ({ ...base, a: .5 + p * .2, e: .1, z: 1.25, oy: phone() ? .62 : .5, hour: 46.5 }),
  ]
  const secs = $$('#app>section') , P = secs.map((_, i) => ({ in: i ? 0 : 1, p: 0 })), cur = shot[0](0)
  const phone = () => innerWidth <= 820
  const goal = () => { let s = null; shot.forEach((f, i) => { const t = f(P[i].p); if (!s) s = t; else { const e = ease(P[i].in); if (e) for (const k in t) s[k] = mix(s[k], t[k], e) } }); if (phone()) { s.ox = 0; if (P[5].in < .01) s.oy = .19 } if (clockHour != null && P[3].in > .9 && P[4].in < .1) Object.assign(s, { hour: clockHour + .2, late: 0, one: 0, z: .98, e: .26 }); return s }
  ctx = gsap.context(() => {
    secs.forEach((el, i) => {
      if (i) ScrollTrigger.create({ trigger: el, start: 'top bottom', end: 'top top', onUpdate: t => { P[i].in = t.progress; dirty = true }, onRefresh: t => { P[i].in = t.progress; dirty = true } })
      ScrollTrigger.create({ trigger: el, start: 'top top', end: 'bottom bottom', onUpdate: t => { P[i].p = t.progress; dirty = true; if (i === 3) clockHour = null }, onRefresh: t => { P[i].p = t.progress; dirty = true } })
      if (!still && i) gsap.from($$('.pane>*', el).filter(n => n.id !== 'poster'), { y: 60, opacity: 0, duration: .7, stagger: .07, ease: 'back.out(1.4)', scrollTrigger: { trigger: el, start: 'top 45%', once: true } })
    })
    if (!still) { gsap.from('#title', { yPercent: 40, opacity: 0, duration: 1.1, ease: 'power3.out' }); gsap.from('#poster', { rotate: 9, y: 160, duration: 1, ease: 'back.out(1.5)', scrollTrigger: { trigger: '#c6', start: 'top 40%', once: true } }) }
    let intro = still ? 1 : 0, shown = ''
    if (!still) gsap.to({ v: 0 }, { v: 1, duration: 2.2, ease: 'power2.out', onUpdate() { intro = this.targets()[0].v; dirty = true } })
    const frame = (_, dt) => {
      if (!dirty) return
      const g = goal(), k = still ? 1 : 1 - Math.exp(-dt / 130); let move = 0
      for (const n in g) { const d = g[n] - cur[n]; cur[n] += d * k; move = Math.max(move, Math.abs(d)) }
      if (move < .0006) { Object.assign(cur, g); if (intro >= 1) dirty = false }
      const o = { ...cur }; if (intro < 1 && P[0].in && !P[1].in) o.year = intro
      const s = sky(o.hour); city?.render(o)
      const root = document.documentElement.style; root.setProperty('--top', s.top); root.setProperty('--low', s.low); root.setProperty('--fg', P[1].in > .3 && P[2].in < .5 || P[1].in > .3 && !s.dark ? '#16224a' : '#fff')
      $('header').style.color = $('#make').getBoundingClientRect().top < 50 ? '#16224a' : ''; $('header').style.visibility = $('#make').getBoundingClientRect().top < 50 ? 'hidden' : ''
      $('#title').style.opacity = clamp(1 - P[0].p * .4 - P[1].in * 2.2); $('#title').style.transform = `translateY(${-P[1].in * 24 - P[0].p * 5}vh)`; $('#title').style.visibility = P[1].in > .5 ? 'hidden' : ''
      // 广场上的月份和最忙的一天
      const mk = clamp((P[5].in - .75) * 4) * clamp(1 - P[6].in * 4); $('#marks').style.opacity = mk
      if (mk && city) $$('#marks>*').forEach((el, i) => { const [x, y] = i < 12 ? city.dayXY((Date.UTC(D.year, i, 15) - Date.UTC(D.year, 0, 1)) / 864e5) : city.dayXY((Date.parse(X.peak) - Date.UTC(D.year, 0, 1)) / 864e5, D.days[X.peak]); el.style.transform = `translate(${x}px,${y}px) translate(-50%,${i < 12 ? '0' : '-130%'})`; if (i > 11) el.style.opacity = clamp(o.posts * 4 - 3) })
      // 盖楼
      if (P[1].in > 0 && P[2].in < 1) { const d = Math.min(364, Math.floor(o.year * 365)), date = dayOf(D.year, d), on = D.repos.filter(r => r.log[0][0] <= d), n = D.repos.reduce((t, r) => t + r.log.filter(c => c[0] <= d).length, 0), m = +date.slice(5, 7), fresh = D.repos.map((r, i) => [r, i]).filter(([r]) => +dayOf(D.year, r.log[0][0]).slice(5, 7) === m && r.log[0][0] <= d)
        $('#mon').textContent = m + '月'; $('#cnt').textContent = fmt(o.year > .995 ? D.commits : n); $('#bld').textContent = on.length; $('#news').textContent = fresh.length ? '本月开工：' + fresh.slice(0, 3).map(([r, i]) => label({ r, i })).join('、') + (fresh.length > 3 ? ` 等 ${fresh.length} 栋` : '') : '' }
      // 夜晚
      const h = Math.floor(((o.hour % 24) + 24) % 24), alone = clockHour == null && P[3].p > .6, key = h + '|' + alone
      if (P[3].in > .4 && P[4].in < 1 && key !== shown) { shown = key; const n = D.hours[h]
        $('#nh').innerHTML = alone ? `${esc(L.slice(11, 16))}<br>${lateN === 1 ? '全城只剩<br>这一扇窗' : '最晚<br>的一扇窗'}` : h === X.hour ? `${h} 点<br>提交最多` : `${h} 点`
        $('#np').innerHTML = alone ? lateHtml : n ? `这一年，有 ${n} 次提交发生在这个钟头。` : '这个钟头，全城都睡了。'
        $('#ch').textContent = alone ? L.slice(11, 16) : pad(h) + ':00'; $('#cc').textContent = n + ' 扇窗'; if (document.activeElement !== $('#clock') || clockHour == null) $('#clock').value = h }
    }
    gsap.ticker.add(frame); return () => gsap.ticker.remove(frame)
  })
  $('#tall').textContent = hidden() ? '1 号楼' : top.name
  wire(); size(); drawPoster(base); ScrollTrigger.refresh(); dirty = true
}
function size() { city?.size(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)); dirty = true }

function drawPoster(base) {
  const c = $('#poster'), g = c.getContext('2d'), Q = 'QK,"PingFang SC",sans-serif', F = '"PingFang SC","Microsoft YaHei",sans-serif', s = sky(17.75)
  const t = (x, a, b, f, al = 'left', w) => { g.font = f; g.textAlign = al; g.fillText(x, a, b, w) }
  const bg = g.createLinearGradient(0, 0, 0, 1440); bg.addColorStop(0, s.top); bg.addColorStop(.9, s.low); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1440)
  g.fillStyle = '#fff'; t(X.title, 540, 350, `400 ${X.title.length > 4 ? 200 : 250}px ${Q}`, 'center', 980)
  if (city) { city.size(1080, 1150, 1); city.render({ ...base, z: .9, oy: .06, wide: .55 }); g.drawImage($('#city'), 0, 215, 1080, 1150); size() }
  g.fillStyle = '#fff'; t(`${D.name} 的 ${D.year}`, 64, 96, `500 32px ${F}`, 'left', 600); t('提交之城', 1016, 98, `400 42px ${Q}`, 'right')
  const sh = g.createLinearGradient(0, 1150, 0, 1440); sh.addColorStop(0, '#16224a00'); sh.addColorStop(.6, '#16224acc'); g.fillStyle = sh; g.fillRect(0, 1150, 1080, 290)
  g.fillStyle = '#fff'; [[fmt(D.commits), '次提交'], [D.repos.length, '个仓库'], [X.keys.length, '天有提交']].forEach(([a, b], i) => { const x = [64, 440, 780][i]; t(String(a), x, 1340, `400 96px ${Q}`); t(b, x, 1388, `26px ${F}`) })
}

function promptText() {
  const y = /^\d{4}$/.test($('[name=year]').value) ? $('[name=year]').value : D.year, h = $('[name=host]').value.trim().replace(/^https?:\/\//, '').replace(/[^\w.:-].*$/, '')
  const src = location.protocol === 'file:' ? decodeURIComponent(location.pathname).replace(/^\/([A-Za-z]:)/, '$1') : location.href.split('#')[0]
  return `# 用我 ${y} 年的 Git 提交盖一座城

1. 把下面的脚本原样保存为系统临时目录里的 git-annual.mjs，用 Node 18 或以上版本运行：
   node git-annual.mjs --year ${y}${h ? ' --host ' + h : ''} --page '${src.replace(/'/g, `'\\''`)}'
2. 脚本只读取本机已克隆仓库的 Git 记录。不要修改仓库，不要上传数据，也不要改动统计结果。
3. 默认按全局 Git 邮箱统计。如果提示找不到邮箱或提交，先问我用过哪些邮箱，再加上 --email a@x.com,b@x.com 重新运行。仓库不在用户目录下时，用 --root 指定目录。
4. 成功后打开生成的 git-annual-${y}.html。如果只生成了 JSON，告诉我文件位置，我会把它拖进网页。
5. 最后告诉我统计了几个仓库、多少次提交。失败时说明原因，不要编造数据。

\`\`\`js
${$('#collector').textContent.trim()}
\`\`\``
}
function wire() {
  $$('[data-go]').forEach(b => b.onclick = () => $('#' + b.dataset.go).scrollIntoView({ behavior: still ? 'auto' : 'smooth' }))
  $('#clock').oninput = e => { clockHour = +e.target.value; dirty = true }
  $('#save').onclick = () => $('#poster').toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${D.year}-提交之城.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) })
  const upd = () => { host = $('[name=host]').value; $('#prompt').textContent = promptText() }
  $('.form').oninput = upd; $('.form').onsubmit = e => e.preventDefault(); upd()
  $('#copy').onclick = async e => {
    // 先在点击手势内同步复制，file:// 下也可用；不行再用剪贴板接口
    const s = promptText(), a = document.createElement('textarea'); a.value = s; a.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(a); a.select()
    let ok = document.execCommand('copy'); a.remove(); e.target.focus({ preventScroll: true })
    if (!ok) try { await navigator.clipboard.writeText(s); ok = true } catch {}
    e.target.textContent = ok ? '已复制，去粘贴给 AI' : '复制失败，请手动选择上方文字'; setTimeout(() => { if (e.target.isConnected) e.target.textContent = '复制提示词' }, 2400)
  }
  const load = async f => { if (!f) return; try { let j; try { j = JSON.parse(await f.text()) } catch { j = null } D = check(j); isDemo = false; start(); scrollTo(0, 0) } catch (e) { $('#err').textContent = e.message } }
  const dz = $('#drop'); $('input', dz).onchange = e => load(e.target.files[0])
  dz.ondragover = e => { e.preventDefault(); dz.classList.add('over') }; dz.ondragleave = () => dz.classList.remove('over')
  dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); load(e.dataTransfer.files[0]) }
}
function start() {
  D.repos.sort((a, b) => b.log.length - a.log.length); X = derive(D)
  if (city) { city.dispose(); const c = $('#city'); c.replaceWith(Object.assign(c.cloneNode(), {})); city = null }
  try { city = createCity($('#city'), D) } catch (e) { console.warn('当前浏览器不支持 3D，只显示文字', e); document.documentElement.classList.add('nogl') }
  size(); render()
}
$('#hide').onchange = () => { const y = scrollY; render(); scrollTo(0, y) }
addEventListener('resize', size)
addEventListener('pointermove', e => {
  const tip = $('#tip'), b = city && e.pointerType === 'mouse' && !e.target.closest('button,input,label,#make,#poster') ? city.pick(e.clientX, e.clientY) : null
  tip.style.opacity = b ? 1 : 0; if (b) { tip.textContent = `${label(b)}，${b.cnt} 次提交`; tip.style.transform = `translate(${Math.min(e.clientX + 14, innerWidth - 220)}px,${e.clientY + 16}px)` }
}, { passive: true })
try { D = check(JSON.parse($('#data').textContent)); isDemo = false } catch { D = sample(); isDemo = true }
document.fonts.load('40px QK', '城A').finally(start)
