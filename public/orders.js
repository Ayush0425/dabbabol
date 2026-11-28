export const customers = [
  { id: 'neha-sharma', name: 'Neha Sharma', spoken: 'नेहा शर्मा', area: 'Gandhi Nagar' },
  { id: 'neha-gupta', name: 'Neha Gupta', spoken: 'नेहा गुप्ता', area: 'Malviya Nagar' },
  { id: 'aman-verma', name: 'Aman Verma', spoken: 'अमन वर्मा', area: 'Civil Lines' },
  { id: 'priya-jain', name: 'Priya Jain', spoken: 'प्रिया जैन', area: 'Raja Park' },
  { id: 'rohan-mehta', name: 'Rohan Mehta', spoken: 'रोहन मेहता', area: 'C-Scheme' },
  { id: 'sana-khan', name: 'Sana Khan', spoken: 'सना खान', area: 'Bani Park' },
];

const aliases = [
  [/दोपहर(?:\s+का\s+डब्बा)?|लंच|लन्च|दिन\s+का\s+खाना|afternoon meal/g, ' lunch '],
  [/रात(?:\s+का\s+खाना|\s+का\s+डब्बा)?|डिनर|डीनर|evening meal/g, ' dinner '],
  [/नहीं भेजना|मत भेजना|मत देना|नहीं चाहिए|बन्द|बंद|स्किप|मत\s+भेजो|रोक|don't send|do not send|escape|cancel meal/g, ' off '],
  [/चालू|चालु|जारी|जायेगा|रहने देना|भेजना|भेजो|include|resume|keep|active/g, ' on '],
  [/परसों|परसो|day after tomorrow/g, ' aftertomorrow '],
  [/आज|today/g, ' today '],
  [/कल|tomorrow|\bkal\b/g, ' tomorrow '],
  [/कितने|कितना|कितनी|\b(?:kitne|kitna|kitni|how many|count)\b/g, ' count '],
  [/रहने दो|छोड़ दो|chhodo|rehne do|never mind|discard/g, ' cancel '],
  [/ठीक है|सही है|हाँ|हां|\bhaan\b|\bhan\b|\byes\b|\bconfirm\b/g, ' yes '],
  [/नहीं|नही|\bnahi\b|\bnahin\b/g, ' no '],
  [/नेहा/g, ' neha '], [/शर्मा/g, ' sharma '], [/गुप्ता/g, ' gupta '],
  [/अमन/g, ' aman '], [/वर्मा/g, ' verma '], [/प्रिया/g, ' priya '], [/जैन/g, ' jain '],
  [/रोहन/g, ' rohan '], [/मेहता/g, ' mehta '], [/सना/g, ' sana '], [/खान|ख़ान/g, ' khan '],
  [/\b(?:band|bandh|skip|stop|pause)\b/g, ' off '], [/\b(?:chalu|chaalu|continue|send|start)\b/g, ' on '],
];

export function words(input) {
  const raw = aliases.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement),
    String(input).normalize('NFC').toLowerCase().replaceAll('’', "'"));
  return raw.replace(/[^\p{L}\p{M}\p{N} -]+/gu, ' ').trim().split(/\s+/).filter(Boolean);
}

function localDate(instant = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return values.year + '-' + values.month + '-' + values.day;
}

export function dayAt(offset = 0, instant) {
  const utc = Date.parse(localDate(instant));
  return new Date(utc + offset * 86400000).toISOString().slice(0, 10);
}

export function dateLabel(date, locale = 'en-IN') {
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC', month: 'long', day: 'numeric',
  }).format(new Date(date + 'T00:00:00Z'));
}

const mealWords = ['lunch', 'dinner'];
const actionWords = ['on', 'off'];

function editDistance(left, right) {
  let row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (const [position, letter] of [...left].entries()) {
    const next = [position + 1];
    for (const [index, match] of [...right].entries()) {
      next.push(Math.min(row[index + 1] + 1, next[index] + 1, row[index] + Number(letter !== match)));
    }
    row = next;
  }
  return row[right.length];
}

