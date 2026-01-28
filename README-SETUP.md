# Instructions pour exécuter le seed

## Option 1 : Avec le DATABASE_URL en argument

```bash
npm run seed-user "votre-database-url-complet"
```

## Option 2 : Avec une variable d'environnement

### Windows (PowerShell)
```powershell
$env:DATABASE_URL="votre-database-url-complet"
npm run seed-user
```

### Windows (CMD)
```cmd
set DATABASE_URL=votre-database-url-complet
npm run seed-user
```

### Linux/Mac
```bash
export DATABASE_URL="votre-database-url-complet"
npm run seed-user
```

## Option 3 : Vérifier le format de votre .env

Assurez-vous que votre fichier `.env` contient exactement :
```
DATABASE_URL=postgresql://user:password@host:port/database
```

Sans guillemets, sans espaces autour du `=`.
