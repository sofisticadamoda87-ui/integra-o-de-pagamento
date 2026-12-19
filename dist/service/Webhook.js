"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleInfinitePayWebhook = handleInfinitePayWebhook;
const orderService_1 = require("./orderService");
async function handleInfinitePayWebhook(req, res) {
    const startTime = Date.now();
    try {
        const payload = (req.body || {});
        console.log('[Webhook] Recebido:', JSON.stringify({ order_nsu: payload.order_nsu, capture_method: payload.capture_method, transaction_nsu: payload.transaction_nsu }));
        if (!payload.order_nsu || typeof payload.order_nsu !== 'string') {
            console.error('[Webhook] ERRO: order_nsu não encontrado');
            return res.status(400).json({ success: false, message: 'order_nsu missing' });
        }
        const orderNsu = payload.order_nsu.trim();
        if (!orderNsu)
            return res.status(400).json({ success: false, message: 'order_nsu missing' });
        let existing = null;
        try {
            existing = await (0, orderService_1.getPedidoByOrderNsu)(orderNsu);
        }
        catch (e) {
            console.error('[Webhook] Falha ao consultar pedido:', { order_nsu: orderNsu });
            return res.status(500).json({ success: false, message: 'order lookup failed' });
        }
        if (!existing) {
            console.warn('[Webhook] Pedido não encontrado:', { order_nsu: orderNsu });
            return res.status(404).json({ success: false, message: 'order not found' });
        }
        // Amount validation: paid_amount must match order.amount when provided.
        if (typeof payload.paid_amount === 'number') {
            if (payload.paid_amount !== Number(existing.amount)) {
                console.error('[Webhook] Divergência de valor: não marcando como pago', { order_nsu: orderNsu });
                return res.status(422).json({ success: false, message: 'paid_amount mismatch' });
            }
        }
        // Idempotency: if already paid, only acknowledge same transaction; never overwrite different tx.
        if (existing.status === 'paid') {
            const sameTx = !payload.transaction_nsu || !existing.transaction_nsu || existing.transaction_nsu === payload.transaction_nsu;
            if (sameTx) {
                console.log(`[Webhook] Idempotente: pedido ${orderNsu} já pago`);
                return res.status(200).json({ success: true, message: 'already_paid' });
            }
            console.warn('[Webhook] Pedido já pago com transaction_nsu diferente; ignorando overwrite', { order_nsu: orderNsu });
            return res.status(409).json({ success: false, message: 'order already paid with different transaction' });
        }
        // Only pending -> paid transition is allowed by this webhook.
        if (existing.status !== 'pending') {
            console.warn('[Webhook] Status atual não permite marcação como pago', { order_nsu: orderNsu, status: existing.status });
            return res.status(409).json({ success: false, message: 'invalid status transition' });
        }
        const payment_method = payload.capture_method === 'credit_card' ? 'Crédito' :
            payload.capture_method === 'pix' ? 'PIX' :
                payload.capture_method === 'boleto' ? 'Boleto' :
                    (typeof payload.capture_method === 'string' ? payload.capture_method : undefined);
        console.log(`[Webhook] Atualizando pedido: ${orderNsu}`);
        const update = { status: 'paid' };
        if (payload.invoice_slug)
            update.slug = payload.invoice_slug;
        if (typeof payload.paid_amount === 'number')
            update.paid_amount = payload.paid_amount;
        if (payload.transaction_nsu)
            update.transaction_nsu = payload.transaction_nsu;
        if (payload.receipt_url)
            update.receipt_url = payload.receipt_url;
        if (payment_method)
            update.payment_method = payment_method;
        update.paid_at = new Date().toISOString();
        await (0, orderService_1.atualizarPedido)(orderNsu, update);
        console.log(`[Webhook] Pedido ${orderNsu} atualizado`);
        console.log(`[Webhook] Tempo total: ${Date.now() - startTime}ms`);
        return res.status(200).json({ success: true, message: null });
    }
    catch (error) {
        console.error('[Webhook] ERRO:', { message: error?.message });
        return res.status(500).json({ success: false, message: error?.message || 'Erro interno no webhook' });
    }
}
//# sourceMappingURL=Webhook.js.map