# Cauri IA : mise en service sur Coolify

Cauri IA rédige les notes de synthèse, de veille, d’alerte et de profil avec **Gemma 4 26B-A4B**. Le modèle tourne sur notre serveur, avec **Ollama**. Aucune donnée ne sort de l’infrastructure.

## Ce que fait l’API

Une demande de note entre dans une file, la table `notes_cauri`. L’API rédige une seule note à la fois, puisque le serveur n’a pas de carte graphique.

Pour chaque note, l’API :

1. choisit jusqu’à 30 articles selon la période, le thème, la zone, les sources et le sujet, sans doublons ;
2. lit les rubriques du modèle de l’utilisateur (titres d’un Word, lignes numérotées ou en capitales d’un PDF). Sans modèle, elle prend les rubriques du type de note ;
3. envoie à Ollama une consigne stricte : n’utiliser que les articles fournis, citer la source `[n]` après chaque fait, répondre au format JSON imposé ;
4. met la note dans le modèle, au même format :
   - **Word** : en-têtes, pieds de page et styles sont conservés. Chaque rubrique est remplie sous son titre et le texte d’exemple est retiré ;
   - **PDF** : la page 1 du modèle sert de papier à en-tête ;
5. envoie une notification push quand la note est prête.

Si l’API redémarre pendant une rédaction, la note repart dans la file. Si Ollama est arrêté, les notes attendent et partent dès son retour.

## 1. Créer le service Ollama

Dans Coolify, ouvre le même projet et le même environnement que l’API. Ensuite :

1. **+ New** → **Docker Compose Empty**, puis colle ce fichier :

```yaml
services:
  cauri-ollama:
    image: ollama/ollama:latest
    restart: unless-stopped
    volumes:
      - ollama:/root/.ollama
    environment:
      - OLLAMA_KEEP_ALIVE=15m
      - OLLAMA_NUM_PARALLEL=1
      - OLLAMA_MAX_LOADED_MODELS=1
      - OLLAMA_FLASH_ATTENTION=1
      - OLLAMA_KV_CACHE_TYPE=q8_0
    deploy:
      resources:
        limits:
          memory: 24g
    healthcheck:
      test: ["CMD", "ollama", "list"]
      interval: 30s
      timeout: 10s
      retries: 5
volumes:
  ollama:
```

2. N’ajoute **ni domaine ni port public**. Ollama n’a pas d’authentification et ne doit être joignable que par l’API.
3. Dans les réglages du service, coche **Connect to Predefined Network**. Sans cette case, l’API ne trouve pas le service : c’est la même erreur `ENOTFOUND` que pour le service de recommandation.
4. Clique sur **Deploy**.

## 2. Installer le modèle (une seule fois)

Ouvre le **Terminal** du conteneur `cauri-ollama` dans Coolify, puis lance :

```sh
ollama pull gemma4:26b
ollama list
```

Le téléchargement fait environ 17 Go. Il est conservé dans le volume `ollama` et survit aux redéploiements.

Pour vérifier que le modèle répond, depuis le même terminal :

```sh
ollama run gemma4:26b "Réponds en une phrase : qu'est-ce que la BEAC ?"
```

## 3. Relier l’API

Dans Coolify, onglet **Environment Variables** de l’API :

| Variable | Valeur | Rôle |
|---|---|---|
| `OLLAMA_URL` | `http://<nom-du-conteneur>:11434` | Copie le nom complet du conteneur affiché par Coolify (par exemple `cauri-ollama-abc123…`). |
| `CAURI_MODELE` | `gemma4:26b` | Modèle utilisé. |
| `CAURI_CONTEXTE` | `16384` | Taille du contexte. Facultatif. |
| `CAURI_MAX_ARTICLES` | `30` | Articles lus pour une note. Facultatif. |
| `CAURI_DELAI_MINUTES` | `25` | Durée maximale d’une rédaction. Facultatif. |

Ensuite :

1. Redéploie l’API.
2. Applique la migration : `npx prisma migrate deploy`. Elle crée la table `notes_cauri`.
3. Ouvre **Admin** → **Vue d’ensemble**. La carte **Cauri IA** doit afficher « Service Ollama : En ligne » et « gemma4:26b : Installé ».

Pour couper Cauri sans rien désinstaller, mets `CAURI_ACTIF=false` sur l’API.

## Mémoire et durée

| Élément | Valeur |
|---|---|
| Serveur | HP DL380 Gen9, 16 fils, 31 Gio de RAM, pas de GPU |
| Gemma 4 26B-A4B en Q4 | environ 17 Go, plus le cache de contexte (réduit de moitié par `OLLAMA_KV_CACHE_TYPE=q8_0`) |
| Rédaction d’une note | quelques minutes. La durée moyenne réelle s’affiche dans l’admin et sur l’écran Cauri. |

Si le serveur manque de mémoire (OOM dans les logs, l’API ou PostgreSQL ralentissent), passe à un modèle plus léger sans toucher au code :

```sh
ollama pull qwen3.5:9b
```

puis mets `CAURI_MODELE=qwen3.5:9b` sur l’API et redéploie.

## Avant la mise en production

- Vérifie la licence de Gemma 4 pour un usage institutionnel.
- Relis quelques notes réelles : le modèle peut mal interpréter un article. Chaque note porte la mention « À relire avant diffusion ».
