import React from 'react';

const URL_REGEX = /(https?:\/\/[^\s<]+[^\s<.,;:!?"'\])}])/g;

export const linkifyText = (text) => {
  if (!text) return null;
  const parts = String(text).split(URL_REGEX);
  return parts.map((part, index) => {
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline break-all"
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

const cleanPointer = (part) =>
  String(part || '')
    .replace(/^Step\s+\d+\s*:\s*/i, '')
    .replace(/^\d+\.\s+/, '')
    .replace(/^[•●\-–]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();

const looksLikeAbbreviation = (sentence) => {
  // Avoid splitting on common abbreviations / short tokens before a period
  return /(?:\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|vs|etc|approx|No|Nos|Dept|Govt|Inc|Ltd|Pvt|Co|Rs|Nr|Vol|Fig|Ref)\.|\b[A-Z]\.)$/.test(
    sentence.trim()
  );
};

/**
 * Split dense prose into readable bullet points.
 * Handles Note NN:, Step N:, numbered items, newlines, and sentence boundaries.
 */
export const splitIntoPointers = (text) => {
  const trimmed = String(text || '').trim();
  if (!trimmed) return null;

  // Prefer explicit Note / Step sections when present
  const noteOrStepParts = trimmed
    .split(/(?=(?:Note|Step)\s*\d+\s*:)/i)
    .map((part) => cleanPointer(part))
    .filter(Boolean);

  if (noteOrStepParts.length >= 2) {
    // Split lead prose and any multi-sentence Note/Step blocks
    const points = noteOrStepParts.flatMap((part) => {
      const sentences = splitSentences(part);
      return sentences.length >= 2 ? sentences : [part];
    }).filter(Boolean);
    return points.length >= 2 ? points : null;
  }

  const numberedParts = trimmed
    .split(/(?=(?:^|\.\s+)\d+\.\s+)/)
    .map((part) => cleanPointer(part))
    .filter(Boolean);

  if (numberedParts.length >= 2) {
    return numberedParts;
  }

  if (trimmed.includes('\n')) {
    const lines = trimmed
      .split('\n')
      .map((line) => cleanPointer(line))
      .filter(Boolean);
    if (lines.length >= 2) {
      const expanded = lines.flatMap((line) => {
        const sentences = splitSentences(line);
        return sentences.length >= 2 ? sentences : [line];
      });
      return expanded.length >= 2 ? expanded : null;
    }
  }

  const sentences = splitSentences(trimmed);
  return sentences.length >= 2 ? sentences : null;
};

export const splitSentences = (text) => {
  const trimmed = String(text || '').trim();
  if (!trimmed) return [];

  const parts = [];
  let buffer = '';

  const tokens = trimmed.split(/(\.\s+|\?\s+|!\s+)/);
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token) continue;

    if (/^[.?!]\s+$/.test(token)) {
      buffer += token.trim(); // keep punctuation, drop trailing space
      const candidate = cleanPointer(buffer);
      if (candidate && !looksLikeAbbreviation(candidate)) {
        parts.push(candidate);
        buffer = '';
      } else {
        buffer += ' ';
      }
      continue;
    }

    buffer += token;
  }

  const tail = cleanPointer(buffer);
  if (tail) parts.push(tail);

  // Drop tiny fragments that are not useful as bullets
  return parts.filter((part) => part.length >= 12);
};

export const splitIntoSteps = (text) => {
  const trimmed = String(text || '').trim();
  if (!trimmed) return null;

  const stepParts = trimmed
    .split(/(?=Step\s+\d+\s*:)/i)
    .map((part) => part.trim())
    .filter(Boolean);

  if (stepParts.length >= 2) {
    return stepParts.map((part) => part.replace(/^Step\s+\d+\s*:\s*/i, '').trim());
  }

  const numberedParts = trimmed
    .split(/(?=(?:^|\.\s+)\d+\.\s+)/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (numberedParts.length >= 2) {
    return numberedParts.map((part) => part.replace(/^\d+\.\s+/, '').trim());
  }

  if (trimmed.includes('\n')) {
    const lines = trimmed.split('\n').map((line) => line.trim()).filter(Boolean);
    if (lines.length >= 2) {
      return lines.map((line) =>
        line
          .replace(/^Step\s+\d+\s*:\s*/i, '')
          .replace(/^\d+\.\s+/, '')
          .replace(/^[•●\-–]\s*/, '')
          .trim()
      );
    }
  }

  return null;
};

export const isPlainTextParagraph = (children) =>
  Array.isArray(children) &&
  children.length === 1 &&
  children[0]?.text &&
  !children[0]?.type;
