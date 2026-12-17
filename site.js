const $ = selector => document.querySelector(selector);
const config = window.VOXA_CONFIG || {};
if (config.downloadUrl) {
  for (const link of document.querySelectorAll('[data-download]')) link.href = config.downloadUrl;
}
if (config.checkoutUrl) {
  $('#buy').href = config.checkoutUrl;
  $('#buy').hidden = false;
  $('#coming').hidden = true;
  if ($('#priceLabel')) $('#priceLabel').textContent = 'Launch price';
  if ($('#regularPrice')) $('#regularPrice').hidden = false;
}
if (config.supportEmail) {
  $('#support').href = 'mailto:' + config.supportEmail;
  $('#support').hidden = false;
}

const voices = [
  ['nightfall', 'Batman', 'Gravelly baritone', 'grayscale(.65) contrast(1.25) hue-rotate(162deg)'],
  ['clean', 'Clean', 'Original voice', 'none'],
  ['robot', 'Robot', 'Space vocoder', 'hue-rotate(-45deg)'],
  ['pitchlock', 'Pitch Lock', 'C major tuning', 'hue-rotate(52deg)'],
  ['minion', 'Minion', 'Bouncy squeak', 'hue-rotate(142deg) saturate(1.45)'],
  ['helium', 'Helium', 'High and light', 'hue-rotate(62deg)'],
  ['echo', 'Echo', 'Warm repeats', 'hue-rotate(-18deg)'],
  ['alien', 'Alien', 'Warped pitch', 'hue-rotate(-110deg)']
];
const audio = new Audio();
audio.preload = 'metadata';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const failed = new Set();
let index = 0, frame, attempt = 0;

const flat = Array(96).fill(0);
function levels(id) {
  const data = typeof peaks !== 'undefined' && peaks?.[id];
  return Array.isArray(data) && data.length ? data : flat;
}

function waveform(container, id, step) {
  const data = levels(id);
  container.replaceChildren();
  for (let i = 0; i < data.length; i += step) {
    const bar = document.createElement('i');
    bar.style.height = Math.max(7, ...data.slice(i,i+step)) + '%';
    container.append(bar);
  }
}

function tier(id) {
  return id === 'clean' || id === 'robot' ? 'Free' : 'Pro';
}

const buttons = voices.map(([id, name, description], i) => {
  const button = document.createElement('button');
  button.className = 'sample';
  button.setAttribute('aria-describedby', `tier-${id}`);
  button.innerHTML = `<i><svg><use href="#play"/></svg></i><span>${name} <span class="tier" id="tier-${id}">${tier(id)}</span><small>${description}</small></span><div class="wave" aria-hidden="true"></div>`;
  waveform(button.querySelector('.wave'), id, 2);
  button.onclick = () => i === index ? toggle() : select(i,true);
  $('#samples').append(button);
  return button;
});

function progress() {
  const fraction = audio.currentTime / audio.duration || 0;
  for (const track of [$('#bars'), $('.sound'), buttons[index].querySelector('.wave')]) {
    for (let i = 0; i < track.children.length; i++)
      track.children[i].classList.toggle('played', i < fraction * track.children.length);
  }
  if (!reduce.matches) {
    const data = levels(voices[index][0]);
    const level = data[Math.floor(data.length * fraction)] || 0;
    $('.orb').style.transform = `scale(${audio.paused ? 1 : 1 + level * .0008})`;
  }
  if (!audio.paused) frame = requestAnimationFrame(progress);
}
function state() {
  const render = (button, i) => {
    const playing = i === index && !audio.paused;
    const action = failed.has(i) ? 'Retry' : playing ? 'Pause' : 'Play';
    button.setAttribute('aria-label', `${action} ${voices[i][1]}`);
    button.querySelector('use').setAttribute('href', playing ? '#pause' : '#play');
  };
  render($('.toggle'), index);
  buttons.forEach((button,i) => {
    button.classList.toggle('active', i === index);
    render(button, i);
  });
  cancelAnimationFrame(frame);
  progress();
}
function unavailable() {
  if (failed.has(index)) return;
  ++attempt;
  audio.pause();
  failed.add(index);
  buttons[index].querySelector('small').textContent = 'Unavailable · Retry';
  $('#audioError').textContent = 'Sample unavailable. Please try again.';
  state();
}
function toggle() {
  const current = ++attempt;
  if (!audio.paused) return audio.pause();
  if (failed.delete(index)) {
    buttons[index].querySelector('small').textContent = voices[index][2];
    $('#audioError').textContent = '';
    $('#duration').textContent = '–:––';
    audio.load();
    state();
  }
  audio.play().catch(error => {
    if (current === attempt && error.name !== 'AbortError') unavailable();
  });
}
function select(i, start) {
  ++attempt;
  audio.pause();
  index = (voices.length + i) % voices.length;
  const [id, name, , filter] = voices[index];
  $('#audioError').textContent = '';
  $('#duration').textContent = '–:––';
  audio.src = `audio/${id}.wav?v=1.2.6`;
  $('.orb').style.filter = filter;
  $('#playingName').textContent = name;
  $('#playingTier').textContent = tier(id);
  waveform($('#bars'), id, 2);
  waveform($('.sound'), id, 1);
  $('#samples').querySelectorAll('.played').forEach(bar => bar.classList.remove('played'));
  state();
  if (start) toggle();
}
audio.ondurationchange = () => {
  if (!Number.isFinite(audio.duration)) return;
  const seconds = Math.round(audio.duration);
  $('#duration').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
audio.onplay = audio.onpause = state;
audio.onerror = () => { if (audio.error) unavailable(); };
audio.onended = () => { if (audio.ended) { audio.currentTime = 0; state(); } };
$('.toggle').onclick = toggle;
$('#prev').onclick = () => select(index-1, true);
$('#nextVoice').onclick = () => select(index+1, true);
select(index,false);