function matchCustomers(tokens) {
  const exact = customers.map(person => {
    const parts = person.name.toLowerCase().split(' ');
    return { id: person.id, score: parts.filter(part => tokens.includes(part)).length };
  });
  const best = Math.max(...exact.map(person => person.score));
  if (best) return { ids: exact.filter(person => person.score === best).map(person => person.id), certain: true };

  const close = customers.filter(person => person.name.toLowerCase().split(' ').some(name =>
    tokens.some(word => word.length > 3 && editDistance(word, name) === 1)));
  return { ids: close.map(person => person.id), certain: false };
}

function parseEdit(tokens) {
  const mealPositions = tokens.map((word, index) => mealWords.includes(word) ? index : -1).filter(index => index >= 0);
  const actions = {};
  const prefix = tokens.slice(0, mealPositions[0]).some(word => actionWords.includes(word));
  for (const [order, position] of mealPositions.entries()) {
    const nearby = prefix
      ? tokens.slice((mealPositions[order - 1] ?? -1) + 1, position).reverse()
      : tokens.slice(position + 1, mealPositions[order + 1]);
    const action = nearby.find(word => actionWords.includes(word));
    if (action) actions[tokens[position]] = action === 'on';
  }
  return {
    actions,
    meals: [...new Set(mealPositions.map(position => tokens[position]))],
    loose: tokens.filter(word => actionWords.includes(word)),
  };
}

export function countMeals(book, date) {
  const result = { lunch: 0, dinner: 0 };
  for (const person of customers) {
    for (const meal of mealWords) if (mealOn(book, date, person.id, meal)) result[meal]++;
  }
  return result;
}

export function mealOn(book, date, person, meal) {
  return book[date]?.[person]?.[meal] ?? true;
}

function commit(book, draft) {
  const day = book[draft.date] ?? {};
  return {
    ...book,
    [draft.date]: {
      ...day,
      [draft.person]: { ...day[draft.person], ...draft.actions },
    },
  };
}

export const initial = () => ({ phase: 'idle', draft: null, misses: 0 });

function reply(state, text, spoken, extra = {}) {
  return { state, text, spoken, ...extra };
}

function pending(draft) {
  const { person, candidates, date, actions } = draft;
  if (!person && candidates.length) {
    const available = customers.filter(item => candidates.includes(item.id));
    return reply({ phase: 'choose', draft, misses: 0 },
      'Which customer? ' + available.map(item => item.name).join(' or ') + '?',
      'कौन से ग्राहक? ' + available.map(item => item.spoken).join(' या ') + '?', { choices: available });
  }
  if (!person) return reply({ phase: 'details', draft, misses: 0 }, 'Whose order should I change?', 'किसका ऑर्डर बदलना है?');
  if (!date) return reply({ phase: 'details', draft, misses: 0 }, 'For today, tomorrow, or the day after?', 'आज, कल, या परसों के लिए?');
  if (!Object.keys(actions).length) return reply({ phase: 'details', draft, misses: 0 },
    'Which meal should change? Say “lunch off” or “dinner on”.', 'कौन सा खाना बदलना है? बोलें, लंच बंद या डिनर चालू।');

  const customer = customers.find(item => item.id === person);
  const when = dateLabel(date);
  const spokenDate = dateLabel(date, 'hi-IN');
  const changes = Object.entries(actions).map(([meal, on]) => meal + (on ? ' stays on' : ' is paused')).join(', ');
  const hindi = Object.entries(actions).map(([meal, on]) =>
    (meal === 'lunch' ? 'लंच ' : 'डिनर ') + (on ? 'चालू रहेगा' : 'बंद रहेगा')).join(', ');
  return reply({ phase: 'confirm', draft, misses: 0 },
    customer.name + ' · ' + when + ' · ' + changes + '. Say “haan” to save, or correct a detail.',
    customer.spoken + ', ' + spokenDate + ' को ' + hindi + '। सही है?');
}

