"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createPaymentLink = createPaymentLink;
const infinitePayClient_1 = require("./infinitePayClient");
const env_1 = require("../config/env");
const paymentValidation_1 = require("./paymentValidation");
async function createPaymentLink(items, customer, orderNsu, redirectUrl) {
    const customerData = {
        name: customer.name.trim(),
        email: customer.email.trim().toLowerCase(),
    };
    if (customer.phone_number) {
        customerData.phone_number = customer.phone_number.trim();
    }
    const payload = {
        handle: env_1.env.INFINITEPAY_HANDLE,
        items: items.map((item) => ({
            quantity: item.quantity,
            price: (0, paymentValidation_1.priceToCents)(item.unit_price),
            description: item.description.slice(0, 200),
        })),
        order_nsu: orderNsu,
        customer: customerData,
    };
    // Só adiciona redirect_url se existir
    const finalRedirectUrl = redirectUrl || env_1.env.INFINITE_REDIRECT_URL;
    if (finalRedirectUrl) {
        payload.redirect_url = finalRedirectUrl;
    }
    // Só adiciona webhook_url se existir
    if (env_1.env.INFINITE_WEBHOOK_URL) {
        payload.webhook_url = env_1.env.INFINITE_WEBHOOK_URL;
    }
    const response = await infinitePayClient_1.infinitePayClient.post('/links', payload);
    const data = response.data;
    const paymentLink = data?.url || data?.link;
    if (typeof paymentLink !== 'string') {
        throw new Error('Resposta da Infinite Pay sem URL de pagamento');
    }
    let parsedLink;
    try {
        parsedLink = new URL(paymentLink);
    }
    catch {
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
//# sourceMappingURL=infinitepay.js.map