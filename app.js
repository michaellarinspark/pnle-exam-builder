const state = {
  sourceText: "",
  exam: null,
  currentQuestionIndex: 0,
  answers: {},
  submitted: false,
  timerSecondsRemaining: 0,
  timerHandle: null,
};

const fileInput = document.querySelector("#file-input");
const linkInput = document.querySelector("#link-input");
const briefInput = document.querySelector("#brief-input");
const sourcePreview = document.querySelector("#source-preview");
const sourceStatus = document.querySelector("#source-status");
const processSourcesButton = document.querySelector("#process-sources-button");
const clearSourcesButton = document.querySelector("#clear-sources-button");

const generationMode = document.querySelector("#generation-mode");
const aiSettings = document.querySelector("#ai-settings");
const modelInput = document.querySelector("#model-input");
const questionCountInput = document.querySelector("#question-count");
const timeLimitInput = document.querySelector("#time-limit");
const difficultyInput = document.querySelector("#difficulty");
const generateExamButton = document.querySelector("#generate-exam-button");
const loadSampleButton = document.querySelector("#load-sample-button");
const generatorStatus = document.querySelector("#generator-status");

const examPanel = document.querySelector("#exam-panel");
const examTitle = document.querySelector("#exam-title");
const examSubtitle = document.querySelector("#exam-subtitle");
const timerDisplay = document.querySelector("#timer-display");
const progressDisplay = document.querySelector("#progress-display");
const questionNavGrid = document.querySelector("#question-nav-grid");
const questionCard = document.querySelector("#question-card");
const previousButton = document.querySelector("#previous-button");
const nextButton = document.querySelector("#next-button");
const submitExamButton = document.querySelector("#submit-exam-button");

const resultsPanel = document.querySelector("#results-panel");
const scoreDisplay = document.querySelector("#score-display");
const correctDisplay = document.querySelector("#correct-display");
const totalDisplay = document.querySelector("#total-display");
const resultsList = document.querySelector("#results-list");

const sampleSource = `
Maternal and child nursing:
- Immediate newborn care includes maintaining airway, warmth, and identification.
- Oxytocin may cause uterine hyperstimulation and fetal distress.
- Magnesium sulfate toxicity may present with loss of deep tendon reflexes and respiratory depression.

Infection control:
- Airborne precautions are required for pulmonary tuberculosis.
- Hand hygiene is the single most effective way to prevent transmission.

Delegation:
- Stable clients with predictable outcomes may be assigned to UAPs for routine tasks.
- Assessment, teaching, and clinical judgment remain the responsibility of the registered nurse.
`.trim();

const sampleExam = {
  title: "PNLE-style Nursing Practice Set",
  subtitle: "Mixed fundamentals, maternal-child, pharmacology, infection control, and delegation",
  questions: [
    {
      stem: "A postpartum client receiving magnesium sulfate becomes difficult to arouse. Which assessment finding requires the nurse's immediate action?",
      choices: [
        "Urine output of 40 mL/hr",
        "Respiratory rate of 10 breaths/min",
        "Blood pressure of 140/88 mmHg",
        "Patellar reflex of 2+"
      ],
      answerIndex: 1,
      rationale: "Respiratory depression is a priority sign of magnesium sulfate toxicity and requires immediate intervention.",
      category: "Maternal and Child Nursing"
    },
    {
      stem: "Which intervention is most appropriate when caring for a client with suspected pulmonary tuberculosis?",
      choices: [
        "Place the client in a room with positive pressure ventilation",
        "Wear sterile gloves before entering the room",
        "Initiate airborne precautions",
        "Restrict all oral fluid intake"
      ],
      answerIndex: 2,
      rationale: "Pulmonary tuberculosis requires airborne precautions to reduce transmission of droplet nuclei.",
      category: "Infection Control"
    },
    {
      stem: "The charge nurse is delegating care for a stable post-operative client. Which task is appropriate to assign to unlicensed assistive personnel?",
      choices: [
        "Teaching the client how to use an incentive spirometer",
        "Assessing the surgical incision for signs of infection",
        "Reinforcing discharge instructions about medications",
        "Obtaining and recording routine vital signs"
      ],
      answerIndex: 3,
      rationale: "Routine, non-assessment tasks for stable clients may be delegated to trained assistive personnel.",
      category: "Delegation"
    },
    {
      stem: "A laboring client on oxytocin has uterine contractions every 90 seconds lasting 100 seconds. What is the nurse's priority action?",
      choices: [
        "Increase the IV fluid rate",
        "Stop the oxytocin infusion",
        "Reposition the client to supine",
        "Prepare the client for discharge"
      ],
      answerIndex: 1,
      rationale: "Frequent prolonged contractions suggest uterine hyperstimulation, so the nurse should stop oxytocin first.",
      category: "Maternal and Child Nursing"
    },
    {
      stem: "Which nursing action best reflects the principle of infection prevention in everyday clinical care?",
      choices: [
        "Using hand hygiene before and after client contact",
        "Changing sterile gloves every 8 hours",
        "Administering antibiotics before cultures are taken",
        "Avoiding all shared equipment on the unit"
      ],
      answerIndex: 0,
      rationale: "Consistent hand hygiene remains the most effective basic measure for preventing healthcare-associated transmission.",
      category: "Fundamentals"
    }
  ]
};

