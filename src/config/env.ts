// src/config/env.ts
import dotenv from 'dotenv';

// ✅ Carrega o .env local APENAS em desenvolvimento (não interfere no Render)
if (process.env.NODE_ENV !== 'production') {
  dotenv.config();
}

// ✅ Cache das variáveis (lê do process.env uma única vez)
const _env = {
  // Servidor
  PORT: Number(process.env.PORT) || 10000,
  NODE_ENV: process.env.NODE_ENV || 'production',
  
  // InfinitePay
  INFINITEPAY_HANDLE: process.env.INFINITEPAY_HANDLE || '',
  INFINITE_REDIRECT_URL: process.env.INFINITE_REDIRECT_URL || '',
  INFINITE_WEBHOOK_URL: process.env.INFINITE_WEBHOOK_URL || '',
  INFINITE_API_BASE_URL: process.env.INFINITE_API_BASE_URL || 'https://api.checkout.infinitepay.io',
  
  // Supabase
  SUPABASE_URL: process.env.SUPABASE_URL || '',
  SUPABASE_SERVICE_ROLE: process.env.SUPABASE_SERVICE_ROLE || '',
} as const;

// ✅ Validação de campos obrigatórios
const required = ['INFINITEPAY_HANDLE', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE'] as const;
const missing: string[] = [];

for (const field of required) {
  const value = _env[field as keyof typeof _env];
  if (!value || value === '') {
    missing.push(field);
  }
}

if (missing.length > 0) {
  console.error(`❌ Faltando ou vazia: ${missing.join(', ')} no .env`);
  process.exit(1);
}

// ✅ Objeto congelado (imutável)
export const env = Object.freeze(_env);

// ✅ Helpers de ambiente
export const isDevelopment = env.NODE_ENV === 'development';
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';

// ✅ Logs seguros (só em desenvolvimento)
if (isDevelopment) {
  console.log('✅ Configurações carregadas com sucesso');
  console.log(`🔧 Modo: ${env.NODE_ENV}`);
  console.log(`📍 API Base URL: ${env.INFINITE_API_BASE_URL}`);
}

// ✅ Exporta tipo
export type Env = typeof env;