const databaseName='wetland-commons-scenarios';

function openArchive(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(databaseName,1);
  request.onupgradeneeded=()=>request.result.createObjectStore('maps',{keyPath:'id'});
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('The archive is open in another tab.'));
 });
}

async function accessArchive(mode,operation){
 const db=await openArchive();
 try{
  return await new Promise((resolve,reject)=>{
   const transaction=db.transaction('maps',mode);
   const request=operation(transaction.objectStore('maps'));
   transaction.oncomplete=()=>resolve(request.result);
   transaction.onabort=()=>reject(transaction.error);
  });
 }finally{
  db.close();
 }
}

export function storeMap(entry){
 return accessArchive('readwrite',maps=>maps.put(entry));
}

export function readMaps(){
 return accessArchive('readonly',maps=>maps.getAll());
}
