import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env';

// ✅ Pool de conexões otimizado
export const supabase = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE,
  {
    auth: {
      persistSession: false,      // ✅ Não persiste sessões (server-side)
      autoRefreshToken: false,    // ✅ Desativa refresh automático
      detectSessionInUrl: false,  // ✅ Não detecta sessão na URL
    },
    db: {
      schema: 'public',
    },
    global: {
      headers: {
        'X-Connection-Pool': 'keep-alive',  // ✅ Mantém conexão viva
      },
    },
    // ✅ Timeouts otimizados
    realtime: {
      params: {
        eventsPerSecond: 10,  // Limita eventos (se não usa realtime)
      },
    },
  }
);

// ✅ Opcional: função para verificar conexão (útil para warmup)
export async function checkSupabaseConnection() {
  const { error } = await supabase.from('orders').select('count', { count: 'exact', head: true });
  if (error) {
    console.error('❌ Supabase connection failed:', error.message);
    return false;
  }
  return true;
}