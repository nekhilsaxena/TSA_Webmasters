// Scenario pools for the question generators. Short, accurate, school-relevant.
// Facts follow each room's sources in data/rooms/. Made-up items are labeled as made up.

/* I.1 Is it AI? Did it learn from examples, or follow fixed rules? */
export const everyday = [
  { t: 'The spam filter in your school email', ai: true, why: 'It learned what junk looks like from millions of emails people marked as spam.' },
  { t: 'The "up next" video your app picks', ai: true, why: 'It learned from what millions of people watched and guesses what you will click.' },
  { t: 'Unlocking your phone with your face', ai: true, why: 'It learned to recognize faces from huge sets of example photos.' },
  { t: 'Live captions that turn speech into text', ai: true, why: 'Speech recognition learned from thousands of hours of recorded speech.' },
  { t: 'A translation app turning Spanish into English', ai: true, why: 'Modern translators learned from millions of sentences already translated by people.' },
  { t: 'Keyboard suggestions for your next word', ai: true, why: 'It learned which words usually come next from huge amounts of text.' },
  { t: 'A map app predicting a traffic delay', ai: true, why: 'It learned from past trips and live phone data what traffic usually does.' },
  { t: 'A bank text asking "Did you make this purchase?"', ai: true, why: 'Fraud systems learn what normal spending looks like and flag what does not fit.' },
  { t: 'A photo app grouping pictures by who is in them', ai: true, why: 'It learned to match faces from many labeled examples.' },
  { t: 'A music app building a playlist "made for you"', ai: true, why: 'It learned your taste from what you and similar listeners played.' },
  { t: 'A store page showing "people also bought"', ai: true, why: 'It learned which items get bought together from millions of orders.' },
  { t: 'A notes app turning handwriting into typed text', ai: true, why: 'Handwriting recognition learned from many samples of real handwriting.' },
  { t: 'A chatbot answering a history question', ai: true, why: 'It learned patterns of language from huge amounts of text.' },
  { t: 'A calculator app', ai: false, why: 'It follows exact math rules. 7 times 8 is always 56. Nothing to learn.' },
  { t: 'A microwave timer', ai: false, why: 'You set a time and it counts down. Same steps every time.' },
  { t: 'A traffic light on a fixed timer', ai: false, why: 'It switches colors on a schedule a person wrote.' },
  { t: 'A basic thermostat that heats below 68°F', ai: false, why: 'One rule: too cold, turn on the heat. It never learns.' },
  { t: 'The school bell schedule', ai: false, why: 'The bells ring at times someone typed in.' },
  { t: 'A spreadsheet adding up a column', ai: false, why: 'The SUM formula follows a fixed rule.' },
  { t: 'A password check on a website', ai: false, why: 'It checks for an exact match. Close does not count.' },
  { t: 'A vending machine', ai: false, why: 'Coins in, button pressed, snack out. Fixed steps.' },
  { t: 'A "sort A to Z" button', ai: false, why: 'Alphabetical order is a rule, not something learned.' },
  { t: 'A word counter in a document', ai: false, why: 'It counts the gaps between words with a fixed rule.' },
  { t: 'An alarm clock', ai: false, why: 'It rings at the time you set. It learns nothing about you.' },
];

