const musicAudio = document.querySelector('#music-page-audio');
const musicToggle = document.querySelector('#music-page-toggle');
const musicTitle = document.querySelector('#music-page-track');
const musicTime = document.querySelector('#music-page-time');
const playlistGrid = document.querySelector('#music-playlist-grid');
const library = document.querySelector('.playlist-library');
const detail = document.querySelector('#music-playlist-detail');
const backButton = document.querySelector('#music-back-to-library');
const currentCover = document.querySelector('#music-current-cover');
const currentTitle = document.querySelector('#music-current-title');
const currentArtist = document.querySelector('#music-current-artist');
const currentTime = document.querySelector('#music-current-time');
const currentDuration = document.querySelector('#music-current-duration');
const detailToggle = document.querySelector('#music-detail-toggle');
const waveform = document.querySelector('#music-waveform');
const waveformContext = waveform.getContext('2d');
const trackList = document.querySelector('#music-track-list');
const trackCount = document.querySelector('#music-track-count');

const allMusicTracks = window.musicPlaylist || [];
const musicCollections = window.musicCollections || [];
const allAudioTracks = [...allMusicTracks];
let storedPlayback = null;
try {
  storedPlayback = JSON.parse(localStorage.getItem('now-playing') || 'null');
} catch {
  localStorage.removeItem('now-playing');
}

const resumeOnNavigation = sessionStorage.getItem('resume-audio-on-navigation') === 'true';
sessionStorage.removeItem('resume-audio-on-navigation');
let musicPlayIntent = Boolean(resumeOnNavigation && storedPlayback?.playing);
let currentMusicTrack = allAudioTracks.find((track) => track.src === storedPlayback?.src)
  || (storedPlayback?.src && storedPlayback.title ? {
    src: storedPlayback.src,
    title: storedPlayback.title,
    cover: storedPlayback.cover || '',
  } : null);
let currentPlaylist = musicCollections.find((collection) => collection.tracks.includes(currentMusicTrack?.src))
  || musicCollections[0]
  || null;
let musicTracks = currentPlaylist
  ? currentPlaylist.tracks.map((src) => allMusicTracks.find((track) => track.src === src)).filter(Boolean)
  : [];
let currentMusicIndex = musicTracks.findIndex((track) => track.src === currentMusicTrack?.src);
let pendingRestoreTime = currentMusicTrack && currentMusicTrack.src === storedPlayback?.src
  ? storedPlayback.time
  : null;
let audioContext;
let analyser;
let audioSource;
let frequencyData;
let waveformFrame = null;
let lastWaveformFrame = 0;
let waveformWidth = 0;
let waveformHeight = 0;
let waveformScale = 0;

function setupAnalyser() {
  if (audioContext) return;
  audioContext = new AudioContext();
  analyser = audioContext.createAnalyser();
  analyser.fftSize = 256;
  frequencyData = new Uint8Array(analyser.frequencyBinCount);
  audioSource = audioContext.createMediaElementSource(musicAudio);
  audioSource.connect(analyser);
  analyser.connect(audioContext.destination);
}

function drawWaveform(timestamp) {
  if (timestamp - lastWaveformFrame < 33) {
    waveformFrame = requestAnimationFrame(drawWaveform);
    return;
  }
  lastWaveformFrame = timestamp;
  const width = waveform.clientWidth;
  const height = waveform.clientHeight;
  const scale = window.devicePixelRatio || 1;
  if (!width || !height) {
    waveformFrame = requestAnimationFrame(drawWaveform);
    return;
  }
  if (width !== waveformWidth || height !== waveformHeight || scale !== waveformScale) {
    waveformWidth = width;
    waveformHeight = height;
    waveformScale = scale;
    waveform.width = width * scale;
    waveform.height = height * scale;
    waveformContext.setTransform(scale, 0, 0, scale, 0, 0);
  }
  waveformContext.clearRect(0, 0, width, height);
  analyser.getByteFrequencyData(frequencyData);
  const barsPerSide = 24;
  const totalBars = barsPerSide * 2 + 1;
  const gap = 3;
  const barWidth = (width - gap * (totalBars - 1)) / totalBars;

  for (let distance = 0; distance <= barsPerSide; distance += 1) {
    const frequencyIndex = Math.min(
      frequencyData.length - 1,
      Math.floor((distance / barsPerSide) * (frequencyData.length - 1)),
    );
    const barHeight = Math.max(3, (frequencyData[frequencyIndex] / 255) * height * 0.88);
    const positions = distance === 0
      ? [barsPerSide]
      : [barsPerSide - distance, barsPerSide + distance];
    positions.forEach((position) => {
      const x = position * (barWidth + gap);
      const y = (height - barHeight) / 2;
      waveformContext.fillStyle = '#a5c0a1';
      waveformContext.beginPath();
      waveformContext.roundRect(x, y, barWidth, barHeight, barWidth / 2);
      waveformContext.fill();
    });
  }
  waveformFrame = requestAnimationFrame(drawWaveform);
}

