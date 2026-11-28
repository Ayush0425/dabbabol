import { customers, dayAt, dateLabel, mealOn, countMeals, initial, respond, unclear } from './orders.js';

const storageKey = 'dabbabol.orders.v1';
const $ = id => document.getElementById(id);
const mic = $('mic');
const micLabel = $('mic-label');
const status = $('voice-status');
const language = $('language');
const log = $('log');
const choices = $('choices');
const input = $('command');
const SpeechRecognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
const synthesis = window.speechSynthesis;
let state = initial();
let book = {};
let offset = 0;
let session = null;
let voiceOn = false;
let utterance = null;

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) book = saved;
} catch {
  status.textContent = 'Saved orders could not be loaded. You can still try the demo.';
}

function element(tag, content, className) {
  const item = document.createElement(tag);
  if (content !== undefined) item.textContent = content;
  if (className) item.className = className;
  return item;
}

function renderOrders() {
  const date = dayAt(offset);
  const counts = countMeals(book, date);
  $('order-date').textContent = dateLabel(date);
  $('counts').replaceChildren(...Object.entries(counts).map(([meal, count]) => {
    const card = element('div', undefined, 'count');
    card.append(element('span', meal === 'lunch' ? 'Lunch tiffins' : 'Dinner tiffins'), element('strong', count));
    return card;
  }));
  $('customers').replaceChildren(...customers.map(person => {
    const row = element('li');
    const details = element('div');
    details.append(element('strong', person.name), element('small', person.area));
    const meals = element('div', undefined, 'meals');
    for (const [id, label] of [['lunch', 'Lunch'], ['dinner', 'Dinner']]) {
      const on = mealOn(book, date, person.id, id);
      meals.append(element('span', label + (on ? ' on' : ' paused'), on ? 'meal' : 'meal paused'));
    }
    row.append(details, meals);
    return row;
  }));
  document.querySelectorAll('[data-offset]').forEach(button => {
    button.setAttribute('aria-pressed', String(Number(button.dataset.offset) === offset));
  });
}

function addMessage(text, fromUser = false) {
  log.append(element('p', text, 'message ' + (fromUser ? 'user-message' : 'assistant-message')));
  log.scrollTop = log.scrollHeight;
}

function renderChoices(result) {
  choices.replaceChildren();
  function add(label, command) {
    const button = element('button', label);
    button.type = 'button';
    button.addEventListener('click', () => sendTyped(command));
    choices.append(button);
  }
  const people = result.choices ?? (state.phase === 'choose'
    ? customers.filter(person => state.draft.candidates.includes(person.id)) : []);
  for (const person of people) add(person.name, person.name);
  if (state.phase === 'confirm') add('Confirm change', 'yes');
  if (state.phase !== 'idle') add('Discard', 'rehne do');
}

function updateMic() {
  mic.setAttribute('aria-pressed', String(voiceOn));
  if (voiceOn) {
    micLabel.textContent = 'Stop voice';
    micLabel.lang = 'en';
  } else {
    micLabel.textContent = 'बोलकर बताइए';
    micLabel.lang = 'hi';
  }
}

function stopVoice(message = 'Tap to speak. You can also type below.') {
  voiceOn = false;
  utterance = null;
  const active = session;
  session = null;
  active?.abort();
  synthesis?.cancel();
  status.textContent = message;
  updateMic();
}

function speak(result) {
  if (!voiceOn) return;
  if (!synthesis || !window.SpeechSynthesisUtterance) {
    continueVoice();
    return;
  }
  status.textContent = 'Reading back the result…';
  const reply = new SpeechSynthesisUtterance(language.value === 'hi-IN' ? result.spoken : result.text);
  reply.lang = language.value;
  utterance = reply;
  const done = () => {
    if (!voiceOn || utterance !== reply) return;
    utterance = null;
    continueVoice();
  };
  reply.onend = done;
  reply.onerror = done;
  synthesis.speak(reply);
}

function show(result) {
  if (result.book) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(result.book));
      book = result.book;
    } catch {
      addMessage('This browser could not save the change. Your order book still has the previous values.');
      stopVoice('Storage is unavailable. You can keep reviewing orders.');
      return;
    }
  }
  state = result.state;
  addMessage(result.text);
  renderChoices(result);
  renderOrders();
  speak(result);
}

function send(command) {
  const value = command.trim();
  if (!value) return;
  addMessage(value, true);
  show(respond(state, book, value));
}

function sendTyped(command) {
  stopVoice();
  send(command);
}

function continueVoice() {
  if (!voiceOn || session || utterance) return;
  if (state.misses >= 2) {
    stopVoice('Choose a reply or type your command.');
  } else if (state.phase !== 'idle' || state.misses) {
    listen();
  } else {
    stopVoice();
  }
}

function listen() {
  if (!voiceOn || session || utterance) return;
  const current = new SpeechRecognition();
  current.lang = language.value;
  current.interimResults = false;
  current.continuous = false;
  session = current;
  let transcript = '';
  current.onstart = () => {
    if (session === current) status.textContent = 'Listening…';
  };
  current.onresult = event => {
    if (session === current) transcript = event.results[event.resultIndex][0].transcript;
  };
  current.onerror = event => {
    if (session !== current || event.error === 'no-speech') return;
    stopVoice('Microphone recognition is unavailable. Type a command or choose a reply below.');
  };
  current.onend = () => {
    if (session !== current || !voiceOn) return;
    session = null;
    if (transcript.trim()) send(transcript);
    else show(unclear(state));
  };
  try {
    status.textContent = 'Opening microphone…';
    current.start();
  } catch {
    stopVoice('Microphone recognition could not start. You can type below.');
  }
}

mic.addEventListener('click', () => {
  if (voiceOn) {
    stopVoice();
    return;
  }
  if (!SpeechRecognition) return;
  state = { ...state, misses: 0 };
  voiceOn = true;
  updateMic();
  listen();
});

language.addEventListener('change', () => {
  if (voiceOn) stopVoice('Speech language updated. Tap the microphone to continue.');
});
$('command-form').addEventListener('submit', event => {
  event.preventDefault();
  sendTyped(input.value);
  input.value = '';
});
$('try-example').addEventListener('click', () => sendTyped('Kal Neha ka lunch band, dinner chalu'));
document.querySelectorAll('[data-offset]').forEach(button => {
  button.addEventListener('click', () => {
    offset = Number(button.dataset.offset);
    renderOrders();
  });
});
if (!SpeechRecognition) {
  mic.disabled = true;
  status.textContent = 'Voice recognition is unavailable in this browser. Type a command below.';
}
updateMic();
renderOrders();
