"use strict";
const tavernAudio = (() => {
  const volumes = {
    gearStack:.38,gearBlade:.55,gearSpring:.24,gearWard:.33,gearStrike:.25,
    moonDraw:.42, fireSong:.45, wingBurst:.48, arrowPass:.26, jadeHit:.31, flareHit:.37,
    ...Object.fromEntries(Array.from({length:24},(_,i)=>["voice"+i,.85])),
    kingCrash:.55,crownBlade:.42,starChime:.41,
    tap:.09, back:.23, warn:.27, lever:.38, stop:.24, gear:.25, recruit:.38, heroArrival:.44, legendaryArrival:.52,
    lift:.18, place:.25, coin:.30, bell:.38, absorb:.30, quest:.34,
    bladeRush:.25, stringSnap:.29, emberCast:.25, radiantCast:.22,
    steelHit:.40, shaftHit:.36, emberHit:.39, radiantHit:.32, heavyHit:.46, block:.23, heal:.25,
    skill:.14, boss:.41, quakeCharge:.48, curseCharge:.44, quakeImpact:.72, curseImpact:.65,
    rootControl:.32, slowControl:.28, controlResist:.34, win:.46, loss:.41
  };
  const preference = "abyss.audio.enabled";
  let enabled = runStorage.getItem(preference) !== "off";
  const samples = new Map(), active = new Set(), last = new Map();
  const music = new Audio();
  music.loop = true;
  music.volume = .12;
  let theme, themeUrl, interacted = false;
  const media=path=>globalThis.abyssWebMedia?.url(path)??path;
  function syncMusic() {
    if (!enabled || !interacted || document.hidden) music.pause();
    else if (music.paused) music.play().catch(() => {});
  }
  function setTheme(name) {
    music.volume = name === "folk_round" ? .12 : .20;
    const src=media("assets/music/" + (name==="folk_round"?"cellar_clash":name) + ".ogg");
    if (theme !== name || themeUrl!==src) {
      theme = name;themeUrl=src;
      music.src = src;
    }
    syncMusic();
  }
  for (const event of ["click", "keydown"]) {
    document.addEventListener(event, () => { interacted = true; syncMusic(); }, true);
  }
  document.addEventListener("visibilitychange", syncMusic);
  // Only prepare the sound needed by this interaction.
  function sampleFor(name) {
    const src=media("assets/meowa/" + name + ".wav");
    if (samples.get(name)?.abyssSource!==src) {
      const sample = new Audio(src);
      sample.abyssSource=src;
      sample.preload = "auto";
      samples.set(name, sample);
    }
    return samples.get(name);
  }
  function stop(voice) {
    voice.pause();
    active.delete(voice);
  }
  function play(name, semitones = 0) {
    if (!enabled || document.hidden || !(name in volumes)) return;
    const now = performance.now();
    if (now - (last.get(name) ?? -Infinity) < (name.endsWith("Hit") ? 85 : 55)) return;
    last.set(name, now);
    if (active.size >= 12) stop(active.values().next().value);
    const sample = sampleFor(name);
    const voice = active.has(sample) ? sample.cloneNode() : sample;
    voice.currentTime = 0;
    voice.volume = volumes[name];
    voice.preservesPitch = false;
    voice.playbackRate = 2 ** (semitones / 12);
    active.add(voice);
    voice.onended = () => active.delete(voice);
    voice.play().catch(() => active.delete(voice));
  }
  function button() {
    return '<button type="button" class="audio-toggle" aria-pressed="' + enabled + '" onclick="tavernAudio.toggle()">声音 · ' + (enabled ? '开' : '关') + '</button>';
  }
  function toggle() {
    enabled = !enabled;
    runStorage.setItem(preference, enabled ? "on" : "off");
    syncMusic();
    if (enabled) play("tap");
    else active.forEach(stop);
    document.querySelectorAll(".audio-toggle").forEach(el => {
      el.textContent = "声音 · " + (enabled ? "开" : "关");
      el.setAttribute("aria-pressed", String(enabled));
    });
  }
  if (!globalThis.abyssMobileBuild) document.addEventListener("pointerdown", () => { if (enabled) sampleFor("tap"); }, {capture:true, once:true});
  document.addEventListener("visibilitychange", () => { if (document.hidden) active.forEach(stop); });
  document.addEventListener("click", event => {
    if ((event.target as Element).closest("button:not(.audio-toggle)")) play("tap");
  }, true);
  return {play, button, toggle, setTheme,files:Object.keys(volumes).map(name=>"assets/meowa/"+name+".wav")};
})();
