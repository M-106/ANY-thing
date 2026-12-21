// Types for the worker's helpers (used by the app's tests).
export class ThinkFilter {
  push(text: string): string;
  end(): string;
}
export function eventText(data: string): string;
export function resultText(r: unknown): string;
export function checkBody(body: unknown, model?: string): { error?: string; input?: { messages: { role: string; content: string | unknown[] }[]; max_tokens: number; temperature: number }; stream?: boolean; image?: boolean };
declare const worker: { fetch(request: Request, env: Record<string, unknown>): Promise<Response> };
export default worker;
