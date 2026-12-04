"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentValidationError = void 0;
exports.priceToCents = priceToCents;
exports.validatePaymentRequest = validatePaymentRequest;
class PaymentValidationError extends Error {
}
exports.PaymentValidationError = PaymentValidationError;
const MAX_INTEGER_AMOUNT = 2147483647;
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function priceToCents(value) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw new PaymentValidationError('Preço inválido');
    }
    const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(value.toString());
    if (!match) {
        throw new PaymentValidationError('Preço deve ter no máximo duas casas decimais');
    }
    const wholeReais = Number(match[1]);
    const cents = Number((match[2] || '').padEnd(2, '0') || '0');
    const amount = wholeReais * 100 + cents;
    if (!Number.isSafeInteger(amount) || amount > MAX_INTEGER_AMOUNT) {
        throw new PaymentValidationError('Preço fora do limite permitido');
    }
    return amount;
}
function validatePaymentRequest(body) {
    if (!isRecord(body)) {
        throw new PaymentValidationError('Corpo da solicitação inválido');
    }
    if (!Array.isArray(body.items) || body.items.length === 0) {
        throw new PaymentValidationError('Carrinho vazio');
    }
    if (!isRecord(body.customer)) {
        throw new PaymentValidationError('Dados do cliente obrigatórios');
    }
    const name = body.customer.name;
    const email = body.customer.email;
    const phoneNumber = body.customer.phone_number;
    if (typeof name !== 'string' || name.trim().length === 0) {
        throw new PaymentValidationError('Nome obrigatório');
    }
    if (typeof email !== 'string' ||
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        throw new PaymentValidationError('E-mail inválido');
    }
    if (phoneNumber !== undefined && phoneNumber !== null && typeof phoneNumber !== 'string') {
        throw new PaymentValidationError('Telefone inválido');
    }
    let externalReference;
    if (body.external_reference !== undefined && body.external_reference !== null && body.external_reference !== '') {
        if (typeof body.external_reference !== 'string' || body.external_reference.trim().length === 0) {
            throw new PaymentValidationError('Identificador externo inválido');
        }
        externalReference = body.external_reference.trim();
    }
    let returnUrl;
    if (body.return_url !== undefined && body.return_url !== null && body.return_url !== '') {
        if (typeof body.return_url !== 'string') {
            throw new PaymentValidationError('URL de retorno inválida');
        }
        const candidateUrl = body.return_url.trim();
        try {
            const parsedUrl = new URL(candidateUrl);
            if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
                throw new Error('Unsupported protocol');
            }
        }
        catch {
            throw new PaymentValidationError('URL de retorno inválida');
        }
        returnUrl = candidateUrl;
    }
    let totalCents = 0;
    const items = body.items.map((item) => {
        if (!isRecord(item)) {
            throw new PaymentValidationError('Item inválido');
        }
        if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
            throw new PaymentValidationError('Quantidade deve ser um inteiro positivo');
        }
        if (typeof item.description !== 'string' || item.description.trim().length === 0) {
            throw new PaymentValidationError('Descrição do item inválida');
        }
        const unitPriceCents = priceToCents(item.unit_price);
        const lineTotalCents = unitPriceCents * item.quantity;
        totalCents += lineTotalCents;
        if (!Number.isSafeInteger(lineTotalCents) || totalCents > MAX_INTEGER_AMOUNT) {
            throw new PaymentValidationError('Total do pedido fora do limite permitido');
        }
        return {
            quantity: item.quantity,
            unit_price: item.unit_price,
            description: item.description.slice(0, 200),
        };
    });
    const customer = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
    };
    const normalizedPhone = typeof phoneNumber === 'string' ? phoneNumber.trim() : '';
    if (normalizedPhone) {
        customer.phone_number = normalizedPhone;
    }
    return {
        items,
        customer,
        externalReference,
        returnUrl,
        totalCents,
    };
}
//# sourceMappingURL=paymentValidation.js.map