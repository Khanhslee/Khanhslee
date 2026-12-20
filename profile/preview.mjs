import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const port = Number(process.env.PORT || 4173)
const root = new URL('../',import.meta.url)
function page(readme, choice) {
  const modes = ['light','dark'].filter(t => !choice || t === choice)
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Profile preview</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#25272c;font:14px system-ui}
nav{padding:16px;text-align:center;color:white}
a{color:inherit}nav a{margin:0 12px}
main{display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-start;gap:16px}
section{width:min(898px,100%);padding:32px;border:1px solid #d1d9e0;border-radius:7px;color:#1f2328;background:#fff}
.dark{color:#f0f6fc;border-color:#3d444d;background:#0d1117}
header{font:12px monospace;margin-bottom:24px}
p{margin:0 0 16px;font:16px Arial;line-height:0}
p:last-child{margin-bottom:0}img{vertical-align:middle;max-width:100%}
@media(max-width:650px){section{padding:12px}p{margin-bottom:8px;font-size:10px}}
</style>
<nav>README preview <a href="/">Both</a><a href="/?theme=light">Light</a><a href="/?theme=dark">Dark</a></nav>
<main>${modes.map(theme => `<section class="${theme}"><header>README.md · ${theme}</header>
${readme.replaceAll('(prefers-color-scheme: dark)', theme==='dark' ? 'all' : 'not all')}</section>`).join('')}</main></html>`
}
createServer(async (req,res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  res.setHeader('Cache-Control','no-store')
  try {
    if (url.pathname === '/') {
      const md = await readFile(new URL('README.md',root),'utf8')
      res.setHeader('Content-Type','text/html; charset=utf-8')
      res.end(page(md,url.searchParams.get('theme')))
    } else if (/^\/profile\/cards\/[\w-]+\.svg$/.test(url.pathname)) {
      res.setHeader('Content-Type','image/svg+xml')
      res.end(await readFile(new URL(url.pathname.slice(1),root)))
    } else res.writeHead(404).end()
  } catch { res.writeHead(404).end() }
}).listen(port,'127.0.0.1',() => console.log('Profile preview: http://127.0.0.1:'+port+'/'))
