// RealmSpy Expanded Prototype - game.js
(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;

  const realms = [
    { id:'glenmere', name:'Glenmere', bg:'#113238', tile:'#2e6a5a', desc:'Mossy glens and cozy cottages.'},
    { id:'noctis', name:'Noctis', bg:'#0b0f1a', tile:'#47306a', desc:'Moonlit surreal city.'},
    { id:'ashen', name:'Ashen Wilds', bg:'#141414', tile:'#7a6a5b', desc:'Overgrown ruins and iron.'},
    { id:'ivory', name:'Ivory Spires', bg:'#081017', tile:'#7b6f9a', desc:'Wind-swept towers and snow.'},
    { id:'mirror', name:'Mirrorrealm', bg:'#041218', tile:'#264a5a', desc:'Reflective waters and memory.'},
  ];

  let state = {
    realmIndex: 0,
    player: { x: 120, y: 120, r:10, speed:2.6, energy:100, inventory: [] },
    entities: [],
    mission: null,
    log: [],
    sneaking: false,
    dashCooldown: 0,
    lastSaveKey: null
  };

  // util
  function rand(min, max){ return Math.floor(min + Math.random()*(max-min+1)); }
  function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
  function pushLog(t){ state.log.push(t); const el=document.getElementById('log'); el.innerHTML = state.log.slice(-40).map(s=>'<div>'+s+'</div>').join(''); el.scrollTop = el.scrollHeight; }

  // generate entities per realm: NPCs, targets, obstacles
  function genEntities(realm) {
    const arr = [];
    const count = 5 + Math.floor(Math.random()*4);
    for (let i=0;i<count;i++) {
      const types = ['neutral','ally','mysterious','enemy'];
      const type = types[Math.floor(Math.random()*types.length)];
      arr.push({ x:40+Math.random()*(W-80), y:40+Math.random()*(H-120), w:18, h:18, type, name:type+'#'+(i+1), dialog: type==='mysterious' ? 'Memories ripple here.' : '...'});
    }
    // add mission objects
    arr.push({ x:60+Math.random()*(W-120), y:60+Math.random()*(H-140), w:20,h:20, type:'target', name:'Data Fragment', dialog:'<<FRAGMENT>>' });
    // hazards
    if (Math.random() < 0.5) {
      arr.push({ x:90+Math.random()*(W-180), y:90+Math.random()*(H-200), w:28,h:28, type:'hazard', name:'Rubble' });
    }
    return arr;
  }

  function setRealm(idx, warp=true) {
    state.realmIndex = idx;
    state.entities = genEntities(realms[idx]);
    state.player.x = 120; state.player.y = 120;
    if (warp) {
      state.player.energy = clamp(state.player.energy - 8, 0, 100);
      pushLog('Warped to ' + realms[idx].name + ': ' + realms[idx].desc);
    }
    setMission({ title: 'Enter ' + realms[idx].name, desc: 'Investigate and retrieve fragments.' });
    refreshUI();
  }

  function setMission(m) {
    state.mission = m;
    document.getElementById('missionTitle').textContent = m.title;
    document.getElementById('missionDesc').textContent = m.desc;
  }

  function refreshUI() {
    document.getElementById('realmName').textContent = realms[state.realmIndex].name;
    document.getElementById('energy').textContent = Math.round(state.player.energy);
    // inventory
    const invEl = document.getElementById('inventory');
    if (state.player.inventory.length===0) invEl.innerHTML = '(empty)';
    else invEl.innerHTML = state.player.inventory.map(it=>'<span class="item">'+it+'</span>').join('');
  }

  // save/load using localStorage key
  function saveGame() {
    const key = 'realmspy_save_v1';
    const data = JSON.stringify(state);
    try {
      localStorage.setItem(key, data);
      state.lastSaveKey = key;
      pushLog('Game saved.');
    } catch (e) {
      pushLog('Save failed: ' + e.message);
    }
  }
  function loadGame() {
    const key = 'realmspy_save_v1';
    const raw = localStorage.getItem(key);
    if (!raw) { pushLog('No save found.'); return; }
    try {
      const obj = JSON.parse(raw);
      // basic restore
      state.realmIndex = obj.realmIndex || 0;
      state.player = obj.player || state.player;
      state.entities = obj.entities || state.entities;
      state.mission = obj.mission || state.mission;
      state.log = obj.log || state.log;
      pushLog('Game loaded.');
      refreshUI();
    } catch (e) {
      pushLog('Load failed: ' + e.message);
    }
  }
  function resetGame() {
    if (confirm('Reset prototype to initial state?')) {
      state.player = { x:120, y:120, r:10, speed:2.6, energy:100, inventory: [] };
      setRealm(0,false);
      state.log = [];
      pushLog('Reset complete.');
    }
  }

  // interactions
  function interact() {
    const p = state.player;
    for (let en of state.entities.slice()) {
      const dx = p.x - en.x, dy = p.y - en.y;
      const d = Math.sqrt(dx*dx+dy*dy);
      if (d < 28) {
        if (en.type === 'target') {
          pushLog('Recovered: ' + en.dialog);
          state.player.inventory.push('Fragment');
          state.entities = state.entities.filter(e=>e!==en);
          state.player.energy = clamp(state.player.energy + 12, 0, 100);
          setMission({ title: 'Transmit fragment', desc: 'Warp out and deliver to HQ.' });
        } else if (en.type === 'mysterious') {
          pushLog('Mysterious: "'+en.dialog+'"');
          if (Math.random() < 0.5) {
            state.player.inventory.push('Whisper');
            pushLog('You captured a whisper.');
          }
        } else if (en.type === 'ally') {
          pushLog('Ally: "We stand with you."');
          state.player.energy = clamp(state.player.energy + 8, 0, 100);
        } else if (en.type === 'enemy') {
          pushLog('Enemy alerted! You lose energy.');
          state.player.energy = clamp(state.player.energy - 18, 0, 100);
        } else if (en.type === 'hazard') {
          pushLog('Hazard: You scramble over debris, it costs energy.');
          state.player.energy = clamp(state.player.energy - 10, 0, 100);
        }
        refreshUI();
        return;
      }
    }
    pushLog('Nothing to interact with nearby.');
  }

  // input
  const keys = {};
  window.addEventListener('keydown', e=>{ keys[e.key.toLowerCase()] = true; if (e.key==='e' || e.key==='E') interact(); });
  window.addEventListener('keyup', e=>{ keys[e.key.toLowerCase()] = false; });

  document.getElementById('warpBtn').addEventListener('click', ()=> {
    const idx = (state.realmIndex + 1) % realms.length;
    setRealm(idx,true);
  });
  document.getElementById('saveBtn').addEventListener('click', saveGame);
  document.getElementById('loadBtn').addEventListener('click', loadGame);
  document.getElementById('resetBtn').addEventListener('click', resetGame);

  // initial
  setRealm(0,false);
  pushLog('Agent initialized. Prototype expanded.');
  refreshUI();

  // game loop
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(40, now - last);
    update(dt/16);
    draw();
    last = now;
    requestAnimationFrame(loop);
  }

  function update(t) {
    const p = state.player;
    // movement
    let dx=0, dy=0;
    if (keys['a']||keys['arrowleft']) dx -= 1;
    if (keys['d']||keys['arrowright']) dx += 1;
    if (keys['w']||keys['arrowup']) dy -= 1;
    if (keys['s']||keys['arrowdown']) dy += 1;
    state.sneaking = keys['shift'];
    const spd = p.speed * (state.sneaking?0.55:1);
    if (dx!==0 || dy!==0) {
      const len = Math.sqrt(dx*dx+dy*dy);
      p.x += (dx/len) * spd * t * 6;
      p.y += (dy/len) * spd * t * 6;
      p.energy = clamp(p.energy - 0.02 * t, 0, 100);
    }
    if (keys[' ']) {
      if (state.dashCooldown <= 0) {
        // dash
        p.x += (dx||1) * 40;
        p.y += (dy||0) * 40;
        state.dashCooldown = 40;
        p.energy = clamp(p.energy - 6, 0, 100);
        pushLog('Dash used.');
      }
    }
    state.dashCooldown = Math.max(0, state.dashCooldown - 1);

    // collisions bounds
    p.x = clamp(p.x, 16, W-16);
    p.y = clamp(p.y, 16, H-16);

    // simple enemy behavior: move towards player if close
    state.entities.forEach(en => {
      if (en.type === 'enemy') {
        const dx = p.x - en.x, dy = p.y - en.y;
        const d = Math.sqrt(dx*dx+dy*dy);
        if (d < 200) { en.x += (dx/d)*0.3; en.y += (dy/d)*0.3; }
        // if touches player
        if (Math.sqrt((p.x-en.x)**2 + (p.y-en.y)**2) < 20) {
          p.energy = clamp(p.energy - 0.3, 0, 100);
        }
      }
    });

    // UI refresh
    document.getElementById('energy').textContent = Math.round(p.energy);
  }

  function draw() {
    const r = realms[state.realmIndex];
    ctx.fillStyle = r.bg;
    ctx.fillRect(0,0,W,H);

    // tile pattern
    for (let x=0;x<W;x+=40) {
      for (let y=0;y<H;y+=40) {
        ctx.fillStyle = ((x+y)%80===0)? r.tile : shadeColor(r.tile, -6);
        ctx.fillRect(x+4,y+4,32,32);
      }
    }

    // draw entities
    state.entities.forEach(en => {
      ctx.save();
      if (en.type==='ally') ctx.fillStyle = '#8bd3c7';
      else if (en.type==='mysterious') ctx.fillStyle = '#d6a6ff';
      else if (en.type==='target') ctx.fillStyle = '#ffd36b';
      else if (en.type==='enemy') ctx.fillStyle = '#ff8a8a';
      else if (en.type==='hazard') ctx.fillStyle = '#8d7a6b';
      else ctx.fillStyle = '#b0c4de';
      ctx.fillRect(en.x - en.w/2, en.y - en.h/2, en.w, en.h);
      ctx.restore();
    });

    // player (with sight cone when sneaking)
    ctx.save();
    ctx.beginPath();
    ctx.fillStyle = '#f2f5f8';
    ctx.arc(state.player.x, state.player.y, state.player.r, 0, Math.PI*2);
    ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#081014'; ctx.stroke();
    ctx.restore();

    // spotlight for sneaking (visual effect)
    if (state.sneaking) {
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#000';
      ctx.fillRect(0,0,W,H);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(state.player.x, state.player.y, 110, 0, Math.PI*2);
      ctx.fill();
      ctx.restore();
    }

    // HUD text
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(6, H-36, 460, 28);
    ctx.fillStyle = '#c9e7ff';
    ctx.font = '13px system-ui';
    ctx.fillText('Interact (E) • Warp realms • Save/Load • Inventory', 12, H-16);

  }

  function shadeColor(hex, percent) {
    const h = hex.replace('#','');
    const r = parseInt(h.substring(0,2),16);
    const g = parseInt(h.substring(2,4),16);
    const b = parseInt(h.substring(4,6),16);
    const p = percent/100;
    const nr = Math.max(0, Math.min(255, Math.round(r + (p*255))));
    const ng = Math.max(0, Math.min(255, Math.round(g + (p*255))));
    const nb = Math.max(0, Math.min(255, Math.round(b + (p*255))));
    return '#'+[nr,ng,nb].map(x=>x.toString(16).padStart(2,'0')).join('');
  }

  requestAnimationFrame(loop);
})();