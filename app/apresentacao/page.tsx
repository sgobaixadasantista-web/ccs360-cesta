'use client';
import {useEffect,useState,useRef} from 'react';
import {createClient,type SupabaseClient,type Session} from '@supabase/supabase-js';
type Person={beneficiario_id:string;nome:string;entregue:boolean;quantidade:number};
type Entry={id:string;name:string;date:string;path:string;url:string};
type Cached={url:string;expires:number};
function displayName(name:string){const parts=name.trim().split(/\s+/).filter(Boolean);let end=Math.min(2,parts.length);if(parts.length>2&&/^(de|da|do|das|dos)$/i.test(parts[1]))end=3;return parts.slice(0,end).join(' ').toLocaleUpperCase('pt-BR')}
export default function Presentation(){
 const [db,setDb]=useState<SupabaseClient|null>(null),[session,setSession]=useState<Session|null>(null),[ready,setReady]=useState(false),[allowed,setAllowed]=useState(false),[loaded,setLoaded]=useState(false);
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[entries,setEntries]=useState<Entry[]>([]),[total,setTotal]=useState(0),[query,setQuery]=useState(''),[selected,setSelected]=useState<string|null>(null),[tv,setTv]=useState(false),[page,setPage]=useState(0);
 const cache=useRef<Record<string,Cached>>({}),root=useRef<HTMLElement>(null),close=useRef<HTMLButtonElement>(null),trigger=useRef<HTMLElement|null>(null);
 useEffect(()=>{const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key){setError('Configuração indisponível.');setReady(true);return}const client=createClient(url,key);setDb(client);client.auth.getSession().then(({data})=>{setSession(data.session);setReady(true)});const {data:{subscription}}=client.auth.onAuthStateChange((_e,s)=>setSession(s));return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{setAllowed(false);setLoaded(false);setEntries([]);setTotal(0);setSelected(null);cache.current={};if(!db||!session)return;const client=db;let live=true,running=false;async function load(){if(!live||running)return;running=true;try{
 const auth=await client.rpc('cestas_autorizado');if(!live)return;if(auth.error||auth.data!==true){setAllowed(false);setEntries([]);setTotal(0);setSelected(null);cache.current={};setError('Acesso não autorizado.');return}setAllowed(true);
 const list=await client.rpc('cestas_consultar');if(list.error)throw list.error;const people=((list.data||[]) as Person[]).filter(p=>p.entregue);const unique=Array.from(new Map(people.map(p=>[p.beneficiario_id,p])).values());const next:Entry[]=[];let failed=0;
 for(let i=0;i<unique.length&&live;i+=8){const batch=await Promise.all(unique.slice(i,i+8).map(async p=>{try{const detail=await client.rpc('cestas_detalhe',{p_beneficiario:p.beneficiario_id});if(detail.error)throw detail.error;const d=detail.data?.[0];if(!d?.foto_path)return null;const path=String(d.foto_path);let item=cache.current[path];if(!item||item.expires<Date.now()+60000){const signed=await client.storage.from('cestas-evidencias').createSignedUrl(path,300,{transform:{width:900,height:1200,resize:'contain',quality:85}});if(!live)return null;if(signed.error||!signed.data?.signedUrl)throw Error('Foto indisponível');item={url:signed.data.signedUrl,expires:Date.now()+300000};cache.current[path]=item}return {id:p.beneficiario_id,name:p.nome,date:String(d.entregue_em||''),path,url:item.url}}catch{failed++;return null}}));for(const item of batch)if(item)next.push(item)}
 if(!live)return;setEntries(previous=>{const valid=new Set(unique.map(p=>p.beneficiario_id));const merged=new Map(previous.filter(p=>valid.has(p.id)&&cache.current[p.path]?.expires>Date.now()).map(p=>[p.id,p]));for(const p of next)merged.set(p.id,p);return Array.from(merged.values()).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id))});setTotal(unique.reduce((n,p)=>n+Number(p.quantidade||0),0));setLoaded(true);setError(failed?'Algumas fotografias estão indisponíveis. Nova tentativa automática.':'');
 }catch{if(live)setError('Falha na atualização. Nova tentativa automática em 30 segundos.')}finally{running=false}}void load();const timer=window.setInterval(load,30000);window.addEventListener('focus',load);return()=>{live=false;window.clearInterval(timer);window.removeEventListener('focus',load)}},[db,session?.user.id]);
 async function login(e:React.FormEvent){e.preventDefault();if(!db)return;setBusy(true);setError('');try{const r=await db.auth.signInWithPassword({email,password});if(r.error)throw r.error;setPassword('')}catch{setError('Não foi possível entrar.')}finally{setBusy(false)}}
 const filtered=entries.filter(e=>e.name.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(query.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'')));
 const pages=Math.max(1,Math.ceil(filtered.length/4));const visible=tv?filtered.slice((page%pages)*4,(page%pages)*4+4):filtered;const current=entries.find(e=>e.id===selected);
 useEffect(()=>{if(!tv)return;const timer=window.setInterval(()=>setPage(p=>(p+1)%pages),12000);return()=>window.clearInterval(timer)},[tv,pages]);
 useEffect(()=>{if(!selected)return;close.current?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setSelected(null);trigger.current?.focus()}if(e.key==='Tab'){e.preventDefault();close.current?.focus()}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[selected]);
 useEffect(()=>{const change=()=>{if(!document.fullscreenElement)setTv(false)};document.addEventListener('fullscreenchange',change);return()=>document.removeEventListener('fullscreenchange',change)},[]);
 async function toggleTV(){if(tv){setTv(false);if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});return}setQuery('');setPage(0);setTv(true);await root.current?.requestFullscreen?.().catch(()=>{})}
 function dismiss(){setSelected(null);trigger.current?.focus()}
 function logo(){return <img className="rumo-logo" src="/rumo-logo.webp" alt="Rumo" width={185} height={42}/>}
 return <main ref={root} className={'presentation'+(tv?' tv':'')}>
 <style>{`
 .presentation{max-width:none;min-height:100dvh;padding:0 0 40px;background:#f0f3f5;overflow:auto}
 .presentation .pres-header{background:#fff;color:#0b2942;padding:18px clamp(16px,4vw,64px);border-top:7px solid #0b2942;position:relative;gap:12px;flex-wrap:wrap}
 .presentation .pres-header:before{content:'';position:absolute;top:-7px;left:0;width:29%;height:7px;background:#f58220}
 .presentation .rumo-word{font-family:Arial,sans-serif;font-weight:800;font-size:clamp(24px,3vw,42px);letter-spacing:-.075em;color:#003b63;line-height:1;white-space:nowrap}
 .presentation .rumo-logo{display:block;width:clamp(100px,12vw,185px);height:auto;object-fit:contain;flex-shrink:0}.presentation .pres-card-head .rumo-logo{width:30%;max-width:185px;min-width:70px;height:auto}
 .presentation .pres-hero{background:#0b2942;color:white;padding:clamp(22px,4vw,60px) clamp(16px,4vw,64px);display:flex;justify-content:space-between;align-items:center;gap:24px;flex-wrap:wrap}
 .presentation .pres-hero h1{font-size:clamp(25px,3vw,44px);max-width:780px;margin:8px 0}
 .presentation .pres-hero p{margin:0;color:#d7e4ee}
 .presentation .pres-count{border-left:3px solid #f58220;padding:8px 22px;min-width:180px}
 .presentation .pres-count strong{font-size:clamp(40px,5vw,70px);display:block;line-height:1}
 .presentation .pres-body{padding:24px clamp(16px,4vw,64px);max-width:2200px;margin:auto}
 .presentation .pres-tools{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:24px}
 .presentation .pres-tools input{max-width:380px}
 .presentation .pres-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:24px;align-items:start}
 .presentation .pres-card{filter:drop-shadow(0 7px 9px #0b294226);min-width:0}
 .presentation .pres-frame{background:white;clip-path:polygon(0 0,100% 0,100% 93%,91% 100%,9% 100%,0 93%);padding:0 2.6% 2.8%;position:relative}
 .presentation .pres-frame:before{content:'';display:block;height:6px;background:linear-gradient(to right,#f58220 0 29%,#0b2942 29% 100%);margin:0 -2.8%}
 .presentation .pres-card-head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:56px;padding:9px 0}
 .presentation .pres-card-head .rumo-word{font-size:clamp(26px,3vw,44px)}
 .presentation .pres-name{font-weight:750;text-align:right;font-size:clamp(13px,1.25vw,19px);overflow-wrap:anywhere}
 .presentation .pres-photo{display:block;width:100%;aspect-ratio:474/551;min-height:0;background:#e5ebee;padding:0;border-radius:0;clip-path:polygon(0 0,100% 0,100% 93%,92% 100%,8% 100%,0 93%);overflow:hidden}
 .presentation .pres-photo img{width:100%;height:100%;object-fit:contain;display:block}
 .presentation .pres-photo:focus-visible{outline:4px solid #f58220;outline-offset:-4px}
 .presentation .pres-header button,.presentation .pres-tools button{width:auto;min-height:40px;background:#0b2942;color:white}
 .presentation .pres-dialog{position:fixed;inset:0;background:#071c2deF;z-index:1000;display:flex;align-items:center;justify-content:center;padding:16px}
 .presentation .pres-dialog-inner{display:flex;flex-direction:column;align-items:center;gap:12px;max-width:95vw;max-height:95dvh;color:white}
 .presentation .pres-dialog img{max-width:90vw;max-height:77dvh;object-fit:contain}
 .presentation .pres-dialog button{width:auto;background:white;color:#0b2942}
 .presentation.tv .pres-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
 .presentation.tv .pres-hero{padding-top:18px;padding-bottom:18px}
 .presentation.tv .pres-tools input{display:none}
 @media(max-width:800px){.presentation.tv .pres-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
 `}</style>
 <header className="pres-header">{logo()}<div style={{fontWeight:700,letterSpacing:'.08em'}}>NATAL 2026</div>{session&&<button onClick={()=>db?.auth.signOut()}>Sair</button>}</header>
 <div className="pres-hero"><div><small style={{color:'#f58220',fontWeight:800}}>CAMPANHA DE NATAL 2026</small><h1>Quem faz a diferença merece celebrar.</h1><p>Momentos de reconhecimento e valorização.</p></div>{allowed&&loaded&&<div className="pres-count"><strong>{total.toLocaleString('pt-BR')}</strong>Cestas entregues</div>}</div>
 <section className="pres-body">{error&&<p role="status" className="notice">{error}</p>}{!ready?<p>Carregando…</p>:!session?<form className="card" style={{maxWidth:420,margin:'auto'}} onSubmit={login}><h2>Acesso à apresentação</h2><label htmlFor="pres-email">E-mail</label><input id="pres-email" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/><label htmlFor="pres-pass">Senha</label><input id="pres-pass" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/><button disabled={busy||!db} style={{marginTop:16}}>Entrar</button></form>:!allowed?<p>Validando autorização…</p>:<><div className="pres-tools"><h2 style={{margin:0}}>Momentos de reconhecimento</h2><input aria-label="Pesquisar colaborador" placeholder="Pesquisar nome" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/><button onClick={toggleTV}>{tv?'Sair do modo TV':'Modo TV / tela cheia'}</button></div><div className="pres-grid">{visible.map(e=><article key={e.id} className="pres-card"><div className="pres-frame"><div className="pres-card-head">{logo()}<span className="pres-name">{displayName(e.name)}</span></div><button className="pres-photo" aria-label={'Ampliar fotografia de '+displayName(e.name)} onClick={event=>{trigger.current=event.currentTarget;setSelected(e.id)}}><img src={e.url} alt={'Entrega de '+displayName(e.name)} loading="lazy" decoding="async" referrerPolicy="no-referrer"/></button></div></article>)}</div>{!visible.length&&<p>{!loaded?'Carregando fotografias…':query?'Nenhum nome localizado.':'Nenhuma fotografia disponível.'}</p>}</>}</section>
 {allowed&&current&&<div className="pres-dialog" role="dialog" aria-modal="true" aria-label={'Fotografia de '+displayName(current.name)} onClick={dismiss}><div className="pres-dialog-inner" onClick={e=>e.stopPropagation()}><strong>{displayName(current.name)}</strong><img src={current.url} alt={'Entrega de '+displayName(current.name)} referrerPolicy="no-referrer"/><button ref={close} onClick={dismiss}>Fechar</button></div></div>}</main>
}
