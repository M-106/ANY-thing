import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown';
import { streamDeltas } from '../language/ai';

describe('AI answers', () => {
  it('renders a safe Markdown subset', () => {
    expect(renderMarkdown('**学习** xué xí\n- to learn\n- to study')).toBe('<p><strong>学习</strong> xué xí</p><ul><li>to learn</li><li>to study</li></ul>');
    expect(renderMarkdown('<img src=x onerror=alert(1)>')).toBe('<p>&lt;img src=x onerror=alert(1)&gt;</p>');
    expect(renderMarkdown('1. eins\n2. zwei')).toBe('<ol><li>eins</li><li>zwei</li></ol>');
  });
  it('reads streamed pieces', () => {
    const chunk = 'data: {"choices":[{"delta":{"content":"Hal"}}]}\n\ndata: {"choices":[{"delta":{"content":"lo"}}]}\ndata: [DONE]\n';
    expect(streamDeltas(chunk).join('')).toBe('Hallo');
  });
});
