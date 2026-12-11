export type QuizDifficulty = "easy" | "medium" | "hard";
export type QuizTimerOption = 0 | 15 | 30 | 60;

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  concept: string;
}

export interface MindMapBranch {
  id: string;
  title: string;
  details: string[];
}

export interface MindMapData {
  centralTopic: string;
  branches: MindMapBranch[];
}

export interface GeneratedStudyPack {
  questions: QuizQuestion[];
  mindMap: MindMapData;
  sourceLabel: string;
}

const STOP_WORDS = new Set([
  "about", "above", "after", "again", "against", "among", "around", "because",
  "before", "being", "below", "between", "could", "during", "every", "first",
  "found", "great", "having", "hence", "however", "important", "include",
  "includes", "including", "known", "large", "later", "makes", "making",
  "many", "might", "more", "most", "other", "others", "should", "since",
  "small", "some", "still", "study", "notes", "material", "such", "their",
  "there", "these", "thing", "things", "think", "those", "though", "three",
  "through", "under", "using", "usually", "various", "where", "which", "while",
  "whose", "within", "without", "would", "years", "called", "example",
]);

const SUBJECT_BACKUP_FACTS: Record<string, Array<{ term: string; fact: string }>> = {
  science: [
    { term: "Photosynthesis", fact: "Photosynthesis converts light energy into chemical energy stored in glucose inside chloroplasts." },
    { term: "Mitochondria", fact: "Mitochondria generate ATP through aerobic cellular respiration." },
    { term: "Osmosis", fact: "Osmosis is the net movement of water molecules across a selectively permeable membrane from high to low water potential." },
    { term: "Newton's Second Law", fact: "Newton's Second Law states that net force equals mass multiplied by acceleration (F = ma)." },
    { term: "Covalent Bond", fact: "A covalent bond forms when two non-metal atoms share one or more pairs of electrons." },
    { term: "Acid-Base Neutralization", fact: "Neutralization occurs when an acid reacts with a base to produce a salt and water." },
    { term: "Refraction", fact: "Refraction is the bending of a light wave as it changes speed passing between two media." },
    { term: "Kinetic Energy", fact: "Kinetic energy depends on mass and the square of velocity (KE = 1/2 mv²)." },
  ],
  maths: [
    { term: "Pythagorean Theorem", fact: "In a right triangle, the square of the hypotenuse equals the sum of squares of the two legs (a² + b² = c²)." },
    { term: "Quadratic Formula", fact: "The roots of ax² + bx + c = 0 are given by x = (-b ± √(b² - 4ac)) / (2a)." },
    { term: "Linear Slope", fact: "Slope measures rate of change as rise over run: m = (y₂ - y₁) / (x₂ - x₁)." },
    { term: "Prime Number", fact: "A prime number is a whole number greater than 1 with exactly two positive divisors: 1 and itself." },
    { term: "Arithmetic Mean", fact: "The arithmetic mean equals the sum of all data values divided by the count of values." },
    { term: "Triangle Angle Sum", fact: "The interior angles of any Euclidean triangle always sum to 180 degrees." },
    { term: "Probability Bounds", fact: "Every valid probability value lies between 0 (impossible) and 1 (certain)." },
    { term: "Factorization", fact: "Factoring rewrites a polynomial or integer as a product of simpler expressions or prime factors." },
  ],
  history: [
    { term: "Industrial Revolution", fact: "The Industrial Revolution shifted manufacturing from hand production to steam-powered machinery and factories." },
    { term: "Primary Source", fact: "A primary source is a firsthand document, diary, artifact, or record created during the period under study." },
    { term: "Magna Carta", fact: "Magna Carta (1215) established the principle that even the monarch is subject to the rule of law." },
    { term: "Printing Press", fact: "Gutenberg's movable-type printing press accelerated literacy and the spread of Renaissance and scientific ideas." },
    { term: "Chronology", fact: "Chronology arranges historical events in the sequence of time to trace cause and effect." },
    { term: "Treaty", fact: "A treaty is a formal written agreement ratified between sovereign states to settle peace, trade, or borders." },
  ],
  english: [
    { term: "Thesis Statement", fact: "A thesis statement presents the central arguable claim of an essay in one focused sentence." },
    { term: "Metaphor", fact: "A metaphor makes an implicit comparison between two unrelated things without using 'like' or 'as'." },
    { term: "Active Voice", fact: "Active voice places the subject performing the action before the verb for clearer, tighter sentences." },
    { term: "Foreshadowing", fact: "Foreshadowing plants early clues that hint at events later in a narrative." },
    { term: "Topic Sentence", fact: "A topic sentence states the main idea of a paragraph and connects it back to the thesis." },
    { term: "Tone", fact: "Tone reflects the writer's attitude toward the subject and audience through word choice and syntax." },
  ],
  "computer science": [
    { term: "Binary Search", fact: "Binary search finds a target in a sorted list in O(log n) time by halving the search interval." },
    { term: "Hash Table", fact: "A hash table maps keys to array buckets using a hash function for average O(1) lookup." },
    { term: "Stack (LIFO)", fact: "A stack follows Last-In, First-Out order where push and pop operate on the top element." },
    { term: "Recursion", fact: "Recursion solves a problem by calling the same function on smaller subproblems until reaching a base case." },
    { term: "HTTP Status 200", fact: "HTTP status 200 indicates a request succeeded and the server returned the expected payload." },
    { term: "Boolean Logic", fact: "Boolean expressions evaluate exclusively to true or false using operators such as AND, OR, and NOT." },
  ],
};

