import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const ACCESS_COOKIE="estate_access";
export const ACCESS_AGE=30*86400;
export function accessRequired(env:Record<string,string|undefined>=process.env) {
  // Public access is an explicit deployment choice, not a missing-password fallback.
  if(env.DEMO_PUBLIC_ACCESS==="1")return false;
  return !!env.DEMO_ACCESS_PASSWORD||env.REQUIRE_ACCESS_PASSWORD==="1"||!!env.RAILWAY_PROJECT_ID;
}
export function accessReady() { return !!process.env.DEMO_ACCESS_PASSWORD&&!!process.env.DEMO_SESSION_SECRET; }
export function passwordMatches(value:string,expected=process.env.DEMO_ACCESS_PASSWORD??"") {
  return !!expected&&timingSafeEqual(createHash("sha256").update(value).digest(),createHash("sha256").update(expected).digest());
}
export function createAccessSession(secret=process.env.DEMO_SESSION_SECRET??"",now=Date.now()) {
  if(!secret)throw new Error("访问保护尚未配置。");
  const body=Buffer.from(JSON.stringify({exp:Math.floor(now/1000)+ACCESS_AGE,nonce:randomBytes(16).toString("hex")})).toString("base64url");
  return `${body}.${createHmac("sha256",secret).update(body).digest("base64url")}`;
}
export function validAccessSession(token:string|undefined,secret=process.env.DEMO_SESSION_SECRET??"",now=Date.now()) {
  if(!token||!secret||token.length>1024)return false;
  try{
    const parts=token.split(".");if(parts.length!==2)return false;
    const [body,signature]=parts,expected=createHmac("sha256",secret).update(body).digest();
    const actual=Buffer.from(signature,"base64url");if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return false;
    const {exp,nonce}=JSON.parse(Buffer.from(body,"base64url").toString());
    return typeof nonce==="string"&&Number.isInteger(exp)&&exp>now/1000&&exp<=now/1000+ACCESS_AGE+60;
  }catch{return false;}
}
export function appOrigin() {
  const value=process.env.APP_URL??(process.env.RAILWAY_PUBLIC_DOMAIN?`https://${process.env.RAILWAY_PUBLIC_DOMAIN}`:undefined);
  if(!value)return null;
  try{const url=new URL(value);return ["http:","https:"].includes(url.protocol)&&!url.username&&!url.password&&url.pathname==="/"&&!url.search&&!url.hash?url.origin:null;}catch{return null;}
}
export function allowCloudRequest(host:string|null,origin:string|null,mutation=false,expected=appOrigin()) {
  if(!host||!expected)return false;
  try{const url=new URL(expected);return url.protocol==="https:"&&host===url.host&&(!mutation||origin===url.origin);}catch{return false;}
}
