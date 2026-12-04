"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const crypto_1 = require("crypto");
const infinitepay_1 = require("../service/infinitepay");
const orderService_1 = require("../service/orderService");
const paymentValidation_1 = require("../service/paymentValidation");
const Webhook_1 = require("../service/Webhook");
const router = (0, express_1.Router)();
const LINK_CACHE_TTL_MS = 30000;
const cache = new Map();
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
    try {
        await (0, orderService_1.salvarPedido)({
            order_nsu: orderNsu,
            amount: input.totalCents,
            status: 'pending',
            customer: input.customer,
            items: input.items,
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
            expires: Date.now() + LINK_CACHE_TTL_MS,
        });
    }
    return res.json({
        success: true,
        payment_link: result.payment_link,
        order_nsu: orderNsu,
        total: input.totalCents / 100,
    });
});
router.post('/webhook', Webhook_1.handleInfinitePayWebhook);
router.get('/orders/:email', async (req, res) => {
    const pedidos = await (0, orderService_1.getPedidosByEmail)(req.params.email);
    res.json({ success: true, pedidos });
});
exports.default = router;
//# sourceMappingURL=Payments.js.map