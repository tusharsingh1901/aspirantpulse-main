import React from 'react';
import { splitIntoPointers } from '../../../../utils/formatRichText';

const DisplayMarkdown = ({ content, asList = false }) => {
    if (!content) return null;

    // Replace HTML entities
    const decodeHtmlEntities = (text) => {
        return text
            .replace(/&lt;br&gt;/g, '')
            .replace(/&gt;/g, '>') // Handle blockquotes
            .replace(/&amp;amp;/g, '&') // Handle encoded ampersands
            .replace(/&amp;/g, '&')
            .replace(/&quot;/g, '"')
            .replace(/&apos;/g, "'")
            .replace(/&#39;/g, "'")
            .replace(/<br>/g, '\n');
    };

    // Handle inline formatting
    const formatLine = (text) => {
        // Handle markdown-style bold
        const parts = text.split(/\*\*(.*?)\*\*/g);
        return parts.map((part, index) => {
            if (index % 2 === 1) {
                // This is between ** **
                return (
                    <strong key={index} className="font-medium text-ink">
                        {part}
                    </strong>
                );
            }
            return part;
        });
    };

    const hasExplicitListMarkers = (text) =>
        text.split('\n').some((line) => {
            const trimmed = line.trim();
            return (
                trimmed.startsWith('•') ||
                trimmed.startsWith('●') ||
                trimmed.startsWith('- ') ||
                /^\d+\.\s+/.test(trimmed)
            );
        });

    // Convert the content to paragraphs and handle formatting
    const formatContent = (text) => {
        const lines = text.split('\n');
        const result = [];
        let inList = false;
        let listItems = [];
        let inNumberedList = false;
        let numberedItems = [];

        lines.forEach((line, index) => {
            const trimmedLine = line.trim();
            if (!trimmedLine) return;

            // Handle blockquotes
            if (trimmedLine.startsWith('>')) {
                if (inList) {
                    result.push(
                        <ul key={`list-${index}`} className="list-disc ml-6 mb-4 space-y-2">
                            {listItems}
                        </ul>
                    );
                    inList = false;
                    listItems = [];
                }
                if (inNumberedList) {
                    result.push(
                        <ol key={`numbered-list-${index}`} className="list-decimal ml-6 mb-4 space-y-2">
                            {numberedItems}
                        </ol>
                    );
                    inNumberedList = false;
                    numberedItems = [];
                }
                result.push(
                    <blockquote key={index} className="border-l-2 border-rule-2 pl-4 py-1 my-4 text-ink-2">
                        {formatLine(trimmedLine.substring(1).trim())}
                    </blockquote>
                );
                return;
            }

            // Handle bullet points
            if (trimmedLine.startsWith('•') || trimmedLine.startsWith('●') || trimmedLine.startsWith('- ')) {
                if (inNumberedList) {
                    result.push(
                        <ol key={`numbered-list-${index}`} className="list-decimal ml-6 mb-4 space-y-2">
                            {numberedItems}
                        </ol>
                    );
                    inNumberedList = false;
                    numberedItems = [];
                }
                inList = true;
                const itemText = trimmedLine.startsWith('- ')
                    ? trimmedLine.substring(2).trim()
                    : trimmedLine.substring(1).trim();
                listItems.push(
                    <li key={`item-${index}`} className="mb-1 leading-relaxed">
                        {formatLine(itemText)}
                    </li>
                );
                return;
            }

            // Handle numbered lists (lines starting with number and period)
            const numberedListMatch = trimmedLine.match(/^(\d+)\.\s(.+)/);
            if (numberedListMatch) {
                if (inList) {
                    result.push(
                        <ul key={`list-${index}`} className="list-disc ml-6 mb-4 space-y-2">
                            {listItems}
                        </ul>
                    );
                    inList = false;
                    listItems = [];
                }
                inNumberedList = true;
                numberedItems.push(
                    <li key={`numbered-item-${index}`} className="mb-1 leading-relaxed">
                        {formatLine(numberedListMatch[2])}
                    </li>
                );
                return;
            }

            // Handle regular paragraphs
            if (inList) {
                result.push(
                    <ul key={`list-${index}`} className="list-disc ml-6 mb-4 space-y-2">
                        {listItems}
                    </ul>
                );
                inList = false;
                listItems = [];
            }
            if (inNumberedList) {
                result.push(
                    <ol key={`numbered-list-${index}`} className="list-decimal ml-6 mb-4 space-y-2">
                        {numberedItems}
                    </ol>
                );
                inNumberedList = false;
                numberedItems = [];
            }

            result.push(
                <p key={index} className="mb-4 leading-relaxed">
                    {formatLine(trimmedLine)}
                </p>
            );
        });

        // Add any remaining list items
        if (inList && listItems.length > 0) {
            result.push(
                <ul key="final-list" className="list-disc ml-6 mb-4 space-y-2">
                    {listItems}
                </ul>
            );
        }
        if (inNumberedList && numberedItems.length > 0) {
            result.push(
                <ol key="final-numbered-list" className="list-decimal ml-6 mb-4 space-y-2">
                    {numberedItems}
                </ol>
            );
        }

        return result;
    };

    const decodedContent = decodeHtmlEntities(content);

    // For eligibility-like tabs: turn dense prose into bullets when markers are missing
    if (asList && !hasExplicitListMarkers(decodedContent)) {
        const pointers = splitIntoPointers(decodedContent);
        if (pointers?.length) {
            return (
                <div className="max-w-none text-ink-2">
                    <ul className="list-disc ml-6 mb-4 space-y-2.5">
                        {pointers.map((point, index) => (
                            <li key={index} className="leading-relaxed pl-1">
                                {formatLine(point)}
                            </li>
                        ))}
                    </ul>
                </div>
            );
        }
    }

    const formattedContent = formatContent(decodedContent);

    return (
        <div className="max-w-none text-ink-2">
            {formattedContent}
        </div>
    );
};

export default DisplayMarkdown;
