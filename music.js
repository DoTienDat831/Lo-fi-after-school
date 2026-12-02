const audio = document.querySelector("#audio");
const canvas = document.querySelector("#waveform");
const context = canvas.getContext("2d");
const playButton = document.querySelector("#play-button");
const previousButton = document.querySelector("#previous-button");
const nextButton = document.querySelector("#next-button");
const timeLabel = document.querySelector("#music-time");
const currentTrackLabel = document.querySelector("#current-track");
const currentArtistLabel = document.querySelector("#current-artist");
const songCover = document.querySelector("#song-cover");

const playlist = window.getMusicPlaylist();
let currentTrack = 0;
const resumeOnNavigation = sessionStorage.getItem('resume-audio-on-navigation') === 'true';
sessionStorage.removeItem('resume-audio-on-navigation');
let playIntent = false;

const savedPlayback = JSON.parse(localStorage.getItem("now-playing") || "null");

if (savedPlayback?.src && !playlist.some((track) => track.src === savedPlayback.src) && savedPlayback.title) {
  playlist.unshift({
    title: savedPlayback.title,
    src: savedPlayback.src,
    cover: savedPlayback.cover || playlist[0].cover,
  });
}

if (savedPlayback?.src) {
  const savedIndex = playlist.findIndex((track) => track.src === savedPlayback.src);
  if (savedIndex !== -1) currentTrack = savedIndex;
}

function savePlayback() {
  localStorage.setItem("now-playing", JSON.stringify({
    src: playlist[currentTrack].src,
    title: playlist[currentTrack].title,
    cover: playlist[currentTrack].cover,
    time: audio.currentTime || 0,
    playing: playIntent,
  }));
}

if (savedPlayback?.src) {
  audio.addEventListener("loadedmetadata", function restorePlaybackPosition() {
    if (playlist[currentTrack].src === savedPlayback.src && Number.isFinite(savedPlayback.time)) {
      audio.currentTime = savedPlayback.time;
    }
    if (resumeOnNavigation && savedPlayback.playing) {
      playIntent = true;
      playCurrentTrack().catch(pauseTrack);
    }
  }, { once: true });
}

function updateTrackDisplay() {
  const track = playlist[currentTrack];
  const separator = track.title.indexOf(' - ');
  const trackArtist = separator < 0 ? '' : track.title.slice(0, separator);
  const trackName = separator < 0 ? track.title : track.title.slice(separator + 3);
  audio.src = track.src;
  currentTrackLabel.textContent = trackName;
  currentArtistLabel.textContent = trackArtist;
  currentArtistLabel.hidden = !trackArtist;
  songCover.src = track.cover;
  songCover.alt = `Ảnh bìa: ${track.title}`;
}

function formatTime(time) {
  if (!Number.isFinite(time) || time < 0) return "--:--";
  const minutes = Math.floor(time / 60);
  const seconds = Math.floor(time % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function updateMusicTime() {
  timeLabel.textContent = `${formatTime(audio.currentTime)} / ${formatTime(audio.duration)}`;
}

updateTrackDisplay();

let audioContext;
let analyser;
let source;
let animationId;
let lastWaveFrame = 0;
let frequencyData;
let waveWidth = 0;
let waveHeight = 0;
let waveScale = 0;

function setupAudio() {
  if (audioContext) return;

  audioContext = new AudioContext();
  analyser = audioContext.createAnalyser();
  analyser.fftSize = 256;
  frequencyData = new Uint8Array(analyser.frequencyBinCount);

  source = audioContext.createMediaElementSource(audio);
  source.connect(analyser);
  analyser.connect(audioContext.destination);
}

function drawWave(timestamp) {
  if (timestamp - lastWaveFrame < 33) {
    animationId = requestAnimationFrame(drawWave);
    return;
  }
  lastWaveFrame = timestamp;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = window.devicePixelRatio || 1;
  if (!width || !height) {
    animationId = requestAnimationFrame(drawWave);
    return;
  }

  if (width !== waveWidth || height !== waveHeight || scale !== waveScale) {
    waveWidth = width;
    waveHeight = height;
    waveScale = scale;
    canvas.width = width * scale;
    canvas.height = height * scale;
    context.setTransform(scale, 0, 0, scale, 0, 0);
  }
  context.clearRect(0, 0, width, height);

  analyser.getByteFrequencyData(frequencyData);

  const barsPerSide = 24;
  const totalBars = barsPerSide * 2 + 1;
  const gap = 4;
  const barWidth = (width - gap * (totalBars - 1)) / totalBars;

  for (let distance = 0; distance <= barsPerSide; distance++) {
    // Cột giữa lấy tần số thấp; càng ra hai bên càng lấy tần số cao.
    const index = Math.min(
      frequencyData.length - 1,
      Math.floor((distance / barsPerSide) * (frequencyData.length - 1)),
    );
    const amount = frequencyData[index] / 255;
    const barHeight = Math.max(4, amount * height * 0.85);

    const y = (height - barHeight) / 2;
    context.fillStyle = "#a5c0a1";

    const positions = distance === 0 ? [barsPerSide] : [barsPerSide - distance, barsPerSide + distance];
    positions.forEach((position) => {
      const x = position * (barWidth + gap);
      context.beginPath();
      context.roundRect(x, y, barWidth, barHeight, barWidth / 2);
      context.fill();
    });
  }

  animationId = requestAnimationFrame(drawWave);
}

function startWave() {
  if (animationId === null || animationId === undefined) {
    lastWaveFrame = 0;
    animationId = requestAnimationFrame(drawWave);
  }
}

async function playCurrentTrack() {
  setupAudio();
  await audioContext.resume();
  await audio.play();
  playIntent = true;
  playButton.textContent = "❚❚";
  playButton.setAttribute("aria-label", "Tạm dừng nhạc");
  startWave();
}

function pauseTrack() {
  playIntent = false;
  audio.pause();
  savePlayback();
  playButton.textContent = "▶";
  playButton.setAttribute("aria-label", "Phát nhạc");
  cancelAnimationFrame(animationId);
  animationId = null;
}

async function changeTrack(direction, shouldPlay = !audio.paused) {
  currentTrack = (currentTrack + direction + playlist.length) % playlist.length;
  updateTrackDisplay();
  audio.load();
  timeLabel.textContent = "0:00 / --:--";

  if (shouldPlay) {
    try {
      await playCurrentTrack();
    } catch (error) {
      pauseTrack();
    }
  }
}

playButton.addEventListener("click", async () => {
  if (audio.paused) {
    try {
      await playCurrentTrack();
    } catch (error) {
      playButton.textContent = "▶";
      playButton.setAttribute("aria-label", "Phát nhạc");
    }
  } else {
    pauseTrack();
  }
});

previousButton.addEventListener("click", () => changeTrack(-1));
nextButton.addEventListener("click", () => changeTrack(1));

audio.addEventListener("timeupdate", () => {
  updateMusicTime();
  savePlayback();
});

audio.addEventListener("loadedmetadata", updateMusicTime);

audio.addEventListener("play", () => {
  playIntent = true;
  savePlayback();
});
audio.addEventListener("pause", () => {
  if (!playIntent) savePlayback();
});
window.addEventListener("pagehide", savePlayback);

audio.addEventListener("ended", () => {
  changeTrack(1, true);
});


