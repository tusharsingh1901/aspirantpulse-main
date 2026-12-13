import dotenv from "dotenv";
import { generateGeminiText } from "./geminiClient.js";

dotenv.config();

export const generateExamResponse = async (exam, question, language = "en") => {
    try {
        const langLabel =
            language === "hi" ? "Hindi" : language === "pa" ? "Punjabi" : "English";

        const prompt = `You are AspirantPulse Assistant, a friendly government-exam helper in a chat bubble.

EXAM DATA (use only this; do not invent facts):
- Name: ${exam.examName}
- Short Title: ${exam.shortTitle}
- Board: ${exam.board}
- Level: ${exam.level}
- State: ${exam.state || "All India / Central"}
- Status: ${exam.status}
- Categories: ${exam.categories?.join(", ") || "Not specified"}
- Education required: ${exam.educationRequired || "Not specified"}
- Notification date: ${exam.dates?.notificationDate ? new Date(exam.dates.notificationDate).toLocaleDateString() : "Not specified"}
- Apply window: ${exam.dates?.applyStart ? new Date(exam.dates.applyStart).toLocaleDateString() : "Not specified"} to ${exam.dates?.applyEnd ? new Date(exam.dates.applyEnd).toLocaleDateString() : "Not specified"}
- Exam date: ${exam.dates?.examDate ? new Date(exam.dates.examDate).toLocaleDateString() : "Not specified"}
- Admit card date: ${exam.dates?.admitCardDate ? new Date(exam.dates.admitCardDate).toLocaleDateString() : "Not specified"}
- Result date: ${exam.dates?.resultDate ? new Date(exam.dates.resultDate).toLocaleDateString() : "Not specified"}
- Official links: notification=${exam.officialLinks?.notification || "n/a"}, apply=${exam.officialLinks?.apply || "n/a"}, admit card=${exam.officialLinks?.admitCard || "n/a"}, result=${exam.officialLinks?.result || "n/a"}
- Description: ${exam.detailedDescription_md || "Not available"}
- Eligibility: ${exam.eligibilityDescription_md || "Not available"}
- Documents: ${JSON.stringify(exam.documents_required || [])}
- FAQs: ${JSON.stringify(exam.faqs || [])}

USER MESSAGE:
${question}

RESPONSE STYLE (important):
1. Reply in ${langLabel}.
2. Sound like a helpful chat assistant — warm, clear, concise.
3. For greetings: reply briefly and invite a specific question. Do NOT dump the full exam overview.
4. For specific questions: answer that topic first in 2–5 short sentences / bullets.
5. Do NOT invent dates, cut-offs, vacancies, or admit-card/result status.
6. Always tell the user to verify on the official commission website.
7. Formatting: short paragraphs, **bold** key dates, bullet lists for 3+ items.
8. If info is missing, say so clearly.
9. End with one short follow-up question when helpful.`;

        return await generateGeminiText(prompt);
    } catch (error) {
        console.error("Error generating chatbot response:", error);
        return "I apologize, but I'm having trouble processing your question. Please try again or check the official exam website.";
    }
};

export const generateSchemeResponse = generateExamResponse;
