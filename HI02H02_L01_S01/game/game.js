/* =========================================================================
   तेज़ चला मेले में — Game section
   Figma: 50cpr8RU0OCmDWEJoBKiMn · page "First Flow" · frames Page 19 → Page 35

   Flow, exactly as designed:
     19  map intro            (5 question marks, skateboard on the trail)
     20  skateboard reaches checkpoint 1
     21  Question 1           → 22 celebration → 23 map (sticker 1 won)
     24  Question 2           → 25 celebration → 26 map (sticker 2 won)
     27  Question 3           → 28 celebration → 29 map (sticker 3 won)
     30  Question 4           → 31 celebration → 32 map (sticker 4 won)
     33  Question 5           → 34 celebration → 35 finale (all 5 stickers)

   All geometry below is taken verbatim from the Figma nodes.
   ========================================================================= */

'use strict';

/* ------------------------------------------------------------ embed mode */
/* The game is also the last thing the storybook does: ../story/ ends on the
   आगे button and hands the whole screen over to this file inside an iframe.
   In that mode the start gate never shows — the tap on आगे *was* the start
   gesture, and it happened in the parent — so the book calls TCMMGame.start()
   instead and the flow begins straight away. Nothing else changes: every
   control, key and screen below behaves exactly as it does standalone.

   Fullscreen is the one thing that has to be aimed at the parent: making the
   iframe's own document fullscreen would frame the game inside a page that is
   no longer visible. fsDoc() picks the right document for both modes.       */
const EMBED = /[?&]embed=1/.test(location.search);

function fsDoc(){
  if(!EMBED) return document;
  try{
    if(window.parent && window.parent !== window && window.parent.document){
      return window.parent.document;
    }
  }catch(e){ /* a cross-origin parent — the iframe's own document it is */ }
  return document;
}

/* ---------------------------------------------------------------- assets */

const A = {
  bgm:        'Assets/Audio/TCMM BGM 1.mp3',
  plaquePop:  'Assets/Audio/Question Template pop.mp3',
  stickerPop: 'Assets/Audio/Stickers POP sound.mp3',
  optPop:     '../assets/Audio/sfx_pop.ogg',
  skateboard: 'Assets/Audio/Skateboard.mp3',
  celebration:'Assets/Audio/Celebration 1.mp3',
  leaves:     'Assets/Audio/Shedding leaves.mp3',
  drum:       'Assets/Audio/Drum.mp3',
  /* title screen: each friend pops in, the picked one whooshes onto the board and lands (asked 2026-12-28) */
  greetings: {tiger:'tiger-cub-call.wav', elephant:'baby-elephant-call.wav', rabbit:'bunny-squeaks.wav'},
  tigerRun: 'tiger-run.wav', elephantWalk: 'elephant-walk.wav', rabbitHop: 'rabbit-hop.wav',
  friendJump: '../assets/Audio/sfx_whoosh.ogg',
  friendLand: '../assets/Audio/sfx_tap.ogg',
  /* Said once per question, after the last option has been dealt and named:
     everything is on the table, now choose. It is the line that opens the
     options up — nothing is tappable until it has been heard out.         */
  choose:     'Assets/Audio/सही चित्र चुने.wav',
  /* Every correct answer gets the same clip. Add 'Correct Answer 2.mp3' back
     to this list to go back to alternating between them.                   */
  correct:   ['Assets/Audio/Correct Answer 1.mp3'],
  praise:    ['Assets/Audio/Reinforcement - Shabash.wav',
              'Assets/Audio/Reinforcement - Wah.wav',
              'Assets/Audio/Reinforcement - Sahi Jawab.wav',
              'Assets/Audio/Reinforcement - Hurray.wav'],
  hurray:     'Assets/Audio/Reinforcement - Hurray.wav',

  /* Assets/Audio has no wrong-answer clip, so the "try again" sound is
     synthesised in Audio2.wrongSound(). Drop a file in the folder and put its
     path here to use that instead — nothing else needs changing.          */
  wrong:      null
};

/* Served as the .jpg tools/build-jpg.py makes from each .png export: the
   same picture at a quarter of the size or less. */
const plate = n => 'Assets/Images/Page ' + n + '.jpg';

/* ------------------------------------------------------- map checkpoints */

const STOP_PARK = [null]; // filled from the road after the SVG is mounted
const CHECKPOINTS = Array.from({length:5},()=>({sticker:{w:108,h:108}}));

/* ------------------------------------------------------------ the nudge */

/* The pointing hand, shown over the right answer once the question has been
   got wrong twice. Same drawing the book uses for "tap here".

   The numbers are read off the file rather than guessed: it is 280x356, and
   the topmost yellow pixel — the fingertip, the part that has to land on the
   card — sits at (110, 85), which is 39.3% across and 23.9% down. Everything
   below places the hand from that point, so the fingertip lands where it is
   told to and the rest of the hand hangs off it wherever it falls.        */
// the lesson's own nudge hand, so the game points with the same hand as the story (asked 2026-12-28)
const HAND_SRC   = '../assets/UI/nudge_hand_new.svg';
const HAND_H     = 140;                    // design units tall
const HAND_W     = HAND_H * 75 / 94;       // the file's own proportion
const HAND_TIP_X = 33 / 75;                // the fingertip inside the svg
const HAND_TIP_Y =  6 / 94;
/* How far down the correct card the fingertip lands. Not the middle: the
   hand hangs down and to the right of its own fingertip, and pointing at the
   middle of a sticker would cover the very thing the child is being told to
   look at. Low on the card, it points without hiding.                     */
const NUDGE_AT   = 0.80;
/* Wrong answers before the game stops waiting and shows where it is. Two of
   them, whether that is the same wrong card twice or two different ones —
   what is counted is how many times the child has guessed, not what they
   guessed.                                                                */
const WRONG_BEFORE_NUDGE = 2;

/* ------------------------------------------------------------- questions */

/* [HI02H02] The questions are the SME PDF's game part (p22-26: Q4-Q8), written into questions.js by
   _tools/build_skill_HI02H02_L01_S01.py from the same lines the lesson uses - one source for the text and
   for the voice clips (the lesson's own ../assets/Audio). Each: { kind: pick | text | order, page (the
   board plate), celebPage, text, voice, hint1, hint2?, h3, ok, options | items, stim?, gif, celebSfx? } */
const QUESTIONS = (window.TCMM_GAME && window.TCMM_GAME.questions) || [];
const LESSON_IMG = n => '../assets/Images/' + n + '.webp';

/* -------------------------------------------------------------- the flow */
/* earned = stickers visible · skate = the stop the skateboard ends up on
   (0 = trail start, 1-5 = checkpoints, 6 = the mela)

   The guide and skateboard follow the painted hillside road. */
const MAP_PLATE = 'river-fair.png';
const MAP_DWELL = 5000;         // the map is never on screen for less than this

const FLOW = [
  { type:'map', page:19, earned:0, skate:0 },
  { type:'map', page:20, earned:0, skate:1 },
  { type:'q',   qi:0 },
  { type:'celeb', qi:0 },
  { type:'map', page:23, earned:1, skate:2, pop:1 },
  { type:'q',   qi:1 },
  { type:'celeb', qi:1 },
  { type:'map', page:26, earned:2, skate:3, pop:2 },
  { type:'q',   qi:2 },
  { type:'celeb', qi:2 },
  { type:'map', page:29, earned:3, skate:4, pop:3 },
  { type:'q',   qi:3 },
  { type:'celeb', qi:3 },
  { type:'map', page:32, earned:4, skate:5, pop:4 },
  { type:'q',   qi:4 },
  { type:'celeb', qi:4 },
  { type:'map', page:35, earned:5, skate:6, pop:5, finale:true }
];

/* ===================================================================== DOM */

const $ = id => document.getElementById(id);

const elFit       = $('fit');
const elStage     = $('stage');
const elPlate     = $('plate');
const elPlateNext = $('plateNext');
const elMap       = $('mapLayer');
const elQ         = $('qLayer');
const elQTmpl = $('qTmpl');
const elQText     = $('qText');
const elQOpts     = $('qOpts');
const elCeleb     = $('celebLayer');
const elGif       = $('celebGif');
const elLeaves    = $('leaves');
const elFx        = $('fxLayer');
const elSkate     = $('skate');
const elSkateSide = $('skateSide');
const elSkateTop  = $('skateTop');
const elErase     = $('erase');
const elErasePath = $('erasePath');

const elBackdrop  = $('backdrop');
const elVideo     = $('finaleVideo');
const elReplay    = $('btnReplay');
const elGate      = $('startGate');
const btnStart    = $('btnStart');

/* =================================================================== audio */

