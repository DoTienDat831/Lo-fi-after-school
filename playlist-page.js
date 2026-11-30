const allTracks = window.getMusicPlaylist();
const collections = window.musicCollections || [];
let playlist = [];
const audio = document.querySelector('#playlist-audio');
const cover = document.querySelector('#current-cover');
const title = document.querySelector('#current-title');
const artist = document.querySelector('#current-artist');
const currentTimeLabel = document.querySelector('#current-time');
const durationLabel = document.querySelector('#current-duration');
const playButton = document.querySelector('#toggle-playback');
const canvas = document.querySelector('#playlist-waveform');
const canvasContext = canvas.getContext('2d');
const trackList = document.querySelector('#track-list');
const trackCount = document.querySelector('#track-count');
const library = document.querySelector('#playlist-library');
const playlistGrid = document.querySelector('#playlist-grid');
const detail = document.querySelector('#playlist-detail');
const backButton = document.querySelector('#back-to-library');
const detailHeading = document.querySelector('#now-playing-heading');
let openedFromLibrary = false;
let pendingRestoreTime = null;

let savedPlayback = null;
try {
  savedPlayback = JSON.parse(localStorage.getItem('now-playing') || 'null');
} catch {
  localStorage.removeItem('now-playing');
}

if (savedPlayback?.src && !allTracks.some((track) => track.src === savedPlayback.src) && savedPlayback.title) {
  allTracks.push({
    title: savedPlayback.title,
    src: savedPlayback.src,
    cover: savedPlayback.cover || allTracks[0]?.cover,
  });
}

let currentTrackIndex = 0;
const resumeOnNavigation = sessionStorage.getItem('resume-audio-on-navigation') === 'true';
sessionStorage.removeItem('resume-audio-on-navigation');
let playIntent = false;
if (resumeOnNavigation && savedPlayback?.src) {
  playlist = allTracks;
  currentTrackIndex = playlist.findIndex((track) => track.src === savedPlayback.src);
  if (currentTrackIndex < 0) currentTrackIndex = 0;
  pendingRestoreTime = Number.isFinite(savedPlayback.time) ? savedPlayback.time : null;
  playIntent = Boolean(savedPlayback.playing);
}
const libraryPlayer = document.querySelector('#library-player');
const libraryTrackTitle = document.querySelector('#library-track-title');
const libraryPlaybackButton = document.querySelector('#library-playback');

