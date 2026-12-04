# Sentinelle237 — service de recommandation

Service interne (FastAPI) qui classe le fil « Pour toi ». Il est appelé uniquement par l'API Node et n'a pas besoin de domaine public.

## Fonctionnement

1. **Embeddings locaux.** Chaque nouvel article (titre et description) est transformé en vecteur de 384 dimensions par `paraphrase-multilingual-MiniLM-L12-v2`.
   - Le modèle est multilingue (FR/EN), au format ONNX quantifié, et tourne sur le CPU.
   - Il est téléchargé pendant la construction de l'image ; aucune donnée ne sort du serveur.
   - Les vecteurs sont stockés dans `reco_article_embeddings` (pgvector). Les nouveaux articles sont encodés toutes les 2 minutes.
2. **Étiquettes tirées des signaux des veilleurs.**

   | Signal | Étiquette |
   |---|---|
   | J'aime, Pertinent, partage, à lire plus tard, lecture ≥ 15 s | positif |
   | Pas intéressé, article passé en moins de 2,5 s | négatif |

   Les cas ambigus (lecture courte, simple ouverture) ne sont pas utilisés.
3. **Profil.** Chaque veilleur a un vecteur d'intérêt (moyenne des articles aimés), un vecteur de rejet, et des affinités par source et par thème.
4. **Ranker.** Une régression logistique pondère 9 variables :
   - proximité avec les articles aimés ;
   - proximité avec les articles écartés ;
   - affinité avec la source ;
   - affinité avec le thème ;
   - source suivie ;
   - source épinglée ;
   - fraîcheur ;
   - popularité ;
   - présence d'une image.

   L'entraînement se fait chaque nuit à 3 h 30 (heure de Douala), avec une validation temporelle (AUC). Un nouveau modèle n'est activé que s'il fait au moins aussi bien que les poids par défaut. Tant qu'il y a moins de 150 exemples, le fil utilise les poids par défaut.
5. **Fil.**
   - Il contient environ 85 % d'articles des flux suivis et 15 % de découvertes. Les découvertes viennent uniquement des flux du catalogue public (`is_suggestion`), jamais des sources privées d'autres veilleurs.
   - Une même source n'apparaît pas deux fois de suite.
   - Les articles déjà vus descendent, et ceux marqués « Pas intéressé » disparaissent.
   - Chaque article reçoit une raison, affichée dans le badge « Pourquoi cet article ? ».

## Déploiement (Coolify)

- **Build pack** : Dockerfile.
- **Base directory** : `/`, c'est-à-dire la racine du dépôt.
- **Dockerfile location** : `/reco/Dockerfile`. Les chemins `COPY` du Dockerfile partent de la racine du dépôt.
- **Port exposé** : `8000`. Aucun domaine public n'est nécessaire.
- Pour `DATABASE_URL` et `RECO_TOKEN`, décoche « Build Variable » (disponible au build) : ces secrets ne servent qu'à l'exécution.

## Variables d'environnement

| Variable | Obligatoire | Rôle |
|---|---|---|
| `DATABASE_URL` | oui | La même base que l'API. Les paramètres Prisma (`?schema=…`) sont ignorés. |
| `RECO_TOKEN` | oui | Jeton partagé avec l'API (en-tête `X-Reco-Token`). Mets une longue chaîne aléatoire. |
| `PORT` | non | Port d'écoute, 8000 par défaut. |
| `RECO_TRAIN_HOUR` / `RECO_TRAIN_MINUTE` | non | Heure de l'entraînement nocturne (3 h 30 par défaut). |
| `RECO_DISCOVERY_EVERY` | non | Une découverte toutes les N cartes (7 par défaut). |
| `RECO_MIN_SAMPLES` | non | Nombre minimal d'exemples avant d'entraîner (150 par défaut). |

Côté API Node, il faut ajouter :
- `RECO_URL` : l'adresse interne du service, par exemple `http://reco:8000` ;
- `RECO_TOKEN` : le même jeton que dans le service.

## Points d'accès (tous protégés par `X-Reco-Token`, sauf `/health`)

- `GET /health`
- `GET /recommend?user_id=…&offset=0&limit=20`
- `POST /users/{user_id}/reset`
- `POST /train`
- `POST /embed`
- `GET /stats?jours=14`

## Tests

```bash
pip install -r requirements.txt pytest
python -m pytest -q tests
```

Pour un essai local sans télécharger le modèle, lance le service avec `RECO_EMBEDDER=hashing`. Cet encodeur de secours est réservé aux tests.