generationMode.addEventListener("change", () => {
  aiSettings.classList.toggle("hidden", generationMode.value !== "ai");
});

processSourcesButton.addEventListener("click", async () => {
  await compileSources();
});

clearSourcesButton.addEventListener("click", () => {
  fileInput.value = "";
  linkInput.value = "";
  briefInput.value = "";
  sourcePreview.value = "";
  state.sourceText = "";
  sourceStatus.textContent = "Sources cleared.";
});

generateExamButton.addEventListener("click", async () => {
  if (!state.sourceText.trim()) {
    await compileSources();
  }

  if (!state.sourceText.trim()) {
    generatorStatus.textContent = "Add or process source material first.";
    return;
  }

  const requestedCount = Number(questionCountInput.value) || 25;
  const timeLimitMinutes = Number(timeLimitInput.value) || 60;
  const difficulty = difficultyInput.value;

  generatorStatus.textContent = "Generating exam...";
  generateExamButton.disabled = true;

  try {
    const exam =
      generationMode.value === "ai"
        ? await generateAiExam({
            sourceText: state.sourceText,
            requestedCount,
            timeLimitMinutes,
            difficulty,
          })
        : generateLocalExam(state.sourceText, requestedCount, difficulty);

    state.exam = {
      ...exam,
      timeLimitMinutes,
    };
    state.answers = {};
    state.submitted = false;
    state.currentQuestionIndex = 0;
    startTimer(timeLimitMinutes * 60);
    renderExam();
    generatorStatus.textContent = `Generated ${state.exam.questions.length} questions.`;
  } catch (error) {
    console.error(error);
    generatorStatus.textContent = `Generation failed: ${error.message}`;
  } finally {
    generateExamButton.disabled = false;
  }
});

loadSampleButton.addEventListener("click", () => {
  state.sourceText = sampleSource;
  sourcePreview.value = sampleSource;
  const timeLimitMinutes = Number(timeLimitInput.value) || 60;
  state.exam = {
    ...sampleExam,
    timeLimitMinutes,
  };
  state.answers = {};
  state.submitted = false;
  state.currentQuestionIndex = 0;
  startTimer(timeLimitMinutes * 60);
  renderExam();
  generatorStatus.textContent = "Loaded sample PNLE-style exam.";
});

previousButton.addEventListener("click", () => {
  state.currentQuestionIndex = Math.max(0, state.currentQuestionIndex - 1);
  renderExam();
});

nextButton.addEventListener("click", () => {
  state.currentQuestionIndex = Math.min(state.exam.questions.length - 1, state.currentQuestionIndex + 1);
  renderExam();
});

submitExamButton.addEventListener("click", submitExam);

