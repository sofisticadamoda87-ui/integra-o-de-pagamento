import { Router } from 'express';
import { createHash, randomUUID } from 'crypto';
import { createPaymentLink } from '../service/infinitepay';
import { DuplicateOrderError, getPedidoByOrderNsu, getPedidosByEmail, salvarPedido } from '../service/orderService';
import { PaymentValidationError, validatePaymentRequest } from '../service/paymentValidation';
import { handleInfinitePayWebhook } from '../service/Webhook';

const router = Router();
const LINK_CACHE_TTL_MS = 30_000;

interface PaymentLinkCacheEntry {
  link: string;
  order_nsu: string;
  totalCents: number;
  expires: number;
}

const cache = new Map<string, PaymentLinkCacheEntry>();

function getCacheKey(orderNsu: string, input: ReturnType<typeof validatePaymentRequest>): string {
  const keyData = JSON.stringify({
    order_nsu: orderNsu,
    items: input.items,
    customer: input.customer,
    return_url: input.returnUrl,
  });
  return createHash('sha256').update(keyData).digest('hex');
}

function cachePaymentLink(key: string, entry: PaymentLinkCacheEntry): void {
  cache.set(key, entry);
  const timer = setTimeout(() => {
    if (cache.get(key) === entry) {
      cache.delete(key);
    }
  }, LINK_CACHE_TTL_MS);
  timer.unref();
}

router.post('/create', async (req, res) => {
  let input: ReturnType<typeof validatePaymentRequest>;
  try {
    input = validatePaymentRequest(req.body);
  } catch (error) {
    if (error instanceof PaymentValidationError) {
      return res.status(400).json({ error: error.message });
    }
    console.error('[Payments] Erro inesperado ao validar solicitação:', error);
    return res.status(500).json({ error: 'Não foi possível processar a solicitação' });
  }

  const orderNsu = input.externalReference || `ORDER-${randomUUID()}`;
  const cacheKey = input.externalReference ? getCacheKey(orderNsu, input) : undefined;

  if (cacheKey) {
    const cached = cache.get(cacheKey);
    if (cached && Date.now() < cached.expires) {
      let existingOrder;
      try {
        existingOrder = await getPedidoByOrderNsu(cached.order_nsu);
      } catch (error) {
        console.error('[Payments] Falha ao verificar pedido em cache:', {
          order_nsu: cached.order_nsu,
          message: error instanceof Error ? error.message : 'Erro desconhecido',
        });
        return res.status(500).json({ error: 'Não foi possível verificar o pedido' });
      }

      if (
        existingOrder &&
        existingOrder.status === 'pending' &&
        existingOrder.amount === cached.totalCents
      ) {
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
    } else if (cached) {
      cache.delete(cacheKey);
    }
  }

  try {
    await salvarPedido({
      order_nsu: orderNsu,
      amount: input.totalCents,
      status: 'pending',
      customer: input.customer,
      items: input.items,
    });
  } catch (error) {
    if (error instanceof DuplicateOrderError) {
      return res.status(409).json({ error: error.message });
    }
    console.error('[Payments] Pedido não foi persistido:', { order_nsu: orderNsu });
    return res.status(500).json({ error: 'Não foi possível registrar o pedido' });
  }

  let result: Awaited<ReturnType<typeof createPaymentLink>>;
  try {
    result = await createPaymentLink(input.items, input.customer, orderNsu, input.returnUrl);
  } catch (error) {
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

router.post('/webhook', handleInfinitePayWebhook);

router.get('/orders/:email', async (req, res) => {
  const pedidos = await getPedidosByEmail(req.params.email);
  res.json({ success: true, pedidos });
});

export default router;