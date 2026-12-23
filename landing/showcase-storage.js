(()=>{
 // The showcase applies only to this document. No persistent storage reads or writes.
 const data=new Map();
 const storage={getItem:k=>data.has(String(k))?data.get(String(k)):null,setItem:(k,v)=>data.set(String(k),String(v)),removeItem:k=>data.delete(String(k)),clear:()=>data.clear(),key:i=>[...data.keys()][i]??null,get length(){return data.size}};
 for(const name of ['localStorage','sessionStorage']) Object.defineProperty(window,name,{configurable:true,get:()=>storage});
 // Never request actual system notification permission from a simulated showcase.
 try{Object.defineProperty(window,'Notification',{value:class {static permission='denied';static requestPermission(){return Promise.resolve('denied')}},configurable:true});}catch{}
})();
