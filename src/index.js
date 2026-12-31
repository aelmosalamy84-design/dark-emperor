const cors = (origin) => ({
 "Access-Control-Allow-Origin": origin || "*",
 "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
 "Access-Control-Allow-Headers": "Content-Type,Authorization",
 "Vary": "Origin"
});
const json=(data,status=200,origin="*")=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8",...cors(origin)}});
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/=/g,"").replace(/\\+/g,"-").replace(/\\//g,"_");
const fromB64u=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
async function key(env){return crypto.subtle.importKey("raw",new TextEncoder().encode(env.JWT_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"])}
async function token(payload,env){const h=b64u(new TextEncoder().encode(JSON.stringify({alg:"HS256",typ:"JWT"})));const p=b64u(new TextEncoder().encode(JSON.stringify(payload)));const input=h+"."+p;const sig=await crypto.subtle.sign("HMAC",await key(env),new TextEncoder().encode(input));return input+"."+b64u(sig)}
async function auth(req,env){const t=(req.headers.get("Authorization")||"").replace(/^Bearer /i,"");if(!t)return null;const [h,p,s]=t.split(".");if(!h||!p||!s)return null;const ok=await crypto.subtle.verify("HMAC",await key(env),fromB64u(s),new TextEncoder().encode(h+"."+p));if(!ok)return null;const u=JSON.parse(new TextDecoder().decode(fromB64u(p)));return u.exp>Date.now()/1000?u:null}
async function hashPassword(password,salt){const material=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:new TextEncoder().encode(salt),iterations:210000,hash:"SHA-256"},material,256);return b64u(bits)}
export default {async fetch(req,env){
 const origin=req.headers.get("Origin")||"*";if(req.method==="OPTIONS")return new Response(null,{headers:cors(origin)});
 try{
 const u=new URL(req.url),path=u.pathname;
 if(path==="/api/health"){let database="unavailable";try{await env.DB.prepare("SELECT 1 AS ok").first();database="connected"}catch{}return json({ok:database==="connected",service:"DARK EMPEROR · DARK REPORTS API",database,ai:!!env.AI},database==="connected"?200:503,origin);}
 if(path==="/api/register"&&req.method==="POST"){
  const {email,password}=await req.json();if(!email||!/^\S+@\S+\.\S+$/.test(email)||!password||password.length<12)return json({error:"استخدم بريداً صحيحاً وكلمة مرور لا تقل عن 12 حرفاً."},400,origin);
  const id=crypto.randomUUID(),salt=crypto.randomUUID(),pw=await hashPassword(password,salt);
  try{await env.DB.prepare("INSERT INTO users(id,email,password_hash,role) VALUES(?,?,?,'customer')").bind(id,email.toLowerCase(),salt+":"+pw).run()}catch{return json({error:"البريد مسجل بالفعل."},409,origin)}
  const jwt=await token({sub:id,email:email.toLowerCase(),role:"customer",exp:Date.now()/1000+86400*7},env);return json({token:jwt,user:{id,email,role:"customer"}},201,origin)
 }
 if(path==="/api/login"&&req.method==="POST"){
  const {email,password}=await req.json();const row=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind((email||"").toLowerCase()).first();if(!row)return json({error:"بيانات الدخول غير صحيحة."},401,origin);
  const [salt,stored]=row.password_hash.split(":");if(await hashPassword(password||"",salt)!==stored)return json({error:"بيانات الدخول غير صحيحة."},401,origin);
  const jwt=await token({sub:row.id,email:row.email,role:row.role,exp:Date.now()/1000+86400*7},env);return json({token:jwt,user:{id:row.id,email:row.email,role:row.role}},200,origin)
 }
 const user=await auth(req,env);if(!user)return json({error:"يلزم تسجيل الدخول."},401,origin);
 if(path==="/api/me")return json({user},200,origin);
 if(path==="/api/analyze"&&req.method==="POST"){
  const {url,evidence}=await req.json();let validTikTok=false;try{const parsedUrl=new URL(url||"");validTikTok=parsedUrl.protocol==="https:"&&(parsedUrl.hostname==="tiktok.com"||parsedUrl.hostname.endsWith(".tiktok.com"))}catch{}if(!validTikTok||!evidence||evidence.length<12)return json({error:"أدخل رابط TikTok صحيحاً ووصفاً كافياً للأدلة."},400,origin);
  if(!env.AI)return json({error:"لم يتم ربط Cloudflare Workers AI بعد."},503,origin);
  const prompt="حلل وصف واقعة ومحتوى عام على TikTok بحياد. لا تفترض مخالفة دون دليل. أعد JSON فقط بمفاتيح category, confidence, rationale, evidence_gaps, complaint_draft, human_review_required. الفئات المقترحة: harassment, bullying, hateful_conduct, unclear. إذا لم تدعم الأدلة تصنيفاً واضحاً فاختر unclear ولا تخترع ادعاءات. الوصف: "+evidence+" الرابط: "+url;
  const result=await env.AI.run("@cf/meta/llama-3.1-8b-instruct",{messages:[{role:"system",content:"أنت مساعد فرز ومراجعة أدلة. لا تنشئ اتهامات غير مثبتة. أخرج JSON صالحاً فقط."},{role:"user",content:prompt}],max_tokens:700});
  let raw=result.response||result.output_text||"";let parsed;try{parsed=JSON.parse(raw.replace(/^```json|^```| ```$/g,"").trim())}catch{parsed={category:"unclear",confidence:0,rationale:raw,evidence_gaps:["تعذر قراءة النتيجة المنظمة"],complaint_draft:"يرجى مراجعة المحتوى والأدلة المرفقة وفق سياسات TikTok.",human_review_required:true}}
  return json({analysis:parsed,provider:"Cloudflare Workers AI",requires_human_review:true},200,origin)
 }
 if(path==="/api/reports"&&req.method==="GET"){const rows=await env.DB.prepare("SELECT id,source_url,evidence,category,analysis_json,complaint_draft,status,created_at FROM reports WHERE owner_id=? ORDER BY created_at DESC LIMIT 100").bind(user.sub).all();return json({reports:rows.results},200,origin)}
 if(path==="/api/reports"&&req.method==="POST"){
  const {url,evidence,analysis}=await req.json();if(!url||!evidence||!analysis)return json({error:"بيانات البلاغ غير مكتملة."},400,origin);
  const id="DR-"+crypto.randomUUID();await env.DB.prepare("INSERT INTO reports(id,owner_id,source_url,evidence,category,analysis_json,complaint_draft,status) VALUES(?,?,?,?,?,?,?,'under_review')").bind(id,user.sub,url,evidence,analysis.category||"unclear",JSON.stringify(analysis),analysis.complaint_draft||"").run();return json({id,status:"under_review"},201,origin)
 }
 if(path==="/api/accounts"&&req.method==="GET"){const rows=await env.DB.prepare("SELECT id,label,profile_url,created_at FROM accounts WHERE owner_id=? ORDER BY created_at DESC").bind(user.sub).all();return json({accounts:rows.results,count:rows.results.length},200,origin)}
 if(path==="/api/accounts"&&req.method==="POST"){const {label,url}=await req.json();if(!label)return json({error:"اسم الحساب مطلوب."},400,origin);const id=crypto.randomUUID();await env.DB.prepare("INSERT INTO accounts(id,owner_id,label,profile_url) VALUES(?,?,?,?)").bind(id,user.sub,label,url||null).run();return json({id},201,origin)}
 return json({error:"المسار غير موجود."},404,origin)
 }catch(e){return json({error:"حدث خطأ داخلي.",detail:env.ENVIRONMENT==="development"?String(e):undefined},500,origin)}
}};
