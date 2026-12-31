'use strict';

const $ = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const photoPanel = $('#winner-content');
photoPanel.inert = true;
photoPanel.setAttribute('aria-hidden', 'true');

// Листать портреты можно стрелками, клавиатурой или жестом.
function enableNavigation(area, change) {
  let start;
  area.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      change(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  area.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  area.addEventListener('touchend', event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) change(dx < 0 ? 1 : -1);
    start = null;
  }, { passive: true });
}

const slides = all('.cover-photo');
let slide = 0;
function switchCover(step) {
  slides[slide].classList.remove('visible');
  slide = (slide + step + slides.length) % slides.length;
  slides[slide].classList.add('visible');
  $('.byline').textContent = slides[slide].dataset.name;
}
all('[data-slide]').forEach(button => {
  button.onclick = () => switchCover(Number(button.dataset.slide));
});
enableNavigation($('.cover'), switchCover);

const progress = $('.progress');
function showProgress() {
  const height = document.documentElement.scrollHeight - innerHeight;
  const fraction = Math.min(1, Math.max(0, scrollY / (height || 1)));
  progress.style.transform = 'scaleX(' + fraction + ')';
}
addEventListener('scroll', showProgress, { passive: true });
addEventListener('resize', showProgress);
addEventListener('load', showProgress);

// В приватном режиме браузер может запретить постоянное хранение.
const storagePrefix = 'whs-2026-';
function toggleSetting(button, key, render) {
  let active = false;
  try { active = localStorage.getItem(storagePrefix + key) === '1'; } catch {}
  function update(clicked) {
    button.setAttribute('aria-pressed', String(active));
    render(active, clicked);
  }
  update(false);
  button.onclick = () => {
    active = !active;
    try { localStorage.setItem(storagePrefix + key, active ? '1' : '0'); } catch {}
    update(true);
  };
}

let toastTimer;
const bookmark = $('.bookmark');
toggleSetting(bookmark, 'bookmark', (active, clicked) => {
  $('.saved').hidden = !active;
  bookmark.setAttribute('aria-label', active ? 'Удалить статью из закладок' : 'Сохранить статью');
  if (clicked) {
    const toast = $('.toast');
    toast.textContent = active ? 'Статья добавлена в закладки в меню' : 'Статья удалена из закладок';
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('visible'), 2600);
  }
});
all('.like').forEach((button, index) => {
  const number = button.querySelector('span');
  const base = Number(number.textContent);
  toggleSetting(button, 'like-' + index, active => number.textContent = base + Number(active));
});

// До объявления первого места в указателе и галерее только девять героинь.
const entries = all('.portrait').map(item => ({
  link: '#' + item.id,
  rank: item.querySelector('.place span').textContent,
  name: item.querySelector('h3').textContent,
  copy: item.querySelector('p').textContent,
  image: item.querySelector('img')
}));
const gallery = $('#gallery');
const galleryImage = $('#gallery img');
let currentPhoto = 0;
function showPhoto(step) {
  currentPhoto = (currentPhoto + step + entries.length) % entries.length;
  const { image, name } = entries[currentPhoto];
  galleryImage.src = image.src;
  galleryImage.alt = image.alt;
  $('.gallery-controls span').textContent = name;
}
all('.open-photo').forEach((button, index) => {
  button.onclick = () => {
    if (index >= entries.length) return;
    currentPhoto = index;
    showPhoto(0);
    gallery.showModal();
  };
});
all('[data-direction]').forEach(button => {
  button.onclick = () => showPhoto(Number(button.dataset.direction));
});
enableNavigation(gallery, showPhoto);

