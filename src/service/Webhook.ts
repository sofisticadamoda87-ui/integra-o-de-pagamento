import { Request, Response } from 'express';
import { atualizarPedido } from './orderService';

interface InfinitePayWebhookPayload {
  invoice_slug: string;
  amount: number;
  paid_amount: number;
  installments: number;
  capture_method: 'credit_card' | 'pix' | 'boleto';
  transaction_nsu: string;
  order_nsu: string;
  receipt_url: string;
  items: any[];
}

export async function handleInfinitePayWebhook(req: Request, res: Response) {
  const startTime = Date.now();
  
  try {
    const payload = req.body as InfinitePayWebhookPayload;
    console.log('[Webhook] Recebido:', JSON.stringify(payload, null, 2));

    // Validação do order_nsu
    if (!payload.order_nsu) {
      console.error('[Webhook] ERRO: order_nsu não encontrado');
      return res.status(400).json({ success: false, message: 'order_nsu missing' });
    }

    // Mapeia método de pagamento
    const payment_method =
      payload.capture_method === 'credit_card' ? 'Crédito' :
      payload.capture_method === 'pix' ? 'PIX' :
      payload.capture_method === 'boleto' ? 'Boleto' : payload.capture_method;

    console.log(`[Webhook] Atualizando pedido: ${payload.order_nsu}`);
    console.log(`[Webhook] Dados: status=paid, paid_amount=${payload.paid_amount}, payment_method=${payment_method}`);

    // Atualiza o pedido no banco
    const result = await atualizarPedido(payload.order_nsu, {
      status: 'paid',
      slug: payload.invoice_slug,
      paid_amount: payload.paid_amount,
      transaction_nsu: payload.transaction_nsu,
      receipt_url: payload.receipt_url,
      payment_method: payment_method,
      paid_at: new Date().toISOString(),
    });

    console.log(`[Webhook] ✅ Pedido ${payload.order_nsu} atualizado com sucesso!`);
    console.log(`[Webhook] Tempo total: ${Date.now() - startTime}ms`);
    
    return res.status(200).json({ success: true, message: null });
    
  } catch (error: any) {
    console.error('[Webhook] ❌ ERRO DETALHADO:', {
      message: error.message,
      stack: error.stack,
    });
    
    return res.status(400).json({ 
      success: false, 
      message: error.message || 'Erro interno no webhook' 
    });
  }
}