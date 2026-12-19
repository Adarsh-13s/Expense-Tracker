import express from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import {rateLimit} from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import {createAuth,publicUser} from './auth.js';
import {categories} from './categories.js';
import {createDemo} from './demo.js';

const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const error=(status,message)=>Object.assign(new Error(message),{status});
const trimmed=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
const validEmail=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const validPassword=v=>typeof v==='string'&&v.length>=8&&Buffer.byteLength(v)<=72;
const validMonth=m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m)&&m>='1900-01'&&m<='9998-12';
const currentMonth=()=>new Date().toISOString().slice(0,7);
const dateValid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&validMonth(d.slice(0,7))&&!Number.isNaN(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const amountValid=v=>Number.isSafeInteger(v)&&v>0&&v<=100000000000;
const shiftMonth=(month,n)=>{const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7)};
const selectTransactions='SELECT id,type,description,category,amount_paise AS amountPaise,date FROM transactions';
function transactionInput(body){
  const type=body?.type,description=trimmed(body?.description,100),category=body?.category,amountPaise=body?.amountPaise,date=body?.date;
  if(!['income','expense'].includes(type)||!description||!categories[type].includes(category)||!amountValid(amountPaise)||!dateValid(date))throw error(400,'Enter a description, valid category, date and positive amount (up to ₹1,000,000,000).');
  return {type,description,category,amountPaise,date};
}
function checkMonth(m){if(!validMonth(m))throw error(400,'Choose a valid month (YYYY-MM).');return m;}
function totals(db,user,start,end){
  const row=db.prepare(`SELECT
    COALESCE(SUM(CASE WHEN type='income' THEN amount_paise ELSE 0 END),0) AS income,
    COALESCE(SUM(CASE WHEN type='expense' THEN amount_paise ELSE 0 END),0) AS expense
    FROM transactions WHERE user_id=? AND date>=? AND date<?`).get(user,start,end);
  return {income:row.income,expense:row.expense,balance:row.income-row.expense};
}
export function createApp(db,secret,{secureCookies=false,staticDir=path.resolve('frontend/dist'),trustProxy=false}={}){
  const app=express();app.disable('x-powered-by');if(trustProxy)app.set('trust proxy',1);
  app.use((req,res,next)=>{
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');
    if(req.path.startsWith('/api/'))res.setHeader('Cache-Control','no-store');
    if(['POST','PUT','PATCH','DELETE'].includes(req.method)&&req.path.startsWith('/api/')&&!req.is('application/json'))return res.status(415).json({error:'Use application/json.'});
    next();
  });
  app.use(express.json({limit:'32kb'}));app.use(cookieParser());
  const auth=createAuth(db,secret,secureCookies);
  const limit=rateLimit({windowMs:15*60*1000,limit:35,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many authentication requests. Try again later.'}});
  app.get('/api/health',(req,res)=>res.json({status:'ok'}));
  app.post('/api/auth/register',limit,wrap(async(req,res)=>{
    const name=trimmed(req.body?.name,80),email=trimmed(req.body?.email,254).toLowerCase(),password=req.body?.password;
    if(!name||!validEmail(email)||!validPassword(password))throw error(400,'Enter your name, a valid email, and a password of 8 or more characters (maximum 72 UTF-8 bytes).');
    if(db.prepare('SELECT id FROM users WHERE email=?').get(email))throw error(409,'That email is already registered.');
    const hash=await bcrypt.hash(password,12);
    let id;try{id=Number(db.prepare('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)').run(name,email,hash).lastInsertRowid);}
    catch(e){if(/UNIQUE constraint/i.test(e.message))throw error(409,'That email is already registered.');throw e;}
    const user={id,name,email,demo:0};auth.setSession(res,user);res.status(201).json({user:publicUser(user)});
  }));
  app.post('/api/auth/login',limit,wrap(async(req,res)=>{
    const email=trimmed(req.body?.email,254).toLowerCase(),password=req.body?.password;
    const user=validEmail(email)&&validPassword(password)?db.prepare('SELECT * FROM users WHERE email=? AND demo=0').get(email):null;
    if(!user||!await bcrypt.compare(password,user.password_hash))throw error(401,'Incorrect email or password.');
    auth.setSession(res,user);res.json({user:publicUser(user)});
  }));
  app.post('/api/auth/demo',limit,wrap((req,res)=>{
    if(auth.currentUser(req))throw error(409,'Sign out before opening a demo account.');
    const user=createDemo(db,checkMonth(req.body?.month||currentMonth()));
    auth.setSession(res,user);res.status(201).json({user:publicUser(user)});
  }));
  app.get('/api/auth/me',(req,res)=>{const user=auth.currentUser(req);res.json({user:user?publicUser(user):null});});
  app.post('/api/auth/logout',(req,res)=>{const user=auth.currentUser(req);if(user?.demo)db.prepare('DELETE FROM users WHERE id=? AND demo=1').run(user.id);auth.clearSession(res);res.json({ok:true});});
  app.get('/api/categories',auth.requireUser,(req,res)=>res.json({categories}));
  app.get('/api/dashboard',auth.requireUser,wrap((req,res)=>{
    const month=checkMonth(req.query.month||currentMonth()),user=req.user.id,start=month+'-01',end=shiftMonth(month,1)+'-01';
    const summary=totals(db,user,start,end);
    const breakdown=db.prepare("SELECT category,SUM(amount_paise) AS amountPaise FROM transactions WHERE user_id=? AND type='expense' AND date>=? AND date<? GROUP BY category ORDER BY amountPaise DESC,category").all(user,start,end);
    const history=Array.from({length:6},(_,i)=>{const m=shiftMonth(month,i-5);return {month:m,...totals(db,user,m+'-01',shiftMonth(m,1)+'-01')};});
    const budget=db.prepare('SELECT amount_paise AS amountPaise FROM budgets WHERE user_id=? AND month=?').get(user,month)?.amountPaise||null;
    const recent=db.prepare(selectTransactions+' WHERE user_id=? AND date>=? AND date<? ORDER BY date DESC,id DESC LIMIT 5').all(user,start,end);
    res.json({month,summary,breakdown,history,budget,recent});
  }));
  app.get('/api/transactions',auth.requireUser,wrap((req,res)=>{
    const user=req.user.id,month=req.query.month;
    let sql=selectTransactions+' WHERE user_id=?',args=[user];
    if(month&&month!=='all'){checkMonth(month);sql+=' AND date>=? AND date<?';args.push(month+'-01',shiftMonth(month,1)+'-01');}
    res.json({transactions:db.prepare(sql+' ORDER BY date DESC,id DESC').all(...args)});
  }));
  app.post('/api/transactions',auth.requireUser,wrap((req,res)=>{
    const t=transactionInput(req.body);const id=Number(db.prepare('INSERT INTO transactions(user_id,type,description,category,amount_paise,date) VALUES(?,?,?,?,?,?)').run(req.user.id,t.type,t.description,t.category,t.amountPaise,t.date).lastInsertRowid);
    res.status(201).json({transaction:{id,...t}});
  }));
  app.put('/api/transactions/:id',auth.requireUser,wrap((req,res)=>{
    const t=transactionInput(req.body),id=Number(req.params.id);
    const r=db.prepare('UPDATE transactions SET type=?,description=?,category=?,amount_paise=?,date=? WHERE id=? AND user_id=?').run(t.type,t.description,t.category,t.amountPaise,t.date,id,req.user.id);
    if(!r.changes)throw error(404,'Transaction not found.');
    res.json({transaction:{id,...t}});
  }));
  app.delete('/api/transactions/:id',auth.requireUser,wrap((req,res)=>{
    if(!db.prepare('DELETE FROM transactions WHERE id=? AND user_id=?').run(Number(req.params.id),req.user.id).changes)throw error(404,'Transaction not found.');
    res.json({ok:true});
  }));
  app.put('/api/budget/:month',auth.requireUser,wrap((req,res)=>{
    const month=checkMonth(req.params.month),amount=req.body?.amountPaise;
    if(!amountValid(amount))throw error(400,'Enter a positive budget.');
    db.prepare('INSERT INTO budgets(user_id,month,amount_paise) VALUES(?,?,?) ON CONFLICT(user_id,month) DO UPDATE SET amount_paise=excluded.amount_paise').run(req.user.id,month,amount);
    res.json({amountPaise:amount});
  }));
  app.delete('/api/budget/:month',auth.requireUser,wrap((req,res)=>{
    db.prepare('DELETE FROM budgets WHERE user_id=? AND month=?').run(req.user.id,checkMonth(req.params.month));res.json({ok:true});
  }));
  app.use('/api',(req,res)=>res.status(404).json({error:'API route not found.'}));
  if(fs.existsSync(path.join(staticDir,'index.html'))){app.use(express.static(staticDir));app.get('*',(req,res)=>res.sendFile(path.join(staticDir,'index.html')));}
  else app.get('/',(req,res)=>res.type('text').send('SpendWise API running. Open the Vite URL or build the frontend with npm run build.'));
  app.use((e,req,res,next)=>{if(!e.status||e.status>=500)console.error(e);res.status(e.status||500).json({error:e.status&&e.status<500?e.message:'Something went wrong. Please try again.'});});
  return app;
}