function transitionView(update) {
  if (document.startViewTransition) document.startViewTransition(update);
  else update();
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--';
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

function trackParts(trackTitle) {
  const separator = trackTitle.indexOf(' - ');
  if (separator < 0) return { artist: '', title: trackTitle };
  return {
    artist: trackTitle.slice(0, separator),
    title: trackTitle.slice(separator + 3),
  };
}

function savePlayback() {
  if (!playlist.length || !playlist[currentTrackIndex]) return;
  savedPlayback = {
    src: playlist[currentTrackIndex].src,
    title: playlist[currentTrackIndex].title,
    cover: playlist[currentTrackIndex].cover,
    time: audio.currentTime || 0,
    playing: playIntent,
  };
  localStorage.setItem('now-playing', JSON.stringify(savedPlayback));
}

function renderPlaylistGrid() {
  collections.forEach((collection) => {
    const tracks = collection.tracks
      .map((src) => allTracks.find((track) => track.src === src))
      .filter(Boolean);
    const card = document.createElement('button');
    card.className = 'playlist-card';
    card.type = 'button';
    card.setAttribute('aria-label', `Mở playlist ${collection.title}, ${tracks.length} bài`);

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
    count.textContent = `${tracks.length} TRACKS`;
    info.append(name, description, count);
    card.append(image, info);
    card.addEventListener('click', () => {
      openedFromLibrary = true;
      history.pushState({ collection: collection.id }, '', `#${collection.id}`);
      transitionView(() => openCollection(collection));
    });
    playlistGrid.append(card);
  });
}

function showLibrary() {
  cancelAnimationFrame(animationFrame);
  animationFrame = null;
  detail.hidden = true;
  library.hidden = false;
  updateLibraryPlayer();
}

function updateLibraryPlayer() {
  const track = playlist[currentTrackIndex];
  const hasTrack = Boolean(track);
  libraryPlayer.hidden = !hasTrack;
  if (!hasTrack) return;
  libraryTrackTitle.textContent = `Đang phát: ${track.title}`;
  libraryPlaybackButton.textContent = playIntent && !audio.paused ? '❚❚' : '▶';
  libraryPlaybackButton.setAttribute('aria-label', playIntent && !audio.paused ? 'Tạm dừng nhạc' : 'Phát nhạc');
}

function openCollection(collection) {
  if (!collection) return showLibrary();
  const wasPlaying = playIntent && !audio.paused;
  const activeTrack = playlist[currentTrackIndex] || allTracks.find((track) => track.src === savedPlayback?.src);
  const activeSrc = activeTrack?.src;
  cancelAnimationFrame(animationFrame);
  animationFrame = null;
  playlist = collection.tracks
    .map((src) => allTracks.find((track) => track.src === src))
    .filter(Boolean);
  if (!playlist.length) return showLibrary();

  let savedIndex = playlist.findIndex((track) => track.src === activeSrc);
  if (savedIndex < 0 && wasPlaying && activeTrack) {
    playlist.unshift(activeTrack);
    savedIndex = 0;
  }
  currentTrackIndex = savedIndex >= 0 ? savedIndex : 0;
  const selectedSrc = playlist[currentTrackIndex]?.src;
  const keepCurrentTrack = selectedSrc === activeSrc
    && audio.src === new URL(selectedSrc, window.location.href).href;
  pendingRestoreTime = !keepCurrentTrack && savedIndex >= 0 && Number.isFinite(savedPlayback?.time)
    ? savedPlayback.time
    : null;
  detailHeading.textContent = collection.title;
  detail.hidden = false;
  library.hidden = true;
  renderTrackList();
  updateCurrentTrack();
  currentTimeLabel.textContent = '0:00';
  durationLabel.textContent = '--:--';
  if (!keepCurrentTrack) {
    audio.src = playlist[currentTrackIndex].src;
    audio.load();
  }
  setPlayButton();
  if (wasPlaying) playAudio().catch(pauseAudio);

}

function showRouteFromHash() {
  const id = decodeURIComponent(window.location.hash.slice(1));
  const collection = collections.find((item) => item.id === id);
  if (collection) openCollection(collection);
  else showLibrary();
}

function renderTrackList() {
  trackList.replaceChildren();
  trackCount.textContent = `${playlist.length} TRACKS`;

  playlist.forEach((track, index) => {
    const row = document.createElement('button');
    row.className = 'track-row';
    row.type = 'button';
    row.dataset.trackIndex = String(index);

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
    const trackName = document.createElement('strong');
    trackName.textContent = parts.title;
    const trackArtist = document.createElement('small');
    trackArtist.textContent = parts.artist;
    text.append(trackName, trackArtist);
    titleCell.append(image, text);

    const duration = document.createElement('span');
    duration.className = 'track-duration';
    duration.textContent = '--:--';

    row.append(number, titleCell, duration);
    row.addEventListener('click', () => selectTrack(index, true));
    trackList.append(row);

    const metadata = new Audio();
    metadata.preload = 'metadata';
    metadata.src = track.src;
    metadata.addEventListener('loadedmetadata', () => {
      duration.textContent = formatTime(metadata.duration);
    }, { once: true });
    metadata.addEventListener('error', () => {
      duration.textContent = '--:--';
    }, { once: true });
  });
}

function updateCurrentTrack() {
  const track = playlist[currentTrackIndex];
  const parts = trackParts(track.title);
  cover.src = track.cover;
  cover.alt = `Ảnh bìa: ${track.title}`;
  title.textContent = parts.title;
  artist.textContent = parts.artist;
  document.querySelectorAll('.track-row').forEach((row, index) => {
    row.classList.toggle('is-current', index === currentTrackIndex);
    row.setAttribute('aria-current', index === currentTrackIndex ? 'true' : 'false');
  });
}

function setPlayButton() {
  const playing = !audio.paused;
  playButton.textContent = playing ? '❚❚' : '▶';
  playButton.setAttribute('aria-label', playing ? 'Tạm dừng nhạc' : 'Phát nhạc');
}

let audioContext;
let analyser;
let source;
let animationFrame = null;
let lastWaveFrame = 0;
let frequencyData;
let waveWidth = 0;
let waveHeight = 0;
let waveScale = 0;

function setupAnalyser() {
  if (audioContext) return;
  audioContext = new AudioContext();
  analyser = audioContext.createAnalyser();
  analyser.fftSize = 256;
  frequencyData = new Uint8Array(analyser.frequencyBinCount);
  source = audioContext.createMediaElementSource(audio);
  source.connect(analyser);
  analyser.connect(audioContext.destination);
}

function drawCava(timestamp) {
  if (timestamp - lastWaveFrame < 33) {
    animationFrame = requestAnimationFrame(drawCava);
    return;
  }
  lastWaveFrame = timestamp;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = window.devicePixelRatio || 1;
  if (!width || !height) {
    animationFrame = requestAnimationFrame(drawCava);
    return;
  }
  if (width !== waveWidth || height !== waveHeight || scale !== waveScale) {
    waveWidth = width;
    waveHeight = height;
    waveScale = scale;
    canvas.width = width * scale;
    canvas.height = height * scale;
    canvasContext.setTransform(scale, 0, 0, scale, 0, 0);
  }
  canvasContext.clearRect(0, 0, width, height);

  analyser.getByteFrequencyData(frequencyData);
  const barsPerSide = 24;
  const totalBars = barsPerSide * 2 + 1;
  const gap = 3;
  const barWidth = (width - gap * (totalBars - 1)) / totalBars;

  for (let distance = 0; distance <= barsPerSide; distance++) {
    // Mỗi khoảng cách từ tâm dùng cùng biên độ cho hai phía.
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
      canvasContext.fillStyle = '#49674f';
      canvasContext.beginPath();
      canvasContext.roundRect(x, y, barWidth, barHeight, barWidth / 2);
      canvasContext.fill();
    });
  }

  animationFrame = requestAnimationFrame(drawCava);
}

