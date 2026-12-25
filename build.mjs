// 打包成一个可离线打开、可直接分享的 index.html（只含示例数据）
// 首次使用先运行：npm install
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
const at = f => fileURLToPath(new URL(f, import.meta.url)), read = f => readFileSync(at(f), 'utf8')
const { outputFiles: [js] } = await build({ entryPoints: [at('src/app.js')], bundle: true, minify: true, format: 'iife', target: 'es2021', charset: 'utf8', legalComments: 'eof', write: false })
const page = read('src/page.html'), app = read('src/app.js'), collector = read('collect.mjs')
// 标题字体只保留用到的字
writeFileSync('/tmp/_glyphs.txt', [...new Set(page + app + '0123456789:,ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.-_/ ')].join(''))
const font = 'node_modules/@fontsource/zcool-qingke-huangyou/files/zcool-qingke-huangyou-'
const b64 = n => { execFileSync('python3', ['-m', 'fontTools.subset', at(font + n + '-400-normal.woff2'), '--text-file=/tmp/_glyphs.txt', '--flavor=woff2', '--output-file=/tmp/_f.woff2']); return readFileSync('/tmp/_f.woff2').toString('base64') }
for (const s of [js.text, collector]) if (/<\/script|<!--/i.test(s)) throw new Error('脚本里有会截断页面的内容')
const put = { FONT_CN: b64('chinese-simplified'), FONT_EN: b64('latin'), COLLECTOR: collector, APP: js.text }
writeFileSync(at('index.html'), page.replace(/\/\*(FONT_CN|FONT_EN|COLLECTOR|APP)\*\//g, (_, k) => put[k]))
console.log('index.html', Math.round(readFileSync(at('index.html')).length / 1024) + ' KB')
