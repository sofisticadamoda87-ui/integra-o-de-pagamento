"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.infinitePayClient = void 0;
const axios_1 = __importDefault(require("axios"));
const axios_retry_1 = __importDefault(require("axios-retry"));
const https_1 = __importDefault(require("https"));
const env_1 = require("../config/env");
// ✅ 1. HTTPS Agent otimizado (sem DNS customizado complicado)
const httpsAgent = new https_1.default.Agent({
    keepAlive: true,
    keepAliveMsecs: 1000,
    maxSockets: 50,
    maxFreeSockets: 10,
    timeout: 60000,
    scheduling: 'fifo',
    rejectUnauthorized: true,
});
// ✅ 2. Configuração do cliente
const baseURL = env_1.env.INFINITE_API_BASE_URL || 'https://api.checkout.infinitepay.io';
exports.infinitePayClient = axios_1.default.create({
    baseURL: baseURL,
    timeout: 15000,
    httpsAgent,
    headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Connection': 'keep-alive',
    },
});
// ✅ 3. Retry configurado
(0, axios_retry_1.default)(exports.infinitePayClient, {
    retries: 2,
    retryDelay: (retryCount) => retryCount * 1000,
    retryCondition: (error) => {
        if (error.config?.method?.toLowerCase() === 'post') {
            return false;
        }
        const status = error.response?.status;
        if (status && [400, 401, 403, 404, 422].includes(status)) {
            return false;
        }
        return axios_retry_1.default.isNetworkOrIdempotentRequestError(error) ||
            status === 429 ||
            (status ?? 0) >= 500;
    },
});
// ✅ 4. Interceptors com logs
exports.infinitePayClient.interceptors.request.use((config) => {
    config.metadata = { startTime: Date.now() };
    return config;
});
exports.infinitePayClient.interceptors.response.use((response) => {
    const duration = Date.now() - response.config.metadata?.startTime;
    console.log(`✅ [API] ${response.config.url} - ${duration}ms - Status: ${response.status}`);
    return response;
}, (error) => {
    const duration = Date.now() - error.config?.metadata?.startTime || 0;
    console.error('[InfinitePay API Error]', {
        url: error.config?.url,
        status: error.response?.status,
        duration: `${duration}ms`,
        message: error.message,
    });
    return Promise.reject(error);
});
//# sourceMappingURL=infinitePayClient.js.map