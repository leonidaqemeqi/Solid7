# Solid7 — suivi des issues

Branche migration. Relevé du 2 décembre 2026 : 52 issues, 49 ouvertes et 3 fermées. FAIT localement signifie réalisé et testé sur migration. À vérifier signifie que le travail du responsable reste à auditer.

## Parcours frontend et API

| Parcours | Frontend | API ou dépendance | Validation |
|---|---|---|---|
| Socle et rôles démo | #5 → #9 | #3 contrat, #4 health | Navigation des trois rôles |
| Dashboard | #13 → #27 | #21 KPI, #22 points, #24 dons | #45 |
| Offre de don | #14 → #28 | #25 création, #24 historique | #43 |
| Affectation | #36 | #22 points, #24 dons, #26 affectation | #43 |
| Planning | #15 → #35 | #23 liste, #30 réservation, #31 annulation | #44 |
| Analyse IA | #37 | #32 communications, #33 service interne, #34 analyse | #46, #50 |
| États UI | #47 | Tous les appels intégrés | #48 à #52 |

## Travail réalisé et suite

Tests HTTP ajoutés pour #4 et #25 dans backend/test_donations.py. Trois tests réussis sur SQLite temporaire. Validation de la catégorie, quantité, date, description et champs absents.

Suite API proposée : #22 (points de retrait), puis #26 (affectation), pour débloquer #36. Suite frontend : #5 puis #9.

## Inventaire complet

