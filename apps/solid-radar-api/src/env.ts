export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v || !v.trim()) throw new Error(`Missing env var: ${name}`);
  return v.trim();
}

export const ENV = {
  TRELLO_API_KEY: requireEnv("TRELLO_API_KEY"),
  TRELLO_TOKEN: requireEnv("TRELLO_TOKEN"),
  TRELLO_BOARD_ID: requireEnv("TRELLO_BOARD_ID"),
  ALLOWED_ORIGINS: (process.env.ALLOWED_ORIGINS || "*").trim()
};
