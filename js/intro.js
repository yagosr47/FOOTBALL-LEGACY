// js/intro.js — abertura da tela inicial: vídeo de estádio em loop + narração.
// A mídia fica embutida em base64 (js/introMedia.js, carregado sob demanda)
// porque o fluxo de publicação do repositório só aceita arquivos de texto.
// Navegadores bloqueiam áudio com som sem interação: a narração toca pelo
// botão de som (e, se o jogador já ativou antes, na primeira interação).
let mediaPromise = null;
let urls = null;
let wired = false;
let music = null;      // <audio> da música de fundo (loop)
let fadeTimer = null;

// Volumes: música de fundo presente, mas abaixa (ducking) sob a narração.
const MUSIC_VOLUME = 0.35;
const MUSIC_DUCKED = 0.12;

function fadeMusic(to, ms = 900) {
  if (!music) return;
  clearInterval(fadeTimer);
  const from = music.volume;
  const start = performance.now();
  fadeTimer = setInterval(() => {
    const k = Math.min(1, (performance.now() - start) / ms);
    music.volume = from + (to - from) * k;
    if (k >= 1) clearInterval(fadeTimer);
  }, 40);
}

function blobURL(b64, type) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type }));
}

async function loadMedia() {
  if (!mediaPromise) {
    mediaPromise = import('./introMedia.js').then((m) => {
      urls = {
        video: blobURL(m.INTRO_VIDEO_B64, 'video/mp4'),
        audio: blobURL(m.INTRO_AUDIO_B64, 'audio/mpeg'),
        music: blobURL(m.INTRO_MUSIC_B64, 'audio/mpeg'),
        poster: blobURL(m.INTRO_POSTER_B64, 'image/jpeg'),
      };
      return urls;
    }).catch(() => null);
  }
  return mediaPromise;
}

const soundOn = () => {
  try { return localStorage.getItem('fl_intro_sound') === '1'; } catch { return false; }
};
const setSoundPref = (on) => {
  try { localStorage.setItem('fl_intro_sound', on ? '1' : '0'); } catch { /* sem storage */ }
};

function updateButton(btn, audio) {
  if (!btn) return;
  const playing = (audio && !audio.paused && !audio.ended) || (music && !music.paused);
  btn.textContent = playing ? '🔇 Silenciar abertura' : '🔊 Ouvir abertura';
  btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
}

async function startSound(audio, btn) {
  if (!music) {
    music = new Audio(urls.music);
    music.loop = true;
    music.volume = 0;
  }
  // Música entra suave já abaixada, narração por cima.
  music.play().catch(() => {});
  fadeMusic(MUSIC_DUCKED, 1200);
  audio.currentTime = 0;
  await audio.play();
  updateButton(btn, audio);
}

function stopSound(audio, btn) {
  audio.pause();
  if (music) {
    fadeMusic(0, 400);
    setTimeout(() => music?.pause(), 450);
  }
  updateButton(btn, audio);
}

export async function initIntro() {
  const video = document.getElementById('introVideo');
  const audio = document.getElementById('introAudio');
  const btn = document.getElementById('btnIntroSound');
  if (!video || !audio) return;

  const media = await loadMedia();
  if (!media) { btn?.remove(); return; }
  if (!video.src) {
    video.poster = media.poster;
    video.src = media.video;
    audio.src = media.audio;
  }

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    video.removeAttribute('autoplay');
    video.pause();
  } else {
    video.muted = true;
    video.play().catch(() => { /* poster cobre a tela */ });
  }

  if (!wired) {
    wired = true;
    btn?.addEventListener('click', async () => {
      const playing = (!audio.paused && !audio.ended) || (music && !music.paused);
      if (playing) {
        stopSound(audio, btn);
        setSoundPref(false);
      } else {
        try {
          await startSound(audio, btn);
          setSoundPref(true);
        } catch { /* navegador bloqueou; botão continua disponível */ }
      }
      updateButton(btn, audio);
    });
    // Narração terminou: música sobe pro volume normal e segue em loop.
    audio.addEventListener('ended', () => {
      if (music && !music.paused) fadeMusic(MUSIC_VOLUME, 1400);
      updateButton(btn, audio);
    });
    audio.addEventListener('play', () => {
      if (music && !music.paused) fadeMusic(MUSIC_DUCKED, 600);
      updateButton(btn, audio);
    });

    // Se o jogador já ativou o som antes, retoma na primeira interação
    // (autoplay com som é bloqueado pelos navegadores sem gesto).
    if (soundOn()) {
      const resume = () => {
        document.removeEventListener('pointerdown', resume);
        const menu = document.getElementById('menu');
        if (menu && !menu.classList.contains('hidden') && audio.paused) {
          startSound(audio, btn).catch(() => {});
        }
      };
      document.addEventListener('pointerdown', resume);
    }
  }
  updateButton(btn, audio);
}

export function stopIntro() {
  const video = document.getElementById('introVideo');
  const audio = document.getElementById('introAudio');
  audio?.pause();
  if (music) {
    fadeMusic(0, 350);
    setTimeout(() => music?.pause(), 400);
  }
  video?.pause();
}
