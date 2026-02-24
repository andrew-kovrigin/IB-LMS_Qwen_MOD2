/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./views/**/*.ejs",
    "./public/**/*.html",
    "./src/**/*.js",
    "./public/js/**/*.js"
  ],
  theme: {
    extend: {
      // Цветовая палитра в стиле кибербезопасности
      colors: {
        // Основная тема - тёмная с неоновыми акцентами
        cyber: {
          black: '#0a0e17',        // Глубокий чёрный фон
          dark: '#111827',         // Тёмный фон компонентов
          gray: '#1f2937',         // Вторичный фон
          slate: '#374151',        // Разделители
        },
        // Акцентные цвета для статусов безопасности
        security: {
          safe: '#10b981',         // Зелёный - безопасно/успех
          warning: '#f59e0b',      // Янтарный - предупреждение
          danger: '#ef4444',       // Красный - угроза/ошибка
          info: '#3b82f6',         // Синий - информация
          shield: '#6366f1',       // Индиго - защита/щит
          cyber: '#06b6d4',        // Циан - кибер/технологии
          purple: '#8b5cf6',       // Фиолетовый - премиум
        },
        // Градиенты для фишинговых симуляций
        phishing: {
          light: '#f8fafc',        // Светлый фон для легитимных страниц
          medium: '#e2e8f0',       // Средний тон
          dark: '#1e293b',         // Тёмный для тёмных тем
        }
      },
      // Шрифты в стиле tech/security
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
        display: ['Rajdhani', 'system-ui', 'sans-serif'],
      },
      // Эффекты свечения для кибер-стиля
      boxShadow: {
        'cyber-sm': '0 0 4px rgba(6, 182, 212, 0.1)',
        'cyber': '0 0 8px rgba(6, 182, 212, 0.15)',
        'cyber-md': '0 0 12px rgba(6, 182, 212, 0.2)',
        'cyber-lg': '0 0 20px rgba(6, 182, 212, 0.25)',
        'cyber-xl': '0 0 32px rgba(6, 182, 212, 0.3)',
        'security-safe': '0 0 10px rgba(16, 185, 129, 0.3)',
        'security-warning': '0 0 10px rgba(245, 158, 11, 0.3)',
        'security-danger': '0 0 10px rgba(239, 68, 68, 0.3)',
        'phishing': '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
      },
      // Анимации для статусов и уведомлений
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'security-blink': 'security-blink 2s ease-in-out infinite',
        'scan': 'scan 3s linear infinite',
        'alert': 'alert 0.5s ease-out',
      },
      keyframes: {
        'security-blink': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.5' },
        },
        'scan': {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100%)' },
        },
        'alert': {
          '0%': { transform: 'scale(0.9)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      // Размеры для иконок безопасности
      fontSize: {
        'xxs': '0.625rem',
        'security-xs': '0.7rem',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'cyber-grid': "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%2306b6d4' fill-opacity='0.05'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")",
        'security-shield': "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'%3E%3Cpath d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'/%3E%3C/svg%3E\")",
      },
    },
  },
  plugins: [],
  // Preflight включен, так как Bootstrap больше не используется
  corePlugins: {
    preflight: true,
  },
  // Важные классы для security UI
  safelist: [
    // Status badges
    'bg-security-safe',
    'bg-security-warning',
    'bg-security-danger',
    'bg-security-info',
    'text-security-safe',
    'text-security-warning',
    'text-security-danger',
    'text-security-info',
    // Shadow effects
    'shadow-cyber',
    'shadow-security-safe',
    'shadow-security-warning',
    'shadow-security-danger',
    // Animations
    'animate-pulse-slow',
    'animate-security-blink',
  ],
}
