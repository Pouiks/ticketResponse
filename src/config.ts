import * as dotenv from 'dotenv';

// Charger les variables d'environnement
dotenv.config();

export interface Config {
    freshserviceBaseUrl: string;
    freshserviceApiKey: string;
    openAiApiKey: string;
    internalDomains: string[];
}

/**
 * Charge et valide la configuration depuis les variables d'environnement
 * @throws Error si une variable requise est manquante
 */
export function getConfig(): Config {
    const freshserviceBaseUrl = process.env.FRESHSERVICE_BASE_URL;
    const freshserviceApiKey = process.env.FRESHSERVICE_API_KEY;
    const openAiApiKey = process.env.OPENAI_API_KEY;
    const internalDomainsRaw = process.env.INTERNAL_SUPPORT_DOMAINS;

    // Validation des variables requises
    if (!freshserviceBaseUrl) {
        throw new Error(
            'FRESHSERVICE_BASE_URL est manquant dans les variables d\'environnement. ' +
            'Veuillez créer un fichier .env avec cette variable.'
        );
    }

    if (!freshserviceApiKey) {
        throw new Error(
            'FRESHSERVICE_API_KEY est manquant dans les variables d\'environnement. ' +
            'Veuillez créer un fichier .env avec cette variable.'
        );
    }

    if (!openAiApiKey) {
        throw new Error(
            'OPENAI_API_KEY est manquant dans les variables d\'environnement. ' +
            'Veuillez créer un fichier .env avec cette variable.'
        );
    }

    if (!internalDomainsRaw) {
        throw new Error(
            'INTERNAL_SUPPORT_DOMAINS est manquant dans les variables d\'environnement. ' +
            'Veuillez créer un fichier .env avec cette variable (domaines séparés par des virgules).'
        );
    }

    // Parser les domaines internes
    const internalDomains = internalDomainsRaw
        .split(',')
        .map((domain: string) => domain.trim())
        .filter((domain: string) => domain.length > 0);

    if (internalDomains.length === 0) {
        throw new Error(
            'INTERNAL_SUPPORT_DOMAINS doit contenir au moins un domaine.'
        );
    }

    return {
        freshserviceBaseUrl: freshserviceBaseUrl.replace(/\/$/, ''), // Retirer le slash final
        freshserviceApiKey,
        openAiApiKey,
        internalDomains,
    };
}