/* I.2 Shortcut learning: the model takes whatever pattern splits its examples. */
export const shortcuts = [
  { train: 'every wolf photo had snow behind it and every husky photo had grass', test: 'a husky sitting in deep snow', say: 'Wolf', other: 'Husky', cue: 'snow means wolf', real: "what a wolf's face and body look like", fix: 'Add wolves on grass and huskies in snow to the training photos' },
  { train: 'every cow photo was on green grass and every camel photo was in desert sand', test: 'a cow standing on a sandy beach', say: 'Camel', other: 'Cow', cue: 'sand means camel', real: 'the shape of a cow', fix: 'Add cows on sand and camels on grass to the training photos' },
  { train: 'every top-scoring essay was long and every low-scoring essay was short', test: 'a short essay with a brilliant argument', say: 'Low score', other: 'High score', cue: 'long means good', real: 'what makes an argument strong', fix: 'Add short great essays and long weak ones to the training set' },
  { train: 'every duck photo was on a pond and every chicken photo was in a farmyard', test: 'a duck walking across a dusty farmyard', say: 'Chicken', other: 'Duck', cue: 'farmyard means chicken', real: "a duck's bill and feathers", fix: 'Add ducks in farmyards and chickens near water' },
  { train: 'every boat photo showed water and every car photo showed a road', test: 'a car driving through a flooded street', say: 'Boat', other: 'Car', cue: 'water means boat', real: 'the shape of a car', fix: 'Add cars near water and boats on trailers on roads' },
  { train: 'photos of skin spots doctors worried about often had a ruler beside them, and harmless ones usually did not', test: 'a harmless freckle photographed next to a ruler', say: 'Worrying', other: 'Harmless', cue: 'a ruler means worrying', real: 'what the spot itself looks like', fix: 'Add harmless spots photographed with rulers, and worrying ones without' },
  { train: 'every ripe banana photo was taken in a sunny kitchen and every unripe one under dim store lights', test: 'a ripe banana under dim store lights', say: 'Unripe', other: 'Ripe', cue: 'dim light means unripe', real: "the banana's color and spots", fix: 'Photograph ripe and unripe bananas in both kinds of light' },
  { train: 'most past hires in its examples were men, so their résumés taught it what "hired" looks like', test: 'a strong résumé that lists "captain, women\'s chess club"', say: 'Weaker candidate', other: 'Strong candidate', cue: 'words linked to women mean weaker', real: 'the skills on the résumé', fix: 'Fix the examples so they are balanced, and test the model for unfair patterns' },
  { train: 'every photo of a messy room was taken at night and every tidy room in daylight', test: 'a spotless room photographed at night', say: 'Messy', other: 'Tidy', cue: 'dark means messy', real: 'what is on the floor and the desk', fix: 'Add tidy rooms at night and messy rooms in daylight' },
];

/* I.3 Neuron themes: three yes/no inputs and two labels */
export const neurons = [
  { ask: 'Is it a cat?', on: 'Cat', off: 'Not a cat', inputs: ['It has fur', 'It has whiskers', 'It barks'] },
  { ask: 'Snow day?', on: 'Snow day', off: 'School as usual', inputs: ['More than 8 inches of snow', 'The roads are icy', 'The buses have snow tires'] },
  { ask: 'Recommend this song?', on: 'Recommend', off: 'Skip it', inputs: ['You liked this artist before', 'It is over 7 minutes long', 'Your friends played it'] },
  { ask: 'Is this email spam?', on: 'Spam', off: 'Inbox', inputs: ['It says "You are a winner"', 'The sender is in your contacts', 'It has a strange link'] },
  { ask: 'Go to the beach?', on: 'Beach', off: 'Stay home', inputs: ['It is sunny', 'There is a test tomorrow', 'The water is warm'] },
  { ask: 'Is this a ripe apple?', on: 'Ripe', off: 'Not ripe', inputs: ['It is red', 'It is rock hard', 'It smells sweet'] },
];

/* I.4 Next-word contexts: likely words in order, then one silly word */
export const contexts = [
  { ctx: 'The museum was quiet until the', words: ['alarm', 'doors', 'lights', 'guard'], silly: ['dinosaur', 'pancake'] },
  { ctx: 'For breakfast, I usually eat', words: ['cereal', 'eggs', 'toast', 'oatmeal'], silly: ['gravel', 'socks'] },
  { ctx: 'The quarterback threw the', words: ['ball', 'pass', 'football', 'game'], silly: ['piano', 'lasagna'] },
  { ctx: 'Photosynthesis takes place in the', words: ['leaves', 'chloroplasts', 'plant', 'cells'], silly: ['cafeteria', 'moon'] },
  { ctx: 'Please turn in your homework by', words: ['Friday', 'tomorrow', 'Monday', 'noon'], silly: ['dragon', 'Saturn'] },
  { ctx: 'She opened her locker and found a', words: ['note', 'book', 'jacket', 'spider'], silly: ['giraffe', 'volcano'] },
  { ctx: 'The band played their new', words: ['song', 'single', 'album', 'track'], silly: ['trombone', 'lasagna'] },
  { ctx: 'After the bell rang, everyone ran to the', words: ['door', 'bus', 'cafeteria', 'gym'], silly: ['moon', 'ocean'] },
  { ctx: 'The capital of France is', words: ['Paris', 'a', 'located', 'famous'], silly: ['spaghetti', 'purple'] },
];

