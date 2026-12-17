// js/intro.js — abertura da tela inicial: vídeo de estádio em loop + narração.
// A mídia fica embutida em base64 (js/introMedia.js, carregado sob demanda)
// porque o fluxo de publicação do repositório só aceita arquivos de texto.
// Navegadores bloqueiam áudio com som sem interação: a narração toca pelo
// botão de som (e, se o jogador já ativou antes, na primeira interação).
let mediaPromise = null;
let urls = null;
let wired = false;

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
  const playing = audio && !audio.paused && !audio.ended;
  btn.textContent = playing ? '🔇 Silenciar narração' : '🔊 Ouvir narração';
  btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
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
      if (!audio.paused && !audio.ended) {
        audio.pause();
        setSoundPref(false);
      } else {
        audio.currentTime = 0;
        try {
          await audio.play();
          setSoundPref(true);
        } catch { /* navegador bloqueou; botão continua disponível */ }
      }
      updateButton(btn, audio);
    });
    audio.addEventListener('ended', () => updateButton(btn, audio));
    audio.addEventListener('pause', () => updateButton(btn, audio));
    audio.addEventListener('play', () => updateButton(btn, audio));

    // Se o jogador já ativou o som antes, retoma na primeira interação
    // (autoplay com som é bloqueado pelos navegadores sem gesto).
    if (soundOn()) {
      const resume = () => {
        document.removeEventListener('pointerdown', resume);
        const menu = document.getElementById('menu');
        if (menu && !menu.classList.contains('hidden') && audio.paused) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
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
  video?.pause();
}