async function playAudio() {
  setupAnalyser();
  await audioContext.resume();
  await audio.play();
  playIntent = true;
  setPlayButton();
  if (animationFrame === null && !detail.hidden) {
    lastWaveFrame = 0;
    animationFrame = requestAnimationFrame(drawCava);
  }
}

function pauseAudio() {
  playIntent = false;
  audio.pause();
  setPlayButton();
  cancelAnimationFrame(animationFrame);
  animationFrame = null;
  savePlayback();
  updateLibraryPlayer();
}

async function selectTrack(index, shouldPlay = !audio.paused) {
  currentTrackIndex = (index + playlist.length) % playlist.length;
  audio.src = playlist[currentTrackIndex].src;
  audio.load();
  currentTimeLabel.textContent = '0:00';
  updateCurrentTrack();
  savePlayback();

  if (shouldPlay) {
    try {
      await playAudio();
    } catch {
      pauseAudio();
    }
  } else {
    setPlayButton();
  }
}

audio.addEventListener('loadedmetadata', () => {
  durationLabel.textContent = formatTime(audio.duration);
  if (Number.isFinite(pendingRestoreTime)) {
    audio.currentTime = pendingRestoreTime;
    pendingRestoreTime = null;
  }
  if (resumeOnNavigation && playIntent) playAudio().catch(pauseAudio);
});

audio.addEventListener('timeupdate', () => {
  currentTimeLabel.textContent = formatTime(audio.currentTime);
  durationLabel.textContent = formatTime(audio.duration);
  savePlayback();
});
audio.addEventListener('play', () => {
  playIntent = true;
  setPlayButton();
  savePlayback();
  updateLibraryPlayer();
});
audio.addEventListener('pause', () => {
  setPlayButton();
  updateLibraryPlayer();
});
audio.addEventListener('ended', () => selectTrack(currentTrackIndex + 1, true));
window.addEventListener('pagehide', savePlayback);

playButton.addEventListener('click', () => {
  if (audio.paused) playAudio().catch(setPlayButton);
  else pauseAudio();
});
document.querySelector('#previous-track').addEventListener('click', () => selectTrack(currentTrackIndex - 1));
document.querySelector('#next-track').addEventListener('click', () => selectTrack(currentTrackIndex + 1));
libraryPlaybackButton.addEventListener('click', () => {
  if (audio.paused) playAudio().catch(pauseAudio);
  else pauseAudio();
});

backButton.addEventListener('click', () => {
  if (openedFromLibrary) {
    history.back();
    openedFromLibrary = false;
  } else {
    history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    transitionView(showLibrary);
  }
});

window.addEventListener('popstate', () => {
  const id = decodeURIComponent(window.location.hash.slice(1));
  openedFromLibrary = Boolean(id && history.state?.collection === id);
  transitionView(showRouteFromHash);
});

renderPlaylistGrid();
showRouteFromHash();
if (resumeOnNavigation && savedPlayback?.src && audio.paused && !audio.src) {
  audio.src = allTracks[currentTrackIndex]?.src || savedPlayback.src;
  audio.load();
}
