# POC Freshservice Auto-Reply

Proof of Concept pour suggérer automatiquement des réponses aux tickets Freshservice en utilisant l'historique des tickets résolus et OpenAI.

## 🎯 Fonctionnalités

- **Indexation complète** : Parcourt TOUS vos tickets résolus Freshservice (pas de limite)
- **Base de connaissances locale** : Stockage en JSON pour des recherches ultra-rapides
- **Scoring amélioré** : Similarité par mots-clés + tags (TF-IDF ready)
- **Génération IA** : Brouillon de réponse via OpenAI (gpt-4o-mini)
- **Prêt pour embeddings** : Architecture permettant d'ajouter facilement la recherche sémantique

## 🚀 Installation rapide

```bash
# 1. Installer les dépendances
npm install

# 2. Configurer les variables d'environnement
copy env.example .env
# Éditer .env avec vos clés API

# 3. Indexer vos tickets Freshservice (une seule fois)
npm run index

# 4. Suggérer une réponse pour un ticket
npm start 17993
```

## 📋 Prérequis

- Node.js 22+
- Compte Freshservice avec accès API v2
- Clé API OpenAI

## ⚙️ Configuration

Créez un fichier `.env` à la racine du projet :

```env
# Configuration Freshservice
FRESHSERVICE_BASE_URL=https://VOTRE_DOMAINE.freshservice.com
FRESHSERVICE_API_KEY=votre_api_key_freshservice

# Configuration OpenAI
OPENAI_API_KEY=sk-votre_api_key_openai

# Domaines internes du support (séparés par des virgules)
INTERNAL_SUPPORT_DOMAINS=uxco-management.com,uxco.com,it.uxco-management.com
```

### Obtenir votre API Key Freshservice

1. Connectez-vous à Freshservice
2. Allez dans **Profil** > **Paramètres de profil**
3. Cliquez sur **Voir la clé API**

## 📚 Utilisation

### 1. Indexation (première utilisation)

```bash
npm run index
```

Cette commande va :
- Parcourir **TOUS** les tickets résolus/fermés de Freshservice
- Extraire question + réponse pour chaque ticket
- Identifier les tags automatiquement
- Créer la base de connaissances dans `data/tickets_knowledge.json`

⏱️ **Durée** : ~5-10 minutes pour 1000 tickets (selon rate limits API)

💡 **À réindexer** : Quotidiennement ou hebdomadairement pour intégrer les nouveaux tickets

### 2. Suggérer une réponse

```bash
npm start 17993
```

Cette commande va :
1. Charger la base locale (instantané)
2. Récupérer le ticket actuel
3. Chercher les 3 tickets les plus similaires
4. Générer un brouillon de réponse avec OpenAI

