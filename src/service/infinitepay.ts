import { infinitePayClient } from './infinitePayClient';
import { env } from '../config/env';
import { PaymentCustomer, PaymentItem, priceToCents } from './paymentValidation';

export async function createPaymentLink(
  items: PaymentItem[],
  customer: PaymentCustomer,
  orderNsu: string,
  redirectUrl?: string
) {
  const customerData: {
    name: string;
    email: string;
    phone_number?: string;
  } = {
    name: customer.name.trim(),
    email: customer.email.trim().toLowerCase(),
  };
  
  if (customer.phone_number) {
    customerData.phone_number = customer.phone_number.trim();
  }

  const payload: {
    handle: string;
    items: Array<{ quantity: number; price: number; description: string }>;
    order_nsu: string;
    customer: typeof customerData;
    redirect_url?: string;
    webhook_url?: string;
  } = {
    handle: env.INFINITEPAY_HANDLE,
    items: items.map((item) => ({
      quantity: item.quantity,
      price: priceToCents(item.unit_price),
      description: item.description.slice(0, 200),
    })),
    order_nsu: orderNsu,
    customer: customerData,
  };

  // Só adiciona redirect_url se existir
  const finalRedirectUrl = redirectUrl || env.INFINITE_REDIRECT_URL;
  if (finalRedirectUrl) {
    payload.redirect_url = finalRedirectUrl;
  }

  // Só adiciona webhook_url se existir
  if (env.INFINITE_WEBHOOK_URL) {
    payload.webhook_url = env.INFINITE_WEBHOOK_URL;
  }

  const response = await infinitePayClient.post('/links', payload);
  const data = response.data;
  const paymentLink = data?.url || data?.link;

  if (typeof paymentLink !== 'string') {
    throw new Error('Resposta da Infinite Pay sem URL de pagamento');
  }

  let parsedLink: URL;
  try {
    parsedLink = new URL(paymentLink);
  } catch {
    throw new Error('Resposta da Infinite Pay contém uma URL inválida');
  }
  if (!['http:', 'https:'].includes(parsedLink.protocol)) {
    throw new Error('Resposta da Infinite Pay contém uma URL inválida');
  }

  return {
    payment_link: paymentLink,
    order_nsu: payload.order_nsu,
  };
}