function cleanSentences(rawText: string): string[] {
  return rawText
    .replace(/\r\n/g, "\n")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length >= 24 && s.length <= 260 && /[a-zA-Z]{3,}/.test(s));
}

function extractKeywords(text: string): string[] {
  const counts = new Map<string, { word: string; count: number }>();
  const tokens = text.match(/\b[A-Za-z][A-Za-z0-9-]{3,24}\b/g) ?? [];
  for (const tok of tokens) {
    const lower = tok.toLowerCase();
    if (STOP_WORDS.has(lower)) continue;
    const prev = counts.get(lower);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(lower, { word: tok, count: 1 });
    }
  }
  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || b.word.length - a.word.length)
    .map((x) => x.word);
}

function pickDistractors(
  answer: string,
  pool: string[],
  count = 3
): string[] {
  const lowerAns = answer.trim().toLowerCase();
  const unique: string[] = [];
  for (const candidate of pool) {
    const c = candidate.trim();
    if (!c || c.toLowerCase() === lowerAns) continue;
    if (!unique.some((u) => u.toLowerCase() === c.toLowerCase())) {
      unique.push(c);
    }
    if (unique.length >= count) break;
  }
  const fallbackTerms = [
    "Catalyst", "Equilibrium", "Synthesis", "Variable", "Hypothesis",
    "Gradient", "Vector", "Sequence", "Ratio", "Inference", "Context", "Structure",
  ];
  for (const fb of fallbackTerms) {
    if (unique.length >= count) break;
    if (fb.toLowerCase() !== lowerAns && !unique.some((u) => u.toLowerCase() === fb.toLowerCase())) {
      unique.push(fb);
    }
  }
  return unique.slice(0, count);
}

function deterministicShuffle<T>(arr: T[], seedNum: number): { items: T[]; moveIndex: (oldIdx: number) => number } {
  const indexed = arr.map((val, idx) => ({ val, idx, weight: ((idx + 1) * 37 + seedNum * 13) % 97 }));
  indexed.sort((a, b) => a.weight - b.weight);
  return {
    items: indexed.map((x) => x.val),
    moveIndex: (oldIdx: number) => indexed.findIndex((x) => x.idx === oldIdx),
  };
}

export function buildMindMapFromMaterial(
  rawText: string,
  subject: string
): MindMapData {
  const sentences = cleanSentences(rawText);
  const keywords = extractKeywords(rawText);
  const subjFacts = SUBJECT_BACKUP_FACTS[subject.trim().toLowerCase()] ?? SUBJECT_BACKUP_FACTS.science;

  const branchTerms = keywords.slice(0, 5);
  if (branchTerms.length < 3) {
    for (const f of subjFacts) {
      if (!branchTerms.some((b) => b.toLowerCase() === f.term.toLowerCase())) {
        branchTerms.push(f.term);
      }
      if (branchTerms.length >= 4) break;
    }
  }

  const branches: MindMapBranch[] = branchTerms.map((term, idx) => {
    const matching = sentences
      .filter((s) => s.toLowerCase().includes(term.toLowerCase()))
      .slice(0, 2)
      .map((s) => (s.length > 96 ? `${s.slice(0, 93)}...` : s));

    if (matching.length === 0) {
      const backup = subjFacts.find((f) => f.term.toLowerCase() === term.toLowerCase());
      matching.push(
        backup
          ? backup.fact
          : `Review how ${term} connects to key examples in ${subject}.`
      );
    }

    return {
      id: `branch-${idx}`,
      title: term.charAt(0).toUpperCase() + term.slice(1),
      details: matching,
    };
  });

  return {
    centralTopic: subject.trim() || "Study Notes",
    branches,
  };
}

