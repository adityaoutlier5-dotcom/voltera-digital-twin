import {apiFetch, remote} from './endpoint';
import {createContext,useState,useEffect,type ReactNode} from 'react';

type User={name:string;role:string;protected:boolean};
export const Account=createContext<User>({name:'',role:'viewer',protected:false});

export function Gate({children}:{children:ReactNode}){
 const [user,set]=useState<User|null>(),[message,note]=useState('');
 useEffect(()=>{
  async function check(){
   try{
    const res=await apiFetch('/api/accounts/me',{cache:'no-store'});
    if(!res.ok)throw Error(remote?'Waiting for the simulation service. Retrying…':'Server version mismatch. Run START.bat from the latest folder.');
    set(await res.json());note('');
   }catch(e){note(String(e))}
  }
  void check();
  const timer=setInterval(check,user===undefined?12000:30000);
  return ()=>clearInterval(timer);
 },[user===undefined]);
 async function login(data:FormData){
  try{
   const res=await apiFetch('/api/accounts/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:data.get('name'),password:data.get('password')})});
   if(!res.ok){note(res.status===429?'Try again in one minute.':'Sign-in failed.');return}
   set(await res.json());note('');
  }catch(e){note(String(e))}
 }
 if(user===undefined)return <main role="status" style={{display:'grid',placeContent:'center',minHeight:'100vh',background:'#08131d',color:'#def2f3',textAlign:'center'}}>
  <h1 style={{letterSpacing:6,color:'#b6e66d'}}>VOLTERA</h1>
  <p>{remote?'Starting the shared hydrogen simulation…':'Connecting to VOLTERA…'}</p>
  {remote&&<p>First launch after inactivity can take a minute. This page will retry automatically.</p>}
  {message&&<p>{message}</p>}</main>;
 if(!user)return <form className="panel" style={{margin:'12vh auto',maxWidth:420}} onSubmit={e=>{e.preventDefault();void login(new FormData(e.currentTarget))}}>
 <h2>VOLTERA · Sign in</h2><div className="actions"><input aria-label="Account" required name="name" placeholder="Account" autoComplete="username"/>
 <input aria-label="Password" type="password" name="password" required placeholder="Password" autoComplete="current-password"/><button>Sign in</button></div><p role="alert">{message}</p></form>;
 return <Account.Provider key={user.name} value={user}>{children}
 {user.protected&&<button style={{position:'fixed',bottom:10,right:14,zIndex:100}} onClick={async()=>{const r=await apiFetch('/api/accounts/logout',{method:'POST'});if(r.ok)set(null)}}>{user.name} · Sign out</button>}
 </Account.Provider>
}