function startWaveform() {
  if (waveformFrame === null && !detail.hidden && !musicAudio.paused) {
    lastWaveformFrame = 0;
    waveformFrame = requestAnimationFrame(drawWaveform);
  }
}

function stopWaveform() {
  cancelAnimationFrame(waveformFrame);
  waveformFrame = null;
}

function transitionMusicView(update) {
  if (document.startViewTransition) document.startViewTransition(update);
  else update();
}

function formatMusicTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

function trackParts(trackTitle) {
  const separator = trackTitle.indexOf(' - ');
  if (separator < 0) return { artist: '', title: trackTitle };
  return {
    artist: trackTitle.slice(0, separator),
    title: trackTitle.slice(separator + 3),
  };
}

function updateMusicPlayer() {
  const isPlaying = musicPlayIntent && !musicAudio.paused;
  musicToggle.textContent = isPlaying ? '❚❚' : '▶';
  musicToggle.setAttribute('aria-label', isPlaying ? 'Tạm dừng nhạc' : 'Phát nhạc');
  musicToggle.disabled = !currentMusicTrack;
  musicTime.textContent = `${formatMusicTime(musicAudio.currentTime)} / ${formatMusicTime(musicAudio.duration)}`;
  detailToggle.textContent = isPlaying ? '❚❚' : '▶';
  detailToggle.setAttribute('aria-label', isPlaying ? 'Tạm dừng nhạc' : 'Phát nhạc');
  currentTime.textContent = formatMusicTime(musicAudio.currentTime);
  currentDuration.textContent = formatMusicTime(musicAudio.duration);
}

function updateCurrentTrack() {
  if (!currentMusicTrack) return;
  const parts = trackParts(currentMusicTrack.title);
  currentTitle.textContent = parts.title;
  currentArtist.textContent = parts.artist;
  currentCover.src = currentMusicTrack.cover;
  currentCover.alt = `Ảnh bìa: ${currentMusicTrack.title}`;
  musicTitle.textContent = `Đang phát: ${currentMusicTrack.title}`;
  [...trackList.querySelectorAll('.track-row')].forEach((row, index) => {
    row.classList.toggle('is-current', musicTracks[index]?.src === currentMusicTrack.src);
    row.setAttribute('aria-current', musicTracks[index]?.src === currentMusicTrack.src ? 'true' : 'false');
  });
}

function saveMusicPlayback() {
  if (!currentMusicTrack) return;
  storedPlayback = {
    src: currentMusicTrack.src,
    title: currentMusicTrack.title,
    cover: currentMusicTrack.cover,
    time: musicAudio.currentTime || 0,
    playing: musicPlayIntent,
  };
  localStorage.setItem('now-playing', JSON.stringify(storedPlayback));
}

async function playMusic() {
  if (!currentMusicTrack) return;
  setupAnalyser();
  await audioContext.resume();
  await musicAudio.play();
  musicPlayIntent = true;
  updateMusicPlayer();
  saveMusicPlayback();
  startWaveform();
}

function pauseMusic() {
  musicPlayIntent = false;
  musicAudio.pause();
  stopWaveform();
  updateMusicPlayer();
  saveMusicPlayback();
}

function selectMusicTrack(index, shouldPlay = !musicAudio.paused) {
  if (!musicTracks.length) return;
  const nextIndex = (index + musicTracks.length) % musicTracks.length;
  const nextTrack = musicTracks[nextIndex];
  const sameTrack = currentMusicTrack?.src === nextTrack.src
    && musicAudio.src === new URL(nextTrack.src, window.location.href).href;
  currentMusicIndex = nextIndex;
  currentMusicTrack = nextTrack;
  pendingRestoreTime = !sameTrack && currentMusicTrack.src === storedPlayback?.src && Number.isFinite(storedPlayback.time)
    ? storedPlayback.time
    : null;
  if (!sameTrack) {
    musicAudio.src = currentMusicTrack.src;
    musicAudio.load();
  }
  updateCurrentTrack();
  updateMusicPlayer();
  if (shouldPlay) playMusic().catch(pauseMusic);
  else saveMusicPlayback();
}

