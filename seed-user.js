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

async function seedUser() {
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
                
                // Chercher DATABASE_URL avec plusieurs patterns
                let match = trimmedLine.match(/^DATABASE_URL\s*=\s*(.+)$/);
                if (!match) {
                    // Essayer sans espaces
                    match = trimmedLine.match(/^DATABASE_URL=(.+)$/);
                }
                if (!match) {
                    // Essayer avec deux-points (format JSON-like)
                    match = trimmedLine.match(/^DATABASE_URL\s*:\s*(.+)$/);
                }
                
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
        console.error('   2. Ou passez-le en argument : npm run seed-user "postgresql://..."');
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

        // Données de l'utilisateur
        const userData = {
            phone: '237600000000',
            name: 'Harold',
            pin_hash: '1234',
            role: 'pro',
            balance: 50000
        };

        // Vérifier si l'utilisateur existe déjà
        const checkResult = await client.query(
            'SELECT phone, name, balance FROM users WHERE phone = $1',
            [userData.phone]
        );

        if (checkResult.rows.length > 0) {
            console.log('⚠️  L\'utilisateur existe déjà :');
            console.log(`   Phone: ${checkResult.rows[0].phone}`);
            console.log(`   Name: ${checkResult.rows[0].name}`);
            console.log(`   Balance: ${checkResult.rows[0].balance}`);
            
            // Mettre à jour l'utilisateur
            await client.query(
                `UPDATE users 
                 SET name = $1, pin_hash = $2, role = $3, balance = $4 
                 WHERE phone = $5`,
                [userData.name, userData.pin_hash, userData.role, userData.balance, userData.phone]
            );
            console.log('✅ Utilisateur mis à jour avec succès !');
        } else {
            // Insérer le nouvel utilisateur
            await client.query(
                `INSERT INTO users (phone, name, pin_hash, role, balance) 
                 VALUES ($1, $2, $3, $4, $5)`,
                [userData.phone, userData.name, userData.pin_hash, userData.role, userData.balance]
            );
            console.log('✅ Utilisateur créé avec succès !');
        }

        // Afficher les informations de l'utilisateur
        const result = await client.query(
            'SELECT phone, name, role, balance FROM users WHERE phone = $1',
            [userData.phone]
        );
        
        console.log('\n📊 Informations de l\'utilisateur :');
        const user = result.rows[0];
        console.log(`   Phone: ${user.phone}`);
        console.log(`   Name: ${user.name}`);
        console.log(`   Role: ${user.role}`);
        console.log(`   Balance: ${user.balance} FCFA`);

    } catch (error) {
        console.error('❌ Erreur lors de l\'insertion de l\'utilisateur :');
        console.error('   Message:', error.message);
        if (error.code) {
            console.error('   Code:', error.code);
        }
        process.exit(1);
    } finally {
        await client.end();
    }
}

seedUser();