async function compileSources() {
  const files = Array.from(fileInput.files || []);
  const links = linkInput.value
    .split("\n")
    .map((value) => value.trim())
    .filter(Boolean);
  const brief = briefInput.value.trim();

  sourceStatus.textContent = "Processing sources...";
  processSourcesButton.disabled = true;

  try {
    const fileTexts = await Promise.all(files.map(readFileToText));
    const linkTexts = await Promise.all(links.map(fetchLinkText));
    const compiled = [
      brief ? `Exam brief:\n${brief}` : "",
      ...fileTexts,
      ...linkTexts,
    ]
      .filter(Boolean)
      .join("\n\n---\n\n");

    state.sourceText = compiled;
    sourcePreview.value = compiled;
    sourceStatus.textContent = compiled
      ? `Processed ${files.length} file(s) and ${links.length} link(s).`
      : "No readable source content was found.";
  } catch (error) {
    console.error(error);
    sourceStatus.textContent = `Source processing failed: ${error.message}`;
  } finally {
    processSourcesButton.disabled = false;
  }
}

async function readFileToText(file) {
  const extension = file.name.split(".").pop()?.toLowerCase();

  if (extension === "txt") {
    return `${file.name}\n${await file.text()}`;
  }

  if (extension === "pdf") {
    return `${file.name}\n${await readPdfFile(file)}`;
  }

  if (extension === "docx") {
    return `${file.name}\n${await readDocxFile(file)}`;
  }

  if (extension === "doc") {
    return `${file.name}\nLegacy .doc support is limited in-browser. Please convert this file to .docx or PDF for best results.`;
  }

  return `${file.name}\nUnsupported format.`;
}

async function readPdfFile(file) {
  const arrayBuffer = await file.arrayBuffer();
  const pdfjsLib = globalThis.pdfjsLib;
  if (!pdfjsLib) {
    throw new Error("PDF parser did not load.");
  }

  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pages = [];

  for (let index = 1; index <= pdf.numPages; index += 1) {
    const page = await pdf.getPage(index);
    const content = await page.getTextContent();
    const pageText = content.items.map((item) => item.str).join(" ");
    pages.push(pageText.trim());
  }

  return pages.join("\n");
}

async function readDocxFile(file) {
  if (!globalThis.mammoth) {
    throw new Error("DOCX parser did not load.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const result = await globalThis.mammoth.extractRawText({ arrayBuffer });
  return result.value.trim();
}

async function fetchLinkText(url) {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`${response.status} ${response.statusText}`);
    }

    const html = await response.text();
    const parser = new DOMParser();
    const documentNode = parser.parseFromString(html, "text/html");
    const text = documentNode.body?.innerText?.replace(/\s+\n/g, "\n").trim();
    return `Source URL: ${url}\n${text?.slice(0, 12000) || "No readable text extracted."}`;
  } catch (error) {
    return `Source URL: ${url}\nThe page could not be fetched in-browser (${error.message}). If needed, copy and paste the relevant content into the exam brief.`;
  }
}

async function generateAiExam({ sourceText, requestedCount, difficulty }) {
  const model = modelInput.value.trim();

  if (!model) {
    throw new Error("Enter a model name for AI-assisted generation.");
  }

  const response = await fetch("/api/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      sourceText,
      requestedCount,
      difficulty,
    }),
  });

  if (!response.ok) {
    const details = await response.json().catch(async () => ({ error: await response.text() }));
    throw new Error(details.error || `API returned ${response.status}`);
  }

  const exam = await response.json();
  validateExamShape(exam);
  return exam;
}

function generateLocalExam(sourceText, requestedCount, difficulty) {
  const sentences = sourceText
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 60);

  if (!sentences.length) {
    throw new Error("Not enough source material to create a local draft exam.");
  }

  const bank = [];
  const candidateTerms = collectCandidateTerms(sourceText);

  for (const sentence of sentences) {
    if (bank.length >= requestedCount) {
      break;
    }

    const answer = findKeyword(sentence, candidateTerms);
    if (!answer) {
      continue;
    }

    const stem = sentence.replace(answer, "_____");
    if (stem === sentence) {
      continue;
    }

    const distractors = buildDistractors(answer, candidateTerms);
    if (distractors.length < 3) {
      continue;
    }

    const choices = shuffle([answer, ...distractors]).slice(0, 4);
    const answerIndex = choices.indexOf(answer);

    bank.push({
      stem: rewriteAsQuestion(stem, difficulty),
      choices,
      answerIndex,
      rationale: `This item was drafted from the uploaded source. The missing concept is "${answer}", which best completes the underlying nursing statement.`,
      category: inferCategory(sentence),
    });
  }

  if (!bank.length) {
    throw new Error("The local generator could not derive question stems from the provided material.");
  }

  return {
    title: "PNLE-style Draft Exam",
    subtitle: "Generated locally from uploaded materials",
    questions: bank.slice(0, requestedCount),
  };
}

