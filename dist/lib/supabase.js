"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.supabase = void 0;
exports.checkSupabaseConnection = checkSupabaseConnection;
const supabase_js_1 = require("@supabase/supabase-js");
const env_1 = require("../config/env");
// ✅ Pool de conexões otimizado
exports.supabase = (0, supabase_js_1.createClient)(env_1.env.SUPABASE_URL, env_1.env.SUPABASE_SERVICE_ROLE, {
    auth: {
        persistSession: false, // ✅ Não persiste sessões (server-side)
        autoRefreshToken: false, // ✅ Desativa refresh automático
        detectSessionInUrl: false, // ✅ Não detecta sessão na URL
    },
    db: {
        schema: 'public',
    },
    global: {
        headers: {
            'X-Connection-Pool': 'keep-alive', // ✅ Mantém conexão viva
        },
    },
    // ✅ Timeouts otimizados
    realtime: {
        params: {
            eventsPerSecond: 10, // Limita eventos (se não usa realtime)
        },
    },
});
// ✅ Opcional: função para verificar conexão (útil para warmup)
async function checkSupabaseConnection() {
    const { error } = await exports.supabase.from('orders').select('count', { count: 'exact', head: true });
    if (error) {
        console.error('❌ Supabase connection failed:', error.message);
        return false;
    }
    return true;
}
//# sourceMappingURL=supabase.js.map