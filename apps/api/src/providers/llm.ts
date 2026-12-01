import type { ScholarshipInput } from '@scholara/shared';
import { config } from '../config';
// Phase 3 adapter contract. Implementations must validate structured output and preserve unknown facts as null.
export interface LlmProvider {
  extract(source: {
    text: string;
    sourceUrl: string;
  }): Promise<ScholarshipInput>;
}
export function selectedLlmProvider(): 'gemini' | 'groq' {
  return config.LLM_PROVIDER;
}