function renderMusicPlaylist() {
  musicCollections.forEach((collection) => {
    const card = document.createElement('button');
    card.className = 'playlist-card';
    card.type = 'button';
    card.setAttribute('aria-label', `Mở playlist ${collection.title}, ${collection.tracks.length} bài`);

    const image = document.createElement('img');
    image.className = 'playlist-card-cover';
    image.src = collection.cover;
    image.alt = '';
    image.loading = 'lazy';

    const info = document.createElement('span');
    info.className = 'playlist-card-info';
    const name = document.createElement('strong');
    name.textContent = collection.title;
    const description = document.createElement('small');
    description.textContent = collection.description;
    const count = document.createElement('span');
    count.className = 'playlist-card-count';
    count.textContent = `${collection.tracks.length} TRACKS`;
    info.append(name, description, count);
    card.append(image, info);
    card.addEventListener('click', () => {
      transitionMusicView(() => {
        const wasPlaying = musicPlayIntent && !musicAudio.paused;
        currentPlaylist = collection;
        musicTracks = collection.tracks
          .map((src) => allMusicTracks.find((track) => track.src === src))
          .filter(Boolean);
        currentMusicIndex = musicTracks.findIndex((track) => track.src === currentMusicTrack?.src);
        detail.hidden = false;
        library.hidden = true;
        document.querySelector('#music-detail-heading').textContent = collection.title;
        trackCount.textContent = `${musicTracks.length} TRACKS`;
        renderTrackList();
        selectMusicTrack(Math.max(0, currentMusicIndex), wasPlaying);
      });
    });
    playlistGrid.append(card);
  });
}

function renderTrackList() {
  trackList.replaceChildren();
  musicTracks.forEach((track, index) => {
    const row = document.createElement('button');
    row.className = 'track-row';
    row.type = 'button';
    const number = document.createElement('span');
    number.className = 'track-number';
    number.textContent = String(index + 1).padStart(2, '0');

    const titleCell = document.createElement('span');
    titleCell.className = 'track-title-cell';
    const image = document.createElement('img');
    image.src = track.cover;
    image.alt = '';
    image.loading = 'lazy';
    const text = document.createElement('span');
    text.className = 'track-title-text';
    const parts = trackParts(track.title);
    const name = document.createElement('strong');
    name.textContent = parts.title;
    const artist = document.createElement('small');
    artist.textContent = parts.artist;
    text.append(name, artist);
    titleCell.append(image, text);

    const duration = document.createElement('span');
    duration.className = 'track-duration';
    duration.textContent = '--:--';
    row.append(number, titleCell, duration);
    row.addEventListener('click', () => selectMusicTrack(index, true));
    trackList.append(row);

    const metadata = new Audio();
    metadata.preload = 'metadata';
    metadata.src = track.src;
    metadata.addEventListener('loadedmetadata', () => {
      duration.textContent = formatMusicTime(metadata.duration);
    }, { once: true });
  });
  updateCurrentTrack();
}

if (currentMusicTrack) {
  musicTitle.textContent = `Đang phát: ${currentMusicTrack.title}`;
  musicAudio.src = currentMusicTrack.src;
  musicAudio.load();
}

musicAudio.addEventListener('loadedmetadata', () => {
  if (Number.isFinite(pendingRestoreTime)) {
    musicAudio.currentTime = pendingRestoreTime;
    pendingRestoreTime = null;
  }
  updateMusicPlayer();
  if (musicPlayIntent) playMusic().catch(pauseMusic);
});
musicAudio.addEventListener('timeupdate', () => {
  updateMusicPlayer();
  saveMusicPlayback();
});
musicAudio.addEventListener('play', () => {
  musicPlayIntent = true;
  updateMusicPlayer();
  saveMusicPlayback();
});
musicAudio.addEventListener('pause', updateMusicPlayer);
musicAudio.addEventListener('ended', () => {
  if (detail.hidden) {
    const index = allAudioTracks.findIndex((track) => track.src === currentMusicTrack?.src);
    currentMusicTrack = allAudioTracks[(index + 1) % allAudioTracks.length];
    pendingRestoreTime = null;
    musicAudio.src = currentMusicTrack.src;
    musicAudio.load();
    updateCurrentTrack();
  } else {
    const nextIndex = (currentMusicIndex + 1) % musicTracks.length;
    musicPlayIntent = true;
    selectMusicTrack(nextIndex, true);
  }
});
window.addEventListener('pagehide', saveMusicPlayback);

musicToggle.addEventListener('click', () => {
  if (musicAudio.paused) playMusic().catch(pauseMusic);
  else pauseMusic();
});
detailToggle.addEventListener('click', () => {
  if (musicAudio.paused) playMusic().catch(pauseMusic);
  else pauseMusic();
});
document.querySelector('#music-previous-track').addEventListener('click', () => selectMusicTrack(currentMusicIndex - 1));
document.querySelector('#music-next-track').addEventListener('click', () => selectMusicTrack(currentMusicIndex + 1));
backButton.addEventListener('click', () => {
  transitionMusicView(() => {
    stopWaveform();
    detail.hidden = true;
    library.hidden = false;
  });
});

renderMusicPlaylist();
updateMusicPlayer();
