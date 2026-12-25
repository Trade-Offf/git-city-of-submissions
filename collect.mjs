// 提交之城采集脚本（Node 18+，零依赖，只读仓库，不联网上传）
import { spawn, execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { createHash } from 'node:crypto'

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] }
const year = arg('year', String(new Date().getFullYear()))
const host = arg('host', '') // 留空统计所有带 origin 的仓库
const root = resolve(arg('root', homedir()))
const out = resolve(arg('out', join(homedir(), `git-annual-${year}`)))
const page = arg('page')
const git = (cwd, ...a) => { try { return execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return '' } }
const emails = (arg('email') || git(root, 'config', '--global', 'user.email')).split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
if (!emails.length) { console.error('没有找到 Git 邮箱，请加上 --email 你的邮箱'); process.exit(1) }

const SKIP_DIR = /^(node_modules|Library|Applications|Pictures|Movies|Music|tmp|dist|\..*)$/
const repos = []
const walk = (dir, depth) => {
  let list; try { list = readdirSync(dir, { withFileTypes: true }) } catch { return }
  if (list.some(e => e.name === '.git' && e.isDirectory())) {
    const url = git(dir, 'remote', 'get-url', 'origin')
    if (url && url.includes(host)) repos.push({ dir, name: url.replace(/\/$/, '').replace(/\.git$/, '').split(/[/:]/).pop() })
    return
  }
  if (depth) for (const e of list) if (e.isDirectory() && !SKIP_DIR.test(e.name)) walk(join(dir, e.name), depth - 1)
}
walk(root, 5)

// 发布构建、合并和自动提交不算；锁文件、生成物、文案包不计行数
const SKIP_MSG = /^(Notes (added|removed) by|Release \d{4}|Merge |Revert "Merge |Initial commit$)/i
const SKIP_FILE = /(lock\.(ya?ml|json)$|\.lock$|(^|\/)(dist|public|locales?|i18n|lang|generated|fixtures|\.[a-z]+)\/|\.min\.|generated|\.(svg|map|snap)$)/i
const seen = new Set(), lines = new Set(), commits = [], repoLines = {}
for (const { dir, name } of repos) {
  // 只看已推送到 origin 的提交；release / prod 分支是压缩后的重复提交，排除
  const p = spawn('git', ['-C', dir, 'log', '--exclude=origin/release*', '--exclude=origin/prod/*', '--remotes=origin', '--no-merges', '-i', '--fixed-strings', ...emails.map(e => `--author=<${e}>`), `--since=${+year - 1}-12-30`, '--date=format:%Y-%m-%d %H:%M:%S', '--format=%x01%ad%x02%s', '-p', '--unified=0', '--no-color', '--no-ext-diff'], { stdio: ['ignore', 'pipe', 'ignore'] })
  let on = false, file = '', head = true
  for await (const l of createInterface({ input: p.stdout, crlfDelay: Infinity })) {
    if (l[0] === '\x01') {
      const [t, s = ''] = l.slice(1).split('\x02'), key = name + t + s
      on = t.startsWith(year) && !SKIP_MSG.test(s) && !seen.has(key)
      if (on) { seen.add(key); commits.push({ t, s, r: name }) }
    } else if (!on) continue
    else if (l.startsWith('diff --git')) head = true
    else if (l.startsWith('@@')) head = false
    else if (head) { if (l.startsWith('+++ ')) file = l.slice(6) }
    else if (l[0] === '+' && !SKIP_FILE.test(file)) {
      const c = l.slice(1).trim(); if (c.length < 2) continue
      // 同一仓库同一文件里的同一行只算一次
      const h = createHash('md5').update(name + file + c).digest('base64')
      if (!lines.has(h)) { lines.add(h); repoLines[name] = (repoLines[name] || 0) + 1 }
    }
  }
}
if (!commits.length) { console.error(`在 ${root} 下找到 ${repos.length} 个${host ? ' ' + host + ' ' : ''}仓库，但没有 ${emails} 在 ${year} 年的提交`); process.exit(1) }

commits.sort((a, b) => a.t < b.t ? -1 : 1)
// 每次提交只留：当年第几天、几点、类型（1 新功能，2 修复，0 其他）
const type = s => { const m = /^(\w+)(\([^)]*\))?!?\s*[:：]/.exec(s); return m ? m[1].toLowerCase().replace(/^feature$/, 'feat') : 'other' }
const slim = c => [(Date.parse(c.t.slice(0, 10)) - Date.UTC(+year, 0, 1)) / 864e5, +c.t.slice(11, 13), { feat: 1, fix: 2 }[type(c.s)] || 0]
const count = (list, f) => list.reduce((o, x) => { const k = f(x); if (k != null) o[k] = (o[k] || 0) + 1; return o }, {})
const byRepo = {}
for (const c of commits) (byRepo[c.r] ||= []).push(c)
const night = commits.filter(c => +c.t.slice(11, 13) < 6)
const late = (night.length ? night : commits).reduce((a, b) => b.t.slice(11) > a.t.slice(11) ? b : a)
const data = {
  v: 2, year: +year, name: arg('name', git(root, 'config', '--global', 'user.name') || emails[0].split('@')[0]),
  until: commits[commits.length - 1].t.slice(0, 10), commits: commits.length, lines: lines.size,
  repos: Object.entries(byRepo).map(([name, l]) => ({ name, commits: l.length, lines: repoLines[name] || 0, log: l.map(slim) })).sort((a, b) => b.commits - a.commits),
  days: count(commits, c => c.t.slice(0, 10)),
  hours: Array.from({ length: 24 }, (_, h) => commits.filter(c => +c.t.slice(11, 13) === h).length),
  types: count(commits, c => type(c.s)),
  repeats: Object.entries(count(commits, c => c.s.trim().toLowerCase())).filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 8),
  late: { t: late.t.slice(0, 16), s: late.s, r: late.r },
}
writeFileSync(out + '.json', JSON.stringify(data))
console.log(`已统计 ${data.repos.length} 个仓库、${data.commits} 次提交\n数据：${out}.json`)
if (page) {
  let html = ''
  try { html = /^https?:/.test(page) ? await (await fetch(page)).text() : readFileSync(page, 'utf8') } catch {}
  const mark = /(<script id="data" type="application\/json">)[\s\S]*?(<\/script>)/
  if (mark.test(html)) { writeFileSync(out + '.html', html.replace(mark, (_, a, b) => a + JSON.stringify(data).replace(/</g, '\\u003c') + b)); console.log(`页面：${out}.html`) }
  else console.log('没能读取页面模板，请把上面的 JSON 拖进网页')
}
