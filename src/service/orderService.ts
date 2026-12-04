import { supabase } from '../lib/supabase';

export interface OrderData {
  order_nsu: string;
  slug?: string;
  amount: number;
  status: string;
  payment_method?: string;
  customer?: { name?: string; email?: string };
  items?: any[];
  paid_at?: string | null;
  paid_amount?: number;
  transaction_nsu?: string;
  receipt_url?: string;
}

export class DuplicateOrderError extends Error {}

export async function salvarPedido(orderData: OrderData) {
  const { data, error } = await supabase
    .from('orders')
    .insert({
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
    })
    .select()
    .single();

  if (error?.code === '23505') {
    throw new DuplicateOrderError('Pedido com este identificador já existe');
  }
  if (error) {
    console.error('[salvarPedido] Falha ao persistir pedido:', {
      order_nsu: orderData.order_nsu,
      code: error.code,
      message: error.message,
    });
    throw new Error('Falha ao persistir pedido');
  }

  return { success: true, order_nsu: data.order_nsu, id: data.id };
}

// ✅ CORRIGIDO: removeu .select().single() que causava erro
export async function atualizarPedido(order_nsu: string, updates: Partial<OrderData>) {
  const { error } = await supabase
    .from('orders')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('order_nsu', order_nsu);

  if (error) {
    console.error(`[atualizarPedido] Erro ao atualizar ${order_nsu}:`, error);
    throw new Error(error.message);
  }
  
  console.log(`[atualizarPedido] Pedido ${order_nsu} atualizado com sucesso`);
  return { success: true, order_nsu };
}

export async function getPedidosByEmail(email: string) {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('customer_email', email.toLowerCase().trim())
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data || [];
}

// Função adicional: buscar pedido por order_nsu (útil para debug)
export async function getPedidoByOrderNsu(order_nsu: string) {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('order_nsu', order_nsu)
    .single();

  if (error && error.code !== 'PGRST116') { // PGRST116 = not found
    throw new Error(error.message);
  }
  
  
  return data || null;
}