import { useState, useRef, useEffect } from 'react';
import { Send, X, Loader2 } from 'lucide-react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';

/** Person-style bot: round head, eyes, smile, and user-like shoulders. */
const BotPersonIcon = ({ className }) => (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden
    >
        <circle cx="12" cy="3.15" r="1.15" fill="currentColor" />
        <path d="M12 4.3v1.9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        <rect x="6.4" y="6.2" width="11.2" height="9.2" rx="5.6" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="9.7" cy="10.4" r="1.15" fill="currentColor" />
        <circle cx="14.3" cy="10.4" r="1.15" fill="currentColor" />
        <path
            d="M9.6 13.15c.7.85 1.7 1.3 2.4 1.3s1.7-.45 2.4-1.3"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
        />
        <path
            d="M5 20.6c.7-3.05 3.15-4.7 7-4.7s6.3 1.65 7 4.7"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
        />
    </svg>
);

const translations = {
    en: {
        title: "Exam Assistant",
        inputPlaceholder: "Ask about this exam...",
        welcome: "Hi! Ask me about this exam: dates, eligibility, admit card or result links. Always verify on the official site.",
        thinking: "Thinking...",
        error: "Sorry, I couldn't process your request. Please try again."
    },
    hi: {
        title: "परीक्षा सहायक",
        inputPlaceholder: "इस परीक्षा के बारे में पूछें...",
        welcome: "नमस्ते! इस परीक्षा की तिथियाँ, पात्रता, एडमिट कार्ड या परिणाम लिंक पूछें। आधिकारिक साइट पर सत्यापित करें।",
        thinking: "सोच रहा हूं...",
        error: "क्षमा करें, कृपया पुनः प्रयास करें।"
    },
};

const markdownComponents = {
    h1: ({ children }) => (
        <p className="font-medium text-ink text-base mt-2 mb-1 first:mt-0">{children}</p>
    ),
    h2: ({ children }) => (
        <p className="font-medium text-ink text-base mt-2.5 mb-1 first:mt-0">{children}</p>
    ),
    h3: ({ children }) => (
        <p className="font-medium text-ink text-sm mt-2 mb-1 first:mt-0">{children}</p>
    ),
    p: ({ children }) => (
        <p className="text-sm text-ink-2 leading-relaxed mb-2 last:mb-0">{children}</p>
    ),
    ul: ({ children }) => (
        <ul className="my-1.5 ml-1 space-y-1.5 list-disc list-outside pl-4 marker:text-muted text-sm text-ink-2">
            {children}
        </ul>
    ),
    ol: ({ children }) => (
        <ol className="my-1.5 ml-1 space-y-1.5 list-decimal list-outside pl-4 marker:text-muted text-sm text-ink-2">
            {children}
        </ol>
    ),
    li: ({ children }) => (
        <li className="leading-relaxed pl-0.5">{children}</li>
    ),
    strong: ({ children }) => (
        <strong className="font-medium text-ink">{children}</strong>
    ),
    a: ({ href, children }) => (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="link"
        >
            {children}
        </a>
    ),
};

const BotAvatar = ({ size = 'md', onColor = false }) => {
    const sizes = {
        sm: { wrap: 'w-7 h-7', icon: 'w-4 h-4' },
        md: { wrap: 'w-8 h-8', icon: 'w-4 h-4' },
        lg: { wrap: 'w-12 h-12 md:w-[3.25rem] md:h-[3.25rem]', icon: 'w-6 h-6 md:w-7 md:h-7' },
    };
    const s = sizes[size];

    return (
        <span
            className={`${s.wrap} rounded-full flex items-center justify-center shrink-0 ${
                onColor ? 'bg-paper-3 text-ink' : 'bg-paper-3 text-ink'
            }`}
            aria-hidden
        >
            <BotPersonIcon className={s.icon} />
        </span>
    );
};

const BotMessage = ({ text }) => (
    <div className="chat-md">
        <ReactMarkdown components={markdownComponents}>{text}</ReactMarkdown>
    </div>
);

