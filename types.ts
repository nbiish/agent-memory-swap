
export enum NodeType {
  AGENT = 'agent',
  MEMORY = 'memory'
}

export type AIProvider = 'google' | 'openai' | 'anthropic';

export type OCRModel = 'deepseek-ollama' | 'gemini-flash' | 'gemini-pro' | 'openai-gpt4o';

export interface ModelPreset {
  id: string;
  name: string;
  provider: AIProvider;
  model: string;
}

export interface AgentData {
  label: string;
  role: string;
  goal: string;
  provider: AIProvider;
  model: string;
}

export interface MemoryData {
  label: string;
  description: string;
  entries: string[]; // Simulating SQLite rows
}

export interface ChatMessage {
  role: 'user' | 'model' | 'system';
  content: string;
  timestamp: number;
}

export interface AgnoAgentConfig {
  id: string;
  name: string;
  role: string;
  goal: string;
  memoryId?: string; // Connected memory node ID
}

export interface ProviderConfig {
  openai: string;
  anthropic: string;
  google: string; // Placeholder, usually from env
}
