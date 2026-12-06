// Credentials are stored separately from rooms/settings and never included in JSON backups.
export async function openCredentialStore(user){
 const db=await new Promise((resolve,reject)=>{const request=indexedDB.open('observer-st-credentials-v1-'+encodeURIComponent(user),1);request.onupgradeneeded=()=>request.result.createObjectStore('keys',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
 return {
  load(){return new Promise((resolve,reject)=>{const tx=db.transaction('keys','readonly'),r=tx.objectStore('keys').getAll();tx.oncomplete=()=>resolve(new Map(r.result.map(row=>[row.id,row.value])));tx.onabort=()=>reject(tx.error);});},
  save(entries){return new Promise((resolve,reject)=>{const tx=db.transaction('keys','readwrite'),store=tx.objectStore('keys');store.clear();for(const [id,value] of entries)if(value)store.put({id,value});tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});}
 };
}
