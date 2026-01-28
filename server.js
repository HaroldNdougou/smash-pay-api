const express = require('express');
const { Pool } = require('pg');
const path = require('path');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

// 1. DÉCLARATION DE L'URL EN PREMIER
const databaseUrl = "postgresql://neondb_owner:npg_mW8fRFNz7yvo@ep-damp-pine-agwdz2i8.c-2.eu-central-1.aws.neon.tech/neondb?sslmode=require";

// 2. CONFIGURATION OPTIMISÉE DU POOL (Vitesse +++ )
const pool = new Pool({ 
    connectionString: databaseUrl, 
    ssl: { rejectUnauthorized: false },
    max: 10, // Garde des lignes ouvertes
    idleTimeoutMillis: 30000, 
    connectionTimeoutMillis: 5000, 
});

app.use(cors());
app.use(express.json());

// --- GESTION DES SOCKETS ---
io.on('connection', (socket) => {
    console.log('📱 App connectée');
    socket.on('register', (phone) => {
        socket.join(phone);
        console.log(`📡 Signal actif pour : ${phone}`);
    });
    socket.on('disconnect', () => console.log('❌ App déconnectée'));
});

// --- ROUTES ---

// 1. Récupérer le solde (Ultra rapide)
app.get('/api/user/:phone', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT phone, name, role, balance FROM users WHERE phone = $1', 
            [req.params.phone]
        );
        res.json(result.rows[0] || { error: 'Non trouvé' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// 2. Transfert d'argent (Logique Optimisée)
app.post('/api/transfer', async (req, res) => {
    const { senderPhone, receiverPhone, amount } = req.body;
    const total = parseInt(amount) + 10;
    const client = await pool.connect();

    try {
        // UNE SEULE REQUÊTE qui fait tout : Vérifie, Débite, Crédite
        const query = `
            WITH debit AS (
                UPDATE users SET balance = balance - $1 
                WHERE phone = $2 AND balance >= $1 
                RETURNING balance
            ),
            credit AS (
                UPDATE users SET balance = balance + $3 
                WHERE phone = $4 
                RETURNING balance
            )
            INSERT INTO transactions (sender_phone, receiver_phone, amount, type)
            SELECT $2, $4, $3, 'transfer'
            FROM debit, credit
            RETURNING (SELECT balance FROM credit) as new_pro_balance;
        `;

        const result = await client.query(query, [total, senderPhone, amount, receiverPhone]);

        if (result.rows.length === 0) throw new Error("Échec (Solde ou compte)");

        // ON RÉPOND TOUT DE SUITE AU CLIENT
        res.json({ success: true });

        // On lance la voix en parallèle (async)
        io.to(receiverPhone).emit('payment_received', {
            amount,
            newBalance: result.rows[0].new_pro_balance,
            sender: senderPhone
        });

    } catch (e) {
        res.status(400).json({ error: e.message });
    } finally {
        client.release();
    }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Serveur en ligne sur le port ${PORT}`);
});