import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';

export const publicUser = row => ({id:row.id,name:row.name,email:row.demo?null:row.email,demo:Boolean(row.demo)});
export function getSecret(env=process.env) {
  if (env.JWT_SECRET) {
    if (env.JWT_SECRET.length<32) throw new Error('JWT_SECRET must contain at least 32 characters.');
    return env.JWT_SECRET;
  }
  if (env.NODE_ENV==='production') throw new Error('Set a strong JWT_SECRET for production.');
  const file=path.resolve('data/.jwt-secret');
  fs.mkdirSync(path.dirname(file),{recursive:true});
  if (!fs.existsSync(file)) {
    try {fs.writeFileSync(file,crypto.randomBytes(48).toString('hex'),{mode:0o600,flag:'wx'});}
    catch(e){if(e.code!=='EEXIST')throw e;}
  }
  return fs.readFileSync(file,'utf8');
}
export function createAuth(db,secret,secure=false) {
  const options={httpOnly:true,sameSite:'strict',secure,path:'/'};
  function setSession(res,user){res.cookie('sw_session',jwt.sign({},secret,{subject:String(user.id),algorithm:'HS256',expiresIn:'8h'}),{...options,maxAge:8*60*60*1000});}
  function currentUser(req){
    try{
      const token=req.cookies.sw_session;
      if(!token)return null;
      const payload=jwt.verify(token,secret,{algorithms:['HS256']});
      return db.prepare('SELECT id,name,email,demo FROM users WHERE id=?').get(Number(payload.sub))||null;
    }catch{return null;}
  }
  function requireUser(req,res,next){const user=currentUser(req);if(!user)return res.status(401).json({error:'Please sign in to continue.'});req.user=user;next();}
  return {currentUser,requireUser,setSession,clearSession:res=>res.clearCookie('sw_session',options)};
}
