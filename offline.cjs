const fs=require('fs')
const {buildSync}=require('esbuild')
process.chdir(__dirname)
const read=p=>fs.readFileSync(p,'utf8')
const res=buildSync({
 stdin:{contents:`import {createRoot} from 'react-dom/client';import Game from './app/encounter';createRoot(document.getElementById('app')).render(<Game/>);`,loader:'tsx',resolveDir:process.cwd()},
 jsx:'automatic',format:'iife',platform:'browser',bundle:true,write:false,define:{'process.env.NODE_ENV':'"production"'},minify:true,target:'es2021'
})
const css=(read('app/globals.css')+read('app/live.css')+read('app/end.css')+read('app/friend.css')).replace(/url\('\/(.*?\.woff2)'\)/g,(_,n)=>"url('data:font/woff2;base64,"+fs.readFileSync('public/'+n,'base64')+"')")
const credits=['react','react-dom','scheduler','lucide-react'].map(p=>p+'\n'+read('node_modules/'+p+'/LICENSE')).concat(fs.readdirSync('public').filter(n=>n.startsWith('LICENSE-')).map(n=>read('public/'+n))).join('\n\n')
const js=res.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const site=`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0b0718"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';font-src data:;img-src data: blob:;form-action 'none';base-uri 'none'"><title>Nightwire — Pirate radio</title><link rel="icon" href="data:image/svg+xml;base64,${fs.readFileSync('public/favicon.svg','base64')}"><style>${css}</style></head><body><div id="app"></div><noscript>Open this game in a browser with JavaScript on.</noscript><script>${js}</script><!--\n${credits.replaceAll('--','- -')}\n--></body></html>`
fs.writeFileSync('Nightwire.html',site)
