"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.corsMiddleware = void 0;
// src/middleware/cors.ts
const cors_1 = __importDefault(require("cors"));
const allowedOrigins = [
    'http://localhost:5173',
    'https://sofisticadamoda.com.br',
];
exports.corsMiddleware = (0, cors_1.default)({
    origin: (origin, callback) => {
        if (!origin)
            return callback(null, true);
        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        console.error(`🚫 CORS bloqueado para: ${origin}`);
        return callback(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    // ✅ ADICIONE O HEADER AQUI
    allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Frontend-Env', // ← ADICIONADO!
    ],
    credentials: true,
    maxAge: 86400, // 24 horas
});
//# sourceMappingURL=cors.js.map