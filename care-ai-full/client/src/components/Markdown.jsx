import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
// Adapted from the reference repository's Markdown component; no raw HTML plugin.
export default function Markdown({text}){return <div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>{text||''}</ReactMarkdown></div>;}
