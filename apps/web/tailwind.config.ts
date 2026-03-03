import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
                extend: {
                    fontFamily: {
                        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
                    },
                    colors: {
                        radar: {
                            bg: '#0B0F19',
                            card: '#151A29',
                            primary: '#6366f1', // Indigo
                            accent: '#06b6d4', // Cyan
                            surface: '#1E2435',
                            text: '#F3F4F6',
                            muted: '#9CA3AF'
                        }
                    },
                    boxShadow: {
                        'neon': '0 0 20px rgba(99, 102, 241, 0.15)',
                        'glow': '0 0 10px rgba(6, 182, 212, 0.3)',
                    }
                }
            },
  plugins: [],
};
export default config;
