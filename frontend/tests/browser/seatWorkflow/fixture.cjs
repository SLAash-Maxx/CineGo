const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const prefix='seat-e2e-'+randomBytes(5).toString('hex');
const out=path.join(process.env.SEAT_EVIDENCE_DIR || require('node:os').tmpdir(),prefix);
fs.mkdirSync(out,{recursive:true});
function log(...a){console.log(...a);fs.appendFileSync(path.join(out,'results.txt'),a.join(' ')+'\n')}
function docker(...args){return execFileSync('docker',args,{encoding:'utf8',timeout:90000,stdio:['ignore','pipe','pipe']}).trim()}
const owned=[];
let network=false,browser;
const pages=[];
function start(alias,...args){
 const name=prefix+'-'+alias;
 const cid=docker('run','--pull=never','-d','--network',prefix,'--network-alias',alias,'--name',name,...args);
 owned.push(cid);
 return name
}
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(label,fn){
 for(let i=0;i<35;i++){try{if(await fn())return}catch{}await pause(1000)}
 throw Error('Timeout: '+label)
}
async function run(){
 const mode=process.argv[2];
 assert.ok(['payment','expiry','cancellation','responsive','hold-refresh'].includes(mode),'Use run.cjs');
 log('Evidence',out);
 docker('network','create',prefix);network=true;
 const mongo=start('mongodb','mongo:8.0','mongod','--replSet','rs0','--bind_ip_all');
 const query=js=>docker('exec',mongo,'mongosh','--quiet','--norc','day20','--eval',js);
 await wait('MongoDB',()=>query('db.runCommand({ping:1}).ok')==='1');
 query("rs.initiate({_id:'rs0',members:[{_id:0,host:'mongodb:27017'}]})");
 await wait('primary',()=>query('db.hello().isWritablePrimary')==='true');
 const id=query(`
 const c=new ObjectId(),h=new ObjectId(),m=new ObjectId(),s=new ObjectId();
 db.cinemas.insertOne({_id:c,name:'Test Cinema',city:'Colombo',location:'Colombo',address:'Test Road',status:'active'});
 db.halls.insertOne({_id:h,name:'Hall 1',cinemaId:c,screenType:'2D',capacity:12,status:'active'});
 db.movies.insertOne({_id:m,title:'Day20 Film',description:'Cinema test fixture',genre:['Drama'],duration:120,language:'English',releaseDate:new Date(),status:'now_showing'});
 db.showtimes.insertOne({_id:s,hallId:h,movieId:m,startTime:new Date(Date.now()+86400000),endTime:new Date(Date.now()+93600000),ticketPrice:1500,status:'scheduled'});
 db.seats.insertMany(Array.from({length:12},(_,i)=>({hallId:h,row:i<6?'A':'B',seatNumber:i%6+1,seatType:'standard',status:'active'})));
 print(s.toHexString())`);
 assert.match(id,/^[a-f0-9]{24}$/);
 const base='http://127.0.0.1:18080';
 const api=start('backend','--network-alias','cinego-backend','-e','MONGO_URI=mongodb://mongodb:27017/day20?replicaSet=rs0','-e','JWT_SECRET='+randomBytes(48).toString('hex'),'-e','PORT=5000','-e','CLIENT_URL='+base,'-e','ENABLE_SIMULATED_PAYMENTS=true','cinego-d20-api:test');
 await wait('backend',()=>docker('exec',api,'node','-e',"fetch('http://127.0.0.1:5000/').then(()=>console.log('ready'))")==='ready');
 start('frontend','-p','127.0.0.1:18080:80','cinego-d20-web:test');
 await wait('frontend',async()=> (await fetch(base)).ok);
 log('PASS isolated stack, future showtime',id);
 browser=await chromium.launch({headless:process.env.SEAT_HEADED !== '1'});
 async function session(name){
  const ctx=await browser.newContext({baseURL:base});
  const page=await ctx.newPage();pages.push(page);
  page.setDefaultTimeout(15000);
  await page.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  page.on('response',r=>{if(r.status()>=400)log(name,r.status(),new URL(r.url()).pathname)});
  page.on('pageerror',e=>log(name,e.name,e.message.slice(0,120)));
  return page
 }
 const a=await session('A'),b=await session('B');
 const url=base+'/seats/'+id;
 const seat=(p,state)=>p.locator('button.cs-seat-'+state+'[aria-label^="A1,"]');
 async function open(p, authenticated=false){
  await p.goto(url);

  if(authenticated){
   await p.getByRole('button',{name:/^Logout\b/i}).waitFor({timeout:20000});
  }

  // Authentication can remount the seat page while availability is loading.
  await p.waitForFunction(()=>{
   const chair=document.querySelector('button.cs-seat-available[aria-label^="A1,"]');
   return document.querySelectorAll('button.cs-seat').length===12 && chair && !chair.disabled;
  },null,{timeout:20000});
 }
 if(mode==='responsive'){
  return require('./responsive.cjs')({a,b,open,seat,login,base,log,out});
 }
 await Promise.all([open(a),open(b)]);
 await seat(a,'available').click();await seat(a,'selected').waitFor();
 await seat(b,'available').waitFor();await seat(a,'selected').click();
 await seat(a,'available').waitFor();
 log('PASS guest selection and deselection, 12 seats per session');
 async function login(p,name){
  const email='day20'+name+'@example.com',password='Cg!9'+randomBytes(12).toString('hex');
  const post=async(action,data)=>{
   const r=await p.request.post(base+'/api/auth/'+action,{data,maxRedirects:0});
   assert.ok(r.ok(),action+' HTTP '+r.status());
   return r.json()
  };
  await post('register',{name:'Customer '+name,email,password});
  if(mode==='responsive' && name==='admin'){
   // Promote only the account created inside this disposable database.
   assert.equal(query("db.users.updateOne({email:'day20admin@example.com',role:'customer'},{$set:{role:'admin'}}).modifiedCount"),'1');
  }
  const res=await post('login',{email,password});
  const token=res.data?.token||res.token||res.data?.accessToken;
  assert.ok(token,'No login token');
  await p.evaluate(t=>localStorage.setItem('cinego_token',t),token);
  await open(p,true);
 }
 await login(a,'a');await login(b,'b');
 log('PASS registered and logged in via API');
 async function change(p,action,button){
  const [r]=await Promise.all([p.waitForResponse(r=>r.url()===base+'/api/seats/'+action&&r.request().method()==='POST'),p.locator(button).click()]);
  assert.ok(r.ok(),action+' HTTP '+r.status());
  assert.equal((await r.json()).success,true);
 }
 await seat(a,'available').click();
 await change(a,'hold','.seat-hold-button');
 await seat(b,'held').waitFor();assert.ok(await seat(b,'held').isDisabled());
 log('PASS A held A1 and B saw it disabled without reload');
 await b.screenshot({path:path.join(out,'B-held.png')});
 if(mode==='hold-refresh') return require('./holdRefresh.cjs')({a,b,query,id,base,log,out,seat,change});
 await change(a,'release','.seat-release-button');
 await seat(b,'available').waitFor();
 log('PASS B saw release without reload');
 await seat(b,'available').click();await change(b,'hold','.seat-hold-button');
 await seat(a,'held').waitFor();
 log('PASS B reclaimed A1 and A saw the hold');
 await b.getByRole('button',{name:/continue to checkout/i}).click();
 await b.waitForURL(base+'/booking');
 await b.getByText('Day20 Film',{exact:false}).first().waitFor();
 await b.getByText(/\bA\s*1\b/).first().waitFor();
 assert.equal(query("db.seatreservations.countDocuments({showtimeId:ObjectId('"+id+"'),status:'held',expiresAt:{$gt:new Date()}})"),'1');
 log('PASS checkout displays movie and A1 with one active hold');

 const context={a,b,query,id,base,log,out,seat,change};
 if(mode==='expiry') return require('./expiry.cjs')(context);
 const paid=await require('./payment.cjs')(context);
 if(mode==='cancellation') await require('./cancellation.cjs')(context,paid);
}
run().catch(e=>{
 for(const p of pages) p.locator('[role=alert]').allTextContents().then(t=>{if(t.length)log('UI',t.join(' ').slice(0,200))}).catch(()=>{});
 log('FAILED',e.stderr?.toString().slice(0,400)||e.message.slice(0,500));
 process.exitCode=1
}).finally(async()=>{
 for(const [i,p] of pages.entries())await p.screenshot({path:path.join(out,'session-'+i+'.png'),timeout:5000}).catch(()=>{});
 if(browser)await browser.close().catch(()=>{});
 for(const name of owned.reverse()){
  try{docker('rm','-f','-v',name)}catch{log('Check cleanup',name);process.exitCode=1}
 }
 if(network)try{docker('network','rm',prefix)}catch{log('Check network',prefix);process.exitCode=1}
 log('Finished',out)
});
