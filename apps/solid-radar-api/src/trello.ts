import { ENV } from "./env.js";

export async function trelloGet<T>(path: string, timeoutMs = 12000): Promise<T> {
  const url = new URL(`https://api.trello.com/1/${path}`);
  url.searchParams.set("key", ENV.TRELLO_API_KEY);
  url.searchParams.set("token", ENV.TRELLO_TOKEN);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url.toString(), { 
      headers: { Accept: "application/json" },
      signal: controller.signal
    });
    
    const text = await res.text();
    let data: any = null;
    try { 
      data = text ? JSON.parse(text) : null; 
    } catch {}

    if (!res.ok) throw new Error(`Trello ${res.status}: ${text.slice(0, 300)}`);
    
    return data as T;
  } finally {
    clearTimeout(timeoutId);
  }
}
