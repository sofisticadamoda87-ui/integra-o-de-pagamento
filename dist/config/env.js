"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.isTest = exports.isProduction = exports.isDevelopment = exports.env = void 0;
// src/config/env.ts
const dotenv_1 = __importDefault(require("dotenv"));
// ✅ Carrega o .env local APENAS em desenvolvimento (não interfere no Render)
if (process.env.NODE_ENV !== 'production') {
    dotenv_1.default.config();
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
};
// ✅ Validação de campos obrigatórios
const required = ['INFINITEPAY_HANDLE', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE'];
const missing = [];
for (const field of required) {
    const value = _env[field];
    if (!value || value === '') {
        missing.push(field);
    }
}
if (missing.length > 0) {
    console.error(`❌ Faltando ou vazia: ${missing.join(', ')} no .env`);
    process.exit(1);
}
// ✅ Objeto congelado (imutável)
exports.env = Object.freeze(_env);
// ✅ Helpers de ambiente
exports.isDevelopment = exports.env.NODE_ENV === 'development';
exports.isProduction = exports.env.NODE_ENV === 'production';
exports.isTest = exports.env.NODE_ENV === 'test';
// ✅ Logs seguros (só em desenvolvimento)
if (exports.isDevelopment) {
    console.log('✅ Configurações carregadas com sucesso');
    console.log(`🔧 Modo: ${exports.env.NODE_ENV}`);
    console.log(`📍 API Base URL: ${exports.env.INFINITE_API_BASE_URL}`);
}
//# sourceMappingURL=env.js.map