/* I.5 Inpainting: small gaps are repaired, big gaps are invented */
export const repairs = [
  { t: 'A thin scratch across a clear blue sky', safe: true },
  { t: 'A dust spot on a plain white wall', safe: true },
  { t: 'A crease through an empty grassy field', safe: true },
  { t: 'A tiny tear in a plain gray curtain', safe: true },
  { t: 'A power line crossing a cloudy sky', safe: true },
  { t: 'A speck on a sandy beach', safe: true },
  { t: 'A small stain on a smooth wooden floor', safe: true },
  { t: "The face of a person in the back row", safe: false, what: 'a face' },
  { t: 'The words on a torn shop sign', safe: false, what: 'words on a sign' },
  { t: 'The hands of a clock that was ripped out', safe: false, what: 'the time on a clock' },
  { t: "A player's missing jersey number", safe: false, what: 'a jersey number' },
  { t: 'The title on a book spine that is blurred', safe: false, what: 'a book title' },
  { t: 'The name tag on a blurry shirt', safe: false, what: 'a name' },
  { t: 'Half of a license plate', safe: false, what: 'license plate letters' },
  { t: 'A whole person torn out of a group photo', safe: false, what: 'a person' },
];

/* I.6 and II.3 Citations. Real ones are checked; fake ones are invented for this quiz. */
export const realBooks = [
  'Andrew Chaikin. A Man on the Moon: The Voyages of the Apollo Astronauts. Viking, 1994.',
  'Rebecca Skloot. The Immortal Life of Henrietta Lacks. Crown, 2010.',
  'Margot Lee Shetterly. Hidden Figures. William Morrow, 2016.',
  'Rachel Carson. Silent Spring. Houghton Mifflin, 1962.',
  'Malala Yousafzai. I Am Malala. Little, Brown, 2013.',
  'Dava Sobel. Longitude. Walker, 1995.',
  'Mary Roach. Packing for Mars. W. W. Norton, 2010.',
  'Daniel James Brown. The Boys in the Boat. Viking, 2013.',
  'Erik Larson. The Devil in the White City. Crown, 2003.',
  'Laura Hillenbrand. Unbroken. Random House, 2010.',
  'Siddhartha Mukherjee. The Emperor of All Maladies. Scribner, 2010.',
  'Neil deGrasse Tyson. Astrophysics for People in a Hurry. W. W. Norton, 2017.',
];
export const realPapers = [
  'Vaswani, A. et al. (2017). Attention Is All You Need. NeurIPS.',
  'Roediger, H. and Karpicke, J. (2006). Test-enhanced learning. Psychological Science.',
  'Walters, W. and Wilder, E. (2023). Fabrication and errors in the bibliographic citations generated by ChatGPT. Scientific Reports.',
  'Ribeiro, M., Singh, S. and Guestrin, C. (2016). "Why Should I Trust You?": Explaining the Predictions of Any Classifier. KDD.',
  'Bastani, H. et al. (2025). Generative AI without guardrails can harm learning. PNAS.',
  'Liang, W. et al. (2023). GPT detectors are biased against non-native English writers. Patterns.',
];
export const fakeAuthors = ['Ellery Pratt', 'Marisol Quinlan', 'Theodore Vantwerp', 'Juniper Hale', 'Corwin Ashby', 'Delphine Morrow', 'Gideon Thorne', 'Wren Castellane', 'Linus Okafor-Reyes', 'Hollis Brandt'];
export const fakeFigures = ['Marie Curie', 'Isaac Newton', 'Harriet Tubman', 'Amelia Earhart', 'Albert Einstein', 'Ada Lovelace', 'Galileo'];
export const fakeTopics = ['the Titanic', 'the Moon landing', 'the Great Wall of China', 'the printing press', 'the Wright brothers', 'the first vaccines', 'the Roman Empire'];
export const fakeFields = ['Lunar Studies', 'Historical Discoveries', 'Advanced Learning Science', 'Ocean Mysteries', 'Classroom Memory'];
export const publishers = ['Harvard University Press', 'Oxford University Press', 'Penguin', 'Scholastic', 'MIT Press'];

/* I.6 Things a chatbot might hand you that need checking */
export const claims = [
  'an exact quote from a famous person',
  'a statistic with a precise percentage',
  'a court case with a name and year',
  'a page number in a book',
  'the birth year of a local historical figure',
  'a link to a study',
  'the date of a historical treaty',
  'a list of books by an author',
];

