// Question generators: every call builds a fresh question for one room, with the answer
// computed and a "why" that teaches. Plain ESM, no DOM, so it also runs in Node.
// generate(roomId, { seed }) -> { room, q, options, answer, why, concept } or null
import * as P from './pools.js';
export { record } from './mastery.js';

/* ---------- Seeded random numbers ---------- */
export function rng(seed) {
  const s = String(seed ?? `${Date.now()}-${Math.random()}`);
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, a) => a[Math.floor(r() * a.length)];
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
function shuffle(r, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const sample = (r, a, n) => shuffle(r, a).slice(0, n);
const num = (n, d = 1) => Number(n).toLocaleString('en-US', { maximumFractionDigits: d });
const signed = (n) => (n < 0 ? `(${num(n)})` : num(n));

/** Shuffle the right answer in with unique wrong ones. */
function mc(r, right, wrongs, n = 4) {
  const seen = new Set([right]);
  const ws = [];
  for (const w of shuffle(r, wrongs)) {
    if (ws.length >= n - 1) break;
    if (w != null && !seen.has(w)) { seen.add(w); ws.push(w); }
  }
  const options = shuffle(r, [right, ...ws]);
  return { options, answer: options.indexOf(right) };
}
/** Options in a fixed order (yes/no style). */
const fixed = (options, answer) => ({ options, answer });
const Q = (room, q, o, why, concept) => ({ room, q, options: o.options, answer: o.answer, why, concept });

/* ---------- Citations shared by I.6 and II.3 ---------- */
function fakeCitation(r, style) {
  const a = pick(r, P.fakeAuthors);
  const year = int(r, 2009, 2022);
  if (style === 'paper') {
    const b = pick(r, P.fakeAuthors.filter((x) => x !== a));
    const t = pick(r, [`New evidence about ${pick(r, P.fakeTopics)}`, `What students forget about ${pick(r, P.fakeTopics)}`, `${pick(r, P.fakeFigures)} and the hidden notebooks`]);
    const v = int(r, 3, 40), p = int(r, 12, 300);
    return `${a.split(' ')[1]}, ${a[0]}. and ${b.split(' ')[1]}, ${b[0]}. (${year}). ${t}. Journal of ${pick(r, P.fakeFields)}, ${v}(${int(r, 1, 4)}), ${p}–${p + int(r, 8, 20)}.`;
  }
  const t = pick(r, [`The Lost Diary of ${pick(r, P.fakeFigures)}`, `${cap(pick(r, P.fakeTopics))}: The Secret History`, `Everything We Got Wrong About ${pick(r, P.fakeTopics)}`]);
  return `${a}. ${t}. ${pick(r, P.publishers)}, ${year}, page ${int(r, 40, 480)}.`;
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const FAKE_WHY = 'It was made up for this quiz, the way a chatbot makes them: a real-sounding publisher, a year and an exact page. A library or Google Scholar search finds nothing.';

/* ---------- Softmax for I.4 ---------- */
function softmax(logits, T) {
  const m = Math.max(...logits);
  const e = logits.map((l) => Math.exp((l - m) / T));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / s);
}
const pct = (p) => (p * 100 < 1 ? `${num(p * 100, 1)}%` : `${Math.round(p * 100)}%`);

/* ---------- One generator per room ---------- */
const G = {
  'I.1'(r) {
    const ai = P.everyday.filter((x) => x.ai), no = P.everyday.filter((x) => !x.ai);
    const v = int(r, 0, 2);
    if (v === 0) {
      const it = pick(r, ai);
      return Q('I.1', 'Which of these learned its job from examples?', mc(r, it.t, sample(r, no, 3).map((x) => x.t)), `${it.why} The others follow rules a person wrote.`, 'Learned, not listed');
    }
    if (v === 1) {
      const it = pick(r, no);
      return Q('I.1', 'Which of these uses no AI at all?', mc(r, it.t, sample(r, ai, 3).map((x) => x.t)), `${it.why} The others all learned from examples.`, 'Learned, not listed');
    }
    const it = pick(r, P.everyday);
    return Q('I.1', `Does this use AI? ${it.t}.`, fixed(['Yes, it learned from examples', 'No, it follows fixed rules'], it.ai ? 0 : 1), it.why, 'Learned, not listed');
  },

  'I.2'(r) {
    const s = pick(r, P.shortcuts);
    const setup = `In training, ${s.train}.`;
    const v = int(r, 0, 2);
    if (v === 0) {
      return Q('I.2', `${setup} Now the model sees ${s.test}. What will it most likely say?`,
        fixed([s.say, s.other], 0),
        `It learned the shortcut "${s.cue}", not ${s.real}. A model takes whatever pattern splits its examples.`, 'Shortcut learning');
    }
    if (v === 1) {
      return Q('I.2', `${setup} What did the model most likely learn?`,
        mc(r, `That ${s.cue}`, [`${cap(s.real)}`, 'Nothing, it memorized every example', 'Which examples a person liked best']),
        `The shortcut "${s.cue}" split the examples perfectly, so the model took it. It never had to learn ${s.real}.`, 'Shortcut learning');
    }
    return Q('I.2', `${setup} How do you stop the model from taking that shortcut?`,
      mc(r, s.fix, ['Train it longer on the same examples', 'Make the examples higher resolution', 'Use fewer examples so it focuses']),
      `Break the shortcut in the data. When "${s.cue}" stops working on the examples, the model has to find the real pattern.`, 'Shortcut learning');
  },

  'I.3'(r) {
    const th = pick(r, P.neurons);
    const ws = [0, 1, 2].map(() => { let w = 0; while (w === 0) w = int(r, -6, 6) / 2; return w; });
    let xs = [0, 1, 2].map(() => (r() < 0.65 ? 1 : 0));
    if (xs.reduce((a, b) => a + b, 0) < 2) xs = [1, 1, xs[2]];
    const b = int(r, -4, 4) / 2;
    const sum = ws.reduce((a, w, i) => a + w * xs[i], 0) + b;
    const fires = sum > 0;
    const facts = th.inputs.map((t, i) => `${t}: ${xs[i] ? 'yes (1)' : 'no (0)'}, weight ${num(ws[i])}`).join('. ');
    const math = `${ws.map((w, i) => `${xs[i]} × ${signed(w)}`).join(' + ')} + bias ${signed(b)} = ${num(sum)}`;
    const setup = `A neuron answers "${th.ask}" ${facts}. Bias ${num(b)}. It fires if the total is above 0.`;
    const v = int(r, 0, 2);
    if (v === 1) {
      const wrong = [sum - b, ws.reduce((a, w) => a + w, 0) + b, sum + 1, sum - 1, sum + 2, sum - 0.5].map((x) => num(x));
      return Q('I.3', `${setup} What is the total?`, mc(r, num(sum), wrong),
        `Multiply each input by its weight, add them, then add the bias: ${math}.`, 'Weights');
    }
    const active = ws.map((w, i) => ({ w, i })).filter((o) => xs[o.i] && o.w < 0).sort((a, c) => a.w - c.w);
    if (v === 2 && active.length && (active.length === 1 || active[0].w !== active[1].w)) {
      const top = active[0];
      return Q('I.3', `${setup} Which input pushes hardest toward "${th.off}"?`,
        mc(r, th.inputs[top.i], [...th.inputs.filter((_, i) => i !== top.i), 'The bias']),
        `"${th.inputs[top.i]}" is on and has the most negative weight (${num(top.w)}), so it pulls the total down the most. ${math}.`, 'Weights');
    }
    return Q('I.3', `${setup} Does it fire?`,
      fixed([`Yes: "${th.on}"`, `No: "${th.off}"`], fires ? 0 : 1),
      `${math}. ${fires ? 'That is above 0, so it fires.' : sum === 0 ? 'Exactly 0 is not above 0, so it does not fire.' : 'That is not above 0, so it does not fire.'}`, 'Weights');
  },

  'I.4'(r) {
    const c = pick(r, P.contexts);
    // Keep the likely words in their natural order so the most sensible word scores highest
    const words = [...sample(r, [0, 1, 2, 3], 3).sort().map((i) => c.words[i]), pick(r, c.silly)];
    const l1 = int(r, 25, 38) / 10;
    const l2 = Math.round((l1 - int(r, 3, 10) / 10) * 10) / 10;
    const l3 = Math.round((l2 - int(r, 3, 10) / 10) * 10) / 10;
    const l4 = Math.round((l3 - int(r, 15, 35) / 10) * 10) / 10;
    const logits = [l1, l2, l3, l4];
    const shown = shuffle(r, words.map((w, i) => ({ w, l: logits[i] })));
    const scores = shown.map((x) => `${x.w} ${num(x.l)}`).join(', ');
    const setup = `"${c.ctx} ___" The model's scores: ${scores}.`;
    const table = (T) => { const p = softmax(logits, T); return words.map((w, i) => `${w} ${pct(p[i])}`).join(', '); };
    const v = int(r, 0, 3);
    if (v === 0) {
      const T = pick(r, [0.5, 0.8, 1, 1.5]);
      const k = int(r, 0, 3);
      const p = softmax(logits, T)[k];
      const wrong = [softmax(logits, T / 3)[k], softmax(logits, T * 3)[k], 1 / 4, softmax(logits, T)[(k + 1) % 4], p + 0.2, p / 3]
        .filter((x) => x > 0 && x < 1 && Math.abs(x - p) >= 0.04).map(pct);
      return Q('I.4', `${setup} At temperature ${num(T)}, about what chance does "${words[k]}" get?`, mc(r, pct(p), wrong),
        `Softmax turns scores into chances: divide each score by the temperature, raise e to it, then share out 100%. At ${num(T)}: ${table(T)}.`, 'Temperature');
    }
    if (v === 1 || v === 2) {
      const k = v === 1 ? 3 : 0;
      const [a, b] = shuffle(r, [pick(r, [0.3, 0.5, 0.7]), pick(r, [1.3, 1.6, 2])]);
      const pa = softmax(logits, a)[k], pb = softmax(logits, b)[k];
      const up = pb > pa;
      return Q('I.4', `${setup} Temperature moves from ${num(a)} to ${num(b)}. What happens to "${words[k]}"?`,
        fixed(['Its chance goes up', 'Its chance goes down', 'It stays exactly the same'], up ? 0 : 1),
        `"${words[k]}" goes from ${pct(pa)} to ${pct(pb)}. Higher temperature flattens the chances, so unlikely words gain and the top word loses. Lower temperature does the opposite.`, 'Temperature');
    }
    const p = softmax(logits, 0.1);
    return Q('I.4', `${setup} At temperature 0.1, which word does the chatbot pick almost every time?`, mc(r, words[0], words.slice(1)),
      `Low temperature makes the top score win almost always: "${words[0]}" gets ${pct(p[0])}. That's why low-temperature replies feel safe and repetitive.`, 'Temperature');
  },

  'I.5'(r) {
    const safe = P.repairs.filter((x) => x.safe), risky = P.repairs.filter((x) => !x.safe);
    const v = int(r, 0, 2);
    if (v === 0) {
      const it = pick(r, safe);
      return Q('I.5', 'An AI photo tool fills in each missing piece. Which repair is most likely right?', mc(r, it.t, sample(r, risky, 3).map((x) => x.t)),
        'A small gap in a plain area has little to guess, so the fill is almost surely right. Faces, words and numbers have to be invented.', 'Fill in, not find');
    }
    if (v === 1) {
      const it = pick(r, risky);
      return Q('I.5', 'Which repair forces the AI to invent something it cannot know?', mc(r, it.t, sample(r, safe, 3).map((x) => x.t)),
        `To fill in ${it.what}, the AI paints what usually goes there, not what was there. The other gaps are small and plain.`, 'Fill in, not find');
    }
    const it = pick(r, risky);
    return Q('I.5', `An app "restores" ${it.what} in an old, damaged photo. It looks sharp. What should you assume?`,
      mc(r, 'It is a guess that may look real but be invented', ['The AI found the original online', 'Sharp means accurate', 'The app recovered hidden pixels']),
      'Inpainting predicts what is likely, not what was there. Guesses look just as sharp as the real parts. In 2020 a face upscaler turned a blurry photo of Barack Obama into a white man.', 'Fill in, not find');
  },

  'I.6'(r) {
    const v = int(r, 0, 2);
    if (v === 0) {
      const fake = fakeCitation(r, 'book');
      return Q('I.6', 'A chatbot suggests these books for your report. Which one is likely made up?', mc(r, fake, sample(r, P.realBooks, 3)),
        `${FAKE_WHY} The other three are real books you can find in a library catalog.`, 'Hallucination');
    }
    if (v === 1) {
      const c = pick(r, P.claims);
      return Q('I.6', `A chatbot gives you ${c}. What should you do before you use it?`,
        mc(r, 'Look it up in a trusted source', ['Use it, since it sounded confident', 'Ask the chatbot if it is sure', 'Use it and add "according to AI"']),
        'Chatbots state invented details in the same confident voice as true ones, and asking "are you sure?" often gets another confident answer. Check names, numbers, quotes and sources yourself.', 'Hallucination');
    }
    return Q('I.6', pick(r, ['Why do chatbots sometimes make up facts?', 'What is a chatbot doing when it "hallucinates"?']),
      mc(r, 'Writing words that sound right, even when it does not know', ['Lying on purpose to trick you', 'Copying a fake website word for word', 'Running out of memory']),
      'A chatbot always writes what sounds likely. Researchers think testing makes it worse: a guess sometimes scores points, and "I don\'t know" never does.', 'Hallucination');
  },

  'II.1'(r) {
    const t = pick(r, P.promptTasks);
    const parts = { who: t.who, what: t.what, details: t.details, shape: t.shape };
    const names = { who: 'Who you are', what: 'What you need', details: 'Details that matter', shape: 'The shape of the answer' };
    const v = int(r, 0, 2);
    if (v === 0) {
      const strong = `${t.who} ${t.what} ${t.details} ${t.shape}`;
      return Q('II.1', 'Which prompt will get the most useful answer?',
        mc(r, strong, [t.what, `${t.who} ${t.what}`, `${t.what} ${t.shape}`, `Help me with ${t.what.toLowerCase().replace(/\.$/, '')}`]),
        'The best prompt answers all four: who you are, what you need, the details that matter and the shape you want. A chatbot only knows what you tell it.', 'Context');
    }
    if (v === 1) {
      const missing = pick(r, Object.keys(parts));
      const text = Object.keys(parts).filter((k) => k !== missing).map((k) => parts[k]).join(' ');
      return Q('II.1', `"${text}" What is this prompt missing?`, mc(r, names[missing], Object.keys(names).filter((k) => k !== missing).map((k) => names[k])),
        `It has ${Object.keys(parts).filter((k) => k !== missing).map((k) => names[k].toLowerCase()).join(', ')}, but not ${names[missing].toLowerCase()}. Strong prompts cover all four.`, 'Context');
    }
    const bit = pick(r, P.privateBits);
    return Q('II.1', `"${t.who} ${bit}. ${t.what} ${t.shape}" Which part should you cut?`,
      mc(r, `"${bit}."`, [`"${t.who}"`, `"${t.what}"`, `"${t.shape}"`]),
      'Keep private things out of prompts: full name, address, passwords, phone numbers. The chatbot does not need them to help.', 'Context');
  },

  'II.2'(r) {
    const s = pick(r, P.stuck);
    const name = pick(r, ['Maya', 'Jordan', 'Sam', 'Priya', 'Leo', 'Aisha', 'Diego', 'Kai']);
    const v = int(r, 0, 2);
    if (v === 0) {
      return Q('II.2', `${name} is stuck on ${s.task} for ${s.subj}. Which request keeps the learning with ${name}?`,
        mc(r, "Don't solve it. Give me a hint for the first step.", ['Just give me the answer.', 'Do this one and the next five for me.', 'Write it so I can copy it.', 'Solve it and make it look like my work.']),
        'Ask for hints, questions and feedback, not finished answers. If the AI does the practice, the AI gets the practice.', 'Tutor mode');
    }
    if (v === 1) {
      return Q('II.2', 'In a study of almost 1,000 high school math students, those who used a regular chatbot for practice later took a test without it. How did they do?',
        mc(r, 'About 17% worse than students who never had it', ['About 17% better', 'Exactly the same', 'Twice as well']),
        'Bastani et al. (PNAS, 2025): practice scores went up, but test scores without AI dropped about 17%. A hint-only tutor mostly avoided the drop.', 'Tutor mode');
    }
    return Q('II.2', `${name}'s chatbot gave a full answer to ${s.task}. What is the best next move?`,
      mc(r, 'Hide the answer and try a similar problem alone', ['Copy it and move on', 'Ask for answers to the rest too', 'Turn it in, it is correct']),
      'Homework is practice. Trying a fresh problem alone shows whether the thinking stuck, which is the whole point.', 'Tutor mode');
  },

  'II.3'(r) {
    const v = int(r, 0, 2);
    if (v === 0) {
      const style = pick(r, ['paper', 'book']);
      const fake = fakeCitation(r, style);
      const real = style === 'paper' ? sample(r, P.realPapers, 3) : sample(r, P.realBooks, 3);
      return Q('II.3', 'A chatbot listed these sources. Which one would you flag as likely invented?', mc(r, fake, real),
        `${FAKE_WHY} Three checks catch it: find it, open it, and find the claim inside it.`, 'Find it, open it');
    }
    if (v === 1) {
      const n = int(r, 0, 2);
      const steps = ['Find it', 'Open it', 'Find the claim inside it'];
      return Q('II.3', `Checking a source takes three steps. What is step ${n + 1}?`, mc(r, steps[n], [...steps.filter((_, i) => i !== n), 'Ask the chatbot again']),
        'Find it (does it exist?), open it (can you read it?), and find the claim inside it (does it say what the chatbot claimed?).', 'Find it, open it');
    }
    const gpt4 = r() < 0.5;
    return Q('II.3', gpt4 ? 'In a 2023 study, about how many sources from GPT-4 were invented?' : 'In a 2023 study, how many sources from GPT-3.5 did not exist?',
      gpt4 ? mc(r, 'Almost 1 in 5', ['None', 'About 1 in 100', 'All of them']) : mc(r, 'More than half', ['None', 'About 1 in 100', 'All of them']),
      'Walters and Wilder (Scientific Reports, 2023): more than half of GPT-3.5\'s sources did not exist. GPT-4 did better but still invented almost 1 in 5.', 'Find it, open it');
  },

  'II.4'(r) {
    const topic = pick(r, ['photosynthesis', 'the water cycle', 'the French Revolution', 'cell division', 'the Bill of Rights', 'chemical bonds', 'the causes of World War I']);
    const v = int(r, 0, 2);
    if (v === 0) {
      return Q('II.4', `You have a test on ${topic} next week. Which plan helps you remember the most a week later?`,
        mc(r, 'Quiz yourself from memory', ['Reread your notes three times', 'Highlight the textbook', 'Copy your notes neatly']),
        'Pulling answers out of memory makes them stronger. In Roediger and Karpicke (2006), students who tested themselves remembered more a week later than students who reread.', 'Test yourself');
    }
    if (v === 1) {
      return Q('II.4', `Which prompt turns your notes on ${topic} into the best study quiz?`,
        mc(r, 'Use only my notes below. Ask 5 questions one at a time and wait for my answer.', ['Make a quiz about ' + topic + '.', 'Give me the answers to study.', 'Write a summary I can reread.']),
        'Two rules keep it honest: only your notes, because its questions can have wrong answers, and try first, so you do the remembering.', 'Test yourself');
    }
    return Q('II.4', `An AI quiz on ${topic} marks your answer wrong, but your notes agree with you. What do you do?`,
      mc(r, 'Trust your notes and check the textbook', ['Change your notes to match the AI', 'Assume the AI is right', 'Skip the topic']),
      'AI-made questions can have wrong answers. Your class notes and textbook are the source of truth.', 'Test yourself');
  },

  'II.5'(r) {
    const e = pick(r, P.errors);
    const v = int(r, 0, 1);
    if (v === 0) {
      return Q('II.5', `Your ${e.lang} program shows "${e.err}". What does it most likely mean?`,
        mc(r, e.mean, P.errors.filter((x) => x.mean !== e.mean).map((x) => x.mean)),
        `${e.mean}. Error messages are clues: read the type and the line number before asking anyone, human or AI.`, 'Hints, not fixes');
    }
    const good = `I'm learning ${e.lang}. I get "${e.err}". I expected it to run, and I tried printing my variables. Can you explain what this error means? Don't fix it for me.`;
    return Q('II.5', 'Which message to an AI helps you fix the bug yourself?',
      mc(r, good, ['My code is broken, fix it.', `Rewrite my whole program so there is no ${e.err.split(':')[0]}.`, 'Write the program for me from scratch.']),
      'Good help starts with the exact error, what you expected and what you tried. Then ask for an explanation or hint, not the finished code. Harvard\'s CS50 built its AI helper to guide, not hand over.', 'Hints, not fixes');
  },

  'II.6'(r) {
    const good = P.tasks.filter((x) => x.good), bad = P.tasks.filter((x) => !x.good);
    const v = int(r, 0, 2);
    if (v === 0) {
      const it = pick(r, good);
      return Q('II.6', 'Which job is a chatbot good for?', mc(r, it.t, sample(r, bad, 3).map((x) => x.t)), `${it.why} The others need fresh facts, high stakes judgment or your own thinking.`, 'Right tool');
    }
    if (v === 1) {
      const it = pick(r, bad);
      return Q('II.6', 'Which job should go to something, or someone, else?', mc(r, it.t, sample(r, good, 3).map((x) => x.t)), it.why, 'Right tool');
    }
    const it = pick(r, P.tasks);
    return Q('II.6', `Good job for a chatbot? ${it.t}.`, fixed(['Yes, a good job for AI', 'No, use something else'], it.good ? 0 : 1),
      `${it.why} Ask: what happens if it is wrong, and can I check it?`, 'Right tool');
  },

  'III.1'(r) {
    const v = int(r, 0, 3);
    if (v <= 1) {
      const it = pick(r, P.lines);
      const name = pick(r, ['Jordan', 'Riley', 'Alex', 'Mina', 'Theo', 'Zara']);
      return Q('III.1', `Class rule: "${it.rule}" ${name}: ${it.act}. Where does that land?`,
        fixed(['On the right side of the line', 'Over the line'], it.ok ? 0 : 1), it.why, 'The line');
    }
    if (v === 2) {
      return Q('III.1', 'Which question best tells you whether AI did the work for you?',
        mc(r, 'Could I explain every idea without the chatbot open?', ['Did it take less than an hour?', 'Does it sound smart?', 'Did an AI detector pass it?']),
        'If you can explain every sentence and idea on your own, AI probably helped you learn. If not, it probably did the work.', 'The line');
    }
    return Q('III.1', 'An AI detector flags an essay as AI-written. What is true?',
      mc(r, 'Detectors are often wrong, so it is not proof', ['It is proof of cheating', 'Detectors are never wrong on long essays', 'Only the teacher\'s detector is reliable']),
      'OpenAI shut down its own detector in 2023 because it was wrong too often, and a Stanford study found detectors often flagged essays by English learners.', 'The line');
  },

  'III.2'(r) {
    const T = pick(r, [1, 2, 5, 8, 10, 12, 15, 18]);
    const years = T * 6000;
    const v = int(r, 0, 2);
    const why = `Math: ${num(T)} trillion tokens × 0.75 words per token = ${num(T * 750)} billion words. At 238 words a minute, nonstop, that is about ${num(years, 0)} years.`;
    if (v === 0) {
      return Q('III.2', `A model trains on ${num(T)} trillion tokens. About how long would one person take to read it all, nonstop?`,
        mc(r, `${num(years, 0)} years`, [`${num(years / 10, 0)} years`, `${num(years * 10, 0)} years`, `${num(years / 100, 0)} years`, `${num(years * 100, 0)} years`]), why, 'Borrowed words');
    }
    if (v === 1) {
      return Q('III.2', `About how many words are in ${num(T)} trillion tokens?`,
        mc(r, `${num(T * 750)} billion`, [`${num(T * 75)} billion`, `${num(T * 7500)} billion`, `${num(T)} billion`]),
        'A token is about three-quarters of a word, so multiply by 0.75. One trillion tokens is about 750 billion words.', 'Borrowed words');
    }
    return Q('III.2', `Meta trained a version of Llama 3 on about 15 trillion tokens. Reading it would take about 90,000 years. How many 80-year lifetimes is that?`,
      mc(r, 'About 1,125', ['About 11', 'About 112', 'About 11,250']),
      '90,000 ÷ 80 = 1,125 lifetimes. Every word of it was written by someone, mostly without knowing a model would learn from it.', 'Borrowed words');
  },

  'III.3'(r) {
    const risky = P.shares.filter((x) => x.risky), safe = P.shares.filter((x) => !x.risky);
    const v = int(r, 0, 2);
    if (v === 0) {
      const it = pick(r, risky);
      return Q('III.3', 'Which of these is risky to share with a chatbot?', mc(r, it.t, sample(r, safe, 3).map((x) => x.t)), `${it.why} Don't type anything you wouldn't write on a postcard.`, 'Data shadow');
    }
    if (v === 1) {
      const it = pick(r, P.shares);
      return Q('III.3', `Share this with a chatbot? ${it.t}`, fixed(['Fine to share', 'Keep it out'], it.risky ? 1 : 0), `${it.why} Many chatbots save chats, and some use them for training unless you switch that off.`, 'Data shadow');
    }
    return Q('III.3', 'ChatGPT\'s terms set an age rule. What is it?',
      mc(r, 'At least 13, with a parent\'s permission until 18', ['Anyone of any age', 'At least 10', 'At least 21']),
      'ChatGPT requires users to be at least 13, with a parent\'s permission until 18. Some chatbots are for adults only. Check before you sign up.', 'Data shadow');
  },

  'III.4'(r) {
    const v = int(r, 0, 2);
    if (v === 0) {
      const it = pick(r, P.fakes);
      return Q('III.4', `${it.t}. What is the best first move?`,
        mc(r, it.move, ['Zoom in and look for weird hands', 'Share it so friends can decide', 'Trust it if it looks sharp', 'Believe it if lots of people shared it']),
        `${it.why} Don't just stare harder at the picture. Check around it.`, 'Check around it');
    }
    if (v === 1) {
      const s = pick(r, P.signals.strong);
      return Q('III.4', 'Which is the strongest sign a viral post might be fake?', mc(r, s, sample(r, P.signals.weak, 3)),
        'Check around it: who posted it first, do trusted sources show it, and is it rushing you? Likes and polish prove nothing.', 'Check around it');
    }
    return Q('III.4', 'Some photos now carry "content credentials." What do they do?',
      mc(r, 'Record how the file was made, including whether AI was used', ['Prove the photo is true', 'Stop anyone from copying it', 'Make the photo sharper']),
      'Content credentials (the C2PA standard) attach a record of how a file was made. When a file has one, it can show whether AI was involved.', 'Check around it');
  },

  'III.5'(r) {
    const v = int(r, 0, 3);
    if (v === 0) {
      const p = int(r, 5, 60), im = int(r, 0, 8);
      const wh = p * 0.24 + im * 2.9;
      const why = `${p} prompts × 0.24 Wh + ${im} images × 2.9 Wh = ${num(wh)} Wh, about ${num(wh / 22, 2)} of a full phone charge (using 22 Wh per charge). All estimates.`;
      return Q('III.5', `In one day you send ${p} text prompts and make ${im} AI images. About how much energy is that?`,
        mc(r, `${num(wh)} Wh`, [`${num(p * 0.24)} Wh`, `${num(wh * 10)} Wh`, `${num(p * 2.9 + im * 0.24)} Wh`, `${num(wh / 10)} Wh`]), why, 'Small times billions');
    }
    if (v === 1) {
      const p = pick(r, [20, 40, 50, 100, 200]);
      const ml = p * 0.26;
      return Q('III.5', `About how much water do ${p} typical text prompts use for cooling?`,
        mc(r, `${num(ml)} mL`, [`${num(ml * 10)} mL`, `${num(ml * 100)} mL`, `${num(ml / 10, 2)} mL`]),
        `${p} × 0.26 mL = ${num(ml)} mL, about ${num(ml / 5)} teaspoons. Google's 2025 estimate is 0.26 mL per Gemini text prompt, about five drops.`, 'Small times billions');
    }
    if (v === 2) {
      return Q('III.5', 'About how many text prompts use the same energy as one AI image?',
        mc(r, 'About 12', ['About 2', 'About 100', 'About 1,000']),
        '2.9 Wh per image (Luccioni et al., 2023) ÷ 0.24 Wh per text prompt (Google, 2025) ≈ 12. Images cost far more.', 'Small times billions');
    }
    const p = int(r, 5, 40);
    const year = p * 0.24 * 180;
    return Q('III.5', `You send ${p} text prompts every school day for 180 days. About how much energy is that?`,
      mc(r, `${num(year, 0)} Wh`, [`${num(year / 10, 0)} Wh`, `${num(year * 10, 0)} Wh`, `${num(p * 0.24, 1)} Wh`]),
      `${p} × 0.24 Wh × 180 days = ${num(year, 0)} Wh, about ${num(year / 22, 0)} phone charges. One prompt is tiny. Billions a day are not.`, 'Small times billions');
  },

  'III.6'(r) {
    const spec = P.houseRules.filter((x) => x.specific), vague = P.houseRules.filter((x) => !x.specific);
    const v = int(r, 0, 1);
    if (v === 0) {
      const it = pick(r, spec);
      return Q('III.6', 'Which class rule is specific enough to follow on a Tuesday night?', mc(r, it.t, sample(r, vague, 3).map((x) => x.t)),
        'Good rules are short and specific. "Use AI responsibly" sounds nice, but nobody knows what it means when they sit down to work.', 'House rules');
    }
    const it = pick(r, spec);
    const parts = ['When AI helps', 'When it is off-limits', 'How to say you used it', 'What never to share'];
    return Q('III.6', `"${it.t}" Which of the four parts of good AI rules does this cover?`, mc(r, it.part, parts.filter((x) => x !== it.part)),
      'Good rules cover four things: when AI helps, when it is off-limits, how to say you used it, and what never to share.', 'House rules');
  },
};

export const rooms = () => Object.keys(G);

export function generate(roomId, { seed } = {}) {
  const g = G[roomId];
  if (!g) return null;
  return g(rng(seed ?? `${roomId}-${Date.now()}-${Math.random()}`));
}
