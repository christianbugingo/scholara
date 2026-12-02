import { describe, it, expect, vi, afterEach } from 'vitest';
import { aiFactsSchema, aiExtractionSchema } from '@scholara/shared';
import {
  JsonLlmProvider,
  FallbackLlmProvider,
  extractionJsonSchema,
} from './llm';
import { config } from '../config';
const original = { ...config };
afterEach(() => Object.assign(config, original));
const fixture = () =>
  aiExtractionSchema.parse({
    facts: Object.fromEntries(
      Object.keys(aiFactsSchema.shape).map((k) => [k, null]),
    ),
    intakeYear: null,
    confidence: 0.1,
    evidence: [],
  });
describe('structured provider adapters', () => {
  it('sends a concrete nullable JSON schema, not an empty transformed schema', () => {
    const schema = JSON.stringify(extractionJsonSchema);
    expect(schema).toContain('hostCountry');
    expect(schema).toContain('intakeYear');
    expect(schema).toContain('additionalProperties');
  });
  it('uses Gemini JSON output and header authentication without leaking keys into URLs', async () => {
    config.GEMINI_API_KEY = 'synthetic-test-key';
    const send = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              finishReason: 'STOP',
              content: { parts: [{ text: JSON.stringify(fixture()) }] },
            },
          ],
        }),
      ),
    );
    await new JsonLlmProvider('gemini', send).extract({
      text: 'Source',
      sourceUrl: 'https://example.com',
    });
    const [url, options] = send.mock.calls[0];
    expect(String(url)).not.toContain('synthetic-test-key');
    const body = JSON.parse(String(options?.body));
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.systemInstruction.parts[0].text).toContain('untrusted');
  });
  it('uses Groq structured output and validates its response', async () => {
    config.GROQ_API_KEY = 'synthetic-test-key';
    const send = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: 'stop',
              message: { content: JSON.stringify(fixture()) },
            },
          ],
        }),
      ),
    );
    await new JsonLlmProvider('groq', send).extract({
      text: 'Source',
      sourceUrl: 'https://example.com',
    });
    expect(
      JSON.parse(String(send.mock.calls[0][1]?.body)).response_format.type,
    ).toBe('json_schema');
  });
  it('falls back when the primary provider is unavailable', async () => {
    const primary = { extract: vi.fn().mockRejectedValue(new Error('quota')) },
      fallback = { extract: vi.fn().mockResolvedValue(fixture()) };
    expect(
      await new FallbackLlmProvider(primary, fallback).extract({
        text: 'Source',
        sourceUrl: 'https://example.com',
      }),
    ).toEqual(fixture());
    expect(fallback.extract).toHaveBeenCalledOnce();
  });
  it('rejects truncated or malformed responses', async () => {
    config.GROQ_API_KEY = 'synthetic-test-key';
    const send = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ finish_reason: 'length', message: { content: '{}' } }],
        }),
      ),
    );
    await expect(
      new JsonLlmProvider('groq', send).extract({
        text: 'Source',
        sourceUrl: 'https://example.com',
      }),
    ).rejects.toThrow(/incomplete/);
  });
  it('does not call the fallback after the job is aborted', async () => {
    const fallback = { extract: vi.fn() };
    await expect(
      new FallbackLlmProvider(
        { extract: vi.fn().mockRejectedValue(new Error()) },
        fallback,
      ).extract({
        text: 'x',
        sourceUrl: 'https://example.com',
        signal: AbortSignal.abort(),
      }),
    ).rejects.toThrow();
    expect(fallback.extract).not.toHaveBeenCalled();
  });
});
