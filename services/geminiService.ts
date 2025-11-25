import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { ChatMessage, AIProvider, ProviderConfig } from "../types";

// Helper to get Google Client
const getGoogleClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("Google API Key not found in environment variables");
  }
  return new GoogleGenAI({ apiKey });
};

// Unified Agent Response Generator
export const generateAgentResponse = async (
  prompt: string,
  agentConfig: { role: string; goal: string; model: string; provider: AIProvider },
  memoryContext: string[],
  history: ChatMessage[],
  apiKeys: ProviderConfig
): Promise<string> => {
  try {
    // 1. Construct System Context (Agno Framework + Memori)
    const memoriBlock = memoryContext.length > 0 
      ? `\n\n<ACTIVE_MEMORY_CONTEXT>\nThe following information is retrieved from your active SQLite Memori:\n${memoryContext.map(m => `- ${m}`).join('\n')}\n</ACTIVE_MEMORY_CONTEXT>` 
      : `\n\n<ACTIVE_MEMORY_CONTEXT>\nNo active memory context linked.\n</ACTIVE_MEMORY_CONTEXT>`;

    const systemInstruction = `You are an intelligent agent powered by the Agno framework.
    
    ROLE: ${agentConfig.role}
    GOAL: ${agentConfig.goal}
    
    INSTRUCTIONS:
    - Adhere strictly to your role.
    - Use the provided Memory Context to answer questions. If the answer is in the memory, prioritize it.
    - If the memory context contradicts general knowledge, trust the memory context as it represents your specific world state.
    ${memoriBlock}`;

    // 2. Route to Provider
    switch (agentConfig.provider) {
      case 'openai':
        return await callOpenAI(prompt, agentConfig.model, systemInstruction, history, apiKeys.openai);
      
      case 'anthropic':
        return await callAnthropic(prompt, agentConfig.model, systemInstruction, history, apiKeys.anthropic);
      
      case 'google':
      default:
        return await callGoogle(prompt, agentConfig.model, systemInstruction, history);
    }

  } catch (error) {
    console.error("AI Service Error:", error);
    return `Error generating response: ${error instanceof Error ? error.message : "Unknown error"}`;
  }
};

// --- Provider Implementations ---

async function callGoogle(
  prompt: string, 
  model: string, 
  systemInstruction: string, 
  history: ChatMessage[]
): Promise<string> {
  const ai = getGoogleClient();

  const contents = history.map(msg => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.content }]
  }));

  contents.push({
    role: 'user',
    parts: [{ text: prompt }]
  });

  const response: GenerateContentResponse = await ai.models.generateContent({
    model: model || 'gemini-2.5-flash',
    contents: contents,
    config: {
      systemInstruction: systemInstruction,
      temperature: 0.7,
    }
  });

  return response.text || "No response generated.";
}

async function callOpenAI(
  prompt: string,
  model: string,
  systemInstruction: string,
  history: ChatMessage[],
  apiKey: string
): Promise<string> {
  if (!apiKey) throw new Error("OpenAI API Key is missing in settings.");

  const messages = [
    { role: "system", content: systemInstruction },
    ...history.map(m => ({ role: m.role === 'model' ? 'assistant' : 'user', content: m.content })),
    { role: "user", content: prompt }
  ];

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: model,
      messages: messages,
      temperature: 0.7
    })
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(`OpenAI Error: ${err.error?.message || response.statusText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || "No content returned.";
}

async function callAnthropic(
  prompt: string,
  model: string,
  systemInstruction: string,
  history: ChatMessage[],
  apiKey: string
): Promise<string> {
  if (!apiKey) throw new Error("Anthropic API Key is missing in settings.");

  // Anthropic puts system prompt in a separate field, not in messages
  const messages = [
    ...history.map(m => ({ role: m.role === 'model' ? 'assistant' : 'user', content: m.content })),
    { role: "user", content: prompt }
  ];

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
      "dangerously-allow-browser": "true" // Needed for frontend-only demos, usually unsafe in prod
    },
    body: JSON.stringify({
      model: model,
      system: systemInstruction,
      messages: messages,
      max_tokens: 1024,
      temperature: 0.7
    })
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(`Anthropic Error: ${err.error?.message || response.statusText}`);
  }

  const data = await response.json();
  return data.content?.[0]?.text || "No content returned.";
}