/* II.1 Prompt parts: who, what, details, shape */
export const promptTasks = [
  { who: "I'm in 10th grade chemistry.", what: 'I need help balancing chemical equations.', details: 'My test is Friday and coefficients confuse me.', shape: 'Give me 5 practice problems, easiest first, answers at the end.' },
  { who: "I'm a 9th grader in biology.", what: 'Explain how mitosis works.', details: 'I keep mixing up metaphase and anaphase.', shape: 'Use a short numbered list, under 120 words.' },
  { who: "I'm in 11th grade U.S. history.", what: 'Help me study the causes of the Civil War.', details: 'We focused on the Missouri Compromise and Kansas-Nebraska Act.', shape: 'Quiz me with 4 questions, one at a time.' },
  { who: "I'm in Algebra 2.", what: 'I need help with logarithms.', details: 'I get stuck turning log form into exponent form.', shape: 'Show one worked example, then give me two to try.' },
  { who: "I'm a 12th grader writing college essays.", what: 'Give feedback on my opening paragraph.', details: 'It is about learning to code at my library.', shape: 'Three bullet points: one strength, two fixes. Do not rewrite it.' },
  { who: "I'm in 9th grade English.", what: 'Help me understand symbolism in To Kill a Mockingbird.', details: 'We just read the chapter about the mockingbird.', shape: 'Explain in two short paragraphs.' },
  { who: "I'm in AP Physics 1.", what: 'Explain Newton\'s third law.', details: 'I do not get why the forces do not cancel out.', shape: 'Use one everyday example and keep it under 100 words.' },
  { who: "I'm a 10th grader learning Spanish.", what: 'Help me practice the preterite tense.', details: 'Irregular verbs like ir and ser trip me up.', shape: 'Give me 6 fill-in-the-blank sentences.' },
  { who: "I'm in an intro web design class.", what: 'Explain CSS flexbox.', details: 'I want three boxes side by side that wrap on phones.', shape: 'Give a short explanation and a tiny code example.' },
  { who: "I'm in 11th grade economics.", what: 'Explain supply and demand.', details: 'Our example in class was concert tickets.', shape: 'Use a 3-step explanation with that example.' },
];
export const privateBits = ['My full name is Jordan Alvarez', 'I live at 214 Maple Street', 'My school password is tiger2024', 'My phone number is 555-0142'];

/* II.2 Requests that keep the learning yours vs. hand it away */
export const stuck = [
  { subj: 'algebra', task: 'solving 3x + 7 = 22' },
  { subj: 'chemistry', task: 'balancing H2 + O2 → H2O' },
  { subj: 'geometry', task: 'a proof about parallel lines' },
  { subj: 'English', task: 'a thesis for an essay on The Great Gatsby' },
  { subj: 'physics', task: 'a problem about a ball rolling down a ramp' },
  { subj: 'history', task: 'a short answer on the causes of World War I' },
  { subj: 'coding', task: 'a loop that adds up a list of numbers' },
  { subj: 'Spanish', task: 'translating a paragraph about your weekend' },
];

/* II.5 Error messages and what they usually mean */
export const errors = [
  { err: 'ZeroDivisionError: division by zero', lang: 'Python', mean: 'The code divided by a number that was 0, like averaging an empty list' },
  { err: 'IndexError: list index out of range', lang: 'Python', mean: 'The code asked for a list position that does not exist' },
  { err: "NameError: name 'totl' is not defined", lang: 'Python', mean: 'A variable name is misspelled or was never created' },
  { err: 'TypeError: can only concatenate str (not "int") to str', lang: 'Python', mean: 'The code tried to join text and a number without converting' },
  { err: "KeyError: 'score'", lang: 'Python', mean: 'The code looked up a dictionary key that is not there' },
  { err: "SyntaxError: expected ':'", lang: 'Python', mean: 'A line like if or for is missing its colon' },
  { err: "TypeError: Cannot read properties of undefined (reading 'length')", lang: 'JavaScript', mean: 'A variable was undefined when the code used it' },
  { err: 'ReferenceError: total is not defined', lang: 'JavaScript', mean: 'The code used a variable that was never declared in that scope' },
  { err: "Uncaught SyntaxError: Unexpected token '}'", lang: 'JavaScript', mean: 'There is an extra or missing bracket somewhere above' },
];