export function generateQuizAndMindMapLocal({
  rawText,
  subject,
  questionCount,
  difficulty,
  sourceLabel,
}: {
  rawText: string;
  subject: string;
  questionCount: number;
  difficulty: QuizDifficulty;
  sourceLabel: string;
}): GeneratedStudyPack {
  const clampedCount = Math.max(5, Math.min(30, Math.round(questionCount)));
  const sentences = cleanSentences(rawText);
  const keywords = extractKeywords(rawText);
  const subjFacts = SUBJECT_BACKUP_FACTS[subject.trim().toLowerCase()] ?? SUBJECT_BACKUP_FACTS.science;
  const mindMap = buildMindMapFromMaterial(rawText, subject);

  const termPool = [
    ...keywords,
    ...subjFacts.map((f) => f.term),
  ];

  const questions: QuizQuestion[] = [];

  // 1. Definition / colon / "is" patterns from uploaded notes first
  for (let i = 0; i < sentences.length && questions.length < clampedCount; i += 1) {
    const sent = sentences[i] ?? "";
    const defMatch = /^([A-Z][A-Za-z0-9\s-]{2,34}?)\s+(?:is|are|means|refers to|:)\s+(.{15,})$/.exec(sent);
    if (defMatch) {
      const term = defMatch[1].trim();
      const definition = defMatch[2].replace(/[.!?]+$/, "").trim();
      const distractors = pickDistractors(term, termPool, 3);
      const rawOpts = [term, ...distractors];
      const shuffled = deterministicShuffle(rawOpts, i + questions.length);

      questions.push({
        id: `q-def-${questions.length + 1}`,
        concept: term,
        prompt:
          difficulty === "hard"
            ? `Based on your ${subject} material, which concept accurately accounts for: "${definition}"?`
            : `Which term matches this description from your notes: "${definition}"?`,
        options: shuffled.items,
        correctIndex: shuffled.moveIndex(0),
        explanation: sent,
      });
    }
  }

  // 2. Cloze / key-term questions mined directly from user's sentences
  for (let i = 0; i < sentences.length && questions.length < clampedCount; i += 1) {
    const sent = sentences[i] ?? "";
    const candidateWord = keywords.find(
      (kw) =>
        sent.toLowerCase().includes(kw.toLowerCase()) &&
        !questions.some((q) => q.explanation === sent)
    );
    if (!candidateWord) continue;

    const escaped = candidateWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const masked = sent.replace(new RegExp(`\\b${escaped}\\b`, "i"), "_____");
    if (masked === sent) continue;

    const distractors = pickDistractors(candidateWord, termPool, 3);
    const rawOpts = [candidateWord, ...distractors];
    const shuffled = deterministicShuffle(rawOpts, i * 3 + 7);

    questions.push({
      id: `q-cloze-${questions.length + 1}`,
      concept: candidateWord,
      prompt:
        difficulty === "easy"
          ? `Fill in the missing term: "${masked}"`
          : difficulty === "medium"
            ? `Complete this statement from your notes: "${masked}"`
            : `Which concept completes the reasoning here? "${masked}"`,
      options: shuffled.items,
      correctIndex: shuffled.moveIndex(0),
      explanation: sent,
    });
  }

  // 3. Top up cleanly up to requested questionCount using subject concepts & multi-angle prompts
  let round = 0;
  while (questions.length < clampedCount) {
    const fact = subjFacts[round % subjFacts.length] ?? subjFacts[0];
    const keywordFallback = keywords[round % Math.max(1, keywords.length)];
    const concept = keywordFallback && round < keywords.length ? keywordFallback : fact.term;

    const matchingSentence =
      sentences.find((s) => s.toLowerCase().includes(concept.toLowerCase())) ?? fact.fact;

    const askMeaning = round % 2 === 0;
    if (askMeaning) {
      const otherFacts = subjFacts
        .filter((f) => f.term.toLowerCase() !== concept.toLowerCase())
        .map((f) => f.fact);
      const distractors = [
        otherFacts[0] ?? "It measures only static surface properties without change.",
        otherFacts[1] ?? "It applies exclusively when no energy or rate change occurs.",
        otherFacts[2] ?? "It reverses the primary relationship described in this topic.",
      ];
      const rawOpts = [matchingSentence, ...distractors];
      const shuffled = deterministicShuffle(rawOpts, round + questions.length);
      questions.push({
        id: `q-subj-${questions.length + 1}`,
        concept,
        prompt:
          difficulty === "hard"
            ? `Which statement best explains the role of ${concept} in ${subject}?`
            : `What is accurate about ${concept} (${subject})?`,
        options: shuffled.items,
        correctIndex: shuffled.moveIndex(0),
        explanation: matchingSentence,
      });
    } else {
      const distractors = pickDistractors(concept, termPool, 3);
      const rawOpts = [concept, ...distractors];
      const shuffled = deterministicShuffle(rawOpts, round * 5 + 11);
      questions.push({
        id: `q-term-${questions.length + 1}`,
        concept,
        prompt: `Identify the ${subject} concept described here: "${matchingSentence}"`,
        options: shuffled.items,
        correctIndex: shuffled.moveIndex(0),
        explanation: matchingSentence,
      });
    }
    round += 1;
  }

  return {
    questions: questions.slice(0, clampedCount),
    mindMap,
    sourceLabel,
  };
}

