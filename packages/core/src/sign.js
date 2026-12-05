const enc=new TextEncoder();
async function key(secret){return crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);}
function b64(bytes){let s="";for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");}
function un64(s){s=s.replace(/-/g,"+").replace(/_/g,"/");s+="=".repeat((4-s.length%4)%4);return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
export async function sign(id,exp,secret){return b64(new Uint8Array(await crypto.subtle.sign("HMAC",await key(secret),enc.encode(`${id}.${exp}`))));}
export async function verify(id,exp,sig,secret){if(!/^\d+$/.test(exp)||Number(exp)<Math.floor(Date.now()/1000))return false;return crypto.subtle.verify("HMAC",await key(secret),un64(sig),enc.encode(`${id}.${exp}`));}
