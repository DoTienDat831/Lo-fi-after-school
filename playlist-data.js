window.musicPlaylist = [
  {
    title: "NOGYMX - bikes at the pier",
    src: "playlist/bikes-at-the-pier.mp3",
    cover: "playlist-cover/bikesatpier.jpg",
  },
  {
    title: "KURT STEWART - wait for you",
    src: "playlist/wait-for-you.mp3",
    cover: "playlist-cover/wait4you.jpg",
  },
  {
    title: "COSMONKEY - Rainy",
    src: "playlist/rainy.mp3",
    cover: "playlist-cover/rain.jpg",
  },
  {
    title: "ERNA & dr.niar - sillhouette",
    src: "playlist/sillhouete.mp3",
    cover: "playlist-cover/erna.jpg",
  },
  {
    title: "OUSKA - Hommies",
    src: "playlist/hommies.mp3",
    cover: "playlist-cover/hommies.jpg",
  },
  {
    title: "xx JBG - There She Was",
    src: "playlist/xx JBG - There She Was.mp3",
    cover: "playlist-cover/ThereShe.jpg"
  },
  {
    title: "The Delirious Artist & Kubbo - It Started Raining as I Was Walking Home",
    src: "playlist/The Delirious Artist & Kubbo - It Started Raining as I Was Walking Home.mp3",
    cover: "playlist-cover/StartRaining.jpg"
  },
  {
    title: "Toolo - Imperfect",
    src: "playlist/Toolo - Imperfect.mp3",
    cover: "playlist-cover/imperfect.jpg"
  },
  {
    title: "Yasumu - Lonely Nights",
    src: "playlist/Yasumu - Lonely Nights.mp3",
    cover: "playlist-cover/Yasumu.jpg"
  },
  {
    title: "Sandai - Cold Journey",
    src: "playlist/Sandai - Cold Journey.mp3",
    cover: "playlist-cover/ColdJourney.jpg"
  },
  {
    title: "Iam6teen - Just Maybe",
    src: "playlist/Iam6teen - Just Maybe.mp3",
    cover: "playlist-cover/JustMaybe.jpg"
  },
  {
    title: "Kurt Stewart & SPEECHLESS - shooting stars",
    src: "playlist/Kurt Stewart & SPEECHLESS - shooting stars.mp3",
    cover: "playlist-cover/ShootingStar.jpg"
  },
  {
    title: "Medda & Xeuphoria - Jiji",
    src: "playlist/Jiji - Medda & Xeuphoria (Lofi).mp3",
    cover: "playlist-cover/jiji.jpg"
  },
];

window.musicCollections = [
  {
    id: 'after-school-glow',
    title: 'Lofi After School',
    description: 'All tracks',
    cover: 'playlist-cover/bikesatpier.jpg',
    tracks: [
      'playlist/bikes-at-the-pier.mp3',
      'playlist/wait-for-you.mp3',
      'playlist/hommies.mp3',
      'playlist/xx JBG - There She Was.mp3',
      'playlist/Toolo - Imperfect.mp3',
      "playlist/Yasumu - Lonely Nights.mp3",
      "playlist/The Delirious Artist & Kubbo - It Started Raining as I Was Walking Home.mp3",
      "playlist/sillhouete.mp3",
      "playlist/Sandai - Cold Journey.mp3",
      "playlist/Jiji - Medda & Xeuphoria (Lofi).mp3",
      "playlist/Kurt Stewart & SPEECHLESS - shooting stars.mp3",
      "playlist/Iam6teen - Just Maybe.mp3",
    ],
  },
  {
    id: 'rainy-day-sessions',
    title: 'Rainy Day Sessions',
    description: 'For rainy days',
    cover: 'playlist-cover/rain.jpg',
    tracks: [
      'playlist/rainy.mp3',
      'playlist/The Delirious Artist & Kubbo - It Started Raining as I Was Walking Home.mp3',
      'playlist/sillhouete.mp3',
      'playlist/wait-for-you.mp3',
    ],
  },
  {
    id: 'quiet-night-walks',
    title: 'Late Night Walks',
    description: 'Late Night Walks',
    cover: 'playlist-cover/Yasumu.jpg',
    tracks: [
      'playlist/Yasumu - Lonely Nights.mp3',
      'playlist/bikes-at-the-pier.mp3',
      'playlist/xx JBG - There She Was.mp3',
      'playlist/Toolo - Imperfect.mp3',
      'playlist/hommies.mp3',
    ],
  },
];

window.getMusicPlaylist = function getMusicPlaylist() {
  const tracks = [...window.musicPlaylist];
  let savedOrder = null;

  try {
    savedOrder = JSON.parse(localStorage.getItem("now-playing-order") || "null");
  } catch {
    localStorage.removeItem("now-playing-order");
  }

  if (!Array.isArray(savedOrder)) {
    for (let i = tracks.length - 1; i > 0; i--) {
      const randomIndex = Math.floor(Math.random() * (i + 1));
      [tracks[i], tracks[randomIndex]] = [tracks[randomIndex], tracks[i]];
    }
  } else {
    const orderedTracks = savedOrder
      .map((src) => tracks.find((track) => track.src === src))
      .filter(Boolean);
    tracks.forEach((track) => {
      if (!orderedTracks.some((item) => item.src === track.src)) orderedTracks.push(track);
    });
    tracks.splice(0, tracks.length, ...orderedTracks);
  }

  localStorage.setItem("now-playing-order", JSON.stringify(tracks.map((track) => track.src)));
  return tracks;
};
