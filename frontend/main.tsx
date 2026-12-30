import {createRoot} from 'react-dom/client'
import {App} from './App'
import {Archive} from './Archive'
import {record} from './records'
import css from './style.css?inline'
const host=document.getElementById('course')!
const shadow=host.attachShadow({mode:'open'})
const sheet=document.createElement('style')
sheet.textContent=css
const node=document.createElement('div')
shadow.append(sheet,node)
const root=createRoot(node)
const close=()=>{root.render(null);host.style.display='none'}
close()
Object.assign(window,{openCourse:(practice=false)=>{
 host.style.cssText='position:fixed;inset:0;overflow:auto;z-index:9999;display:block'
 root.render(<><div className="bar"><button onClick={close}>← 返回酒馆</button></div>{practice?<App/>:<Archive/>}</>)
}})
window.addEventListener('expedition-result',ev=>void record((ev as CustomEvent).detail))