const ChatBot = ({ examId, schemeId }) => {
    const targetId = examId || schemeId;
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [language, setLanguage] = useState('en');
    const messagesEndRef = useRef(null);

    const t = translations[language] || translations.en;

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isLoading]);

    useEffect(() => {
        setMessages([{ text: t.welcome, type: 'bot' }]);
    }, [language, t.welcome]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userMessage = input.trim();
        setInput('');
        setMessages(prev => [...prev, { text: userMessage, type: 'user' }]);
        setIsLoading(true);

        try {
            const response = await axios.post(
                `${(process.env.REACT_APP_BACKEND_URL || "http://localhost:5000").replace(/\/$/, "")}/api/v1/chatbot/exam-response`,
                { examId: targetId, question: userMessage, language }
            );
            setMessages(prev => [...prev, { text: response.data.response, type: 'bot' }]);
        } catch (error) {
            setMessages(prev => [...prev, { text: t.error, type: 'bot' }]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed bottom-4 md:bottom-6 right-3 md:right-6 z-[var(--z-sticky)] pointer-events-none">
            {!isOpen ? (
                <button
                    onClick={() => setIsOpen(true)}
                    type="button"
                    className="pointer-events-auto btn btn--ink shadow-float"
                    aria-label="Open AI assistant"
                >
                    <BotPersonIcon className="w-5 h-5" />
                    <span>{t.title}</span>
                </button>
            ) : (
                <div className="pointer-events-auto bg-cotton border border-rule rounded-card shadow-float w-[calc(100vw-1.5rem)] sm:w-[380px] h-[min(560px,calc(100dvh-6rem))] flex flex-col overflow-hidden" role="dialog" aria-label={t.title}>
                    <div className="bg-paper-2 text-ink px-4 py-3 flex justify-between items-center shrink-0 border-b border-rule">
                        <div className="flex items-center gap-2">
                            <BotAvatar size="md" onColor />
                            <div>
                                <h3 className="font-medium text-sm">{t.title}</h3>
                                <p className="text-xs text-muted">Powered by AI</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-1">
                            <select
                                value={language}
                                onChange={(e) => setLanguage(e.target.value)}
                                aria-label="Answer language"
                                className="bg-cotton text-ink text-sm h-8 px-2 rounded-input border border-rule-2"
                            >
                                <option value="en">EN</option>
                                <option value="hi">हि</option>
                            </select>
                            <button type="button" onClick={() => setIsOpen(false)} className="icon-btn" aria-label="Close assistant">
                                <X size={18} aria-hidden />
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-cotton" aria-live="polite">
                        {messages.map((message, index) => (
                            <div
                                key={index}
                                className={`flex items-end gap-2 ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                            >
                                {message.type === 'bot' && <BotAvatar size="sm" />}
                                <div className={`max-w-[88%] px-3.5 py-2.5 rounded-card text-sm ${
                                    message.type === 'user'
                                        ? 'bg-board text-board-type rounded-br-sm'
                                        : 'bg-paper border border-rule text-ink rounded-bl-sm'
                                }`}>
                                    {message.type === 'bot' ? (
                                        <BotMessage text={message.text} />
                                    ) : (
                                        message.text
                                    )}
                                </div>
                            </div>
                        ))}
                        {isLoading && (
                            <div className="flex items-center gap-2 text-muted text-sm pl-1" role="status">
                                <Loader2 className="animate-spin w-4 h-4" />
                                {t.thinking}
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    <form onSubmit={handleSubmit} className="p-3 border-t border-rule bg-paper-2 shrink-0">
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder={t.inputPlaceholder}
                                aria-label={t.inputPlaceholder}
                                className="field flex-1"
                            />
                            <button
                                type="submit"
                                disabled={!input.trim() || isLoading}
                                aria-label="Send"
                                className="btn btn--ink px-3"
                            >
                                <Send size={18} aria-hidden />
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};

export default ChatBot;
