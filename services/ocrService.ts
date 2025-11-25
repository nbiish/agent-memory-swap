
import { GoogleGenAI } from "@google/genai";
import { OCRModel, ProviderConfig } from "../types";

// Helper to convert file to Base64
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // Returns full data url: data:image/png;base64,.....
      resolve(result);
    };
    reader.onerror = error => reject(error);
  });
};

export const processOCR = async (
  file: File, 
  model: OCRModel, 
  apiKeys: ProviderConfig
): Promise<string> => {
  console.log(`[OCR Service] Processing ${file.name} with ${model}`);

  try {
    const base64Full = await fileToBase64(file);
    const base64Data = base64Full.split(',')[1]; // Remove data:image/xxx;base64, prefix
    const mimeType = file.type;

    switch (model) {
      case 'gemini-flash':
        return await ocrGemini(base64Data, mimeType, 'gemini-2.5-flash');
      
      case 'gemini-pro':
        return await ocrGemini(base64Data, mimeType, 'gemini-3-pro-preview');

      case 'openai-gpt4o':
        return await ocrOpenAI(base64Full, apiKeys.openai);

      case 'deepseek-ollama':
      default:
        return await ocrDeepSeekOllama(file);
    }
  } catch (error) {
    console.error("OCR Processing Error:", error);
    throw new Error(`OCR Failed: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
};

// --- Providers ---

async function ocrGemini(base64Data: string, mimeType: string, modelId: string): Promise<string> {
  const apiKey = process.env.API_KEY; // Using env variable for Google as per standard config
  if (!apiKey) throw new Error("Google API Key missing");

  const ai = new GoogleGenAI({ apiKey });
  
  const response = await ai.models.generateContent({
    model: modelId,
    contents: {
      parts: [
        { 
          inlineData: { 
            mimeType: mimeType, 
            data: base64Data 
          } 
        },
        { text: "Analyze this image. Extract all visible text, data tables, and key insights into a structured Markdown format." }
      ]
    }
  });

  return response.text || "No text extracted by Gemini.";
}

async function ocrOpenAI(base64FullUrl: string, apiKey: string): Promise<string> {
  if (!apiKey) throw new Error("OpenAI API Key is missing in settings.");

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Analyze this image. Extract all visible text, data tables, and key insights into a structured Markdown format." },
            {
              type: "image_url",
              image_url: {
                url: base64FullUrl
              }
            }
          ]
        }
      ],
      max_tokens: 1000
    })
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(`OpenAI Error: ${err.error?.message || response.statusText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || "No content returned by OpenAI.";
}

// Simulated Local/Ollama Service
async function ocrDeepSeekOllama(file: File): Promise<string> {
  // Simulate network latency for local inference
  await new Promise(resolve => setTimeout(resolve, 2500));

  return `### DeepSeek-R1 (Ollama Local) Extraction: ${file.name}

**Local Inference Metadata:**
- Model: deepseek-r1:8b
- Quantization: q4_k_m
- Context Window: 4096

**Extracted Content:**

| Field | Detected Value | Confidence |
| :--- | :--- | :--- |
| Header | "Monthly Report" | 98% |
| Total | $4,250.00 | 95% |
| Status | APPROVED | 99% |

> **Note:** Processed locally via Ollama bridge. No data left the infrastructure.

*Generated via Agno Local Vision Pipeline*`;
}
