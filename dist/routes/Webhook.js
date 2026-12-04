"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleInfinitePayWebhook = handleInfinitePayWebhook;
const orderService_1 = require("../service/orderService");
async function handleInfinitePayWebhook(req, res) {
    const startTime = Date.now();
    try {
        const payload = req.body;
        console.log('[Webhook] Recebido:', JSON.stringify(payload, null, 2));
        if (!payload.order_nsu) {
            return res.status(400).json({ success: false, message: 'order_nsu missing' });
        }
        // Mapeia método de pagamento
        const payment_method = payload.capture_method === 'credit_card' ? 'Crédito' :
            payload.capture_method === 'pix' ? 'PIX' :
                payload.capture_method === 'boleto' ? 'Boleto' : payload.capture_method;
        await (0, orderService_1.atualizarPedido)(payload.order_nsu, {
            status: 'paid',
            slug: payload.invoice_slug,
            paid_amount: payload.paid_amount,
            transaction_nsu: payload.transaction_nsu,
            receipt_url: payload.receipt_url,
            payment_method: payment_method,
            paid_at: new Date().toISOString(),
        });
        console.log(`[Webhook] Pedido ${payload.order_nsu} atualizado em ${Date.now() - startTime}ms`);
        return res.status(200).json({ success: true, message: null });
    }
    catch (error) {
        console.error('[Webhook] Erro:', error);
        return res.status(400).json({ success: false, message: error.message });
    }
}
//# sourceMappingURL=Webhook.js.map