/* II.6 Good jobs for a chatbot vs. jobs for something else */
export const tasks = [
  { t: 'Brainstorm 20 names for your robotics team', good: true, why: 'Lots of ideas fast, and there is no wrong answer.' },
  { t: 'Explain photosynthesis another way after the textbook confused you', good: true, why: 'Rewording is a strength, and you can check it against the textbook.' },
  { t: 'Make practice questions from your biology notes', good: true, why: 'Quick to make, easy to check against your notes.' },
  { t: 'Suggest a clearer word for a clunky sentence you wrote', good: true, why: 'A small word job you can judge yourself.' },
  { t: 'Turn your messy notes into an outline', good: true, why: 'Reorganizing your own words is easy to check.' },
  { t: 'Give you ideas for a science fair project', good: true, why: 'Ideas are cheap to throw away if they are wrong.' },
  { t: 'Quiz you on Spanish vocabulary you already studied', good: true, why: 'You know the words, so you will notice mistakes.' },
  { t: 'Explain what an error message in your code means', good: true, why: 'Explaining is a strength, and running the code checks it.' },
  { t: 'Find out if school starts late tomorrow because of snow', good: false, why: 'A chatbot does not know your school news. Check the school website.' },
  { t: 'Decide whether a rash on your arm is serious', good: false, why: 'Health questions need a doctor, nurse or trusted adult.' },
  { t: "Check tonight's bus schedule", good: false, why: 'Fresh, local facts belong to the transit app or website.' },
  { t: 'Get exact quotes and page numbers for your essay', good: false, why: 'Chatbots can invent quotes and page numbers. Use the book.' },
  { t: 'Decide whether to take out a loan for a car', good: false, why: 'High stakes and personal. Talk to a trusted adult or expert.' },
  { t: "Find today's score of your school's basketball game", good: false, why: 'Fresh, local facts. Check the school or league site.' },
  { t: 'Write the personal reflection your teacher asked you to write', good: false, why: 'The point is your own thinking. AI cannot reflect for you.' },
  { t: 'Look up the deadline for a scholarship application', good: false, why: 'If it is wrong, you miss the deadline. Check the official page.' },
  { t: 'Decide what to do if someone online is threatening you', good: false, why: 'Safety calls need a trusted adult, and sometimes the police.' },
];

/* III.1 Class rule + what a student did */
export const lines = [
  { rule: 'AI is fine for brainstorming if you say how you used it.', act: 'Asked for ten essay topic ideas, picked one, and noted it at the end', ok: true, why: 'Brainstorming is allowed and the use was disclosed. The writing is still theirs.' },
  { rule: 'AI is fine for brainstorming if you say how you used it.', act: 'Had a chatbot write the whole essay and changed a few words', ok: false, why: 'The thinking and writing are not theirs, and the rule only allowed brainstorming.' },
  { rule: 'No AI on this take-home test.', act: 'Used a chatbot to check one answer', ok: false, why: 'The rule says no AI. Even one answer crosses it.' },
  { rule: 'AI feedback is allowed on drafts.', act: 'Asked "Which paragraph is weakest, and why?" then fixed it themselves', ok: true, why: 'Feedback is allowed, and the fix is their own work.' },
  { rule: 'AI feedback is allowed on drafts.', act: 'Pasted the draft and turned in the chatbot rewrite', ok: false, why: 'A rewrite is not feedback. The final words are the chatbot\'s.' },
  { rule: 'Use AI to study, not to write answers.', act: 'Had a chatbot quiz them on vocabulary before the test', ok: true, why: 'Studying with AI is what the rule allows.' },
  { rule: 'Use AI to study, not to write answers.', act: 'Copied a chatbot\'s answers into the homework sheet', ok: false, why: 'The rule says no writing answers with AI.' },
  { rule: 'Coding help is OK if you can explain every line.', act: 'Asked for a hint on a bug, then wrote and explained the fix', ok: true, why: 'They can explain every line because they wrote it.' },
  { rule: 'Coding help is OK if you can explain every line.', act: 'Pasted in 40 lines of chatbot code they cannot explain', ok: false, why: 'The test fails: they cannot explain the code without the chatbot.' },
  { rule: 'Say how you used AI in a note at the end.', act: 'Used AI to outline the essay and left the note out', ok: false, why: 'The use might be fine, but hiding it breaks the rule.' },
  { rule: 'AI can explain topics you are stuck on.', act: 'Asked for a simpler explanation of the French Revolution, then wrote in their own words', ok: true, why: 'Learning from an explanation and writing it yourself is the point.' },
];