function collectCandidateTerms(sourceText) {
  const matches = sourceText.match(/\b[A-Za-z][A-Za-z-]{4,}\b/g) || [];
  return [...new Set(matches.map((term) => term.trim()))];
}

function findKeyword(sentence, candidateTerms) {
  return candidateTerms
    .filter((term) => sentence.includes(term))
    .sort((left, right) => right.length - left.length)
    .find((term) => !["which", "their", "would", "should"].includes(term.toLowerCase()));
}

function buildDistractors(answer, candidateTerms) {
  const answerLength = answer.length;
  const distractors = candidateTerms.filter((term) => {
    const diff = Math.abs(term.length - answerLength);
    return term !== answer && diff <= 6;
  });
  return shuffle([...new Set(distractors)]).slice(0, 3);
}

function rewriteAsQuestion(stem, difficulty) {
  if (difficulty === "hard") {
    return `Which finding or action is most clinically appropriate? ${stem}`;
  }
  if (difficulty === "moderate") {
    return `Which response is best? ${stem}`;
  }
  if (difficulty === "easy") {
    return `Select the best answer. ${stem}`;
  }
  return `Which nursing answer is best? ${stem}`;
}

function inferCategory(sentence) {
  const value = sentence.toLowerCase();
  if (value.includes("maternal") || value.includes("labor") || value.includes("postpartum") || value.includes("newborn")) {
    return "Maternal and Child Nursing";
  }
  if (value.includes("infection") || value.includes("tuberculosis") || value.includes("precaution")) {
    return "Infection Control";
  }
  if (value.includes("delegate") || value.includes("uap") || value.includes("assistive")) {
    return "Delegation";
  }
  if (value.includes("drug") || value.includes("medication") || value.includes("toxicity")) {
    return "Pharmacology";
  }
  return "General Nursing";
}

function validateExamShape(exam) {
  if (!exam || !Array.isArray(exam.questions) || !exam.questions.length) {
    throw new Error("Generated exam is missing questions.");
  }

  for (const question of exam.questions) {
    if (!question.stem || !Array.isArray(question.choices) || question.choices.length !== 4) {
      throw new Error("Each question must include a stem and exactly 4 choices.");
    }
  }
}

function renderExam() {
  if (!state.exam) {
    return;
  }

  examPanel.classList.remove("hidden");
  resultsPanel.classList.add("hidden");
  examTitle.textContent = state.exam.title;
  examSubtitle.textContent = state.exam.subtitle;
  progressDisplay.textContent = `${Object.keys(state.answers).length} / ${state.exam.questions.length}`;

  renderQuestionNav();
  renderQuestion();
}

function renderQuestionNav() {
  questionNavGrid.innerHTML = "";
  state.exam.questions.forEach((_, index) => {
    const button = document.createElement("button");
    button.className = "nav-chip";
    button.textContent = String(index + 1);

    if (index === state.currentQuestionIndex) {
      button.classList.add("current");
    }
    if (state.answers[index] !== undefined) {
      button.classList.add("answered");
    }

    button.addEventListener("click", () => {
      state.currentQuestionIndex = index;
      renderExam();
    });
    questionNavGrid.appendChild(button);
  });
}