export function unclear(state) {
  const misses = state.misses + 1;
  return reply({ ...state, misses },
    misses < 2 ? 'I missed that. Please say it again.' : 'I missed that twice. Use the choices below or type the command.',
    misses < 2 ? 'समझ नहीं आया। एक बार फिर बोलिए।' : 'समझ नहीं आया। नीचे दिए विकल्प चुनिए या लिखिए।',
    { choices: state.phase === 'choose' ? customers.filter(person => state.draft.candidates.includes(person.id)) : [] });
}

export function respond(state, book, command, instant = new Date()) {
  const tokens = words(command);
  if (!tokens.length) return unclear(state);
  if (tokens.includes('cancel') || (tokens.length === 1 && tokens[0] === 'no' && state.phase === 'confirm')) {
    return reply(initial(), 'Change discarded.', 'ठीक है, बदलाव हटा दिया।');
  }
  if (state.phase === 'confirm' && tokens.every(word => ['yes','please','ji','okay','ok'].includes(word)) && tokens.includes('yes')) {
    const saved = commit(book, state.draft);
    const totals = countMeals(saved, state.draft.date);
    return reply(initial(), 'Saved · ' + dateLabel(state.draft.date) + ' · ' + totals.lunch + ' lunch, ' + totals.dinner + ' dinner.',
      'हो गया। ' + dateLabel(state.draft.date, 'hi-IN') + ' को ' + totals.lunch + ' लंच और ' + totals.dinner + ' डिनर हैं।', { book: saved });
  }

  const offset = tokens.includes('aftertomorrow') ? 2 : tokens.includes('tomorrow') ? 1 : tokens.includes('today') ? 0 : null;
  const date = offset === null ? null : dayAt(offset, instant);
  const edit = parseEdit(tokens);
  if (tokens.includes('count') && !edit.loose.length) {
    const when = date ?? dayAt(0, instant);
    const totals = countMeals(book, when);
    const meals = edit.meals.length ? edit.meals : mealWords;
    const detail = meals.map(meal => totals[meal] + ' ' + meal).join(', ');
    const spoken = meals.map(meal => totals[meal] + (meal === 'lunch' ? ' लंच' : ' डिनर')).join(' और ');
    return reply(state, dateLabel(when) + ' · ' + detail + '.', dateLabel(when, 'hi-IN') + ' को ' + spoken + ' के डब्बे हैं।');
  }

  const match = matchCustomers(tokens);
  if (!match.ids.length && !date && !edit.meals.length && !edit.loose.length) return unclear(state);
  const previous = state.draft ?? { person: null, candidates: [], date: null, actions: {}, meals: [], loose: null };
  const draft = { ...previous, actions: { ...previous.actions } };
  if (match.ids.length) {
    draft.person = match.ids.length === 1 && match.certain ? match.ids[0] : null;
    draft.candidates = match.ids;
  }
  if (date) draft.date = date;
  if (edit.meals.length) draft.meals = edit.meals;
  if (edit.meals.length && !Object.keys(edit.actions).length && (draft.loose || edit.loose.length === 1)) {
    for (const meal of edit.meals) edit.actions[meal] = (edit.loose[0] ?? draft.loose) === 'on';
  }
  if (!edit.meals.length && edit.loose.length === 1 && draft.meals.length === 1) {
    edit.actions[draft.meals[0]] = edit.loose[0] === 'on';
  }
  if (Object.keys(edit.actions).length) {
    draft.actions = tokens.includes('no') ? edit.actions : { ...draft.actions, ...edit.actions };
    draft.loose = null;
  } else if (edit.loose.length === 1) {
    draft.loose = edit.loose[0];
  }
  return pending(draft);
}
