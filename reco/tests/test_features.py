"""Tests unitaires de l'étiquetage et des variables (sans base de données)."""
from datetime import datetime, timedelta, timezone

import numpy as np

from app.features import UserState, featurize, label_pairs

T0 = datetime(2026, 12, 1, 10, tzinfo=timezone.utc)


def ev(kind, aid="a1", uid="u1", duree=None, minutes=0):
    return {"user_id": uid, "article_id": aid, "kind": kind, "duree_ms": duree, "ts": T0 + timedelta(minutes=minutes)}


def test_reaction_explicite_prioritaire():
    pairs = label_pairs([ev("passe", duree=500), ev("aime", minutes=1)])
    assert [(p.label, p.weight) for p in pairs] == [(1, 1.5)]


def test_pas_interesse_negatif():
    pairs = label_pairs([ev("lecture", duree=30000), ev("pas_interesse", minutes=2)])
    assert pairs[0].label == 0


def test_lecture_longue_positive_et_passe_rapide_negatif():
    pairs = label_pairs([ev("lecture", aid="a1", duree=20000), ev("passe", aid="a2", duree=800)])
    labels = {p.article_id: p.label for p in pairs}
    assert labels == {"a1": 1, "a2": 0}


def test_cas_ambigus_ignores():
    assert label_pairs([ev("lecture", duree=6000), ev("ouverture", aid="a2")]) == []


def test_profil_et_variables():
    st = UserState(4)
    art = {"flux_id": "f1", "cat": "economie", "embedding": np.array([1, 0, 0, 0], dtype=np.float32), "image": "x", "publie_at": T0}
    st.update(art, 1, 1.0)
    st.update(art, 1, 1.0)
    x = featurize(st, art, T0 + timedelta(hours=1), {"f1"}, set(), 3, st.pos_mean, st.neg_mean)
    sim_pos, sim_neg, src, cat, suivi, epingle, fraicheur, pop, image = x
    assert abs(sim_pos - 1.0) < 1e-6 and sim_neg == 0.0
    assert src > 0 and cat > 0 and suivi == 1.0 and epingle == 0.0
    assert 0.9 < fraicheur <= 1.0 and pop > 0 and image == 1.0
