import axios, { AxiosInstance } from 'axios';
import axiosRetry from 'axios-retry';
import https from 'https';
import { env } from '../config/env';

// ✅ 1. HTTPS Agent otimizado (sem DNS customizado complicado)
const httpsAgent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 1000,
  maxSockets: 50,
  maxFreeSockets: 10,
  timeout: 60000,
  scheduling: 'fifo',
  rejectUnauthorized: true,
});

// ✅ 2. Configuração do cliente
const baseURL = env.INFINITE_API_BASE_URL || 'https://api.checkout.infinitepay.io';

export const infinitePayClient: AxiosInstance = axios.create({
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
axiosRetry(infinitePayClient, {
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
    return axiosRetry.isNetworkOrIdempotentRequestError(error) ||
           status === 429 ||
           (status ?? 0) >= 500;
  },
});

// ✅ 4. Interceptors com logs
infinitePayClient.interceptors.request.use((config) => {
  (config as any).metadata = { startTime: Date.now() };
  return config;
});

infinitePayClient.interceptors.response.use(
  (response) => {
    const duration = Date.now() - (response.config as any).metadata?.startTime;
    console.log(`✅ [API] ${response.config.url} - ${duration}ms - Status: ${response.status}`);
    return response;
  },
  (error) => {
    const duration = Date.now() - (error.config as any)?.metadata?.startTime || 0;
    console.error('[InfinitePay API Error]', {
      url: error.config?.url,
      status: error.response?.status,
      duration: `${duration}ms`,
      message: error.message,
    });
    return Promise.reject(error);
  }
);
