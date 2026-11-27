// Squish Sprint app: online play through Firebase instead of claude.ai.
// It gives the game the same small API it uses on claude.ai (room, user, db), so the game code is unchanged.
//   room  -> /presence/<peer>  {by: uid, p: JSON string of the player's state}  removed when the tab closes
//   db    -> /db/<path>        (config/owner, config/brothers)
//   user  -> anonymous sign-in: every browser gets its own id; the owner is the browser that claimed the game
(function(){
  const cfg=window.SQUISH_FIREBASE;
  if(!cfg||!cfg.apiKey||!window.firebase){window.claude={use:async()=>null};return;}

  let initP=null,ok=false,uid=null,rtdb=null,peerId=null,myRef=null,conn=false,ownerId=null;
  const peers=new Map(),peerFns=new Set(),connFns=new Set();let snap=Object.freeze([]);
  let mine={},pending=false,lastWrite=0,timer=0;

  // a player in a game sends updates several times a second; one that has gone quiet for 15s is a leftover, not a player
  const STALE=15000;
  const live=p=>p.isMe||!(p.presence&&p.presence.g===1)||Date.now()-p.updatedAt<STALE;
  setInterval(()=>{if([...peers.values()].some(p=>!live(p))||snap.length!==[...peers.values()].filter(live).length)rebuild();},3000);
  function rebuild(){
    snap=Object.freeze([...peers.values()].filter(live).map(p=>Object.freeze({...p})));
    for(const f of peerFns){try{f({peers:snap});}catch(e){}}
  }
  function readPeer(s){
    const v=s.val();if(!v||typeof v.p!=='string'||typeof v.by!=='string')return null;
    let pr=null;try{pr=JSON.parse(v.p);}catch(e){return null;}
    const me=s.key===peerId;
    return {peer:s.key,by:v.by,isMe:me,sameTab:me,kind:'viewer',guest:false,presence:Object.freeze(pr),updatedAt:Date.now()};
  }
  function write(){
    timer=0;if(!myRef||!conn)return;lastWrite=Date.now();pending=false;
    const u=firebase.auth().currentUser;if(u)uid=u.uid;
    myRef.set({by:uid,p:JSON.stringify(mine),h:Math.floor(Date.now()/5000)}).catch(()=>{});
  }
  function schedule(){ // at most ~8 writes a second, to stay inside Firebase's free plan
    pending=true;if(timer)return;const wait=Math.max(0,120-(Date.now()-lastWrite));timer=setTimeout(write,wait);
  }

  function init(){
    if(initP)return initP;
    initP=(async()=>{
      firebase.initializeApp(cfg);
      const auth=firebase.auth();
      // reuse this browser's saved player id; only make a new one the very first time
      await new Promise(res=>{const un=auth.onAuthStateChanged(()=>{un();res();});});
      if(!auth.currentUser)await auth.signInAnonymously();
      uid=auth.currentUser.uid;
      auth.onAuthStateChanged(u=>{if(!u||u.uid===uid)return;uid=u.uid; // another tab signed in: follow it with a fresh presence entry
        if(!myRef)return;const old=myRef;peerId=rtdb.ref('presence').push().key;myRef=rtdb.ref('presence/'+peerId);
        if(conn){myRef.onDisconnect().remove();if(Object.keys(mine).length)write();}});
      rtdb=firebase.database();
      const ownRef=rtdb.ref('db/config/owner');
      if(location.hash==='#claim'){ // the owner opens the site once with #claim to become the owner
        try{await ownRef.transaction(cur=>cur?undefined:{id:uid});}catch(e){}
        history.replaceState(null,'',location.pathname+location.search);
      }
      ownRef.on('value',s=>{const v=s.val();ownerId=v&&typeof v.id==='string'?v.id:null;});
      try{const v=(await ownRef.get()).val();ownerId=v&&v.id||null;}catch(e){}

      peerId=rtdb.ref('presence').push().key;myRef=rtdb.ref('presence/'+peerId);
      rtdb.ref('.info/connected').on('value',s=>{
        conn=!!s.val();
        if(conn){myRef.onDisconnect().remove();if(Object.keys(mine).length)write();}
        for(const f of connFns){try{f(conn);}catch(e){}}
      });
      const pres=rtdb.ref('presence');
      const put=s=>{const p=readPeer(s);if(p)peers.set(s.key,p);else peers.delete(s.key);rebuild();};
      pres.on('child_added',put);pres.on('child_changed',put);
      pres.on('child_removed',s=>{peers.delete(s.key);rebuild();});
      addEventListener('pagehide',()=>{try{myRef.remove();}catch(e){}});
      ok=true;
    })().catch(e=>{console.warn('Online play unavailable:',e);ok=false;});
    return initP;
  }

  const room={
    peers:()=>snap,
    onPeers(f){peerFns.add(f);setTimeout(()=>f({peers:snap}),0);return()=>peerFns.delete(f);},
    onConnection(f,lost){connFns.add(f);setTimeout(()=>f(conn),0);return()=>connFns.delete(f);},
    connected:()=>conn,
    async presence(patch){for(const k in patch){if(patch[k]===null||patch[k]===undefined)delete mine[k];else mine[k]=patch[k];}schedule();},
    async emit(){},on(){return()=>{};}
  };
  const user={isOwner:async()=>!!(uid&&ownerId===uid),id:async()=>uid,canEdit:async()=>!!(uid&&ownerId===uid)};
  const doc=path=>{
    const ref=rtdb.ref('db/'+path);
    const wrap=s=>{const v=s.val();return {exists:v!==null&&v!==undefined,data:()=>v};};
    return {
      get:async()=>wrap(await ref.get()),
      set:async d=>ref.set(d),
      onSnapshot(f,err){const h=s=>f(wrap(s));ref.on('value',h,e=>err&&err(e));return()=>ref.off('value',h);}
    };
  };
  const db={doc};

  window.claude={use:async name=>{
    await init();if(!ok)return null;
    if(name==='room')return room;if(name==='user')return user;if(name==='db')return db;return null;
  }};
})();