function renderQuestion() {
  const question = state.exam.questions[state.currentQuestionIndex];
  const selectedAnswer = state.answers[state.currentQuestionIndex];
  const reviewed = state.submitted;

  questionCard.innerHTML = "";

  const number = document.createElement("p");
  number.className = "question-number";
  number.textContent = `Question ${state.currentQuestionIndex + 1} of ${state.exam.questions.length} • ${question.category || "Nursing"}`;

  const stem = document.createElement("p");
  stem.className = "question-stem";
  stem.textContent = question.stem;

  const choices = document.createElement("div");
  choices.className = "choices";

  question.choices.forEach((choiceText, index) => {
    const choice = document.createElement("button");
    choice.className = "choice";
    choice.type = "button";

    if (selectedAnswer === index) {
      choice.classList.add("selected");
    }
    if (reviewed && index === question.answerIndex) {
      choice.classList.add("correct");
    }
    if (reviewed && selectedAnswer === index && index !== question.answerIndex) {
      choice.classList.add("incorrect");
    }

    choice.innerHTML = `
      <span class="choice-badge">${String.fromCharCode(65 + index)}</span>
      <span>${choiceText}</span>
    `;

    choice.addEventListener("click", () => {
      if (state.submitted) {
        return;
      }
      state.answers[state.currentQuestionIndex] = index;
      renderExam();
    });

    choices.appendChild(choice);
  });

  questionCard.append(number, stem, choices);

  if (reviewed) {
    const rationale = document.createElement("p");
    rationale.className = "result-rationale";
    rationale.textContent = `Rationale: ${question.rationale}`;
    questionCard.appendChild(rationale);
  }

  previousButton.disabled = state.currentQuestionIndex === 0;
  nextButton.disabled = state.currentQuestionIndex === state.exam.questions.length - 1;
}

function startTimer(totalSeconds) {
  if (state.timerHandle) {
    clearInterval(state.timerHandle);
  }

  state.timerSecondsRemaining = totalSeconds;
  updateTimer();

  state.timerHandle = setInterval(() => {
    state.timerSecondsRemaining -= 1;
    updateTimer();

    if (state.timerSecondsRemaining <= 0) {
      submitExam();
    }
  }, 1000);
}

function updateTimer() {
  const minutes = Math.max(0, Math.floor(state.timerSecondsRemaining / 60));
  const seconds = Math.max(0, state.timerSecondsRemaining % 60);
  timerDisplay.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function submitExam() {
  if (!state.exam || state.submitted) {
    return;
  }

  state.submitted = true;
  if (state.timerHandle) {
    clearInterval(state.timerHandle);
    state.timerHandle = null;
  }

  renderExam();
  renderResults();
}

function renderResults() {
  resultsPanel.classList.remove("hidden");
  resultsList.innerHTML = "";

  const total = state.exam.questions.length;
  const correct = state.exam.questions.reduce((count, question, index) => {
    return count + (state.answers[index] === question.answerIndex ? 1 : 0);
  }, 0);
  const score = Math.round((correct / total) * 100);

  scoreDisplay.textContent = `${score}%`;
  correctDisplay.textContent = String(correct);
  totalDisplay.textContent = String(total);

  state.exam.questions.forEach((question, index) => {
    const selectedAnswer = state.answers[index];
    const card = document.createElement("article");
    card.className = "result-card";

    const status = selectedAnswer === question.answerIndex ? "Correct" : "Needs review";
    const selectedLabel = selectedAnswer !== undefined ? `${String.fromCharCode(65 + selectedAnswer)}. ${question.choices[selectedAnswer]}` : "No answer selected";
    const correctLabel = `${String.fromCharCode(65 + question.answerIndex)}. ${question.choices[question.answerIndex]}`;

    card.innerHTML = `
      <p class="question-number">Question ${index + 1} • ${question.category || "Nursing"} • ${status}</p>
      <p class="question-stem">${question.stem}</p>
      <p><strong>Your answer:</strong> ${selectedLabel}</p>
      <p><strong>Correct answer:</strong> ${correctLabel}</p>
      <p class="result-rationale"><strong>Rationale:</strong> ${question.rationale}</p>
    `;

    resultsList.appendChild(card);
  });
}

function shuffle(values) {
  const array = [...values];
  for (let index = array.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [array[index], array[swapIndex]] = [array[swapIndex], array[index]];
  }
  return array;
}
