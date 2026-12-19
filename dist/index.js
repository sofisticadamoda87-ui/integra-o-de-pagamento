"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const env_1 = require("./config/env");
const Payments_1 = __importDefault(require("./routes/Payments"));
const cors_1 = require("./middleware/cors");
const app = (0, express_1.default)();
app.set('trust proxy', 1);
app.use(express_1.default.json({ limit: '1mb' }));
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
});
app.use(cors_1.corsMiddleware);
app.use('/api/payments', Payments_1.default);
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.listen(env_1.env.PORT, () => {
    console.log(`Running on port ${env_1.env.PORT}`);
});
//# sourceMappingURL=index.js.map