⏱️ **Durée** : ~5-10 secondes (vs 30-60s avant l'indexation)

### 3. Afficher les statistiques

```bash
npm run stats
```

Affiche :
- Nombre de tickets indexés
- Date de dernière indexation
- Tags les plus fréquents
- Statistiques générales

## 🏗️ Architecture

```
src/
├── config.ts           # Chargement des variables d'environnement
├── freshservice.ts     # API Freshservice (récupération tickets/conversations)
├── indexTickets.ts     # Script d'indexation complète
├── searchTickets.ts    # Recherche de similarité dans la base locale
├── prompt.ts           # Construction des prompts OpenAI
├── suggestReply.ts     # Script principal CLI
└── stats.ts            # Affichage des statistiques

data/
└── tickets_knowledge.json  # Base de connaissances générée (ignorée par git)
```

## 🔍 Comment ça marche

### Phase 1 : Indexation (une fois)

```
Freshservice API
    ↓ Récupère tous les tickets résolus
[Script d'indexation]
    ↓ Extrait question + réponse + tags
data/tickets_knowledge.json
    (Des milliers de tickets)
```

### Phase 2 : Suggestion (à chaque nouveau ticket)

```
Ticket actuel #17993
    ↓ Analyse du texte + extraction tags
[Recherche locale] ← data/tickets_knowledge.json
    ↓ Trouve les 3 tickets les plus similaires
[OpenAI] ← Ticket actuel + 3 exemples similaires
    ↓ Génère le brouillon
Réponse suggérée 📝
```

## 📊 Avantages de l'indexation

| Avant (POC v1) | Après (version hybride) |
|----------------|------------------------|
| 50 tickets max | **Tous les tickets** |
| 50+ appels API | **2-3 appels API** |
| 30-60 secondes | **< 10 secondes** |
| Scoring basique | **Tags + mots-clés** |
| Pas de cache | **Base locale** |

## 🎯 Scoring de similarité

Le système utilise un scoring hybride :

1. **Mots communs** : Compte les mots identiques (score +1 par mot)
2. **Tags partagés** : Pondère les tags communs (score +3 par tag)
3. **Normalisation** : Ignore la casse et la ponctuation

Exemple :
```
Ticket actuel : "Problème paiement CB Paytweak urgent"
Tags : ['paiement', 'cb', 'paytweak', 'urgent']

Candidat A : "Erreur CB lors du paiement"
Tags : ['paiement', 'cb']
Score : 4 mots + 6 tags = 10 ✅

Candidat B : "Réinitialiser mot de passe VPN"
Tags : ['password', 'vpn']
Score : 0 mots + 0 tags = 0 ❌
```

## 🔮 Évolutions futures

### Court terme
- [x] Indexation complète
- [x] Base de connaissances locale
- [x] Scoring par tags
- [ ] Filtrage par catégorie de tickets
- [ ] Mise à jour incrémentale (nouveaux tickets uniquement)

### Moyen terme
- [ ] Embeddings OpenAI pour similarité sémantique
- [ ] Base vectorielle (Pinecone, ChromaDB, Weaviate)
- [ ] Cache des recherches fréquentes
- [ ] API REST pour intégration

### Long terme
- [ ] Fine-tuning du modèle sur vos tickets
- [ ] Interface web
- [ ] Suggestions en temps réel dans Freshservice
- [ ] Analyse de sentiment et priorisation

## 🐛 Dépannage

### "Base de connaissances introuvable"

```bash
# Lancez d'abord l'indexation
npm run index
```

### "Erreur 400 lors de la récupération"

L'API Freshservice a des rate limits. Le script inclut des pauses automatiques.

### "Aucun ticket similaire trouvé"

- Vérifiez que vous avez assez de tickets indexés
- Essayez de réduire le `minScore` dans `searchTickets.ts` (actuellement 2)
- Réindexez si vous avez ajouté de nouveaux tickets

### Améliorer la pertinence

1. **Ajoutez des tags personnalisés** dans `searchTickets.ts` et `indexTickets.ts`
2. **Augmentez le nombre de résultats** : dans `suggestReply.ts` ligne 83, changez `5` à `10`
3. **Réindexez régulièrement** pour intégrer les nouveaux tickets

## 📖 Exemples d'utilisation

### Indexation
```bash
$ npm run index

🚀 INDEXATION DES TICKETS FRESHSERVICE
═══════════════════════════════════════════════════════════════

✓ Configuration chargée
📥 Récupération de tous les tickets résolus...
   Page 1...
   ✓ 28 tickets résolus trouvés sur cette page (Total: 28)
   ...
✓ 523 tickets résolus récupérés au total

🔍 Extraction des questions/réponses...
✓ 523 tickets traités
✓ 487 tickets avec réponse du support

═══════════════════════════════════════════════════════════════
✅ INDEXATION TERMINÉE !
═══════════════════════════════════════════════════════════════

📊 Statistiques :
   - Tickets indexés : 487
   - Fichier : C:\freshTickets\data\tickets_knowledge.json
   - Taille : 2.45 MB
   - Date : 2024-11-16T15:30:00.000Z
```

### Suggestion
```bash
$ npm start 17993

🔍 Analyse du ticket #17993...

✓ Configuration chargée
✓ Chargement de la base de connaissances...
✓ Base chargée : 487 tickets indexés
   (dernière indexation : 16/11/2024 15:30:00)
✓ Récupération du ticket courant...
✓ Ticket courant récupéré : "TR: Rent Payment Catalina Alarcón"
✓ Recherche de tickets similaires...
✓ 3 tickets similaires trouvés
   Tickets les plus similaires : #17850 (score: 12), #17680 (score: 8), #17600 (score: 7)
   Tags identifiés : payment, rent
✓ Génération de la réponse avec OpenAI...

═══════════════════════════════════════════════════════════════
📝 BROUILLON DE RÉPONSE SUGGÉRÉE
═══════════════════════════════════════════════════════════════

[Réponse générée par OpenAI]

═══════════════════════════════════════════════════════════════

✅ Réponse générée avec succès !
📊 Tokens utilisés : 2456
```

## 📄 Licence

MIT

## 🤝 Support

Pour toute question ou amélioration, n'hésitez pas à créer une issue.
