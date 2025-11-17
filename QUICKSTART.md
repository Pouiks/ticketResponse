# Guide de démarrage rapide

## Installation en 4 étapes

### 1. Installer les dépendances

```bash
npm install
```

### 2. Configurer les variables d'environnement

Copiez le fichier `env.example` en `.env` :

```bash
# Sur Windows PowerShell
Copy-Item env.example .env

# Sur Linux/Mac
cp env.example .env
```

Puis éditez le fichier `.env` avec vos vraies clés :

```env
FRESHSERVICE_BASE_URL=https://VOTRE_DOMAINE.freshservice.com
FRESHSERVICE_API_KEY=votre_api_key_freshservice
OPENAI_API_KEY=sk-votre_api_key_openai
INTERNAL_SUPPORT_DOMAINS=uxco-management.com,uxco.com,it.uxco-management.com
```

### 3. Compiler le TypeScript

```bash
npm run build
```

### 4. Exécuter avec un ticket ID

```bash
npm start 17993
```

## Exemple de sortie

```
🔍 Analyse du ticket #17993...

✓ Configuration chargée
✓ Récupération du ticket courant...
✓ Ticket courant récupéré : "Problème de paiement par carte"
✓ Récupération des tickets résolus...
✓ 50 tickets résolus récupérés
✓ Analyse des tickets résolus...
✓ 42 tickets avec réponses support trouvés
✓ 3 tickets similaires sélectionnés
   Tickets les plus similaires : #17850, #17723, #17680
✓ Génération de la réponse avec OpenAI...

═══════════════════════════════════════════════════════════════
📝 BROUILLON DE RÉPONSE SUGGÉRÉE
═══════════════════════════════════════════════════════════════

Bonjour,

Merci de nous avoir contactés concernant votre problème de paiement.

Pour vous aider au mieux, pourriez-vous me préciser :
- Le numéro de référence de votre commande
- La date de la transaction
- Les 4 derniers chiffres de votre carte bancaire

Dès réception de ces informations, je pourrai vérifier avec notre service 
comptabilité et vous apporter une réponse rapide.

Bien cordialement,
L'équipe Support

═══════════════════════════════════════════════════════════════

✅ Réponse générée avec succès !
📊 Tokens utilisés : 2845
```

## Dépannage

### Erreur "Cannot find module"

Assurez-vous d'avoir exécuté `npm install` avant de compiler.

### Erreur "FRESHSERVICE_BASE_URL est manquant"

Vérifiez que votre fichier `.env` existe bien à la racine du projet et qu'il contient toutes les variables requises.

### Erreur API Freshservice

- Vérifiez que votre API key est valide
- Vérifiez que l'URL de base est correcte (doit se terminer par `.freshservice.com`)
- Vérifiez que vous avez les permissions nécessaires pour accéder aux tickets

### Erreur OpenAI

- Vérifiez que votre clé API OpenAI est valide
- Vérifiez que vous avez des crédits disponibles sur votre compte OpenAI

