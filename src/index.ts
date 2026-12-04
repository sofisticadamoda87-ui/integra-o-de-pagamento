import express from 'express';
import { env } from './config/env';
import paymentsRouter from './routes/Payments';
import {corsMiddleware} from './middleware/cors';
const app = express();
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
app.use(corsMiddleware);
app.use('/api/payments', paymentsRouter);
app.get('/health', (req, res) => res.json({ status: 'ok' }));



app.listen(env.PORT, () => {
  console.log(`🚀 Rodando na porta ${env.PORT}`);
});