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
  const live=p=>p.isMe||!(p.presence&&p.presence.g===1)||(Number.isFinite(p.hb)?Math.floor(Date.now()/5000)-p.hb<9:Date.now()-p.updatedAt<STALE); // hb: the heartbeat the player's own game writes (5 s steps); 9 steps = 45 s without a write = gone
  setInterval(()=>{if([...peers.values()].some(p=>!live(p))||snap.length!==[...peers.values()].filter(live).length)rebuild();},3000);
  function rebuild(){
    snap=Object.freeze([...peers.values()].filter(live).map(p=>Object.freeze({...p})));
    for(const f of peerFns){try{f({peers:snap});}catch(e){}}
  }
  function readPeer(s){
    const v=s.val();if(!v||typeof v.p!=='string'||typeof v.by!=='string')return null;
    let pr=null;try{pr=JSON.parse(v.p);}catch(e){return null;}
    const me=s.key===peerId;
    return {peer:s.key,by:v.by,isMe:me,sameTab:me,kind:'viewer',guest:false,presence:Object.freeze(pr),updatedAt:Date.now(),hb:Number(v.h)};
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
        history.replaceState(null,'',location.pathname+location.search);
        let cur=null;try{cur=(await ownRef.get()).val();}catch(e){}
        if(!cur){try{await ownRef.transaction(c=>c?undefined:{id:uid});}catch(e){}}
        else if(cur.id!==uid)await askMoveCode(ownRef); // already owned: moving the owner here needs the move code
      }
      ownRef.on('value',s=>{const v=s.val();ownerId=v&&typeof v.id==='string'?v.id:null;});
      try{const v=(await ownRef.get()).val();ownerId=v&&v.id||null;}catch(e){}

      // Game password: when the owner turns it on, the database only lets in players whose
      // members/<id> matches the current password (the owner always gets in).
      let gateOn=false;try{gateOn=(await rtdb.ref('gate/on').get()).val()===true;}catch(e){}
      if(gateOn&&ownerId!==uid){
        const memRef=rtdb.ref('members/'+uid);let inside=false;
        try{const saved=(await memRef.get()).val();if(typeof saved==='string'){await memRef.set(saved);inside=true;}}catch(e){} // still the current password?
        if(!inside&&!(await askPassword(memRef)))throw new Error('solo');
      }
      if(ownerId===uid)setTimeout(ownerPanel,0);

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

  // Password screen. Resolves true once the server accepts the password, false for "play solo".
  function askPassword(memRef){
    return new Promise(done=>{
      const box=document.createElement('div');
      box.style.cssText='position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(38,32,63,.75);font-family:Nunito,system-ui,sans-serif';
      box.innerHTML='<form style="background:#fffaf2;color:#26203f;border:3px solid #26203f;border-radius:20px;padding:22px;max-width:340px;width:100%;display:flex;flex-direction:column;gap:12px;box-shadow:0 8px 0 #26203f">'+
        '<div style="font:28px \'Lilita One\',\'Arial Black\',sans-serif;color:#ff5d8f">Squish Sprint</div>'+
        '<div style="font-weight:800">This game has a password. Ask the person who shared it with you.</div>'+
        '<input type="password" autocomplete="off" placeholder="Password" style="font:inherit;font-size:16px;padding:10px 12px;border-radius:12px;border:2px solid #26203f">'+
        '<div class="m" aria-live="polite" style="font-weight:800;color:#c92a5a;min-height:1.2em"></div>'+
        '<button type="submit" style="font:inherit;font-weight:800;font-size:16px;padding:10px;border-radius:12px;border:2px solid #26203f;background:#ff5d8f;color:#fff;cursor:pointer">Enter</button>'+
        '<button type="button" class="solo" style="font:inherit;font-weight:800;padding:8px;border-radius:12px;border:2px solid #26203f;background:#fff;color:#26203f;cursor:pointer">Play solo with bots instead</button></form>';
      document.body.appendChild(box);
      const f=box.querySelector('form'),inp=box.querySelector('input'),m=box.querySelector('.m');setTimeout(()=>inp.focus(),50);
      f.onsubmit=async e=>{e.preventDefault();const pw=inp.value;if(!pw)return;m.textContent='Checking…';
        try{await memRef.set(pw);box.remove();done(true);}catch(err){m.textContent='Wrong password. Try again.';inp.select();}};
      box.querySelector('.solo').onclick=()=>{box.remove();done(false);};
    });
  }
  // Moving the owner to this browser: type the move code made in the owner's current browser.
  function askMoveCode(ownRef){
    return new Promise(done=>{
      const box=document.createElement('div');
      box.style.cssText='position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(38,32,63,.75);font-family:Nunito,system-ui,sans-serif';
      box.innerHTML='<form style="background:#fffaf2;color:#26203f;border:3px solid #26203f;border-radius:20px;padding:22px;max-width:340px;width:100%;display:flex;flex-direction:column;gap:12px;box-shadow:0 8px 0 #26203f">'+
        '<div style="font:24px \'Lilita One\',\'Arial Black\',sans-serif;color:#ff5d8f">Move the owner here</div>'+
        '<div style="font-weight:800">This game already has an owner. To move the owner (and the Founder skin) to this browser, type the move code from the owner\'s menu.</div>'+
        '<input type="text" autocomplete="off" autocapitalize="characters" placeholder="Move code" style="font:inherit;font-size:18px;letter-spacing:.15em;text-transform:uppercase;padding:10px 12px;border-radius:12px;border:2px solid #26203f">'+
        '<div class="m" aria-live="polite" style="font-weight:800;color:#c92a5a;min-height:1.2em"></div>'+
        '<button type="submit" style="font:inherit;font-weight:800;font-size:16px;padding:10px;border-radius:12px;border:2px solid #26203f;background:#ff5d8f;color:#fff;cursor:pointer">Move owner here</button>'+
        '<button type="button" class="no" style="font:inherit;font-weight:800;padding:8px;border-radius:12px;border:2px solid #26203f;background:#fff;color:#26203f;cursor:pointer">Cancel</button></form>';
      document.body.appendChild(box);
      const f=box.querySelector('form'),inp=box.querySelector('input'),m=box.querySelector('.m');setTimeout(()=>inp.focus(),50);
      f.onsubmit=async e=>{e.preventDefault();const code=inp.value.trim().toUpperCase();if(!code)return;m.textContent='Checking…';
        try{await ownRef.set({id:uid,code});ownerId=uid;try{await rtdb.ref('ownerxfer').remove();}catch(_){}box.remove();done(true);}
        catch(err){m.textContent='That code is wrong or too old. Make a new one in the owner\'s menu.';inp.select();}};
      box.querySelector('.no').onclick=()=>{box.remove();done(false);};
    });
  }
  // Owner-only controls for the game password, added to the menu.
  function ownerPanel(){
    const anchor=document.getElementById('xfer');if(!anchor||document.getElementById('gatePanel'))return;
    const d=document.createElement('details');d.id='gatePanel';
    d.innerHTML='<summary style="cursor:pointer;font-weight:800;font-size:13px;color:var(--muted)">Game password (only you see this)</summary>'+
      '<div style="display:flex;flex-direction:column;gap:6px;margin-top:6px"><div class="prog st"></div>'+
      '<div style="display:flex;gap:8px"><input type="text" maxlength="40" autocomplete="off" placeholder="New password" style="flex:1;min-width:0;font:inherit;padding:6px 8px;border-radius:10px;border:2px solid var(--ink)">'+
      '<button type="button" class="buy set">Set</button></div><button type="button" class="buy off">Turn password off</button>'+
      '<div class="prog">Changing the password kicks out everyone until they type the new one.</div>'+
      '<div style="font-weight:800;font-size:13px;margin-top:8px">Move the owner to another browser</div>'+
      '<button type="button" class="buy mv">Make a move code</button><div class="prog mvt" aria-live="polite"></div></div>';
    anchor.after(d);
    const st=d.querySelector('.st'),inp=d.querySelector('input');
    const show=()=>Promise.all([rtdb.ref('gate/on').get(),rtdb.ref('gate/password').get()]).then(([a,b])=>{
      st.textContent=a.val()===true?'Password is ON: '+(b.val()||''):'Password is OFF: anyone with the link can play online.';}).catch(()=>{st.textContent='';});
    d.querySelector('.set').onclick=async()=>{const pw=inp.value.trim();if(pw.length<3){st.textContent='Use at least 3 letters or numbers.';return;}
      try{await rtdb.ref('gate/password').set(pw);await rtdb.ref('gate/on').set(true);inp.value='';}catch(e){st.textContent='Could not save it. Try again.';return;}show();};
    d.querySelector('.off').onclick=async()=>{try{await rtdb.ref('gate/on').set(false);}catch(e){}show();};
    d.querySelector('.mv').onclick=async()=>{const t=d.querySelector('.mvt');const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let code='';
      const rnd=crypto.getRandomValues(new Uint32Array(6));for(const x of rnd)code+=A[x%A.length];
      try{await rtdb.ref('ownerxfer').set({code,until:Date.now()+10*60*1000});}catch(e){t.textContent='Could not make a code. Try again.';return;}
      t.innerHTML='';const a=document.createElement('div');a.style.cssText='font:800 22px ui-monospace,monospace;letter-spacing:.2em;color:var(--ink)';a.textContent=code;
      const b=document.createElement('div');b.textContent='In the other browser, open '+location.origin+location.pathname+'#claim and type this code within 10 minutes. This browser stops being the owner after that.';
      t.append(a,b);};
    show();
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
  const collection=path=>({
    doc:id=>doc(path+"/"+id),
    onSnapshot(f,err){const ref=rtdb.ref("db/"+path);const h=s=>{const v=s.val()||{};f({docs:Object.keys(v).map(k=>({id:k,data:()=>v[k]}))});};ref.on("value",h,e=>err&&err(e));return()=>ref.off("value",h);}
  });
  const db={doc,collection};

  window.claude={use:async name=>{
    await init();if(!ok)return null;
    if(name==='room')return room;if(name==='user')return user;if(name==='db')return db;return null;
  }};
})();
