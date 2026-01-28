const dotenv = require('dotenv');
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

// Charger le fichier .env depuis le répertoire racine
const envPath = path.join(__dirname, '.env');
const result = dotenv.config({ path: envPath });

if (result.error) {
    console.error('⚠️  Avertissement : Impossible de charger le fichier .env');
    console.error('   ', result.error.message);
}

async function createTables() {
    // Vérifier d'abord les arguments de ligne de commande
    let databaseUrl = process.argv[2] || process.env.DATABASE_URL;
    
    // Si pas trouvé, essayer de lire directement depuis .env
    if (!databaseUrl) {
        try {
            const envContent = fs.readFileSync(envPath, 'utf8');
            console.log('📄 Lecture du fichier .env...');
            
            // Parser ligne par ligne (gérer CRLF et LF)
            const lines = envContent.split(/\r?\n/);
            for (const line of lines) {
                const trimmedLine = line.trim();
                // Ignorer les commentaires et les lignes vides
                if (!trimmedLine || trimmedLine.startsWith('#')) continue;
                
                // Chercher DATABASE_URL (avec ou sans espaces autour du =)
                const match = trimmedLine.match(/^DATABASE_URL\s*=\s*(.+)$/);
                if (match) {
                    databaseUrl = match[1].trim();
                    // Supprimer les guillemets si présents
                    databaseUrl = databaseUrl.replace(/^["']|["']$/g, '');
                    console.log('✅ DATABASE_URL trouvé dans .env');
                    break;
                }
            }
        } catch (err) {
            console.error('⚠️  Impossible de lire le fichier .env :', err.message);
        }
    }
    
    if (!databaseUrl) {
        console.error('❌ Erreur : DATABASE_URL n\'est pas défini');
        console.error('\n   Options :');
        console.error('   1. Vérifiez que votre fichier .env contient : DATABASE_URL=postgresql://...');
        console.error('   2. Ou passez-le en argument : npm run create-tables "postgresql://..."');
        console.error('   3. Ou définissez la variable d\'environnement : export DATABASE_URL=...');
        process.exit(1);
    }
    
    console.log('🔗 Connexion à la base de données...');

    const client = new Client({
        connectionString: databaseUrl,
    });

    try {
        await client.connect();
        console.log('✅ Connecté à la base de données');

        // Lire le fichier SQL
        const sql = fs.readFileSync(path.join(__dirname, 'create-tables.sql'), 'utf8');

        // Exécuter le SQL
        await client.query(sql);
        console.log('✅ Tables créées avec succès !');

        // Vérifier que les tables existent
        const result = await client.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name IN ('users', 'transactions')
        `);
        
        console.log('\n📊 Tables créées :');
        result.rows.forEach(row => {
            console.log(`   - ${row.table_name}`);
        });

    } catch (error) {
        console.error('❌ Erreur lors de la création des tables :');
        console.error('   Message:', error.message);
        if (error.code) {
            console.error('   Code:', error.code);
        }
        if (error.stack) {
            console.error('   Stack:', error.stack);
        }
        process.exit(1);
    } finally {
        await client.end();
    }
}

createTables();
