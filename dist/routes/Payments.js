"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const crypto_1 = require("crypto");
const infinitepay_1 = require("../service/infinitepay");
const orderService_1 = require("../service/orderService");
const paymentValidation_1 = require("../service/paymentValidation");
const Webhook_1 = require("../service/Webhook");
const supabase_1 = require("../lib/supabase");
const router = (0, express_1.Router)();
const LINK_CACHE_TTL_MS = 30000;
const ORDER_STATUS_RATE_LIMIT_WINDOW_MS = 60000;
const ORDER_STATUS_RATE_LIMIT_MAX = 30;
const cache = new Map();
const orderStatusHits = new Map();
function cleanupOrderStatusHits(now) {
    // Prevent unbounded memory growth from one-off IPs.
    if (orderStatusHits.size < 500)
        return;
    for (const [ip, v] of orderStatusHits.entries()) {
        if (now > v.resetAt)
            orderStatusHits.delete(ip);
    }
}
function getCacheKey(orderNsu, input) {
    const keyData = JSON.stringify({
        order_nsu: orderNsu,
        items: input.items,
        customer: input.customer,
        return_url: input.returnUrl,
    });
    return (0, crypto_1.createHash)('sha256').update(keyData).digest('hex');
}
function cachePaymentLink(key, entry) {
    cache.set(key, entry);
    const timer = setTimeout(() => {
        if (cache.get(key) === entry) {
            cache.delete(key);
        }
    }, LINK_CACHE_TTL_MS);
    timer.unref();
}
function sha256Hex(value) {
    return (0, crypto_1.createHash)('sha256').update(value).digest('hex');
}
function makeGuestToken() {
    return (0, crypto_1.randomBytes)(32).toString('hex');
}
function safeEqual(a, b) {
    if (a.length !== b.length)
        return false;
    let out = 0;
    for (let i = 0; i < a.length; i++)
        out |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return out === 0;
}
function getClientIp(req) {
    // With app.set('trust proxy', 1) Express uses the trusted proxy chain to populate req.ip.
    // Do not trust raw X-Forwarded-For from the client directly.
    return String(req.ip || req.socket?.remoteAddress || 'unknown');
}
function allowOrderStatusRequest(req) {
    const ip = getClientIp(req);
    const now = Date.now();
    cleanupOrderStatusHits(now);
    const current = orderStatusHits.get(ip);
    if (!current || now > current.resetAt) {
        orderStatusHits.set(ip, { count: 1, resetAt: now + ORDER_STATUS_RATE_LIMIT_WINDOW_MS });
        return true;
    }
    if (current.count >= ORDER_STATUS_RATE_LIMIT_MAX)
        return false;
    current.count += 1;
    return true;
}
async function getAuthUser(req) {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith('Bearer '))
        return null;
    const token = auth.slice('Bearer '.length).trim();
    if (!token)
        return null;
    try {
        const { data, error } = await supabase_1.supabase.auth.getUser(token);
        if (error || !data?.user)
            return null;
        return data.user;
    }
    catch {
        return null;
    }
}
async function requireAuth(req, res, next) {
    const user = await getAuthUser(req);
    if (!user) {
        return res.status(401).json({ error: 'Não autenticado' });
    }
    req.user = user;
    return next();
}
function pickOrderForClient(order) {
    return {
        order_nsu: order.order_nsu,
        status: order.status,
        amount: order.amount,
        paid_amount: order.paid_amount ?? null,
        items: order.items ?? [],
        created_at: order.created_at ?? null,
        updated_at: order.updated_at ?? null,
        paid_at: order.paid_at ?? null,
        payment_method: order.payment_method ?? null,
        transaction_nsu: order.transaction_nsu ?? null,
        receipt_url: order.receipt_url ?? null,
        slug: order.slug ?? null,
    };
}
router.post('/create', async (req, res) => {
    let input;
    try {
        input = (0, paymentValidation_1.validatePaymentRequest)(req.body);
    }
    catch (error) {
        if (error instanceof paymentValidation_1.PaymentValidationError) {
            return res.status(400).json({ error: error.message });
        }
        console.error('[Payments] Erro inesperado ao validar solicitação:', error);
        return res.status(500).json({ error: 'Não foi possível processar a solicitação' });
    }
    const orderNsu = input.externalReference || `ORDER-${(0, crypto_1.randomUUID)()}`;
    const cacheKey = input.externalReference ? getCacheKey(orderNsu, input) : undefined;
    if (cacheKey) {
        const cached = cache.get(cacheKey);
        if (cached && Date.now() < cached.expires) {
            let existingOrder;
            try {
                existingOrder = await (0, orderService_1.getPedidoByOrderNsu)(cached.order_nsu);
            }
            catch (error) {
                console.error('[Payments] Falha ao verificar pedido em cache:', {
                    order_nsu: cached.order_nsu,
                    message: error instanceof Error ? error.message : 'Erro desconhecido',
                });
                return res.status(500).json({ error: 'Não foi possível verificar o pedido' });
            }
            if (existingOrder &&
                existingOrder.status === 'pending' &&
                existingOrder.amount === cached.totalCents) {
                return res.json({
                    success: true,
                    payment_link: cached.link,
                    order_nsu: cached.order_nsu,
                    guest_token: cached.guest_token,
                    total: cached.totalCents / 100,
                });
            }
            cache.delete(cacheKey);
            if (existingOrder && existingOrder.status !== 'pending') {
                return res.status(409).json({ error: 'Pedido já processado' });
            }
        }
        else if (cached) {
            cache.delete(cacheKey);
        }
    }
    const guestToken = makeGuestToken();
    const guestTokenHash = sha256Hex(guestToken);
    const authUser = await getAuthUser(req);
    try {
        await (0, orderService_1.salvarPedido)({
            order_nsu: orderNsu,
            amount: input.totalCents,
            status: 'pending',
            customer: input.customer,
            items: input.items,
            user_id: authUser?.id ?? null,
            guest_token_hash: guestTokenHash,
        });
    }
    catch (error) {
        if (error instanceof orderService_1.DuplicateOrderError) {
            return res.status(409).json({ error: error.message });
        }
        console.error('[Payments] Pedido não foi persistido:', { order_nsu: orderNsu });
        return res.status(500).json({ error: 'Não foi possível registrar o pedido' });
    }
    let result;
    try {
        result = await (0, infinitepay_1.createPaymentLink)(input.items, input.customer, orderNsu, input.returnUrl);
    }
    catch (error) {
        console.error('[Payments] Falha ao criar link de pagamento:', {
            order_nsu: orderNsu,
            message: error instanceof Error ? error.message : 'Erro desconhecido',
        });
        return res.status(502).json({ error: 'Não foi possível criar o link de pagamento' });
    }
    if (cacheKey) {
        cachePaymentLink(cacheKey, {
            link: result.payment_link,
            order_nsu: orderNsu,
            totalCents: input.totalCents,
            guest_token: guestToken,
            expires: Date.now() + LINK_CACHE_TTL_MS,
        });
    }
    return res.json({
        success: true,
        payment_link: result.payment_link,
        order_nsu: orderNsu,
        guest_token: guestToken,
        total: input.totalCents / 100,
    });
});
router.post('/webhook', Webhook_1.handleInfinitePayWebhook);
// Public status lookup for post-checkout page. Token/hash or authenticated owner session.
router.get('/order/:order_nsu', async (req, res) => {
    if (!allowOrderStatusRequest(req)) {
        return res.status(429).json({ error: 'Muitas consultas. Tente novamente em instantes.' });
    }
    const orderNsu = String(req.params.order_nsu || '').trim();
    const token = String(req.query.token || '').trim();
    if (!orderNsu) {
        return res.status(400).json({ error: 'Parâmetros inválidos' });
    }
    try {
        const order = await (0, orderService_1.getPedidoByOrderNsu)(orderNsu);
        if (!order)
            return res.status(404).json({ error: 'Pedido não encontrado' });
        let authorized = false;
        // Guest token path (hash stored in DB). No legacy token-length fallback.
        const hasHashColumn = Object.prototype.hasOwnProperty.call(order, 'guest_token_hash');
        if (token) {
            if (hasHashColumn && order.guest_token_hash) {
                authorized = safeEqual(sha256Hex(token), String(order.guest_token_hash));
            }
            else if (!hasHashColumn) {
                // Migration not applied: cannot verify guest token safely.
                return res.status(503).json({ error: 'Consulta temporariamente indisponível. A migration do banco precisa ser aplicada.' });
            }
            else {
                // Column exists but no hash stored (old row) - deny token-only access; owner session may still work.
                authorized = false;
            }
        }
        else if (!hasHashColumn) {
            // No token and no hash column means there is no safe guest-auth path.
            // (Owner session may still be checked below.)
        }
        // Authenticated owner session path.
        if (!authorized) {
            const user = await getAuthUser(req);
            if (user && order.user_id && String(order.user_id) === String(user.id)) {
                authorized = true;
            }
        }
        if (!authorized) {
            return res.status(401).json({ error: 'Não autorizado' });
        }
        return res.json({ success: true, order: pickOrderForClient(order) });
    }
    catch (error) {
        console.error('[Payments] Erro ao consultar pedido por NSU:', { order_nsu: orderNsu });
        return res.status(500).json({ error: 'Erro ao consultar pedido' });
    }
});
// Authenticated order history (prevents public email enumeration).
router.get('/orders/:email', requireAuth, async (req, res) => {
    const requestedEmail = String(req.params.email || '').trim().toLowerCase();
    const authEmail = String(req.user?.email || '').trim().toLowerCase();
    if (!requestedEmail || !authEmail || requestedEmail !== authEmail) {
        return res.status(403).json({ error: 'Acesso negado' });
    }
    try {
        const pedidos = await (0, orderService_1.getPedidosByEmail)(requestedEmail);
        const safePedidos = (pedidos || []).map((p) => ({
            id: p.id ?? undefined,
            order_nsu: p.order_nsu,
            slug: p.slug ?? null,
            amount: p.amount,
            status: p.status,
            payment_method: p.payment_method ?? null,
            items: p.items ?? [],
            paid_at: p.paid_at ?? null,
            paid_amount: p.paid_amount ?? null,
            transaction_nsu: p.transaction_nsu ?? null,
            receipt_url: p.receipt_url ?? null,
            created_at: p.created_at ?? null,
            updated_at: p.updated_at ?? null,
        }));
        return res.json({ success: true, pedidos: safePedidos });
    }
    catch (error) {
        console.error('[Payments] Erro ao consultar pedidos por email');
        return res.status(500).json({ error: 'Erro ao consultar pedidos' });
    }
});
exports.default = router;
//# sourceMappingURL=Payments.js.map