/* III.3 What students might share with AI */
export const shares = [
  { t: '"Explain the causes of World War I in simple words."', risky: false, why: 'Nothing personal. A perfect chatbot question.' },
  { t: '"I walk home alone down Elm Street at 3:15 every day."', risky: true, why: 'A route and a time tell a stranger where to find someone.' },
  { t: 'A clear selfie uploaded to an avatar app', risky: true, why: 'Your face is personal data. Apps may keep or reuse it.' },
  { t: '"Make me a study plan for my chemistry test."', risky: false, why: 'No personal details needed or given.' },
  { t: 'Your school login password, to "fix" your account', risky: true, why: 'Never share passwords with any chatbot.' },
  { t: 'A group photo of your friends, without asking them', risky: true, why: 'Their faces are their data. Ask first, or do not upload.' },
  { t: '"Give me 5 practice questions about fractions."', risky: false, why: 'General schoolwork. Nothing to protect.' },
  { t: 'Your full name, home address and birthday for a "fun horoscope"', risky: true, why: 'Name plus address plus birthday is enough for identity theft.' },
  { t: '"What is a good title for a poem about autumn?"', risky: false, why: 'Creative help with nothing personal.' },
  { t: 'A screenshot of a group chat with friends\' messages', risky: true, why: 'Those messages belong to your friends too.' },
  { t: 'Your phone number so the chatbot can "text you reminders"', risky: true, why: 'Phone numbers are personal and easy to misuse.' },
  { t: '"Explain how compound interest works."', risky: false, why: 'A general question with nothing personal in it.' },
  { t: 'Details about a friend\'s private health problem', risky: true, why: 'That is their private information, not yours to share.' },
  { t: '"Check my essay on renewable energy for grammar."', risky: false, why: 'Your schoolwork, no private details. Just check the app\'s settings.' },
];

/* III.4 Deepfake and fake-post scenarios: best move */
export const fakes = [
  { t: 'A video of a famous singer announcing free concert tickets if you click a link', move: 'Check the singer\'s official accounts and trusted news first', why: 'Free stuff plus a link is a classic scam. Real news shows up in more than one place.' },
  { t: 'A phone call in your cousin\'s voice saying they are in trouble and need money now', move: 'Hang up and call your cousin back on a number you know', why: 'The FTC warns that scammers clone voices from short clips. A call back to a known number breaks the trick.' },
  { t: 'A shocking photo of your principal, posted by an account made yesterday', move: 'Do not share it. Check who posted it first and whether anyone trusted confirms it', why: 'Brand-new account, no source and a shock: classic fake signals.' },
  { t: '"BREAKING: all schools closed all week! Share now!" with no link', move: 'Check the school\'s own website before believing or sharing', why: 'No source plus a push to share fast is a red flag.' },
  { t: 'A viral photo of a politician doing something odd, shared millions of times', move: 'Look for the same photo on trusted news sites and check for content credentials', why: 'Millions of shares do not make it real. Check around it.' },
  { t: 'A video of a scientist saying a cure was found, from an account with no history', move: 'Search for the news from trusted health sources', why: 'Real breakthroughs show up in trusted sources. Check around the video.' },
  { t: 'A message with your friend\'s photo asking for gift card codes', move: 'Contact your friend another way to check', why: 'Gift card requests are a top scam sign, faked faces or not.' },
];
export const signals = {
  strong: ['The account was created yesterday', 'It pushes you to share or pay right now', 'No trusted news site shows it', 'Nobody can say who posted it first'],
  weak: ['The photo is in color', 'It has lots of likes', 'It was posted in the afternoon', 'The caption has no typos'],
};

/* III.6 House rules: specific vs vague, and which part they cover */
export const houseRules = [
  { t: 'AI is allowed for brainstorming and practice quizzes.', part: 'When AI helps', specific: true },
  { t: 'Use AI responsibly.', part: 'When AI helps', specific: false },
  { t: 'No AI on tests or in-class writing.', part: 'When it is off-limits', specific: true },
  { t: "Don't overuse AI.", part: 'When it is off-limits', specific: false },
  { t: 'Add a note at the end saying which AI tool you used and for what.', part: 'How to say you used it', specific: true },
  { t: 'Be honest about AI.', part: 'How to say you used it', specific: false },
  { t: 'Never share your full name, address, passwords or photos of others.', part: 'What never to share', specific: true },
  { t: 'Be careful with privacy.', part: 'What never to share', specific: false },
  { t: 'AI can explain a topic, but you write every answer yourself.', part: 'When AI helps', specific: true },
  { t: 'No AI for the final draft of an essay.', part: 'When it is off-limits', specific: true },
  { t: 'Paste your chatbot prompts into the appendix of your project.', part: 'How to say you used it', specific: true },
  { t: 'Keep your friends\' names and photos out of every chatbot.', part: 'What never to share', specific: true },
];
