const PLACEHOLDER_RE = /will be updated here soon|click here|coming soon/i;

const apiBase = () =>
  (process.env.OPENAI_API_BASE || process.env.OPENAI_BASE_URL || "").replace(/\/$/, "");

const apiKey = () => (process.env.OPENAI_API_KEY || "").trim();

export const rewriteConfigured = () => Boolean(apiBase() && apiKey());

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const requestJson = async (path, body) => {
  const response = await fetch(`${apiBase()}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!response.ok) {
    const detail = data?.error?.message || data?.message || text.slice(0, 240);
    throw new Error(`Rewrite API ${response.status}: ${detail}`);
  }
  return data;
};

let cachedModel = "";

export const resolveRewriteModel = async () => {
  if (cachedModel) return cachedModel;
  if (process.env.OPENAI_MODEL) {
    cachedModel = process.env.OPENAI_MODEL;
    return cachedModel;
  }
  const payload = await requestJson("/models");
  const models = Array.isArray(payload?.data) ? payload.data : [];
  const ids = models.map((item) => item.id || item.name).filter(Boolean);
  cachedModel =
    ids.find((id) => /gpt-oss/i.test(id)) ||
    ids.find((id) => /oss/i.test(id)) ||
    ids[0] ||
    "";
  if (!cachedModel) {
    throw new Error("Rewrite API returned no model. Set OPENAI_MODEL.");
  }
  return cachedModel;
};

const messageText = (payload) => {
  const message = payload?.choices?.[0]?.message || {};
  const content = message.content;
  if (typeof content === "string" && content.trim()) return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : part?.text || ""))
      .join("")
      .trim();
  }
  return String(message.reasoning_content || message.reasoning || "").trim();
};

const extractJson = (text) => {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error("Rewrite model did not return JSON.");
  }
  return JSON.parse(cleaned.slice(start, end + 1));
};

const numberTokens = (text) =>
  [...String(text || "").matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((match) => match[0].replace(/,/g, ""));

const urlTokens = (text) => [...String(text || "").matchAll(/https?:\/\/[^\s)>\]]+/gi)].map((match) => match[0]);

const missingFacts = (original, rewritten) => {
  const rewrittenNumbers = new Set(numberTokens(rewritten));
  const missingNumbers = [...new Set(numberTokens(original))].filter((token) => !rewrittenNumbers.has(token));
  const rewrittenUrls = String(rewritten || "");
  const missingUrls = [...new Set(urlTokens(original))].filter((url) => !rewrittenUrls.includes(url));
  return { missingNumbers, missingUrls };
};

const combinedCopy = (exam) =>
  [
    exam.detailedDescription_md || "",
    exam.eligibilityDescription_md || "",
    ...(exam.faqs || []).flatMap((faq) => [faq.question || "", faq.answer || ""]),
  ].join("\n");

const buildPrompt = (exam) => {
  const locked = {
    examName: exam.examName,
    educationRequired: exam.educationRequired || "Any",
    dates: exam.dates || {},
    officialLinks: exam.officialLinks || {},
  };

  return [
    "You rewrite Indian government exam pages for an information website.",
    "Rephrase the wording only. Do not add, remove, or change any fact.",
    "Keep every date, year, vacancy count, fee, age limit, qualification, post name, advertisement number, and official URL exactly as given.",
    "If a detail is unpublished or the source says it will be updated later, say that the official notice has not published it yet. Do not invent a value.",
    "Do not mention Sarkari Result, FreeJobAlert, or any other job portal.",
    "Use plain Indian English. Keep Markdown headings and bullet lists.",
    "Return only JSON with keys detailedDescription_md, eligibilityDescription_md, and faqs.",
    "faqs must be an array of {question, answer} with the same number of items as the input.",
    `Locked exam fields, do not change these values: ${JSON.stringify(locked)}`,
    `Current description:\n${exam.detailedDescription_md || ""}`,
    `Current eligibility:\n${exam.eligibilityDescription_md || ""}`,
    `Current FAQs: ${JSON.stringify(exam.faqs || [])}`,
  ].join("\n\n");
};

const applyRewrite = (exam, parsed) => {
  const faqs = Array.isArray(parsed.faqs) ? parsed.faqs : [];
  if (faqs.length !== (exam.faqs || []).length) {
    throw new Error("Rewrite changed the number of FAQs.");
  }
  const next = {
    detailedDescription_md: String(parsed.detailedDescription_md || "").trim(),
    eligibilityDescription_md: String(parsed.eligibilityDescription_md || "").trim(),
    faqs: faqs.map((faq, index) => ({
      question: String(faq.question || exam.faqs[index].question || "").trim(),
      answer: String(faq.answer || "").trim(),
    })),
  };
  if (next.detailedDescription_md.length < 80 || next.eligibilityDescription_md.length < 40) {
    throw new Error("Rewrite returned text that is too short.");
  }
  if (PLACEHOLDER_RE.test(combinedCopy(next))) {
    throw new Error("Rewrite still contains placeholder text.");
  }
  const original = combinedCopy(exam);
  const rewritten = combinedCopy(next);
  const missing = missingFacts(original, rewritten);
  if (missing.missingNumbers.length || missing.missingUrls.length) {
    throw new Error(
      `Rewrite dropped facts: ${[...missing.missingNumbers, ...missing.missingUrls].slice(0, 8).join(", ")}`
    );
  }
  return next;
};

const completeRewrite = async (exam) => {
  const model = await resolveRewriteModel();
  const payload = await requestJson("/chat/completions", {
    model,
    temperature: 0.3,
    max_tokens: 2500,
    messages: [
      {
        role: "system",
        content: "You rephrase exam information and return JSON only. You never change dates, eligibility, fees, or vacancy numbers.",
      },
      { role: "user", content: buildPrompt(exam) },
    ],
  });
  return applyRewrite(exam, extractJson(messageText(payload)));
};

export const rewriteExamCopy = async (exam, { attempts = 3 } = {}) => {
  if (!rewriteConfigured()) {
    throw new Error("OPENAI_API_KEY and OPENAI_API_BASE are required to rephrase exam content.");
  }
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await completeRewrite(exam);
    } catch (error) {
      lastError = error;
      console.warn(`Rewrite attempt ${attempt} failed for "${exam.shortTitle || exam.examName}": ${error.message}`);
      if (attempt < attempts) await sleep(800 * attempt);
    }
  }
  throw lastError;
};