| Issue | Tâche | Assigné | GitHub | Avancement sur migration |
|---|---|---|---|---|
| [#1](https://github.com/leonidaqemeqi/Solid7/issues/1) | test issue | leonidaqemeqi | open | À vérifier avec le responsable. |
| [#2](https://github.com/leonidaqemeqi/Solid7/issues/2) | [TL-01] Confermare perimetro e responsabili | leonidaqemeqi | open | À vérifier avec le responsable. |
| [#3](https://github.com/leonidaqemeqi/Solid7/issues/3) | [API-01] Pubblicare il contratto API approvato e allineare i consumer | mouadronix | open | Contrat présent ; périmètre de 10 ou 12 endpoints à arbitrer. |
| [#4](https://github.com/leonidaqemeqi/Solid7/issues/4) | [BE-01] Avviare il server backend e aggiungere health check | mouadronix | open | FAIT localement. Health 200, démarrage documenté et test automatisé. |
| [#5](https://github.com/leonidaqemeqi/Solid7/issues/5) | [FE-01] Generare e configurare l'app Angular/Tailwind | federicodincecco-star | open | Partiel. Angular opérationnel, Tailwind à démontrer. |
| [#6](https://github.com/leonidaqemeqi/Solid7/issues/6) | [DB-01] Creare schema SQLite delle cinque tabelle | leonidaqemeqi | open | Schéma présent. Comparer les 11 tables au périmètre du ticket. |
| [#7](https://github.com/leonidaqemeqi/Solid7/issues/7) | [DA-S01] Specificare colonne e regole di generazione dei dati strutturati | micheleperrone23, christianlovano-arch | open | À vérifier avec le responsable. |
| [#8](https://github.com/leonidaqemeqi/Solid7/issues/8) | [DA-A01] Definire schema delle etichette e casi di test AI | lCama05, samuAIdeveloper | open | FAIT localement (11 déc), à confirmer avec l'équipe data. Intentions et champs par type proposés dans [ai-messaggi.md](ai-messaggi.md). |
| [#9](https://github.com/leonidaqemeqi/Solid7/issues/9) | [FE-02] Implementare navigazione e selettore demo dei ruoli | federicodincecco-star | open | Sélecteur et vues de rôles à créer. |
| [#10](https://github.com/leonidaqemeqi/Solid7/issues/10) | [DA-S02] Generare i CSV grezzi strutturati | micheleperrone23, christianlovano-arch | closed | Clôturé sur GitHub ; non réaudité localement. |
| [#11](https://github.com/leonidaqemeqi/Solid7/issues/11) | [DA-A02] Generare corpus AI sintetico | lCama05, samuAIdeveloper | open | FAIT localement (11 déc). Corpus synthétique de 38 messages avec valeurs attendues : `data-ai-engine/corpus_ai/corpus.json` (20 développement, 18 test). |
| [#12](https://github.com/leonidaqemeqi/Solid7/issues/12) | [DB-02] Creare inizializzazione DB e fixture minime | leonidaqemeqi | open | Initialisation présente. Fixtures minimales à vérifier. |
| [#13](https://github.com/leonidaqemeqi/Solid7/issues/13) | [FE-03] Costruire dashboard statica del Coordinatore | federicodincecco-star | open | À vérifier avec le responsable. |
| [#14](https://github.com/leonidaqemeqi/Solid7/issues/14) | [FE-04] Costruire form statico di inserimento donazione | federicodincecco-star | open | Formulaire de cinq champs livré en version connectée. Scénario mock non vérifié. |
| [#15](https://github.com/leonidaqemeqi/Solid7/issues/15) | [FE-05] Costruire lista statica dei turni | federicodincecco-star | open | À vérifier avec le responsable. |
| [#16](https://github.com/leonidaqemeqi/Solid7/issues/16) | [DA-A03] Implementare anonimizzazione deterministica | lCama05, samuAIdeveloper | open | FAIT localement (11 déc). `backend/app/ai/anonymizer.py` : e-mail, IBAN, CF, téléphones, adresses, noms ; 100 % masqués sur le corpus, tests unitaires. |
| [#17](https://github.com/leonidaqemeqi/Solid7/issues/17) | [DA-S03] Definire conversioni in kg e formule KPI | micheleperrone23, christianlovano-arch | closed | Clôturé sur GitHub ; non réaudité localement. |
| [#18](https://github.com/leonidaqemeqi/Solid7/issues/18) | [DA-S04] Implementare pulizia/normalizzazione dei CSV | micheleperrone23, christianlovano-arch | closed | Clôturé sur GitHub ; non réaudité localement. |
| [#19](https://github.com/leonidaqemeqi/Solid7/issues/19) | [DB-03] Implementare caricamento atomico dei CSV nel DB | leonidaqemeqi | open | Importeur présent. Atomicité et tests à confirmer. |
| [#20](https://github.com/leonidaqemeqi/Solid7/issues/20) | [DA-A04] Implementare estrazione regole/campi dal testo anonimizzato | lCama05, samuAIdeveloper | open | FAIT localement (11 déc). `backend/app/ai/extractor.py` (règles, sans service externe) : intention, catégories, kg, date limite, urgence, points, créneau, retard, familles. |
| [#21](https://github.com/leonidaqemeqi/Solid7/issues/21) | [BE-02] Implementare `GET /api/v1/kpi` | mouadronix | open | À vérifier avec le responsable. |
| [#22](https://github.com/leonidaqemeqi/Solid7/issues/22) | [BE-03] Implementare `GET /api/v1/punti-ritiro` | mouadronix | open | À vérifier avec le responsable. |
| [#23](https://github.com/leonidaqemeqi/Solid7/issues/23) | [BE-04] Implementare `GET /api/v1/turni` | mouadronix | open | À vérifier avec le responsable. |
| [#24](https://github.com/leonidaqemeqi/Solid7/issues/24) | [BE-05] Implementare `GET /api/v1/donazioni` | mouadronix | open | FAIT localement. Filtres état/destination combinables, vues donateur/coordinateur, liste vide et champs testés. Interface Angular /coordinateur/dons vérifiée avec filtres, réinitialisation et reprise après erreur. |
| [#25](https://github.com/leonidaqemeqi/Solid7/issues/25) | [BE-06] Implementare `POST /api/v1/donazioni` | mouadronix | open | FAIT localement. Création 201, IN_ATTESA, destination nulle, refus 422 et persistance testés. |
| [#26](https://github.com/leonidaqemeqi/Solid7/issues/26) | [BE-07] Implementare `PATCH /api/v1/donazioni/{id_donazione}/assegna` | mouadronix | open | À vérifier avec le responsable. |
| [#27](https://github.com/leonidaqemeqi/Solid7/issues/27) | [FE-06] Collegare dashboard ai tre endpoint di lettura | federicodincecco-star | open | À vérifier avec le responsable. |
| [#28](https://github.com/leonidaqemeqi/Solid7/issues/28) | [FE-07] Collegare form donazione al backend | federicodincecco-star | open | Partiel. Envoi réel et confirmation vérifiés ; détailler les erreurs de validation serveur. |
| [#29](https://github.com/leonidaqemeqi/Solid7/issues/29) | [DA-S05] Validare i CSV puliti prima dell'import | micheleperrone23, christianlovano-arch | open | À vérifier avec le responsable. |
| [#30](https://github.com/leonidaqemeqi/Solid7/issues/30) | [BE-08] Implementare `POST /api/v1/turni/{id_turno}/prenota` | mouadronix | open | À vérifier avec le responsable. |
| [#31](https://github.com/leonidaqemeqi/Solid7/issues/31) | [BE-09] Implementare `POST /api/v1/turni/{id_turno}/disdici` | mouadronix | open | À vérifier avec le responsable. |
| [#32](https://github.com/leonidaqemeqi/Solid7/issues/32) | [BE-10] Implementare `GET /api/v1/comunicazioni` | mouadronix | open | FAIT localement (11 déc). `GET /api/v1/comunicazioni` (filtres type/état/recherche, comptes), `test_communications.py`. |
| [#33](https://github.com/leonidaqemeqi/Solid7/issues/33) | [DA-A05] Esporre analisi AI come servizio interno | lCama05, samuAIdeveloper | open | FAIT localement (11 déc). Service interne au backend, exécuté à l'enregistrement et au démarrage ; erreurs conservées (`ai_analisi`). |
| [#34](https://github.com/leonidaqemeqi/Solid7/issues/34) | [BE-11] Implementare `POST /api/v1/ai/analizza-testo` e persistenza | mouadronix | open | FAIT localement (11 déc), chemin différent : `POST /api/v1/comunicazioni` + `/analizza` + `/revisione` ; persistance dans `ai_analisi`/`ai_revisioni` (migration 18). |
| [#35](https://github.com/leonidaqemeqi/Solid7/issues/35) | [FE-08] Collegare lista turni, prenotazione e disdetta | federicodincecco-star | open | À vérifier avec le responsable. |
| [#36](https://github.com/leonidaqemeqi/Solid7/issues/36) | [FE-09] Completare lista donazioni e assegnazione Coordinatore | federicodincecco-star | open | À vérifier avec le responsable. |
| [#37](https://github.com/leonidaqemeqi/Solid7/issues/37) | [FE-10] Completare schermata di analisi AI | federicodincecco-star | open | FAIT localement (11 déc). Page coordinateur « Messaggi e AI » : texte anonymisé, proposition, corrections, approbation/refus, historique ; vérifiée dans le navigateur (bureau et 375 px). |
| [#38](https://github.com/leonidaqemeqi/Solid7/issues/38) | [DA-S06] Produrre data dictionary e riepilogo di qualità | micheleperrone23, christianlovano-arch | open | Dictionnaire et rapport présents. Critères à vérifier. |
| [#39](https://github.com/leonidaqemeqi/Solid7/issues/39) | [DA-S07] Produrre riepilogo analitico e grafici riproducibili | micheleperrone23, christianlovano-arch | open | À vérifier avec le responsable. |
| [#40](https://github.com/leonidaqemeqi/Solid7/issues/40) | [DA-A06] Misurare qualità dell'estrazione sul corpus | lCama05, samuAIdeveloper | open | FAIT localement (11 déc). `data-ai-engine/valuta_estrazione.py` → `report_estrazione.md` : 94 % des champs corrects sur le jeu de test. |
| [#41](https://github.com/leonidaqemeqi/Solid7/issues/41) | [DB-04] Verificare inizializzazione DB e import da ambiente pulito | leonidaqemeqi | open | À vérifier avec le responsable. |
| [#42](https://github.com/leonidaqemeqi/Solid7/issues/42) | [DA-A07] Documentare privacy, limiti AI e revisione umana | lCama05, samuAIdeveloper | open | FAIT localement (11 déc). [ai-messaggi.md](ai-messaggi.md) : confidentialité, limites, règles de revue humaine. |
| [#43](https://github.com/leonidaqemeqi/Solid7/issues/43) | [INT-01] Collaudare il flusso donazione | mouadronix, federicodincecco-star | open | Partiel. Création et attente vérifiées, affectation à tester. |
| [#44](https://github.com/leonidaqemeqi/Solid7/issues/44) | [INT-02] Collaudare il flusso turni | mouadronix, federicodincecco-star | open | À vérifier avec le responsable. |
| [#45](https://github.com/leonidaqemeqi/Solid7/issues/45) | [INT-03] Collaudare dashboard KPI e alert | mouadronix, federicodincecco-star | open | À vérifier avec le responsable. |
| [#46](https://github.com/leonidaqemeqi/Solid7/issues/46) | [INT-04] Collaudare il flusso AI e l'assenza di PII | mouadronix | open | FAIT localement (11 déc). Tests : aucun texte brut, téléphone ou adresse e-mail en base ; flux complet testé (HTTP + navigateur). |
| [#47](https://github.com/leonidaqemeqi/Solid7/issues/47) | [FE-11] Correggere gli stati UI di caricamento, vuoto ed errore | federicodincecco-star | open | Partiel. États du formulaire et historique présents, autres vues à vérifier. |
| [#48](https://github.com/leonidaqemeqi/Solid7/issues/48) | [DOC-01] Aggiornare README con installazione e avvio locale | mouadronix, leonidaqemeqi, federicodincecco-star | open | Partiel. Guides frontend et backend présents, parcours global à vérifier. |
| [#49](https://github.com/leonidaqemeqi/Solid7/issues/49) | [DOC-02] Verificare assenza di segreti e dati reali nel repository | mouadronix, leonidaqemeqi, federicodincecco-star | open | À vérifier avec le responsable. |
| [#50](https://github.com/leonidaqemeqi/Solid7/issues/50) | [DEMO-AI-01] Provare la demo AI e preparare esempi sintetici | — | open | FAIT localement (11 déc). Exemples synthétiques (offre, bénévole, note) dans la boîte « Analyser un message » ; parcours essayé dans le navigateur. |
| [#51](https://github.com/leonidaqemeqi/Solid7/issues/51) | [DEMO-01] Provare la demo completa due volte | mouadronix, leonidaqemeqi, federicodincecco-star | open | À vérifier avec le responsable. |
| [#52](https://github.com/leonidaqemeqi/Solid7/issues/52) | [TL-03] Preparare la consegna e classificare il lavoro residuo | leonidaqemeqi | open | À vérifier avec le responsable. |

Les dons acceptés depuis /coordinateur/dons alimentent la collecte de catégorie correspondante. Le décompte est unique par don ; la collecte hygiène utilise le nombre d’unités saisi lors de l’acceptation. Vérifié sur SQLite temporaire.
