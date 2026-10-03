const loopback=(hostname:string)=>["localhost","127.0.0.1","[::1]"].includes(hostname);
export function isPrivateIPv4(hostname:string) {
  if(!/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname))return false;
  const [a,b,...rest]=hostname.split(".").map(Number);
  return [a,b,...rest].every(n=>n>=0&&n<=255)&&(a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168));
}
export function allowLocalRequest(url:string,host:string|null,origin:string|null,mutation=false,lanOrigin=process.env.COLLECTOR_LAN_ORIGIN){
  try{
    const internal=new URL(url),actual=new URL(`http://${host??""}`);
    if(actual.username||actual.password||actual.pathname!=="/"||actual.search||actual.hash)return false;
    const lan=lanOrigin?new URL(lanOrigin):null;
    const validLan=lan&&lan.protocol==="http:"&&isPrivateIPv4(lan.hostname)&&!lan.username&&!lan.password&&lan.pathname==="/"&&!lan.search&&!lan.hash;
    const local=loopback(internal.hostname)&&loopback(actual.hostname);
    const configuredLan=validLan&&actual.origin===lan.origin&&(loopback(internal.hostname)||internal.hostname===lan.hostname);
    if(!local&&!configuredLan)return false;
    if(!mutation)return true;
    if(!origin)return false;
    const caller=new URL(origin);
    // Next.js may normalize nextUrl to localhost; the HTTP Host identifies the browser origin.
    return caller.protocol==="http:"&&caller.host===actual.host&&!caller.username&&!caller.password;
  }catch{return false;}
}
