const cors = (origin) => ({
 "Access-Control-Allow-Origin": origin || "*",
 "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
 "Access-Control-Allow-Headers": "Content-Type,Authorization",
 "Vary": "Origin"
});
const json=(data,status=200,origin="*")=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8",...cors(origin)}});
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll("+","-").replaceAll("/","_").replace(/=+$/g,"");
const fromB64u=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
async function key(env){return crypto.subtle.importKey("raw",new TextEncoder().encode(env.JWT_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"])}
async function token(payload,env){const h=b64u(new TextEncoder().encode(JSON.stringify({alg:"HS256",typ:"JWT"})));const p=b64u(new TextEncoder().encode(JSON.stringify(payload)));const input=h+"."+p;const sig=await crypto.subtle.sign("HMAC",await key(env),new TextEncoder().encode(input));return input+"."+b64u(sig)}
async function auth(req,env){const t=(req.headers.get("Authorization")||"").replace(/^Bearer /i,"");if(!t)return null;const [h,p,s]=t.split(".");if(!h||!p||!s)return null;const ok=await crypto.subtle.verify("HMAC",await key(env),fromB64u(s),new TextEncoder().encode(h+"."+p));if(!ok)return null;const u=JSON.parse(new TextDecoder().decode(fromB64u(p)));return u.exp>Date.now()/1000?u:null}
async function hashPassword(password,salt,iterations=100000){const material=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:new TextEncoder().encode(salt),iterations,hash:"SHA-256"},material,256);return b64u(bits)}
export default {async fetch(req,env){
 const origin=req.headers.get("Origin")||"*";if(req.method==="OPTIONS")return new Response(null,{headers:cors(origin)});
 try{
 const u=new URL(req.url),path=u.pathname;
 if(path==="/api/health"){let database="unavailable",usersTable="unchecked";try{await env.DB.prepare("SELECT 1 AS ok").first();database="connected";await env.DB.prepare("SELECT id FROM users LIMIT 1").first();usersTable="ready"}catch(e){console.error("DARK health database check failed",String(e));if(database==="connected")usersTable="error"}const jwtConfigured=typeof env.JWT_SECRET==="string"&&env.JWT_SECRET.length>0;const ok=database==="connected"&&usersTable==="ready"&&jwtConfigured;return json({ok,service:"DARK EMPEROR · DARK REPORTS API",database,users_table:usersTable,jwt_configured:jwtConfigured,ai:!!env.AI},ok?200:503,origin);}
 if(path==="/api/register"&&req.method==="POST"){
  const {email,password}=await req.json();if(!email||!/^\S+@\S+\.\S+$/.test(email)||!password||password.length<12)return json({error:"استخدم بريداً صحيحاً وكلمة مرور لا تقل عن 12 حرفاً."},400,origin);
  if(!env.DB)return json({error:"قاعدة البيانات غير مربوطة بالخدمة.",code:"DB_BINDING_MISSING"},503,origin);
  if(!env.JWT_SECRET)return json({error:"إعداد أمان تسجيل الدخول غير مكتمل على الخادم.",code:"JWT_SECRET_MISSING"},503,origin);
  const normalizedEmail=email.trim().toLowerCase();
  let existing;
  try{existing=await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(normalizedEmail).first()}
  catch(e){console.error("DARK register lookup failed",String(e));return json({error:"تعذر قراءة جدول المستخدمين في قاعدة البيانات.",code:"REGISTER_DB_READ_FAILED"},503,origin)}
  if(existing)return json({error:"هذا البريد مسجل بالفعل. استخدم تسجيل الدخول.",code:"EMAIL_EXISTS"},409,origin);
  const id=crypto.randomUUID(),salt=crypto.randomUUID();
  let pw;try{pw=await hashPassword(password,salt)}catch(e){console.error("DARK register password hashing failed",String(e));return json({error:"تعذر تجهيز كلمة المرور على الخادم.",code:"REGISTER_HASH_FAILED"},500,origin)}
  try{await env.DB.prepare("INSERT INTO users(id,email,password_hash,role) VALUES(?,?,?,'customer')").bind(id,normalizedEmail,salt+":"+pw).run()}
  catch(e){console.error("DARK register database insert failed",String(e));return json({error:"تعذر حفظ الحساب في قاعدة البيانات. راجع إعداد الجدول.",code:"REGISTER_DB_WRITE_FAILED"},500,origin)}
  let jwt;try{jwt=await token({sub:id,email:normalizedEmail,role:"customer",exp:Date.now()/1000+86400*7},env)}catch(e){console.error("DARK register token signing failed",String(e));return json({error:"الحساب حُفظ لكن تعذر إنشاء جلسة الدخول. راجع إعداد JWT.",code:"REGISTER_TOKEN_FAILED"},500,origin)}
  return json({token:jwt,user:{id,email:normalizedEmail,role:"customer"}},201,origin)
 }
 if(path==="/api/login"&&req.method==="POST"){
  const {email,password}=await req.json();if(!env.DB)return json({error:"قاعدة البيانات غير مربوطة بالخدمة.",code:"DB_BINDING_MISSING"},503,origin);if(!env.JWT_SECRET)return json({error:"إعداد أمان تسجيل الدخول غير مكتمل على الخادم.",code:"JWT_SECRET_MISSING"},503,origin);
  let row;try{row=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind((email||"").trim().toLowerCase()).first()}catch(e){console.error("DARK login database lookup failed",String(e));return json({error:"تعذر الوصول إلى جدول المستخدمين.",code:"LOGIN_DB_READ_FAILED"},503,origin)}
  if(!row)return json({error:"لا يوجد حساب بهذا البريد. أنشئ حساباً جديداً أولاً.",code:"USER_NOT_FOUND"},404,origin);
  const [salt,stored]=String(row.password_hash||"").split(":");if(!salt||!stored)return json({error:"بيانات الحساب تحتاج مراجعة.",code:"INVALID_PASSWORD_RECORD"},500,origin);
  let candidate;try{candidate=await hashPassword(password||"",salt,100000);if(candidate!==stored)candidate=await hashPassword(password||"",salt,210000)}catch(e){console.error("DARK login password verification failed",String(e));return json({error:"تعذر التحقق من كلمة المرور على الخادم.",code:"LOGIN_HASH_FAILED"},500,origin)}
  if(candidate!==stored)return json({error:"كلمة المرور غير صحيحة.",code:"INVALID_CREDENTIALS"},401,origin);
  let jwt;try{jwt=await token({sub:row.id,email:row.email,role:row.role,exp:Date.now()/1000+86400*7},env)}catch(e){console.error("DARK login token signing failed",String(e));return json({error:"تم التحقق من الحساب لكن تعذر إنشاء جلسة الدخول. راجع إعداد JWT.",code:"LOGIN_TOKEN_FAILED"},500,origin)}
  return json({token:jwt,user:{id:row.id,email:row.email,role:row.role}},200,origin)
 }
 const user=await auth(req,env);if(!user)return json({error:"يلزم تسجيل الدخول."},401,origin);
 if(path==="/api/ops/engineer"&&req.method==="GET"){
  const tables=["users","accounts","reports","customers","subscriptions","data_sources","jobs","audit_events","ai_proposals","agency_accounts","account_authorizations","emperor_reports","emperor_report_account_links","ops_health_checks"];
  const checks=[];
  for(const table of tables){
   try{const row=await env.DB.prepare("SELECT COUNT(*) AS n FROM "+table).first();checks.push({name:table,status:"ok",detail:"متاح · "+Number(row?.n||0)+" سجل"})}
   catch{checks.push({name:table,status:"missing_or_error",detail:"الجدول غير متاح أو يحتاج مراجعة"})}
  }
  const dbOk=checks.every(x=>x.status==="ok");
  const aiOk=!!env.AI;
  let aiReview="تم فحص البنية الأساسية.";
  if(aiOk){
   try{
    const compact=checks.map(x=>({table:x.name,status:x.status,count:x.status==="ok"?Number((x.detail.match(/\d+/)||["0"])[0]):null}));
    const review=await env.AI.run("@cf/meta/llama-3.1-8b-instruct",{messages:[
     {role:"system",content:"أنت مهندس تشغيل لمنصة برمجية. قيّم نتائج فحص الجداول فقط. لا تدّعِ فحص خدمات خارج النتائج. اكتب ملخصاً عربياً موجزاً مع المخاطر والخطوة التالية، ولا تنفذ تغييرات."},
     {role:"user",content:JSON.stringify({database:dbOk?"reachable":"partial",tables:compact})}
    ],max_tokens:300});
    aiReview=review.response||review.output_text||aiReview;
   }catch{aiReview="ميزة AI مرتبطة لكن تعذر إكمال مراجعة المهندس في هذه المحاولة."}
  }
  const overall=dbOk&&aiOk?"healthy":"attention";
  try{await env.DB.prepare("INSERT INTO ops_health_checks(id,service,status,database_status,details_json) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),"dark-emperor-pages",overall,dbOk?"connected":"partial",JSON.stringify({ai:aiOk,checks})).run()}catch{}
  return json({ok:dbOk,summary:overall==="healthy"?"فحص المهندس اكتمل: القاعدة والجداول الأساسية والذكاء الاصطناعي متاحة.":"فحص المهندس اكتمل ويحتاج مراجعة بعض المكونات.",database:dbOk?"connected":"partial",ai:aiOk,checks,ai_review:aiReview},200,origin)
 }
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
 }catch(e){console.error("DARK API request failed",{path:new URL(req.url).pathname,error:String(e)});return json({error:"تعذر إكمال العملية بسبب خطأ داخلي في الخادم.",code:"INTERNAL_SERVER_ERROR"},500,origin)}
}};