const search = $('#profiles input');
const results = $('#profiles nav');
const normalize = text => text.toLowerCase().replaceAll('ё', 'е').trim();
function filterEntries() {
  results.replaceChildren();
  const query = normalize(search.value);
  for (const entry of entries) {
    if (!normalize([entry.rank, entry.name, entry.copy].join(' ')).includes(query)) continue;
    const link = document.createElement('a');
    link.href = entry.link;
    const number = document.createElement('span');
    number.textContent = entry.rank;
    const thumb = new Image();
    thumb.src = entry.image.src;
    thumb.alt = '';
    link.append(number, thumb, entry.name);
    results.append(link);
  }
  $('.no-results').hidden = results.childElementCount > 0;
}
search.oninput = filterEntries;
search.onkeydown = event => {
  if (event.key === 'Enter' && results.firstElementChild) results.firstElementChild.click();
};
all('[data-dialog]').forEach(button => {
  const dialog = document.getElementById(button.dataset.dialog);
  button.setAttribute('aria-haspopup', 'dialog');
  button.onclick = () => {
    button.closest('dialog')?.close();
    if (dialog.id === 'profiles') {
      search.value = '';
      filterEntries();
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  };
});
all('dialog').forEach(dialog => {
  dialog.addEventListener('click', event => {
    if (event.target.closest('.close, a')) {
      dialog.close();
    } else if (event.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom || dialog === gallery) dialog.close();
    }
  });
});

const reveal = $('.reveal');
reveal.addEventListener('click', () => {
  const verdict = $('#verdict');
  reveal.setAttribute('aria-expanded', 'true');
  photoPanel.inert = false;
  photoPanel.removeAttribute('aria-hidden');
  $('.winner').classList.add('opened');
  entries.push({
    link: '#exclusive',
    rank: '1',
    name: $('.winner-copy h2 span').textContent,
    copy: verdict.textContent,
    image: photoPanel.querySelector('img')
  });
  $('.winner-copy h2').focus({ preventScroll: true });
  $('.veil').inert = true;
  $('#exclusive').scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  showProgress();
  if (!reducedMotion.matches) celebrate();
}, { once: true });

function celebrate() {
  const canvas = $('#confetti');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.style.display = 'block';
  function resize() {
    const density = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * density);
    canvas.height = Math.round(innerHeight * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
  }
  resize();
  addEventListener('resize', resize);
  const gold = ['#eab750', '#f4da92', '#bd8432', '#ffe8af', '#fff0bd'];
  const random = (low, high) => low + Math.random() * (high - low);
  const pieces = Array.from({ length: innerWidth < 650 ? 105 : 195 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    return {
      x: side === 1 ? 0 : innerWidth,
      y: innerHeight * random(.49, .85),
      vx: side * innerWidth * random(.11, .65),
      vy: -innerHeight * random(.45, 1.24),
      angle: random(0, 6.28),
      spin: random(-7, 7),
      size: random(5, 12),
      color: gold[i % gold.length],
      delay: random(0, .45)
    };
  });

  const start = performance.now();
  let last = start;
  function frame(now) {
    const time = (now - start) / 1000;
    const dt = Math.min(.035, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    let flying = false;
    for (const p of pieces) {
      if (time < p.delay) { flying = true; continue; }
      if (p.y > innerHeight + 20) continue;
      flying = true;
      p.vx *= Math.exp(-1.04 * dt);
      p.vy = Math.min(p.vy + innerHeight * .74 * dt, innerHeight * .47);
      p.angle += p.spin * dt;
      p.x += (p.vx + Math.sin(p.angle) * 35) * dt;
      p.y += p.vy * dt;
      const flip = Math.cos(p.angle * 1.4);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.globalAlpha = Math.min(1, Math.max(0, 5 - time));
      ctx.fillStyle = flip > 0 ? p.color : '#ffebad';
      ctx.fillRect(-p.size / 2, -p.size * .26 * flip, p.size, p.size * .52 * flip);
      ctx.restore();
    }
    if (flying && time < 5 && !reducedMotion.matches) {
      requestAnimationFrame(frame);
    } else {
      removeEventListener('resize', resize);
      canvas.style.display = 'none';
      canvas.width = canvas.height = 0;
    }
  }
  requestAnimationFrame(frame);
}
