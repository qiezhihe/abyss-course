import {createServer} from 'node:http'
import {settle,valid} from '../shared/rules.ts'
import {isRecord,summarize} from '../shared/records.ts'
const mysql=process.env.DB_DRIVER==='mysql'
let write:(sql:string,values:(number|string)[])=>Promise<void>
if(mysql){
 const {default:driver}=await import('mysql2/promise')
 const opts={host:'127.0.0.1',user:process.env.MYSQL_USER,password:process.env.MYSQL_PASSWORD}
 const setup=await driver.createConnection(opts)
 await setup.query('CREATE DATABASE IF NOT EXISTS abyss_course_2026 CHARACTER SET utf8mb4')
 await setup.end()
 const pool=driver.createPool({...opts,database:'abyss_course_2026',connectionLimit:3})
 write=async(sql,values)=>{await pool.execute(sql,values)}
}else{
 const {DatabaseSync}=await import('node:sqlite')
 const db=new DatabaseSync('expedition.sqlite')
 write=async(sql,values)=>{db.prepare(sql).run(...values)}
}
await write('CREATE TABLE IF NOT EXISTS battles(id '+(mysql?'BIGINT AUTO_INCREMENT':'INTEGER')+' PRIMARY KEY, created BIGINT NOT NULL, stage INTEGER, lineup TEXT, win INTEGER, turns INTEGER)',[])
await write('CREATE TABLE IF NOT EXISTS expeditions(run_key VARCHAR(60) PRIMARY KEY, created BIGINT NOT NULL, wave INTEGER NOT NULL, win INTEGER NOT NULL, duration DOUBLE NOT NULL, stats TEXT NOT NULL)',[])
createServer((req,res)=>{
 res.setHeader('Content-Type','application/json')
 if(req.method!=='POST'||!['/api/battle','/api/expedition'].includes(req.url||'')){res.writeHead(404).end('{}');return}
 if(!req.headers['content-type']?.startsWith('application/json')){res.writeHead(415).end('{}');return}
 let body=''
 req.setEncoding('utf8')
 req.on('data',chunk=>{if(body.length<4096)body+=chunk})
 req.on('end',async()=>{
  let o
  try{if(body.length>=4096)throw Error();o=JSON.parse(body)}catch{res.writeHead(400).end('{}');return}
  try{
   if(req.url==='/api/expedition'&&isRecord(o)){
    await write('INSERT INTO expeditions(run_key,created,wave,win,duration,stats) VALUES(?,?,?,?,?,?)',[o.key,Date.now(),o.wave,Number(o.win),o.time,JSON.stringify(o.stats)])
    res.end(JSON.stringify({...summarize(o),source:mysql?'MySQL':'SQLite'}))
   }else if(req.url==='/api/battle'&&valid(o)){
    const result=settle(o)
    await write('INSERT INTO battles(created,stage,lineup,win,turns) VALUES(?,?,?,?,?)',[Date.now(),o.stage,JSON.stringify(o.team.map(({id,path})=>({id,path}))),Number(result.win),result.rounds.length])
    res.end(JSON.stringify(result))
   }else res.writeHead(400).end('{"error":"invalid_order"}')
  }catch{res.writeHead(500).end('{"error":"database_error"}')}
 })
}).listen(8787,'127.0.0.1',()=>console.log('API ready on 8787',mysql?'MySQL':'SQLite'))