/** Optional BYOK Gemini generator when a student enters their own API key in browser memory/localStorage */
export async function generateQuizWithGemini({
  apiKey,
  rawText,
  subject,
  questionCount,
  difficulty,
  imageBase64,
  imageMimeType,
  sourceLabel,
}: {
  apiKey: string;
  rawText: string;
  subject: string;
  questionCount: number;
  difficulty: QuizDifficulty;
  imageBase64?: string;
  imageMimeType?: string;
  sourceLabel: string;
}): Promise<GeneratedStudyPack> {
  const prompt = `You are a study tutor. Generate ${questionCount} ${difficulty}-difficulty multiple-choice questions and a concise mind map for the subject "${subject}" from the supplied study material.
Return strictly valid JSON matching:
{
  "questions": [
    { "prompt": "...", "options": ["A","B","C","D"], "correctIndex": 0, "explanation": "...", "concept": "..." }
  ],
  "mindMap": {
    "centralTopic": "${subject}",
    "branches": [
      { "title": "Main Concept", "details": ["Key point 1", "Key point 2"] }
    ]
  }
}
Study notes/context:
${rawText.slice(0, 12000)}`;

  const parts: Array<Record<string, unknown>> = [{ text: prompt }];
  if (imageBase64 && imageMimeType) {
    parts.push({
      inlineData: {
        mimeType: imageMimeType,
        data: imageBase64,
      },
    });
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    }
  );
  if (!res.ok) {
    throw new Error(`Gemini API returned ${res.status}`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const jsonText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!jsonText) {
    throw new Error("Empty Gemini response");
  }
  const parsed = JSON.parse(jsonText) as {
    questions?: Array<{
      prompt: string;
      options: string[];
      correctIndex: number;
      explanation: string;
      concept: string;
    }>;
    mindMap?: {
      centralTopic?: string;
      branches?: Array<{ title: string; details: string[] }>;
    };
  };

  if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    throw new Error("No questions returned by Gemini");
  }

  return {
    sourceLabel,
    questions: parsed.questions.slice(0, questionCount).map((q, idx) => ({
      id: `q-ai-${idx + 1}`,
      prompt: String(q.prompt || ""),
      options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : ["Option A", "Option B", "Option C", "Option D"],
      correctIndex: Math.max(0, Math.min(3, Number(q.correctIndex) || 0)),
      explanation: String(q.explanation || ""),
      concept: String(q.concept || subject),
    })),
    mindMap: {
      centralTopic: parsed.mindMap?.centralTopic || subject,
      branches: (parsed.mindMap?.branches ?? []).slice(0, 6).map((b, idx) => ({
        id: `ai-b-${idx}`,
        title: String(b.title || "Concept"),
        details: Array.isArray(b.details) ? b.details.map(String).slice(0, 3) : [],
      })),
    },
  };
}
