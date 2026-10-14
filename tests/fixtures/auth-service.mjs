import {createServer} from 'node:http';
const users=[['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a@example.invalid'],['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b@example.invalid']].map(([id,email])=>({id,email,aud:'authenticated',role:'authenticated',email_confirmed_at:new Date().toISOString(),app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()}));
const messages=new Map(),monitors=new Map(),tokens=new Map();
function session(user){
 const jwt=[Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:user.id,aud:'authenticated',role:'authenticated',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'),'fixture-signature'].join('.');
 tokens.set(jwt,user);return {access_token:jwt,refresh_token:'fixture-'+user.id,expires_in:3600,token_type:'bearer',user};
}
createServer(async(req,res)=>{
 const url=new URL(req.url,'http://fixture'),user=tokens.get((req.headers.authorization??'').replace('Bearer ',''));
 const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json','X-Supabase-Api-Version':'2024-01-01'});res.end(JSON.stringify(body));};
 let raw='';for await(const part of req)raw+=part;const body=raw?JSON.parse(raw):{};
 if(url.pathname==='/auth/v1/token'){
   const who=users.find(u=>u.email===body.email);
   if(!who||body.password!=='Controlled-test-only-2026!')return send(400,{code:'invalid_credentials',message:'Invalid login credentials'});
   return send(200,session(who));
 }
 if(url.pathname==='/auth/v1/signup')return send(200,{user:users[0],session:null});
 if(url.pathname==='/auth/v1/recover')return send(200,{});
 if(!user)return send(401,{code:'bad_jwt',message:'Invalid token'});
 if(url.pathname==='/auth/v1/user')return send(200,user);
 if(url.pathname==='/auth/v1/logout')return send(200,{}); // Existing access tokens live until expiry; the app must clear its cookies.
 const rows=messages.get(user.id)??new Map();messages.set(user.id,rows);
 if(url.pathname==='/rest/v1/rpc/set_personal_message'){
  const row=rows.get(body.p_message_id)??{message_id:body.p_message_id,saved:false,is_read:false};
  if(body.p_saved!==null)row.saved=body.p_saved;
  if(body.p_read!==null)row.is_read=body.p_read;
  rows.set(row.message_id,row);return send(200,null);
 }
 if(url.pathname==='/rest/v1/personal_messages')return send(200,[...rows.values()].slice(Number(url.searchParams.get('offset')??0),Number(url.searchParams.get('offset')??0)+Number(url.searchParams.get('limit')??1000)));
 const sources=monitors.get(user.id)??[];monitors.set(user.id,sources);
 if(url.pathname==='/rest/v1/personal_monitors'){
  if(req.method==='POST'){
   if(body.user_id!==user.id)return send(403,{message:'row-level security'});
   if(!sources.some(s=>s.platform===body.platform&&s.stable_id===body.stable_id))sources.push(body);
  }else if(req.method==='DELETE'){
   const platform=url.searchParams.get('platform')?.slice(3),id=url.searchParams.get('stable_id')?.slice(3);
   monitors.set(user.id,sources.filter(s=>s.platform!==platform||s.stable_id!==id));
  }
  return send(200,req.method==='GET'?sources:[]);
 }
 return send(404,{message:'unknown fixture path '+url.pathname});
}).listen(Number(process.env.TEST_SUPABASE_PORT),'127.0.0.1',()=>console.log('Controlled Supabase transport ready'));
