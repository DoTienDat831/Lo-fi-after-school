const filterButtons = document.querySelectorAll('.filter');
const posts = document.querySelectorAll('.post-card');
const emptyState = document.querySelector('.empty-state');

const clockTime = document.querySelector('#clock-time');
const clockDate = document.querySelector('#clock-date');
if (clockTime && clockDate) {
  const clockFormat = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const dateFormat = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  function updateClock() {
    const now = new Date();
    clockTime.textContent = clockFormat.format(now);
    clockDate.textContent = dateFormat.format(now);
    clockTime.dateTime = now.toISOString();
    clockDate.dateTime = now.toISOString();
  }

  updateClock();
  window.setInterval(updateClock, 1000);
}

filterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const selected = button.dataset.filter;
    let visibleCount = 0;
    filterButtons.forEach((item) => item.classList.toggle('active', item === button));
    posts.forEach((post) => {
      const visible = selected === 'all' || post.dataset.category === selected;
      post.hidden = !visible;
      if (visible) visibleCount += 1;
    });
    emptyState.hidden = visibleCount > 0;
  });
});

const menuToggle = document.querySelector('.menu-toggle');
const mainNav = document.querySelector('.main-nav');
menuToggle.addEventListener('click', () => {
  const isOpen = mainNav.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(isOpen));
  menuToggle.setAttribute('aria-label', isOpen ? 'Đóng menu' : 'Mở menu');
});
mainNav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  mainNav.classList.remove('open');
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', 'Mở menu');
}));
mainNav.addEventListener('click', (event) => {
  const link = event.target.closest('a.nav-link');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  const destination = new URL(link.href, window.location.href);
  if (destination.hash === '#home' && destination.pathname !== window.location.pathname) {
    sessionStorage.setItem('lofi-returning-home', 'true');
  }
  const sameDocument = destination.origin === window.location.origin
    && destination.pathname === window.location.pathname
    && destination.search === window.location.search;
  if (!sameDocument || !destination.hash) return;

  const target = document.getElementById(decodeURIComponent(destination.hash.slice(1)));
  if (!target) return;

  event.preventDefault();
  const navigateToSection = () => {
    history.pushState(null, '', destination.hash);
    const previousScrollBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = 'auto';
    target.scrollIntoView({ block: 'start', behavior: 'auto' });
    document.documentElement.style.scrollBehavior = previousScrollBehavior;
  };

  if (document.startViewTransition) {
    document.startViewTransition(navigateToSection);
  } else {
    navigateToSection();
  }
});
document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href]');
  if (!link) return;
  const destination = new URL(link.href, window.location.href);
  if (destination.origin === window.location.origin && destination.pathname !== window.location.pathname) {
    sessionStorage.setItem('resume-audio-on-navigation', 'true');
  }
});

const themeToggle = document.querySelector('.theme-toggle');
const themeIcon = document.querySelector('.theme-icon');
if (localStorage.getItem('blog-theme') === 'dark') document.body.classList.add('dark');
const updateThemeIcon = () => { themeIcon.textContent = document.body.classList.contains('dark') ? '☀' : '☾'; };
updateThemeIcon();
themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
  localStorage.setItem('blog-theme', document.body.classList.contains('dark') ? 'dark' : 'light');
  updateThemeIcon();
});

const subscribeForm = document.querySelector('.subscribe-form');
if (subscribeForm) {
  subscribeForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get('email');
    document.querySelector('.form-message').textContent = `Cảm ơn bạn nhé! Mình sẽ gửi thư đến ${email}.`;
    event.currentTarget.reset();
  });
}

const panelImage = document.querySelector('#panel-image');
if (panelImage) {
  const panels = [
    'somepages/panel1.png',
    'somepages/panel2.png',
    'somepages/panel3.png',
    'somepages/panel4.png',
    'somepages/panel5.png',
    'somepages/panel6.png',
    'somepages/panel7.png',
    'somepages/panel8.png',
    'somepages/panel9.png',
    'somepages/panel10.png'
  ];
  const panelCounter = document.querySelector('#panel-counter');
  const panelViewer = document.querySelector('.panel-viewer');
  const previousButton = panelViewer.querySelector('.panel-previous');
  const nextButton = panelViewer.querySelector('.panel-next');
  let panelIndex = 0;

  function fitPanelImage() {
    if (!panelImage.naturalWidth || !panelImage.naturalHeight) return;

    const viewerStyle = getComputedStyle(panelViewer);
    const horizontalPadding = parseFloat(viewerStyle.paddingLeft) + parseFloat(viewerStyle.paddingRight);
    const maxWidth = Math.min(600, panelViewer.clientWidth - horizontalPadding);
    const maxHeight = Math.min(1000, window.innerHeight * 0.78);
    const scale = Math.min(maxWidth / panelImage.naturalWidth, maxHeight / panelImage.naturalHeight);

    panelImage.style.width = `${panelImage.naturalWidth * scale}px`;
    panelImage.style.height = `${panelImage.naturalHeight * scale}px`;
  }

  function showPanel(index) {
    panelIndex = (index + panels.length) % panels.length;
    panelImage.setAttribute('src', panels[panelIndex]);
    panelImage.alt = `Tranh minh họa ${panelIndex + 1}`;
    panelCounter.textContent = `${String(panelIndex + 1).padStart(2, '0')} / ${String(panels.length).padStart(2, '0')}`;
  }

  previousButton.addEventListener('click', () => showPanel(panelIndex - 1));
  nextButton.addEventListener('click', () => showPanel(panelIndex + 1));
  panelViewer.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      showPanel(panelIndex - 1);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      showPanel(panelIndex + 1);
    }
  });
  panelViewer.tabIndex = 0;
  panelImage.addEventListener('load', fitPanelImage);
  window.addEventListener('resize', fitPanelImage);
  showPanel(0);
}