const Audio2 = (() => {
  const cache = new Map();
  let unlocked = false;
  let musicOn  = true;
  let bgm = null;
  let greetingSound = null;
  let voice = null;           // currently playing narration
  let voiceCut = null;        // tears down the line in flight without reporting it
  let bgmHushed = false;      // the finale film owns the sound while it runs

  /* The one place the music loop's level is decided. Both numbers carry the
     same +20% — 0.264 was 0.22, and the ducked 0.096 was 0.08 — so the track
     is louder without changing how far it drops under a voice. */
  const bgmLevel = duck => (!musicOn || bgmHushed) ? 0 : (duck ? 0.096 : 0.264);
  let actx = null;            // Web Audio, for the generated wrong-answer tone

  const url = p => encodeURI(p);

  function get(path){
    let a = cache.get(path);
    if(!a){
      a = new Audio(url(path));
      a.preload = 'auto';
      cache.set(path, a);
    }
    return a;
  }

  const nudging = new Set();

  function play(path, { volume = 1, restart = true, loop = false } = {}){
    if(!unlocked) return null;
    const a = get(path);
    nudging.delete(a);            // a real play cancels any pending unlock-nudge
    try{
      if(restart) a.currentTime = 0;
      a.loop = loop;              // the elements are cached, so set it every time
      a.volume = volume;
      const p = a.play();
      if(p && p.catch) p.catch(() => {});
    }catch(e){ /* ignore */ }
    return a;
  }

  function stop(a){
    if(!a) return;
    try{ a.pause(); a.currentTime = 0; }catch(e){}
  }

  return {
    preload(){
      const all = [...Object.values(A.greetings), A.tigerRun, A.elephantWalk, A.rabbitHop, A.bgm, A.plaquePop, A.stickerPop, A.skateboard, A.celebration,
                   A.leaves, A.drum, A.choose, ...A.correct, ...A.praise];
      if(A.wrong) all.push(A.wrong);
      QUESTIONS.forEach(q => {
        [q.voice, q.hint1, q.hint2, q.h3, q.ok].forEach(v => { if(v) all.push(v); });
        (q.options || q.items || []).forEach(o => { if(o.voice) all.push(o.voice); });
      });
      all.forEach(get);
    },
    unlock(){
      unlocked = true;
      // The clips are normally created once the first screen has loaded
      // (see "loading order"). A start tap that beats that creates them now,
      // so every one of them is here to be nudged below — on mobile, a clip
      // missed by this gesture could not be played later.
      this.preload();
      // Open Web Audio here, inside the start gesture, so the generated
      // wrong-answer tone is ready to fire without a warm-up later.
      try{
        if(!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
        if(actx.state === 'suspended') actx.resume();
      }catch(e){ actx = null; }
      // Nudge every clip once so mobile browsers allow later programmatic play.
      // The BGM is left out — startBgm() plays it inside the same gesture.
      cache.forEach((a, path) => {
        if(path === A.bgm) return;
        nudging.add(a);
        const v = a.volume;
        a.volume = 0;
        const settle = () => {
          if(!nudging.has(a)) return;           // something asked to play it for real
          nudging.delete(a);
          a.pause(); a.currentTime = 0; a.volume = v;
        };
        const p = a.play();
        if(p && p.then) p.then(settle).catch(() => { nudging.delete(a); a.volume = v; });
        else settle();
      });
    },
    sfx(path, volume){ return play(path, { volume: volume == null ? 1 : volume }); },
    /* Same as sfx(), but on its own element, so repeats a fraction of a second
       apart overlap instead of cutting each other off. Nothing calls it at the
       moment — the option cards used to, and now arrive in silence so that
       their names are the only thing to listen to — but a rapid-fire effect
       needs this rather than sfx(), so it is kept for the next one.        */
    greet(animal){
      if(document.hidden) return;
      greetingSound = this.pop(A.greetings[animal], voice ? .13 : .38);
    },
    pop(path, volume){
      if(!unlocked) return null;
      const a = get(path).cloneNode();
      a.volume = volume == null ? 1 : volume;
      try{
        const p = a.play();
        if(p && p.catch) p.catch(() => {});
      }catch(e){ /* ignore */ }
      return a;
    },
    /* A bed that keeps running under an animation until something stops it. */
    loopSfx(path, volume){ return play(path, { volume: volume == null ? 1 : volume, loop: true }); },
    stopSfx(path){ stop(cache.get(path)); },
    /* Rides an effect down to silence rather than chopping it off. The leaves
       clip runs 6s, longer than a celebration, so it is faded out with the
       fall instead of trailing over onto the map page.                     */
    fadeSfx(path, ms = 400){
      const a = cache.get(path);
      if(!a || a.paused) return;
      const from = a.volume, t0 = performance.now();
      const tick = () => {
        if(a.paused) return;                    // something else took it over
        const p = (performance.now() - t0) / ms;
        if(p >= 1){ stop(a); a.volume = from; return; }
        a.volume = from * (1 - p);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },

    /* A soft two-note "uh-oh" for a wrong tap. Kept gentle on purpose — this
       is a nudge to try again, not a buzzer. Uses a real file if A.wrong is
       set, otherwise synthesises it so no extra asset is needed.           */
    wrongSound(){
      if(!unlocked) return;
      if(A.wrong){ play(A.wrong, { volume: 0.8 }); return; }
      try{
        if(!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
        if(actx.state === 'suspended') actx.resume();
        const now = actx.currentTime;
        const out = actx.createGain();
        out.gain.value = 0.18;
        out.connect(actx.destination);
        [[330, 0], [247, 0.13]].forEach(([hz, at]) => {
          const osc = actx.createOscillator(), g = actx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(hz, now + at);
          g.gain.setValueAtTime(0.0001, now + at);
          g.gain.linearRampToValueAtTime(1, now + at + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.17);
          osc.connect(g); g.connect(out);
          osc.start(now + at);
          osc.stop(now + at + 0.19);
        });
      }catch(e){ /* no Web Audio — the glow and wobble still carry it */ }
    },

    /* narration — only one voice line at a time */
    say(path, { volume = 1, onend } = {}){
      if(greetingSound) greetingSound.volume = .13;
      this.hush(true);
      const a = play(path, { volume });
      if(!a) { if(onend) onend(); return null; }
      voice = a;

      let over = false, guard = 0;
      const finish = fire => {
        if(over) return;
        over = true;
        clearTimeout(guard);
        a.removeEventListener('ended', ended);
        a.removeEventListener('error', ended);
        a.removeEventListener('loadedmetadata', arm);
        a.removeEventListener('timeupdate', arm);
        if(voice === a) voice = null;
        if(voiceCut === cut) voiceCut = null;
        if(fire && onend) onend();
      };
      const ended = () => finish(true);   // the line reached its end
      const cut   = () => finish(false);  // something talked over it
      /* Whatever is waiting on this line — the options wait on the question
         being read — must not be stranded if the clip never reports 'ended'.
         A stalled or undecodable file times out just past its own length
         instead, so the question can always be answered. Re-armed on every
         timeupdate, so the deadline trails wherever playback has actually
         got to and can never cut a slow-starting line short.              */
      const arm = () => {
        clearTimeout(guard);
        const secs = (isFinite(a.duration) && a.duration > 0) ? a.duration : 15;
        guard = setTimeout(ended, Math.max(0, secs - (a.currentTime || 0)) * 1000 + 1500);
      };
      a.addEventListener('ended', ended);
      a.addEventListener('error', ended);
      a.addEventListener('loadedmetadata', arm);
      a.addEventListener('timeupdate', arm);
      voiceCut = cut;
      arm();
      return a;
    },
    hush(keepGreeting = false){
      if(!keepGreeting){ stop(greetingSound); greetingSound = null; }
      if(voiceCut) voiceCut();          // a line that is cut short never reports back
      stop(voice); voice = null;
    },

    /* Answers whether the music actually started, so a caller that is not
       certain it is inside a user gesture can find out and do something about
       it. Standalone it always is — the gate's button is the gesture. */
    startBgm(){
      if(!unlocked) return Promise.reject(new Error('locked'));
      bgm = get(A.bgm);
      bgm.loop = true;
      bgm.volume = bgmLevel(false);
      let p = null;
      try{ p = bgm.play(); }catch(e){ return Promise.reject(e); }
      return (p && p.then) ? p : Promise.resolve();
    },
    duckBgm(on){ if(bgm) bgm.volume = bgmLevel(on); },
    /* The finale film brings its own soundtrack, so the loop stands down
       altogether for it rather than merely ducking. Held in a flag of its own
       so the music button cannot bring the loop back up over the film.    */
    hushBgm(on){ bgmHushed = on; if(bgm) bgm.volume = bgmLevel(false); },
    toggleMusic(){
      musicOn = !musicOn;
      if(bgm) bgm.volume = bgmLevel(false);
      return musicOn;
    },
    get musicOn(){ return musicOn; }
  };
})();

/* ============================================================ sleep / skip */

let stepToken = 0;
let pendingWaits = [];
/* True for exactly as long as the board is travelling. The ride is the one
   thing on a map page that is not a wait to be got through — it is the page's
   whole content, the picture of the journey being made — so nothing hurries it
   along and nothing lands in the middle of it. See skipWaits().             */
let riding = false;

function sleep(ms){
  return new Promise(resolve => {
    const t = setTimeout(() => { done(); resolve(); }, ms);
    const entry = { resolve, t };
    const done = () => {
      clearTimeout(entry.t);
      pendingWaits = pendingWaits.filter(w => w !== entry);
    };
    entry.skip = () => { done(); resolve(); };
    pendingWaits.push(entry);
  });
}
/* Hurry the current screen along. Every pause the flow is sitting in gives
   way at once — but never while the board is riding: the sticker it earns
   lands on a sleep timed to the middle of that ride, and cutting the ride's
   waits short would drop it into the circle before the board has left it.
   A tap during the ride is simply watched, not obeyed.                      */
function skipWaits(){
  if(riding) return;
  const list = pendingWaits.slice();
  pendingWaits = [];
  list.forEach(w => { clearTimeout(w.t); w.resolve(); });
}
const alive = my => my === stepToken;

/* ============================================================ layout / fit */

/* Two ways to put the 16:9 artboard on a screen that is not 16:9:
     fit  — the whole frame is visible; the gap is filled with the page art
            itself, blurred, so no bare letterbox is ever on screen.
     fill — the frame covers every pixel of the window; the overhanging edge
            of the background art is cropped.
   A tiny amount of non-uniform stretch (up to STRETCH) is allowed in fit mode,
   which is enough to close the gap on most laptop windows without any visible
   distortion, so in practice the frame really does reach the screen edges.   */
const STRETCH = 1.06;
let fillMode = false;

function fitStage(){
  const sx = window.innerWidth / 1920;
  const sy = window.innerHeight / 1080;
  const base = fillMode ? Math.max(sx, sy) : Math.min(sx, sy);
  const cap  = base * STRETCH;
  const x = fillMode ? base : Math.min(sx, cap);
  const y = fillMode ? base : Math.min(sy, cap);
  const root = document.documentElement.style;
  root.setProperty('--scale-x', x);
  root.setProperty('--scale-y', y);
  elFit.classList.toggle('fill', fillMode);
}
window.addEventListener('resize', fitStage);
window.addEventListener('orientationchange', () => setTimeout(fitStage, 120));
document.addEventListener('fullscreenchange', () => setTimeout(fitStage, 60));
/* embedded, the fullscreen change happens on the book's document, not ours —
   our own window does get a resize out of it, but the listener is cheap and
   guarantees the refit even where the resize is coalesced away */
if(EMBED && fsDoc() !== document){
  fsDoc().addEventListener('fullscreenchange', () => setTimeout(fitStage, 60));
}

/* ============================================================ plate swaps */

/* ---------------------------------------------------------- loading order
   Everything past the first screen is fetched in the background, in the
   order the game will need it, a few files at a time.

   It used to be asked for all at once the moment the page opened — every
   question and celebration plate, every sticker, all the sound and the
   7.8 MB film, some 28 MB — and the map the child is actually looking at
   queued behind all of it: on a phone over 4G it took nine seconds to show
   and the page half a minute to finish loading. Now the page opens on what
   the first screen needs and nothing else (the map plate, the board, the
   question marks on the map), and only once that has arrived does
   loadTheRest() begin: the two pictures index.html holds back (the eraser's
   plate, wanted the moment the board sets off, and the question plaque),
   then the pictures in the order the questions will ask for them — so
   whatever is needed next is always what arrives next — with the sound
   joining once the first question's pictures are in, and last of all the
   film. The sound waits that long because it is 5 MB, more than the first
   question's pictures several times over, and nothing plays before the
   start tap anyway; the tap itself creates every clip if it comes first,
   since that is when mobile browsers need them (Audio2.unlock()).

   The celebration GIFs are in the queue too. They used to be fetched only
   as their page opened, so on a slow line a celebration could be over
   before its 2 MB animation had finished arriving.                         */
const imgCache = [];
const LOAD_AT_ONCE = 3;         // enough to keep the line busy, few enough to keep the order

let restLoading = false;
function loadTheRest(){
  if(restLoading) return;
  restLoading = true;



  preloadImages();
}

/* In the picture queue, where the sound joins: everything before it has
   arrived before Audio2.preload() is called. */
const SOUND = () => Audio2.preload();

function preloadImages(){
  const list = [MAP_PLATE,

                'Assets/Story elements/Skateboard horizontal.png',
                'Assets/Story elements/Skateboard diagonal.png'];
  FLOW.forEach(s => {
    if(s.type === 'q'){
      const q = QUESTIONS[s.qi];
      
      (q.options || q.items || []).forEach(o => { if(o.img) list.push(LESSON_IMG(o.img)); });
      if(q.stim) list.push(LESSON_IMG(q.stim));
      if(s.qi === 0) list.push(SOUND);
      list.push(HAND_SRC);            // only after two wrong answers, so after the cards
    }
  });

  const queue = [...new Set(list)];
  let busy = 0;
  const pump = () => {
    while(busy < LOAD_AT_ONCE && queue.length){
      if(typeof queue[0] === 'function'){       // a step, not a file: SOUND
        if(busy) return;                        // runs once all before it is in
        queue.shift()();
        continue;
      }
      const i = new Image();
      busy++;
      i.onload = i.onerror = () => { busy--; pump(); };
      i.src = encodeURI(queue.shift());
      imgCache.push(i);
    }
    if(!busy && !queue.length) preloadFilm();
  };
  pump();
}

/* The film comes last: it is the heaviest file and the last thing shown.
   It is started once every picture is in, or when the fourth question opens
   if a slow line has not got that far — which still leaves it the length of
   two questions to arrive in. index.html holds it back with preload="none".
   Raising that to "auto" is enough for most browsers to start; load() is
   for any that do not, and is only ever called on a film that has neither
   begun to load nor to play — calling it on one already loading would throw
   away what had arrived and start again. */
let filmAsked = false;
function preloadFilm(){
  if(filmAsked) return;
  filmAsked = true;
  if(elVideo.classList.contains('on') || elVideo.readyState > 0) return;
  elVideo.preload = 'auto';
  if(elVideo.networkState === HTMLMediaElement.NETWORK_LOADING) return;
  try{ elVideo.load(); }catch(e){ /* it will load when it is played */ }
}

let plateSrc = '';
function setPlate(src, crossfade = true){
  src = encodeURI(src);
  if(src === plateSrc) return Promise.resolve();
  plateSrc = src;
  if(!crossfade){ elPlate.src = src; elBackdrop.src = src; return Promise.resolve(); }

  return new Promise(resolve => {
    elPlateNext.onload = () => {
      elPlateNext.classList.add('show');
      setTimeout(() => {
        elPlate.src = src;
        elBackdrop.src = src;                   // keep the surround in step
        elPlateNext.classList.remove('show');
        resolve();
      }, 460);
    };
    elPlateNext.onerror = () => { elPlate.src = src; elBackdrop.src = src; resolve(); };
    elPlateNext.src = src;
  });
}

/* =============================================================== map layer */

function px(v){ return v + 'px'; }

function renderMap(step){



  elErase.classList.toggle('finished',step.earned===5);
  elMap.innerHTML = '';
  CHECKPOINTS.forEach((cp, i) => {
    const n = i + 1;
    const won = n <= step.earned;
    const d = document.createElement('div');
    d.dataset.cp=n;
    const g=cp.sticker;
    d.style.cssText='left:'+px(g.x)+';top:'+px(g.y);
    if(won){
      d.className='cp sticker';
      d.textContent='✓';
      if(step.pop===n)d.style.visibility='hidden';
    }else{
      d.className='cp milestone'+(n===step.earned+1?' next-stop':'');
      d.textContent=n;
    }
    elMap.appendChild(d);
  });
}

/* ======================================================== skateboard ride */
const TRAIL_OFF = {x:0,y:0};
const START_AT = 84;

/* ------------------------------------------------ the board's two drawings
   Noori and Tez ride the board, and it comes drawn two ways (index.html):

     side on   "Skateboard horizontal.png" — the pair in profile, facing
               right. This is the board wherever the road runs across the
               map: the three long straights, checkpoints 1, 3 and 5, the
               start and the fair. Ridden leftwards it is mirrored, so they
               always face the way they are going, and it banks with the road
               the way the old board did.
     above     "Skateboard diagonal.png" — the pair seen from overhead, the
               deck laid at 60° with its nose up and to the left. This is the
               board in the two U-bends at the map's edges, where the road
               climbs the screen and a profile would have to stand on its
               tail. From overhead a board can point any way at all, so it is
               simply turned to the road; as drawn it already points the way
               both bends run as they come round.

   Which one shows is decided by the road, never by the clock: side on where
   the road runs more across the map than up it, from above where it runs
   more up than across (TURN_AT off the level), and over TURN_FADE units of
   road either side of the change the two crossfade, deck on deck and pointing
   the same way.

   Two checkpoints are in those bends. Circle 2 is half way up the right-hand
   one and simply lies inside it. Circle 4 sits in the very mouth of the
   left-hand one — the road there is still only 29° off level, so the change
   would land right on top of it — and a checkpoint caught in a crossfade is
   taken into its bend: he rolls into that corner already turning, and waits
   in it seen from above, nose to the climb. The start and the fair are both
   on road well under TURN_AT, so both are side on.                          */
const SKATE_NOSE = -120;  // where the overhead drawing points, as drawn (deg)
const SKATE_BANK = 32;    // the side-on board banks with the road this far, no further
const TURN_AT    = 45;    // road this far off level or more is ridden seen from above
const TURN_FADE  = 40;    // route units either side of a change: the crossfade
const HEAD_SOFT  = 25;    // how far the road's direction is smoothed, in route units

let trailEl = null, trailLen = 0, stopDist = [];
let heading = null, headStep = 0;   // the road's direction along the route (deg)
let bends = [];                     // [from, to]: the stretches ridden seen from above

function measureTrail(){
  trailEl  = document.getElementById('trailPath');
  trailLen = trailEl.getTotalLength();

  // Space the approach evenly, then align the last two stops with the wheel and tent.
  const first = 710, wheel = trailLen - 708, stalls = trailLen - 170;
  const spacing = (wheel - first) / 3;
  stopDist = [START_AT, first, first+spacing, first+2*spacing, wheel, stalls, trailLen];
  stopDist.forEach((d,i) => { if(i) STOP_PARK[i] = pointAt(d); });
  CHECKPOINTS.forEach(({sticker}, i) => {
    const p = STOP_PARK[i+1];
    sticker.x = p.x - sticker.w/2;
    sticker.y = p.y - sticker.h/2;
  });
  measureHeading();
  measureBends();
}

function pointAt(d){
  const q = trailEl.getPointAtLength(Math.max(0, Math.min(trailLen, d)));
  return { x: q.x + TRAIL_OFF.x, y: q.y + TRAIL_OFF.y };
}

/* The road's direction, smoothed. The Figma route is a chain of straight
   pieces and curves, and its direction jumps where two of them meet — by as
   much as 22° in a single step on the bend up to circle 2. The old board read
   its tilt off a 6-unit look-ahead and so clicked round at every joint. This
   is the direction every couple of units, averaged over HEAD_SOFT either side,
   so the board leans into a bend and out of it instead. It is unwrapped — it
   runs on past ±180° rather than jumping back — so the overhead board always
   turns the short way through a bend.                                      */
function measureHeading(){
  const n = Math.max(2, Math.ceil(trailLen / 2) + 1);
  headStep = trailLen / (n - 1);
  const raw = new Float64Array(n);
  for(let i = 0; i < n; i++){
    const a = pointAt(i * headStep - 1), b = pointAt(i * headStep + 1);
    let ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
    if(i) ang += 360 * Math.round((raw[i - 1] - ang) / 360);
    raw[i] = ang;
  }
  const r = headStep ? Math.ceil(3 * HEAD_SOFT / headStep) : 0;
  heading = new Float64Array(n);
  for(let i = 0; i < n; i++){
    let sum = 0, weight = 0;
    for(let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++){
      const g = Math.exp(-0.5 * ((j - i) * headStep / HEAD_SOFT) ** 2);
      sum += raw[j] * g; weight += g;
    }
    heading[i] = sum / weight;
  }
}

function headingAt(d){
  if(!heading || !headStep) return 0;
  const f = Math.max(0, Math.min(heading.length - 1, d / headStep));
  const i = Math.min(heading.length - 2, Math.floor(f));
  return heading[i] + (heading[i + 1] - heading[i]) * (f - i);
}

/* degrees off the level, 0 (across the map) to 90 (straight up or down it) */
const offLevel = a => Math.acos(Math.min(1, Math.abs(Math.cos(a * Math.PI / 180)))) * 180 / Math.PI;

/* Where the road runs TURN_AT or more off level — the two U-bends — less
   any checkpoint the crossfade would otherwise land on, which is taken into
   the bend whole (see "the board's two drawings" above).                   */
function measureBends(){
  bends = [];
  if(!heading) return;
  let from = -1;
  heading.forEach((a, i) => {
    const steep = offLevel(a) >= TURN_AT;
    if(steep && from < 0) from = i * headStep;
    if(!steep && from >= 0){ bends.push([from, i * headStep]); from = -1; }
  });
  if(from >= 0) bends.push([from, trailLen]);

  bends.forEach(b => {
    for(let s = 1; s < stopDist.length - 1; s++){
      if(Math.abs(stopDist[s] - b[0]) < TURN_FADE) b[0] = stopDist[s] - TURN_FADE;
      if(Math.abs(stopDist[s] - b[1]) < TURN_FADE) b[1] = stopDist[s] + TURN_FADE;
    }
  });
}

const smoothstep = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

/* How much of the overhead drawing shows at `d`: 0 side on, 1 from above. */
function viewAt(d){
  let w = 0;
  for(const [a, b] of bends){
    w = Math.max(w, smoothstep(Math.min(d - (a - TURN_FADE), (b + TURN_FADE) - d) / (2 * TURN_FADE)));
  }
  return w;
}

/* Hide the first `d` units of the dashed route — the part already ridden.
   The eraser path is a translated copy of the same geometry, so the same
   arc-length numbers apply. Only redraw when it has actually moved.        */
let erasedAt = -1;
function setErase(d){
  d = Math.max(0, Math.min(trailLen, d));
  if(Math.abs(d - erasedAt) < 5) return;
  erasedAt = d;
  elErasePath.setAttribute('stroke-dasharray', d + ' 99999');
}

/* Put the board's deck centre at (x, y), travelling at heading `a` (deg),
   showing `w` of the overhead drawing and the rest side on. */
function placeSkate(x, y, a, w){
  // The final arch sits over the tent entrance.
  const gateDistance = Math.hypot(x - STOP_PARK[6].x, y - STOP_PARK[6].y);
  const gateScale = .57 + .43 * easeInOut(Math.min(1, Math.max(0, (gateDistance - 65) / 125)));
  const scale = gateScale * Math.min(1,.63 + y/2600);
  elSkate.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${scale})`;

  /* Side on: mirrored when the road runs leftwards, so the pair face where
     they are going, and banked with the road. The bank is held to SKATE_BANK
     on the level but lets go as this drawing fades out, so all through a
     crossfade it points exactly where the overhead one does. */
  const target=elMap.querySelector('.next-stop');
  if(target){
    const pos=STOP_PARK[Number(target.dataset.cp)];
    target.style.opacity=Math.min(1,Math.max(0,(Math.hypot(pos.x-x,pos.y-y)-80)/105));
  }
  const right = Math.cos(a * Math.PI / 180) >= 0;
  world.classList.toggle('through-gate', gateDistance < 32);
  if(mapPair){
    const tilt=Math.max(-24,Math.min(24,((right?a:a+180)%360+540)%360-180));
    mapPair.style.transform='rotate('+(tilt*scale)+'deg) scaleX('+(right?1:-1)+')';
    return;
  }
  const lim   = SKATE_BANK + (90 - SKATE_BANK) * w;
  const bank  = Math.max(-lim, Math.min(lim, ((right ? a : a + 180) % 360 + 540) % 360 - 180));
  elSkateSide.style.transform = `rotate(${bank.toFixed(2)}deg) scaleX(${right ? 1 : -1})`;
  elSkateSide.style.opacity   = (1 - w).toFixed(3);

  /* From above: turned from the way it is drawn to the way the road goes. */
  elSkateTop.style.transform = `rotate(${(a - SKATE_NOSE).toFixed(2)}deg)`;
  elSkateTop.style.opacity   = w.toFixed(3);
}

/* At rest the board keeps the heading and the drawing the road gives it at
   that stop — the same ones it arrives with and leaves with — so it never
   turns or changes over while it is standing still. */
function parkSkate(stop){
  const d = stopDist[stop];
  const p = STOP_PARK[stop] || pointAt(d);
  placeSkate(p.x, p.y, headingAt(d), viewAt(d));
  setErase(d);
}

const easeInOut = t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/* Roll from one stop to the next: a short hop out of the circle onto the
   trail, the ride itself with the board turning with the road, then a hop
   back into the destination circle. The hops are pure movement: the board
   joins and leaves the route with the heading and drawing the road has right
   there, which are also the ones it is parked with at either end.          */
function rideSkate(from, to, ms, my){
  return new Promise(resolve => {
    const d0 = stopDist[from], d1 = stopDist[to];
    const p0 = STOP_PARK[from] || pointAt(d0);
    const p1 = STOP_PARK[to]   || pointAt(d1);
    const LEAD = 0.09, TAIL = 0.11;
    const dir  = d1 >= d0 ? 1 : -1;
    const back = dir < 0 ? 180 : 0;                 // ridden against the route
    const t0   = performance.now();

    /* the flag is raised for the whole journey and lowered however it ends,
       including the step being abandoned under it — a ride left believing it
       was still running would lock the rest of the game out of skipping */
    riding = true;
    // Keep the camera separate from the question view's CSS transform.
    // Zoom about the riders so the edges of the map stay inside the frame.
    const follow = !reducedMotion.matches;
    const done = () => {
      world.style.removeProperty('translate');
      world.style.removeProperty('scale');
      riding = false;
      resolve();
    };

    function frame(now){
      if(!alive(my)){ done(); return; }
      const t = Math.min(1, (now - t0) / ms);

      let x, y, d;
      if(t < LEAD){                                   // hop onto the trail
        const k = easeInOut(t / LEAD), a = pointAt(d0);
        x = p0.x + (a.x - p0.x) * k;
        y = p0.y + (a.y - p0.y) * k;
        d = d0;
      }else if(t > 1 - TAIL){                         // hop into the circle
        const k = easeInOut((t - (1 - TAIL)) / TAIL), b = pointAt(d1);
        x = b.x + (p1.x - b.x) * k;
        y = b.y + (p1.y - b.y) * k;
        d = d1;
      }else{                                          // along the route
        const k = easeInOut((t - LEAD) / (1 - LEAD - TAIL));
        d = d0 + (d1 - d0) * k;
        const c = pointAt(d);
        x = c.x; y = c.y;
        setErase(d);                                  // the trail goes with him
      }

      if(follow){
        const blend = Math.min(1, Math.max(0, Math.min(t,1-t)*ms/580));
        const extra = .24 * easeInOut(blend);
        world.style.scale = String(1 + extra);
        world.style.translate = (-x*extra)+'px '+((55-y)*extra)+'px';
      }
      placeSkate(x, y, headingAt(d) + back, viewAt(d));

      if(t < 1) requestAnimationFrame(frame);
      else { placeSkate(p1.x, p1.y, headingAt(d1) + back, viewAt(d1)); setErase(d1); done(); }
    }
    requestAnimationFrame(frame);
  });
}

function popSticker(n){
  const node = elMap.querySelector(`.cp.sticker[data-cp="${n}"]`);
  if(!node) return;
  const cp = CHECKPOINTS[n - 1].sticker;

  const halo = document.createElement('div');
  const size = Math.max(cp.w, cp.h) * 2.1;
  halo.className = 'cp-halo';
  halo.style.cssText = `left:${px(cp.x + cp.w / 2 - size / 2)};top:${px(cp.y + cp.h / 2 - size / 2)};` +
                       `width:${px(size)};height:${px(size)}`;
  elMap.appendChild(halo);
  setTimeout(() => halo.remove(), 1200);

  node.style.visibility = 'visible';
  node.classList.add('pop');
  Audio2.sfx(A.stickerPop, 0.9);
  sparkle(cp.x + cp.w / 2, cp.y + cp.h / 2, 14);
}

/* ================================================================ sparkles */

/* ====================================================== shedding leaves */
/* Figma dresses the five celebration pages (22 / 25 / 28 / 31 / 34) with
   "image 228": a flat 1920x1080 sheet of leaves banked down the left and
   right edges, the middle deliberately clear so the board and the GIF read.
   The Page NN.png exports leave that sheet out, so instead of pasting it back
   on we shed it — the leaves fall past the GIF and the sheet's composition is
   what they fall through.

   Below are 15 individual leaves inside image 228.png, as x / y / w / h.
   They were measured off the file's own alpha channel (connected components,
   alpha > 40) and are the boxes that hold exactly one whole uncropped leaf —
   a good spread of the sheet's shapes, two maples included. Each falling leaf
   is the sheet shown through one of these windows.                        */
const LEAF_SPRITES = [
  [   5, 294,  94,  90], [   2, 861, 138, 153], [   2, 583, 111,  73],
  [ 195, 790,  81,  85], [1819, 100,  94, 121], [1827, 401,  89,  87],
  [1765, 828,  77,  77], [1830, 722,  82,  83], [ 277, 918,  68,  62],
  [ 158, 100,  60,  64], [ 204, 260,  69,  59], [1691, 207,  54,  55],
  [ 128, 372,  61,  54], [ 351, 142,  58,  49], [1740, 514,  55,  34]
];

const LEAF_COUNT = 84;          // roughly the density image 228 itself carries
const LEAF_SEED  = 34;          // of those, how many open the page mid-fall

const rnd = (a, b) => a + Math.random() * (b - a);

let leafClear = 0;
function clearLeaves(){ clearTimeout(leafClear); leafClear = 0; elLeaves.textContent = ''; }

/* Leaving a celebration page, the leaves go out with the layer's own .35s
   fade rather than blinking off a frame ahead of it. */
function retireLeaves(){
  if(!elLeaves.firstChild || leafClear) return;
  leafClear = setTimeout(clearLeaves, 450);
}

/* Sheds a fall of leaves AROUND the GIF this page is showing. The two bands
   are image 228's own clearing, re-measured against whichever sprite is on
   screen — the five pages frame their GIF at different sizes — so the
   character is never rained on and the leaves land where Figma put them. */
function shedLeaves(gif){
  clearLeaves();

  const GAP = 40;               // breathing room between the GIF and the fall
  /* Each band runs from the frame edge inwards to the GIF. Leaves are dealt
     along it on a squared curve, so they bank up against the outer edge and
     thin out as they near the character — which is how image 228 is drawn. */
  const bands = [
    { edge: -70,  inner: gif.x - GAP            },
    { edge: 1990, inner: gif.x + gif.w + GAP    }
  ];

  const frag = document.createDocumentFragment();

  for(let i = 0; i < LEAF_COUNT; i++){
    const spr  = LEAF_SPRITES[(Math.random() * LEAF_SPRITES.length) | 0];
    const band = bands[i % 2];                  // alternate, so both sides fill
    const fall = rnd(2600, 4800);
    const t    = Math.pow(Math.random(), 1.8);  // hug the outer edge
    const x    = band.edge + (band.inner - band.edge) * t;

    /* The first LEAF_SEED leaves start on a negative delay: they are already
       partway down on the very first frame, so the page opens looking like
       the Figma still instead of an empty board filling up. The rest are
       dealt out evenly across the celebration so the fall never thins.    */
    const delay = i < LEAF_SEED
      ? -rnd(0.05, 0.8) * fall
      : Math.max(0, ((i - LEAF_SEED) / (LEAF_COUNT - LEAF_SEED)) * 2600 + rnd(-160, 160));

    const leaf = document.createElement('div');
    leaf.className = 'leaf';
    leaf.style.cssText =
      `left:${px(Math.round(x))};` +
      `--fall:${fall | 0}ms;` +
      `--drift:${px(Math.round(rnd(-120, 120)))};` +
      `--rest:${px(Math.round(rnd(-40, 980)))};` +   // reduced-motion resting spot
      `animation-delay:${delay | 0}ms;`;

    /* Big leaves at the frame edge, small ones nearest the character — the
       same falling-off image 228 has, and it keeps the GIF's surroundings
       quiet while the corners stay lush.                                  */
    const k = rnd(0.42, 0.85) + (1 - t) * 0.42;
    const s = document.createElement('i');
    s.style.cssText =
      `width:${px(spr[2])};height:${px(spr[3])};` +
      `background-position:${px(-spr[0])} ${px(-spr[1])};` +
      `--k:${k.toFixed(3)};` +
      `--flip:${Math.random() < 0.5 ? -1 : 1};` +
      `--sway:${px(Math.round(rnd(18, 64)))};` +
      `--rot0:${(Math.random() * 360) | 0}deg;` +
      `--tilt:${(rnd(14, 40)) | 0}deg;` +
      `animation-duration:${rnd(1200, 2700) | 0}ms;` +
      `animation-delay:${-rnd(0, 1400) | 0}ms;` +  // desync the flutter
      `opacity:${Math.min(1, 0.72 + k * 0.22).toFixed(2)};`;  // far ones sit back

    leaf.appendChild(s);
    frag.appendChild(leaf);
  }

  elLeaves.appendChild(frag);
}

function sparkle(cx, cy, count = 18){
  for(let i = 0; i < count; i++){
    const s = document.createElement('div');
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const dist = 130 + Math.random() * 190;
    s.className = 'spark';
    s.style.cssText =
      `left:${px(cx - 13)};top:${px(cy - 13)};` +
      `--dx:${px(Math.cos(ang) * dist)};--dy:${px(Math.sin(ang) * dist - 40)};` +
      `--dur:${800 + Math.random() * 700}ms`;
    elFx.appendChild(s);
    setTimeout(() => s.remove(), 1600);
  }
}

/* ========================================================== question layer */

let answering = false;
let currentVoice = null;

/* How far the options have got: 'idle' while the question is still being
   read, 'naming' while they are being dealt and said one by one, 'live' once
   "सही चित्र चुने" has been heard and they may be tapped. `namingAt` is the
   card the naming is on, so an interrupted introduction can be picked up
   where it stopped rather than started again or abandoned. */
let optsPhase = 'idle';
let namingAt  = 0;

/* The fallback beat between one option arriving and the next, for an option
   with no recording of its own. With one, the naming is the beat. */
const OPT_STAGGER = 160;        // ms

/* The pause between the question being read out and the first option
   arriving. A question and the answers to it are two different things being
   said, and running them together gives a child no moment to hold the
   question in their head before the choices start talking. Nothing happens
   in it at all: no card, no name, nothing to tap. */
const AFTER_QUESTION = 1000;    // ms
let namingTimer = 0;

/* How many times this question has been got wrong. Per question, reset with
   the page: two wrong guesses on Question 3 do not bring the hand out on
   Question 4. */
let wrongCount = 0;
/* every tap on this question, right or wrong — what question_answered reports
   as `attempt` (see xapi.js); reset with wrongCount when a question is asked */
let answerTaps = 0;

/* [HI02H02] option cards are laid out here (1920x1080 board units), not read from Figma: the PDF's own
   pictures are cards with their words under them, not the dev game's labelled stickers. */
const ZONE = { x0: 300, x1: 1620, y0: 440, y1: 940 };
function layout(q){
  const n = (q.kind === 'order' ? q.items : q.options).length;
  if(q.kind === 'text'){
    q._stim = { x: 265, y: 438, w: 660, h: 460 };
    return q.options.map((o, i) => ({ x: 980, y: 438 + i * 165, w: 675, h: 130 }));
  }
  if(q.kind === 'order'){
    const w = 320, h = 240, gap = 34, x0 = 960 - (n * w + (n - 1) * gap) / 2;
    q._slots = q.items.map((_, i) => ({ x: x0 + i * (w + gap), y: 410, w, h }));
    return q.items.map((_, i) => ({ x: x0 + i * (w + gap), y: 685, w, h }));
  }
  const w = n > 2 ? 432 : 460, h = 450, gap = n > 2 ? 48 : 140, x0 = 960 - (n * w + (n - 1) * gap) / 2;
  return q.options.map((o, i) => ({ x: x0 + i * (w + gap), y: 440, w, h }));
}
function cardHTML(o, withLabel, questionId){
  const pic = o.img ? `<img src="${encodeURI(LESSON_IMG(o.img))}" alt="${o.label || ''}">`
                    : (o.emoji ? `<span class="emo">${o.emoji}</span>` : '');
  const picture = questionId === 'Q5'
    ? `<span class="river-scene ${o.img}">${pic}</span>`
    : pic;
  return `<span class="card${pic ? '' : ' txt'}">${picture}${withLabel && o.label ? `<span class="lbl">${o.label.split(' ').map(w => `<span class="w">${w}</span>`).join(' ')}</span>` : ''}</span>`;
}
let orderNext = 0;
function renderQuestion(q){
  elQ.dataset.question = q.id;
  /* the question is laid out word by word, so the voice can light each word as it is said */
  const line = document.createElement('span'); line.className = 'q-line';
  q.text.split(' ').forEach((w, i) => {
    if(i) line.appendChild(document.createTextNode(' '));
    const sp = document.createElement('span'); sp.className = 'q-w';
    /* a closing ? / । gets its own little gap - the bold stroke glued it to the word (asked 2026-12-28) */
    const m = w.match(/^(.*?)([?।!]+)$/);
    if(m && m[1]){ sp.textContent = m[1]; const pm = document.createElement('span'); pm.className = 'q-punct'; pm.textContent = m[2]; sp.appendChild(pm); }
    else sp.textContent = w;
    line.appendChild(sp);
  });
  elQText.replaceChildren(line);
  elQText.classList.toggle('long', q.text.length > 38);
  elQText.classList.toggle('compact', q.kind === 'text');
  elQTmpl.classList.remove('in'); void elQTmpl.offsetWidth; elQTmpl.classList.add('in');
  elQText.classList.remove('in'); void elQText.offsetWidth; elQText.classList.add('in');
  elQOpts.innerHTML = '';
  elQOpts.classList.remove('live');
  elQOpts.dataset.kind = q.kind;
  clearTimeout(namingTimer);
  optsPhase = 'idle'; namingAt = 0; wrongCount = 0; answerTaps = 0; orderNext = 0;
  const L = layout(q);
  if(q.kind === 'text' && q.stim){
    const st = document.createElement('div'); st.className = 'q-stim';
    st.style.cssText = `left:${px(q._stim.x)};top:${px(q._stim.y)};width:${px(q._stim.w)};height:${px(q._stim.h)}`;
    st.innerHTML = `<img src="${encodeURI(LESSON_IMG(q.stim))}" alt="">`;
    elQOpts.appendChild(st);
  }
  if(q.kind === 'order'){
    q._slots.forEach((r, i) => {
      const sl = document.createElement('div'); sl.className = 'q-slot'; sl.dataset.i = i;
      sl.style.cssText = `left:${px(r.x)};top:${px(r.y)};width:${px(r.w)};height:${px(r.h)}`;
      sl.innerHTML = `<span class="num">${i + 1}</span>`;
      elQOpts.appendChild(sl);
    });
  }
  /* the order task deals its pictures shuffled - never already in order */
  const list = q.kind === 'order' ? q.items.map((it, k) => ({ it, k })) : q.options.map((it, k) => ({ it, k }));
  if(q.kind === 'order'){
    for(let i = list.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    if(list.every((e, i) => e.k === i)) list.push(list.shift());
  }
  list.forEach(({ it, k }, pos) => {
    const r = L[pos];
    const b = document.createElement('button');
    b.type = 'button';
    /* not dealt yet: the question comes first, then each card arrives on its own (popIn) */
    b.className = 'opt' + (q.kind === 'text' ? ' opt-txt' : '') + (q.kind === 'order' ? ' opt-ord' : '');
    b.dataset.i = k;
    b.setAttribute('aria-label', it.label || ('चित्र ' + (k + 1)));
    b.style.cssText = `left:${px(r.x)};top:${px(r.y)};width:${px(r.w)};height:${px(r.h)}`;
    b._home = r;
    b.innerHTML = cardHTML(it, q.kind !== 'order', q.id);
    b.addEventListener('click', ev => { ev.stopPropagation(); pick(k); });
    elQOpts.appendChild(b);
    b.addEventListener('animationend', () => { b.classList.remove('in'); b.classList.add('shown'); }, { once: true });
  });
}

/* one card rises into place (asked 2026-12-24: question first, then the options one by one) */
const popIn = b => { if(b && !b.classList.contains('in') && !b.classList.contains('shown')) b.classList.add('in'); };
const OPT_DEAL = 650;           // ms between cards when they are not named aloud

/* light the question's words in time with its voice line (cues: ms from the clip's start, word_cues.py) */
function followWords(a, q){
  const words = [...elQText.querySelectorAll('.q-w')], cues = q.cues || [];
  if(!a || !words.length || cues.length < words.length) return;
  let lit = -1;
  const tick = () => {
    if(!elQText.contains(words[0])) return;                   // the next question is up
    const t = a.currentTime * 1000, done = a.ended || (a.paused && a.currentTime > 0);
    let k = -1; for(let i = 0; i < words.length; i++) if(t >= cues[i]) k = i;
    if(done) k = -1;
    if(k !== lit){ words.forEach((w, i) => w.classList.toggle('say', i === k)); lit = k; }
    if(!done) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function revealOptions(my){
  if(!alive(my) || optsPhase === 'live') return;
  const q = QUESTIONS[currentQi];
  optsPhase = 'naming';
  clearTimeout(namingTimer);
  /* pictures and text answers are named one by one, each with its own voice (the text question's line
     now stops at «कि वह», asked 2026-12-28); the order task's line says what to do - it goes live. */
  /* every kind is dealt silently now, as in the lesson's G1-G3: no option is said before a 2nd wrong tap (asked 2026-12-28) */
  namingTimer = setTimeout(() => deal(my, 0), AFTER_QUESTION);
}

/* text and order tasks: their line already says what to do - the cards are dealt one by one, then live */
function deal(my, i){
  if(!alive(my) || optsPhase !== 'naming') return;
  const cards = [...elQOpts.querySelectorAll('.opt')];
  if(i >= cards.length){ goLive(my, true); return; }
  popIn(cards[i]);
  Audio2.pop(A.optPop, .6);          /* each option lands with a pop (asked 2026-12-28) */
  namingTimer = setTimeout(() => deal(my, i + 1), i === cards.length - 1 ? 520 : OPT_DEAL);
}

function introduce(my, i){
  if(!alive(my) || optsPhase !== 'naming') return;
  namingAt = i;
  const cards = [...elQOpts.querySelectorAll('.opt')];
  if(i >= cards.length){ goLive(my, QUESTIONS[currentQi].kind !== 'pick'); return; }   /* «सही चित्र चुनिए» only for pictures */
  const b = cards[i];
  popIn(b);
  cards.forEach(c => c.classList.toggle('speaking', c === b));
  const next = () => { b.classList.remove('speaking'); introduce(my, i + 1); };
  const name = QUESTIONS[currentQi].options[Number(b.dataset.i)].voice;
  if(name) Audio2.say(name, { onend: next });
  else setTimeout(() => { if(alive(my)) next(); }, OPT_STAGGER);
}

function goLive(my, quiet){
  if(!alive(my)) return;
  const open = () => {
    if(!alive(my)) return;
    optsPhase = 'live';
    elQOpts.querySelectorAll('.opt').forEach(popIn);   /* never a card left undealt */
    elQOpts.classList.add('live');
    Audio2.duckBgm(false);
    answering = true;
  };
  if(quiet || !A.choose) open(); else Audio2.say(A.choose, { onend: open });
}
const callToAnswer = my => goLive(my, false);

/* the answer the hand points at: the right option, or - in the order task - the next picture */
function targetIndex(){
  const q = QUESTIONS[currentQi];
  return q.kind === 'order' ? orderNext : q.options.findIndex(x => x.correct);
}
function showNudge(){
  hideNudge();
  const ci = targetIndex();
  const node = elQOpts.querySelector(`.opt[data-i="${ci}"]`);
  if(!node) return;
  elQOpts.querySelectorAll('.opt').forEach(n => {
    if(n !== node && !n.classList.contains('placed')) n.classList.add('dim');
  });
  node.classList.add('hint');
  const r = node._home;
  const img = document.createElement('img');
  img.className = 'hand';
  img.src = encodeURI(HAND_SRC);
  img.alt = '';
  img.style.cssText =
    /* the fingertip rests on the card's lower edge, never on its words; word cards (Q7) are stacked with
       their words centred, so there it touches the right end of the edge (asked 2026-12-28) */
    `left:${px((QUESTIONS[currentQi].kind === 'text' ? r.x + r.w * 0.86 : r.x + r.w / 2) - HAND_W * HAND_TIP_X)};` +
    `top:${px(r.y + r.h - 12 - HAND_H * HAND_TIP_Y)};` +
    `width:${px(HAND_W)};height:${px(HAND_H)}`;
  elQOpts.appendChild(img);
}
function hideNudge(){
  const h = elQOpts.querySelector('.hand');
  if(h) h.remove();
  elQOpts.querySelectorAll('.opt.dim, .opt.hint').forEach(n => n.classList.remove('dim', 'hint'));
}

/* rung 2 of the ladder: every answer still on the board is lit while its own voice says it */
function walkOptions(my, done){
  const q = QUESTIONS[currentQi];
  const cards = [...elQOpts.querySelectorAll('.opt')].filter(c => !c.classList.contains('placed'));
  let k = 0;
  (function nx(){
    if(!alive(my)) return;
    cards.forEach(c => c.classList.remove('speaking'));
    if(k >= cards.length){ done(); return; }
    const c = cards[k++]; c.classList.add('speaking');
    const it = (q.kind === 'order' ? q.items : q.options)[Number(c.dataset.i)];
    /* each word of the answer lights as its voice says it, like the lesson's questions (asked 2026-12-28) */
    const ws = [...c.querySelectorAll('.lbl .w')];
    const lit = j => ws.forEach((w, m) => w.classList.toggle('say', m === j));
    const ts = ((it && it.cues) || []).map((t, j) => setTimeout(() => { if(alive(my)) lit(j); }, t));
    if(it && it.voice) Audio2.say(it.voice, { onend: () => { ts.forEach(clearTimeout); lit(-1); setTimeout(nx, 180); } });
    else setTimeout(nx, 600);
  })();
}

let correctTurn = 0;
// Keep the selected riders and the current landmark visible during feedback.
function revealMapAnswer(q, my){
  /* the answer line is said over the question itself - no trip to the map first; the map comes back only
     for the confetti at this stop and the ride on (asked 2026-12-28) */
  if(q._helped){ setTimeout(() => { if(alive(my)) nextStep(); }, 300); return; }
  Audio2.say(q.ok, { onend: () => {
    if(alive(my)) setTimeout(() => { if(alive(my)) nextStep(); }, 400);
  } });
}

function pick(i){
  if(!answering) return;
  const my = stepToken;
  const q = QUESTIONS[currentQi];
  const isOrder = q.kind === 'order';
  const opt = isOrder ? q.items[i] : q.options[i];
  const node = elQOpts.querySelector(`.opt[data-i="${i}"]`);
  if(!node || node.classList.contains('locked') || node.classList.contains('placed')) return;
  Audio2.hush();
  answerTaps++;
  const right = isOrder ? (i === orderNext) : !!opt.correct;
  GameBus.emit('question:answered', {
    id: 'P' + q.page, qi: currentQi, correct: right, attempt: answerTaps, ui_index: i, original_index: i,
    option: { type: q.kind === 'text' ? 'text' : 'image', id: 'opt_' + i, text: opt.label || '', mediaUrl: opt.img || '' }
  });
  if(right){
    answering = false;
    hideNudge();
    if(isOrder){
      /* the picture flies into its numbered place */
      const slot = q._slots[orderNext];
      node.classList.add('placed', 'locked');
      node.style.left = px(slot.x); node.style.top = px(slot.y);
      sparkle(slot.x + slot.w / 2, slot.y + slot.h / 2, 14);
      Audio2.sfx(A.correct[correctTurn++ % A.correct.length], 0.7);
      orderNext++;
      const last = orderNext >= q.items.length;
      /* placed by the child alone, the picture is said; placed after the hand (which already named it) it is not
         said again (asked 2026-12-28) */
      const helped = wrongCount >= 3;
      const after = () => {
        if(!alive(my)) return;
        /* each picture is its own little question (asked 2026-12-28): once one is placed - by the child or after
           the hand showed it - the help stops and the ladder starts again for the next one */
        if(!last){ wrongCount = 0; answering = true; return; }
        q._helped = false;
        revealMapAnswer(q, my);
      };
      if(!helped && opt.voice) Audio2.say(opt.voice, { onend: after });
      else setTimeout(after, 700);
      return;
    }
    elQOpts.querySelectorAll('.opt').forEach(n => {
      n.classList.add('locked');
      if(n !== node) n.classList.add('faded');
    });
    node.classList.remove('wrong');
    node.classList.add('correct');
    const r = node._home;
    sparkle(r.x + r.w / 2, r.y + r.h / 2, 22);
    Audio2.sfx(A.correct[correctTurn++ % A.correct.length], 0.85);
    if(wrongCount >= 3){
      q._helped = true;
      setTimeout(() => {
        if(!alive(my)) return;
        Audio2.say(A.praise[0], { onend: () => { if(alive(my)) revealMapAnswer(q, my); } });
      }, 500);
      return;
    }
    q._helped = false;
    /* the answer's own words, then the PDF's «शाबाश! …» line for this question */
    setTimeout(() => {
      if(!alive(my)) return;
      Audio2.say(opt.voice, { onend: () => {
        if(!alive(my)) return;
        revealMapAnswer(q, my);
      } });
    }, 500);
    return;
  }
  /* wrong: 1 -> «फिर से कोशिश कीजिए…» · 2 -> every answer read out (PDF «Hint 2») · 3+ -> the answer glows,
     the hand points, Hint 3 is said - and the CHILD still taps it */
  answering = false;
  wrongCount++;
  Audio2.wrongSound();
  node.classList.remove('wrong'); void node.offsetWidth;
  node.classList.add('wrong');
  const reopen = () => { if(!alive(my)) return; answering = true; Audio2.duckBgm(false); };
  setTimeout(() => {
    if(!alive(my)) return;
    node.classList.remove('wrong');
    Audio2.duckBgm(true);
    if(wrongCount === 1) Audio2.say(q.hint1, { onend: reopen });
    else if(wrongCount === 2){
      if(q.hint2) Audio2.say(q.hint2, { onend: () => walkOptions(my, reopen) });
      else walkOptions(my, reopen);
    } else if(q.kind === 'order'){
      /* order task, 3rd wrong: only the hand on the next picture - no line that tells the whole order (asked 2026-12-28) */
      showNudge();
      const it = q.items[orderNext];
      if(it && it.voice) Audio2.say(it.voice, { onend: reopen }); else reopen();
    } else { showNudge(); Audio2.say(q.h3, { onend: reopen }); }
  }, 640);
}
function replayVoice(){
  const step = FLOW[stepIndex];
  if(step && step.type === 'q'){
    // Tapping सुनो cuts whatever is being said short — the first reading, or
    // the middle of the options being named — so this one takes over getting
    // the introduction going again when it finishes. revealOptions() resumes
    // from the card the naming had reached; once they are live it does
    // nothing, and this is only a re-reading of the question.
    const my = stepToken;
    GameBus.emit('audio:replayed', { id: 'question_voice', question: 'P' + QUESTIONS[step.qi].page });
    Audio2.duckBgm(true);
    currentVoice = Audio2.say(QUESTIONS[step.qi].voice, {
      onend: () => {
        if(optsPhase === 'live'){ Audio2.duckBgm(false); return; }
        revealOptions(my);
      }
    });
    followWords(currentVoice, QUESTIONS[step.qi]);    /* the सुनो replay lights the words too */
  }
}

/* ================================================================== screens */

// Centres in the same 1920 x 1080 coordinates as the painted route.
const world = $('world');
const views = [null,null,[1030,320,1.65],[880,200,2.8],[1390,270,1.8]];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
function focusStop(i, framing = views[i]){
  if(!framing) return resetView();
  const [x,y,k] = framing;
  const pan = (n,size) => Math.max(size*(1-k), Math.min(0,size/2-n*k));
  world.dataset.stop = i+1;
  world.style.transform = 'translate('+pan(x,1920)+'px,'+pan(y,1080)+'px) scale('+k+')';
}
function resetView(){
  world.classList.remove('soft');
  delete world.dataset.stop;
  world.style.transform = '';
}

function showLayer(which){
  const onMap = which === 'map' || which === 'q';
  elQ.classList.toggle('on', which === 'q');
  elCeleb.classList.toggle('on', which === 'celeb');
  if(which !== 'celeb') retireLeaves();
  elMap.style.opacity   = onMap ? '1' : '0';
  elSkate.style.opacity = onMap ? '1' : '0';
  elErase.style.opacity = onMap ? '1' : '0';
}

let stepIndex = 0;
let currentQi = 0;
let prevType = null;
let lastSkate = 0;              // the stop the board is parked on
const voicePlayed = new Set();  // questions whose voice-over has been heard

async function runStep(i){
  const prev = prevType;
  stepIndex = i;
  const my = ++stepToken;
  const step = FLOW[i];
  if(!step) return;
  prevType = step.type;

  elFx.innerHTML = '';
  elReplay.classList.add('hidden');
  // a tap-to-skip must not leave a celebration's sounds ringing over the map
  Audio2.stopSfx(A.leaves);
  Audio2.stopSfx(A.drum);
  if(elVideo.classList.contains('on')){         // never restart behind the film
    elVideo.classList.remove('on');
    try{ elVideo.pause(); }catch(e){}
    Audio2.hushBgm(false);
  }

  /* ----------------------------------------------------------- MAP pages */
  if(step.type === 'map'){
    const first = (i === 0);
    // a passive screen mounting. Page 19 is the start screen's own backdrop
    // and is up before anything has been launched, so it is not reported.
    if(!first) GameBus.emit('screen:viewed', { id: 'P' + step.page, index: i, template: 'MAP_JOURNEY' });
    // 19 → 20 stays continuous; arriving from a question/celebration page the
    // overlay waits for the plate crossfade so it never sits on the old art.
    const zoomed = !!world.dataset.stop;
    resetView();
    const continuous = first || prev === 'map';
    const from = lastSkate, to = step.skate;

    if(continuous){ showLayer('map'); renderMap(step); parkSkate(from); }
    else if(prev !== 'celeb'){ showLayer('none'); }

    await setPlate(MAP_PLATE, !first);
    if(!alive(my)) return;

    if(!continuous){ renderMap(step); parkSkate(from); showLayer('map'); }

    if(prev === 'celeb' && zoomed){ await sleep(reducedMotion.matches ? 100 : 1100); if(!alive(my)) return; }
    if(first){ lastSkate = to; return; }        // page 19 waits for the start gate

    const shownAt = performance.now();

    await sleep(from === 0 ? 1150 : 450);
    if(!alive(my)) return;
    /* the first map after the friend is picked: «इस दोस्त को आगे बढ़ाने के लिए…» is said, THEN the board rolls
       (studio audio_10, asked 2026-12-28) */
    if(from === 0){
      Audio2.duckBgm(true);
      await new Promise(res => { if(!Audio2.say('../assets/Audio/vo_game_go.ogg', { onend: res })) res(); });
      Audio2.duckBgm(false);
      if(!alive(my)) return;
      await sleep(250);
      if(!alive(my)) return;
    }

    // The board pulls away first; the sticker it just earned lands in the
    // circle behind it, so the two never share the same spot.
    // The rolling sound runs under the ride and nowhere else: it starts as the
    // board pulls away and is cut the moment it lands on the checkpoint.
    Audio2.loopSfx(A.skateboard, 0.7);
    const ride = rideSkate(from, to, Math.max(1750, Math.min(6200,(stopDist[to]-stopDist[from])*3.1)), my);
    if(step.pop){
      await sleep(600);
      if(!alive(my)) return;
      popSticker(step.pop);
    }
    await ride;
    Audio2.stopSfx(A.skateboard);
    if(!alive(my)) return;
    lastSkate = to;

    if(step.finale){
      await sleep(700);
      if(!alive(my)) return;
      Audio2.sfx(A.celebration, 0.85);
      burstConfetti();
      await sleep(900);
      if(!alive(my)) return;
      // The journey is over and every answer is in. Once the cheer has had its
      // say, the Happy Ending film closes the story, and only then is the
      // replay button offered — it must never sit on top of the film.
      await new Promise(done => Audio2.say(A.hurray, { onend: done }));
      if(!alive(my)) return;
      await sleep(450);
      if(!alive(my)) return;

      // Held on its last frame rather than faded away: what is behind it is
      // the finished map, and that is the one screen the ending must not end
      // on. The film stays up until the book has the tab.
      await playFinale({ hold: true });
      if(!alive(my)) return;

      // The film is the end. Once it has run, the activity is reported
      // complete — every answer is in and the whole celebration has been
      // seen — and the tab goes straight back to the book, open on its cover
      // with the play button, without a button to press first.
      GameBus.emit('activity:completed');
      returnToStory();
      return;                                   // journey complete
    }

    // The map stays up for at least MAP_DWELL before the question replaces it.
    await sleep(Math.max(300, MAP_DWELL - (performance.now() - shownAt)));
    if(!alive(my)) return;
    nextStep();
    return;
  }

  /* ------------------------------------------------------ QUESTION pages */
  if(step.type === 'q'){
    currentQi = step.qi;
    if(step.qi >= 3) preloadFilm();             // at the latest — see "loading order"
    const q = QUESTIONS[step.qi];
    GameBus.emit('question:started', { id: 'P' + q.page, index: i, qi: step.qi,
                                       template: 'CHOOSE_CORRECT_PICTURE', format: 'mcq' });
    answering = false;
    Audio2.stopSfx(A.skateboard);               // never let it run under a question
    showLayer('map');
    await setPlate(MAP_PLATE);
    if(!alive(my)) return;


    /* Q6 asks what Tez liked at the fair: zooming on the wheel would give «झूला» away (asked 2026-12-28) */
    const view = (q.id === 'Q6' || q.id === 'Q7') ? null : views[step.qi];   /* Q7: no zoom on the swing either */
    focusStop(step.qi, view);
    await sleep(reducedMotion.matches || !view ? 500 : 2350);
    if(!alive(my)) return;
    // every question board is centred, Q6 too (asked 2026-12-25 «sab center mai hi»)
    world.classList.add('soft');
    await sleep(450);
    if(!alive(my)) return;

    renderQuestion(q);
    showLayer('q');
    Audio2.sfx(A.plaquePop, 0.8);
    Audio2.duckBgm(true);

    await sleep(950);
    if(!alive(my)) return;
    // Each question reads itself out exactly once. A wrong tap never repeats
    // it; the सुनो button is the only way to hear it again.
    // The options are only dealt once the question has been read out in full,
    // so nothing is tappable while the child is still listening.
    // The music stays ducked straight through into the introduction of the
    // options: from here until "सही चित्र चुने" has been said there is a
    // voice going almost the whole time, and callToAnswer() brings it back up.
    if(!voicePlayed.has(step.qi)){
      voicePlayed.add(step.qi);
      currentVoice = Audio2.say(q.voice, { onend: () => revealOptions(my) });
      followWords(currentVoice, q);
    }else{
      revealOptions(my);        // already heard once — straight to the options
    }
    return;                                     // waits for the player
  }

  /* --------------------------------------------------- CELEBRATION pages */
  if(step.type === 'celeb'){
    const q = QUESTIONS[step.qi];
    GameBus.emit('screen:viewed', { id: 'P' + q.celebPage, index: i, template: 'CELEBRATION' });
    showLayer('map');
    world.classList.remove('soft');
    if(!alive(my)) return;
    if(!reducedMotion.matches) burstConfetti();
    Audio2.sfx(A.celebration, 0.8);
    if(q.celebSfx) Audio2.sfx(q.celebSfx.src, q.celebSfx.volume);
    Audio2.duckBgm(false);
    await sleep(1200);
    if(!alive(my)) return;
    nextStep();
    return;
  }
}

function nextStep(){
  if(stepIndex + 1 < FLOW.length) runStep(stepIndex + 1);
}

/* ============================================================ happy ending */

/* The closing film. The board has reached the fair, every answer is in and
   the confetti has gone up; this plays the story out over the whole frame.

   Nothing a child does cuts it short. It is ten seconds, it is the ending
   they have answered five questions to earn, and a hand resting on a tablet
   should not be able to take it away — so the film is watched, not dismissed,
   and the replay button waits until it has finished saying what it says.

   It still always settles, whatever happens: the film reaching its end, a
   decode or autoplay refusal, or a stall that trips the watchdog all land in
   the same teardown — the replay button must never be stranded behind a
   frozen frame.                                                            */
/* `hold` keeps the last frame on screen and the music down after the film has
   run, for the one caller that is on its way out of the page: fading the film
   away would uncover the finished map for as long as the book takes to load,
   and the music coming back up under a page that is about to go is a blip and
   nothing more. */
function playFinale({ hold = false } = {}){
  return new Promise(resolve => {
    let over = false, guard = 0;

    const finish = () => {
      if(over) return;
      over = true;
      clearTimeout(guard);
      elVideo.removeEventListener('ended', finish);
      elVideo.removeEventListener('error', finish);
      if(!hold){
        elVideo.classList.remove('on');
        Audio2.hushBgm(false);                  // the music loop comes back up
        // stop the film only once it has faded, so the last frame does not cut
        setTimeout(() => { try{ elVideo.pause(); }catch(e){} }, 700);
      }
      resolve();
    };

    elVideo.addEventListener('ended', finish);
    elVideo.addEventListener('error', finish);

    Audio2.hush();                              // nothing talks over the film
    Audio2.hushBgm(true);
    try{ elVideo.currentTime = 0; }catch(e){ /* not seekable yet — starts at 0 */ }
    elVideo.classList.add('on');

    const p = elVideo.play();
    if(p && p.catch) p.catch(finish);           // refused or undecodable

    const secs = (isFinite(elVideo.duration) && elVideo.duration > 0)
      ? elVideo.duration : 12;
    guard = setTimeout(finish, secs * 1000 + 2500);
  });
}

/* Where the ending goes. The film is the end of the journey, and what follows
   it is the book open at its cover, ready for the whole thing to be read
   again — not the finished map with a button on it.

   The book is normally the page the child is actually looking at: the game
   runs in a frame inside it, filling the screen, with the book's own shell
   hidden behind. So it is the TOP document that has to go back to the cover,
   not this frame — sending the frame there would put the book inside itself.
   Standalone there is no frame and no top to speak of, and the same relative
   path from this document reaches the same book.

   The book opens on its cover whenever it is loaded without a #p hash, which
   is exactly what this asks for. replace() rather than assign(): a finished
   game is not somewhere Back should return to.                             */
/* [HI02H02] played inside the lesson (?embed=1): the lesson moves on to its celebration when the game
   says it is done; standalone, the replay button comes up instead */
function returnToStory(){
  if(EMBED && window.parent && window.parent !== window){
    try{ window.parent.postMessage({ type: 'tcmm:game_done', game: 'mele_ka_safar' }, '*'); }catch(e){}
    return;
  }
  elReplay.classList.remove('hidden');
}
function burstConfetti(){
  for(let k = 0; k < 5; k++){
    setTimeout(() => {
      sparkle(300 + Math.random() * 1320, 200 + Math.random() * 520, 16);
    }, k * 260);
  }
}

/* ============================================ fullscreen, fit and the keys */

function toggleFullscreen(){
  const d = fsDoc();
  if(!d.fullscreenElement && !d.webkitFullscreenElement){
    goFullscreen();
  }else{
    try{ (d.exitFullscreen || d.webkitExitFullscreen || (() => {})).call(d); }
    catch(e){ /* refused — fit/fill still covers the screen */ }
  }
}

/* Real fullscreen is the only way the 16:9 frame reaches every screen edge
   exactly. It needs a user gesture, so this is only ever called from one.   */
function goFullscreen(){
  try{
    const d = fsDoc();
    if(d.fullscreenElement || d.webkitFullscreenElement) return;
    const el = d.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if(!req) return;
    const p = req.call(el);
    if(p && p.catch) p.catch(() => {});
  }catch(err){ /* fullscreen refused — the fit/fill modes still cover it */ }
}

/* The four wooden buttons that used to sit in the bottom-right corner are
   gone. What they did is not: the keys below still reach all four, which is
   why toggling music and the fit mode are functions here rather than the
   button click handlers they used to be. */
function toggleMusic(){ Audio2.toggleMusic(); }
function toggleFit(){ fillMode = !fillMode; fitStage(); }

/* Tap anywhere on a non-question screen to hurry things along — a celebration
   already seen, a map already read. What it may not hurry is anything the
   child is meant to be watching: a question, the closing film, and the
   board's ride, which skipWaits() holds on to for itself.                   */
elFit.addEventListener('click', () => {
  const step = FLOW[stepIndex];
  if(!step) return;
  if(step.type === 'q') return;                 // never skip a question
  if(step.finale) return;                       // nor the arrival and the film
  if(stepIndex === 0) return;                   // start gate handles this
  skipWaits();
});

document.addEventListener('keydown', e => {
  const step = FLOW[stepIndex];
  const k = e.key.toLowerCase();
  if(k === 'm'){ toggleMusic(); return; }
  if(k === 'f'){ toggleFullscreen(); return; }
  if(k === 'v'){ toggleFit(); return; }
  if(k === 'r'){ replayVoice(); return; }
  if(step && step.type === 'q' && answering && /^[1-9]$/.test(k)){
    pick(parseInt(k, 10) - 1);
    return;
  }
  if(e.key === ' ' || e.key === 'Enter'){
    if(!elGate.classList.contains('gone')) return;
    if(step && step.type !== 'q' && !step.finale){ skipWaits(); e.preventDefault(); }
  }
});

elReplay.addEventListener('click', e => {
  e.stopPropagation();
  Audio2.hush();
  Audio2.stopSfx(A.skateboard);
  correctTurn = 0;
  prevType = null;
  lastSkate = 0;
  voicePlayed.clear();          // a fresh run reads the questions out again
  resetView();
  parkSkate(0);
  elFx.innerHTML = '';
  runStep(1);
});

/* =================================================================== boot */

let gameStarted = false;

/* The one way in, whichever door was used: the gate's own button standalone,
   or the storybook's आगे button through TCMMGame.start(). Both are real user
   gestures, which is what unlock() and startBgm() need to be inside of.

   `wantFullscreen` is false only when the caller has already asked for it on
   the gesture that reached us — the book does, on its own document, because
   asking again a frame later would be outside the gesture and be refused.   */
function beginGame(wantFullscreen){
  if(gameStarted) return;
  gameStarted = true;

  /* the start: शुरू करें on the gate, or the book's आगे standing in for it */
  GameBus.emit('activity:launched');

  if(wantFullscreen) goFullscreen();

  /* the frame may have been sized while it was still hidden behind the story */
  fitStage();
  if(!trailLen) measureTrail();

  Audio2.unlock();
  /* Embedded, the gesture that got us here happened in the book's document
     rather than this one. Browsers do carry it across to a same-origin frame,
     so this is all but always allowed — but a game that came up silent would
     be a broken game, and there would be nothing the child could do about it.
     So if the music is refused, the gate comes back and one tap fixes it. */
  Audio2.startBgm().catch(() => { if(EMBED) openGate(); });
  closeGate();
  loadTheRest();                  // normally under way already; a quick tap starts it
  runStep(1);
}

function closeGate(){
  elGate.classList.add('gone');
  setTimeout(() => { if(elGate.classList.contains('gone')) elGate.classList.add('hidden'); }, 500);
}
function openGate(){
  btnStart.hidden=false;
  elGate.classList.remove('gone', 'hidden');
}

let mapPair=null;
const fairBoard=elGate.querySelector('.fair-riders');
elGate.querySelectorAll('[data-friend]').forEach(button=>{
  const eyes=document.createElement('span');
  eyes.className='eyes';
  button.querySelector('i').append(eyes);
  button.addEventListener('click',event=>{
    event.stopPropagation();
    if(mapPair || gameStarted)return;
    Audio2.unlock();
    Audio2.hush();                     // the title line stops once a friend is picked
    const origin=button.querySelector('i').getBoundingClientRect();
    const friend=button.querySelector('i').cloneNode(true);
    friend.className='passenger '+button.dataset.friend;
    fairBoard.append(friend);
    const label='स्केटबोर्ड पर '+button.getAttribute("aria-label");
    fairBoard.setAttribute('aria-label',label);
    mapPair=fairBoard.cloneNode(true);
    mapPair.className='duo';
    elSkate.setAttribute('aria-label',label);
    elSkate.replaceChildren(mapPair);
    parkSkate(0);
    mapPair.removeAttribute('aria-hidden');
    elGate.querySelector('.companions').inert=true;
    button.classList.add('chosen');
    const dest=friend.getBoundingClientRect();
    const dx=origin.left-dest.left+(origin.width-dest.width)/2;
    const dy=origin.top-dest.top+(origin.height-dest.height)/2;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const title=elGate.querySelector('.start-title');
    title.animate([{translate:'-50% 0'},{translate:'-50% -130%'}],
      {duration:reduced?0:380,easing:'ease-in',fill:'forwards'});
    elGate.classList.add('boarding');
    Audio2.pop(A.friendJump,.7);
    const jump=friend.animate([
      {transform:'translate('+dx+'px,'+dy+'px)'},
      {transform:'translate('+dx*.5+'px,'+(dy*.5-innerHeight*.16)+'px)',offset:.48},
      {transform:'translateY(0)',offset:.88},
      {transform:'translateY(-1vh)',offset:.94},
      {transform:'none'}
    ],{duration:reduced?1:850,easing:'ease-in-out',fill:'backwards'});
    jump.finished.then(()=>{
      Audio2.pop(A.friendLand,.8);
      Audio2.sfx(A.correct[0],.6);
      if(!reduced){
        fairBoard.animate([{transform:'none'},{transform:'translateX(105vw)'}],
          {delay:350,duration:1450,easing:'ease-in',fill:'forwards'});
        /* the board rolls off with its own sound, cut once it is off screen */
        setTimeout(()=>Audio2.loopSfx(A.skateboard,.7),350);
        setTimeout(()=>Audio2.stopSfx(A.skateboard),1800);
      }
      setTimeout(()=>beginGame(false),reduced?650:1800);
    });
  });
});

btnStart.addEventListener('click', e => {
  e.stopPropagation();
  if(gameStarted){
    /* the gate is only ever back for one reason: sound was refused. This tap
       is the gesture that was missing — the game itself is already running. */
    Audio2.unlock();
    Audio2.startBgm().catch(() => {});
    closeGate();
    return;
  }
  beginGame(!EMBED);
});

/* What the storybook talks to. Kept deliberately small: the book only ever
   needs to know that the game is loaded and to say "go". */
window.TCMMGame = {
  start(){ if(!mapPair)elGate.querySelector("[data-friend]").focus(); },
  get started(){ return gameStarted; },
  refit(){ fitStage(); if(!trailLen) measureTrail(); }
};

(function init(){
  // Wait for the learner to choose a companion.
  fitStage();
  measureTrail();
  parkSkate(0);
  showLayer('map');
  runStep(0);
  const friendsIn = [...elGate.querySelectorAll('[data-friend]')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const choosing = () => !mapPair && !gameStarted && elGate.isConnected;
  const later = (ms, action) => setTimeout(() => { if(choosing()) action(); }, ms);
  function greet(button){
    button.classList.add('greeting');
    Audio2.greet(button.dataset.friend);
    setTimeout(() => button.classList.remove('greeting'), 960);
  }
  function arrive(button, cycles, cycleMs, sound){
    const duration = cycles * cycleMs;
    button.style.setProperty('--cycle', cycleMs+'ms');
    button.classList.replace('waiting','arriving');
    const entrance = button.animate([
      {transform:'translateX('+ (innerWidth-button.getBoundingClientRect().left+20) +'px)'},
      {transform:'translateX(-2%)',offset:.93},
      {transform:'none'}
    ], {duration,easing:'cubic-bezier(.32,0,.62,1)'});
    // Each clip covers one six-frame stride, including its landing.
    for(let i=0;i<cycles;i++) later(i*cycleMs,()=>{
      if(button.classList.contains('arriving')) Audio2.pop(sound,.56);
    });
    entrance.onfinish = () => {
      button.classList.remove('arriving');
      button.disabled=false;
      if(choosing()) greet(button);
    };
  }
  if(!calm){
    const poses=new Image();
    poses.src='gestures.png';
    friendsIn.forEach(button=>{button.disabled=true;button.classList.add('waiting');});
    const sheet=new Image();
    sheet.src='arrivals.png';
    sheet.decode().then(()=>{
      later(350,()=>{Audio2.unlock();arrive(friendsIn[0],3,400,A.tigerRun);});
      later(1600,()=>arrive(friendsIn[1],2,800,A.elephantWalk));
      later(3250,()=>arrive(friendsIn[2],3,400,A.rabbitHop));
      function wave(i){
        greet(friendsIn[i]);
        later(4000,()=>wave((i+1)%friendsIn.length));
      }
      later(7400,()=>wave(0));
    }).catch(()=>friendsIn.forEach(button=>{
      button.disabled=false;
      button.classList.remove('waiting');
    }));
  }
  later(calm?500:4650,()=>{Audio2.unlock();Audio2.say('../assets/Audio/vo_game_title.ogg');});
  /* the first screen first: nothing else is asked for until it has arrived */
  if(document.readyState === 'complete') loadTheRest();
  else window.addEventListener('load', loadTheRest, { once: true });
})();

/* iPad Safari ignores user-scalable=no: a pinch is stopped here (taps are untouched) - asked 2026-12-28 */
['gesturestart','gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive:false }));
document.addEventListener('touchmove', e => { if(e.touches && e.touches.length > 1) e.preventDefault(); }, { passive:false });
/* laptop trackpad pinch (Chrome sends it as ctrl+wheel) and ctrl/cmd + / - / 0: no zoom either (asked 2026-12-28) */
document.addEventListener('wheel', e => { if(e.ctrlKey) e.preventDefault(); }, { passive:false });
document.addEventListener('keydown', e => { if((e.ctrlKey || e.metaKey) && ['+','=','-','_','0'].includes(e.key)) e.preventDefault(); });
