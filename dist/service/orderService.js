"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DuplicateOrderError = void 0;
exports.salvarPedido = salvarPedido;
exports.getPedidoByOrderNsu = getPedidoByOrderNsu;
exports.getPedidosByEmail = getPedidosByEmail;
exports.atualizarPedido = atualizarPedido;
const supabase_1 = require("../lib/supabase");
class DuplicateOrderError extends Error {
}
exports.DuplicateOrderError = DuplicateOrderError;
function isMissingColumnError(error) {
    const msg = String(error?.message || '').toLowerCase();
    const code = String(error?.code || '').toUpperCase();
    // 42703 = undefined_column (Postgres), PGRST204 = column not found in schema cache (PostgREST).
    return code === '42703' || code === 'PGRST204' || (msg.includes('column') && (msg.includes('does not exist') || msg.includes('not found') || msg.includes('schema cache')));
}
async function salvarPedido(orderData) {
    const basePayload = {
        order_nsu: orderData.order_nsu,
        slug: orderData.slug,
        amount: orderData.amount,
        status: orderData.status,
        payment_method: orderData.payment_method,
        customer_name: orderData.customer?.name || null,
        customer_email: orderData.customer?.email || null,
        items: orderData.items || [],
        paid_at: orderData.paid_at || null,
        paid_amount: orderData.paid_amount,
        transaction_nsu: orderData.transaction_nsu,
        receipt_url: orderData.receipt_url,
        updated_at: new Date().toISOString(),
    };
    const payloadWithToken = {
        ...basePayload,
        user_id: orderData.user_id ?? null,
        guest_token_hash: orderData.guest_token_hash ?? null,
    };
    let { data, error } = await supabase_1.supabase.from('orders').insert(payloadWithToken).select().single();
    // Backward-compat if migration (user_id/guest_token_hash) not applied yet.
    if (error && isMissingColumnError(error)) {
        ({ data, error } = await supabase_1.supabase.from('orders').insert(basePayload).select().single());
    }
    if (error?.code === '23505') {
        throw new DuplicateOrderError('Pedido com este identificador já existe');
    }
    if (error) {
        console.error('[Supabase] Falha ao salvar pedido:', { code: error.code, message: error.message });
        throw new Error('Falha ao persistir pedido');
    }
    return data;
}
async function getPedidoByOrderNsu(orderNsu) {
    const { data, error } = await supabase_1.supabase
        .from('orders')
        .select('*')
        .eq('order_nsu', orderNsu)
        .maybeSingle();
    if (error) {
        console.error('[Supabase] Falha ao buscar pedido por NSU:', { code: error.code, message: error.message });
        throw new Error('Falha ao consultar pedido');
    }
    return data;
}
async function getPedidosByEmail(email) {
    const { data, error } = await supabase_1.supabase
        .from('orders')
        .select('*')
        .eq('customer_email', email)
        .order('created_at', { ascending: false });
    if (error) {
        console.error('[Supabase] Falha ao buscar pedidos por email:', { code: error.code, message: error.message });
        throw new Error('Falha ao consultar pedidos');
    }
    return data || [];
}
async function atualizarPedido(orderNsu, updateData) {
    const payload = { ...updateData, updated_at: new Date().toISOString() };
    const { data, error } = await supabase_1.supabase
        .from('orders')
        .update(payload)
        .eq('order_nsu', orderNsu)
        .select()
        .maybeSingle();
    if (error) {
        // Backward-compat fallback when newer columns are missing in DB (migration not applied yet).
        if (isMissingColumnError(error)) {
            const fallbackPayload = { ...payload };
            const removable = ['slug', 'transaction_nsu', 'receipt_url', 'paid_amount', 'paid_at', 'payment_method', 'guest_token_hash', 'user_id'];
            for (const key of removable)
                delete fallbackPayload[key];
            const retry = await supabase_1.supabase
                .from('orders')
                .update(fallbackPayload)
                .eq('order_nsu', orderNsu)
                .select()
                .maybeSingle();
            if (retry.error) {
                console.error('[Supabase] Falha ao atualizar pedido (fallback):', { code: retry.error.code, message: retry.error.message, orderNsu });
                throw new Error('Falha ao atualizar pedido');
            }
            return retry.data;
        }
        console.error('[Supabase] Falha ao atualizar pedido:', { code: error.code, message: error.message, orderNsu });
        throw new Error('Falha ao atualizar pedido');
    }
    return data;
}
//# sourceMappingURL=orderService.js.map