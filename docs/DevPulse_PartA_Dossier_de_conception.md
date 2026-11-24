# PARTIE A — DOSSIER DE CONCEPTION DEVPULSE

**DevPulse — API & Application Monitoring Platform** · Version 1.0 du dossier · 24 novembre 2026

> Ce dossier précède et justifie le master prompt (Partie B, fichier distinct). Les sections techniques normatives (DDL, endpoints, contrats WebSocket, moteur, sécurité, tests, phases) sont rédigées **en anglais technique, à l'identique de la Partie B**, afin qu'aucune divergence n'existe entre ce que tu valides ici et ce qu'Antigravity exécutera.

Sources citées : **[MP]** master prompt · **[W]** notes Word (`projet_collab_notes.docx`) · **[A2]** analyse « Structure finale du projet » · **[A3]** analyse « Architecture cible de DevPulse » · **[IMG]** capture Flowbite.

---

## 0. Statut, décisions validées et points à valider

### 0.1 Décisions validées par toi pendant cette session

| # | Sujet | Décision | Conséquence |
|---|---|---|---|
| D1 | Temps réel | **WebSocket + STOMP** (suit [W]) | Le master prompt initial (SSE) est amendé ; REST + PostgreSQL restent la source de vérité. |
| D2 | Propriété des données | **Monitors privés par utilisateur** | Destinations temps réel par utilisateur, contrôle d'accès par propriétaire, 404 sur ressource étrangère. |
| D3 | Collecte | **Externe uniquement** dans le MVP | « Request volume » = nombre de checks ; « Top endpoints lents » = monitors les plus lents. Instrumentation interne = extension. |
| D4 | Livrable | **Un master prompt unique** par phases | Les phases 1 à 11 du [MP] sont conservées avec critères d'acceptation et « gates ». |

### 0.2 Décisions d'architecte à valider (non issues des documents — signalées comme telles)

| # | Décision | Justification | Réversibilité |
|---|---|---|---|
| A1 | Colonne `users.role` au lieu des tables `roles` / `user_roles` ([A2]) | Deux rôles mutuellement exclusifs : une relation N-N serait « artificielle » ([MP] §8). | Facile (migration additive). |
| A2 | Destinations `/user/queue/*` au lieu de `/topic/*` ([A2]) | Avec des monitors privés, un topic partagé fuiterait des données entre utilisateurs. | Structurelle — à garder. |
| A3 | Événement unique `MONITOR_STATUS_CHANGED` (au lieu de `MONITOR_UP`/`MONITOR_DOWN`/`LATENCY_HIGH`) ; `NEW_ALERT` renommé `ALERT_CREATED` | [A2] utilise les deux nomenclatures ; une seule est cohérente avec l'interface TypeScript donnée en exemple. | Facile. |
| A4 | Inscription **sur invitation uniquement** ; premier ADMIN créé depuis des variables d'environnement | [W] demande « Invite users » ; [A3] cite une page Register ; on évite l'inscription publique (surface d'abus). | Facile (ajout futur d'une inscription ouverte). |
| A5 | Tables ajoutées : `user_invitations`, `refresh_tokens`, `incident_events` | Respectivement invitations, rotation/révocation des refresh tokens, timeline d'incident exigée par [A2] §3.2 (« Timeline »). | Faciles. |
| A6 | UUID pour les identifiants métier | Évite l'énumération ; l'exemple `monitorId: 12` de [A2] n'est qu'illustratif. | Moyenne. |
| A7 | Suppression douce des monitors | L'historique des incidents doit être conservé ([W]). | Facile. |
| A8 | ADMIN : lecture seule transverse (`scope=all`), jamais de modification des données d'autrui | Compatible avec « ADMIN gère les utilisateurs » ([W]) sans casser l'isolation. | Facile. |
| A9 | Valeurs par défaut (voir §2.4) | Informations manquantes comblées avec des valeurs courantes, toutes configurables. | Faciles. |
| A10 | Test d'architecture ArchUnit et JaCoCo ajoutés aux outils de test | Garantir les frontières de modules ([MP] §16 « maintenable »). | Facile. |

### 0.3 Points ouverts non bloquants (aucune question en attente)

1. **Support de Spring Boot 3.x** : la branche 3.5.x est la dernière 3.x ; son support open source peut être terminé ou proche de l'être. Le choix « Spring Boot 3 » du [MP] est respecté ; une migration vers 4.x serait une décision ultérieure.
2. **Versions Angular / Tailwind / Flowbite** : non figées ici (état de l'art à date d'exécution) ; le prompt impose de vérifier la compatibilité avant installation et de figer les versions.
3. **SMTP** : optionnel. Sans SMTP, le canal email est affiché « indisponible » et l'invitation expose un lien copiable.

---

## 1. Résumé fonctionnel de DevPulse

DevPulse est une plateforme web SaaS qui **surveille automatiquement, depuis l'extérieur, des APIs et applications HTTP/HTTPS**. L'utilisateur enregistre une URL une seule fois ; DevPulse la vérifie périodiquement, mesure disponibilité et latence (P50/P95/P99), classe le service en UP / DEGRADED / DOWN / UNKNOWN, déclenche des alertes dédupliquées avec cooldown, ouvre des incidents (OPEN → ACKNOWLEDGED → RESOLVED) accompagnés de **recommandations prédéfinies** issues d'un catalogue, notifie dans l'application et par email, et met à jour le dashboard **en temps réel** (WebSocket/STOMP). L'historique est stocké dans PostgreSQL ; il sert aussi de base de connaissances (« incidents similaires »). Chaque utilisateur ne voit que ses propres ressources ; l'ADMIN gère les utilisateurs et les paramètres système.

## 2. Analyse des documents

### 2.1 Ce que chaque source apporte

| Source | Apport retenu | Apport écarté / reporté |
|---|---|---|
| **[MP]** | Rôle, périmètre, stack de référence, modules, exigences de sécurité (SSRF), qualité, 11 phases, format de réponse en 2 parties | SSE comme temps réel (remplacé, D1) ; liste de 7 tables (étendue) |
| **[W]** (Word, 6 pages) | **WebSocket**, REST + PostgreSQL comme mémoire, historique en base comme référence du catalogue de recommandations, activation/désactivation des recommandations, **6 sections de Settings** (General, Monitoring, Recommendation, Notification, Security, Users & Roles), écrans Dashboard / Monitors / Analytics / Alerts | – |
| **[A2]** | BlockingQueue + traitement par lots, STOMP, catalogue de recommandations, modules `recommendation`/`settings`, 15 tables, ordre de développement, règles de qualité, découpage en 12 prompts | Découpage en 12 prompts (D4) ; TCP, pipelines, instrumentation, `/topic/*` partagés, Angular Material |
| **[A3]** | Externe d'abord ; `@Scheduled` plutôt que Quartz ; définition précise de UP/DEGRADED/DOWN/UNKNOWN ; SSRF ; Actuator/Micrometer ; MVP par phases | SSE (D1) ; seuil P95 1000 ms (conservé comme défaut) |
| **[IMG]** | Gabarit d'interface Flowbite : sidebar blanche, navbar avec recherche/cloche/thème/avatar, cartes blanches, KPI, courbes en aires, listes à onglets, barres de progression | Contenu (produits, ventes, chat…) |

### 2.2 Contradictions et divergences — et leur résolution

| # | Contradiction | Sources | Résolution |
|---|---|---|---|
| C1 | SSE vs WebSocket | [MP]+[A3] vs [W]+[A2] | **WebSocket/STOMP** (D1) |
| C2 | Collecte externe seule vs externe + instrumentation | [A3] vs [A2] | **Externe seule** (D3) ; instrumentation = extension |
| C3 | Monitors par utilisateur vs gestion d'utilisateurs/rôles | [A3] vs [W] | **Privés par utilisateur** (D2) + ADMIN lecture seule (A8) |
| C4 | Un prompt vs 12 prompts | [MP] vs [A2] | **Un prompt unique** (D4) |
| C5 | Angular Material « ou » Tailwind + Snackbar Material vs Flowbite/Tailwind, sans Material | [A2] vs [MP] | **Flowbite + Tailwind** ; toasts Flowbite (le [MP] interdit Material) |
| C6 | `roles`/`user_roles` vs rôle simple | [A2] vs [MP] §8 | Colonne `role` (A1) |
| C7 | `MONITOR_UP`/`MONITOR_DOWN` vs `MONITOR_STATUS_CHANGED` (dans le même document) | [A2] | Événement unifié (A3) |
| C8 | `/topic/*` partagés vs isolation par utilisateur | [A2] vs D2 | `/user/queue/*` (A2) |
| C9 | Seuil P95 : 2000 ms vs 1000 ms | [A2] vs [A3] | Défaut **1000 ms**, configurable par monitor |
| C10 | TCP dans le module `check` vs extension | [A2] vs [A3] | **Extension** |
| C11 | Pipelines CI/CD en navigation ([MP] : « selon priorité réelle ») | [MP], [A2] | **Hors MVP** ; aucune entrée de menu |
| C12 | Modules `recommendation`/`settings` absents de la liste du [MP] | [MP] vs [W]/[A2] | **Ajoutés** (exigés par [W]) ; module `users` frontend intégré à Settings → Users & Roles |
| C13 | « Request volume », « Top endpoints les plus lents » (Analytics) vs collecte externe | [A2] §3.2 | Nombre de checks ; **monitors les plus lents** |
| C14 | Page Register ouverte vs invitation | [A3] vs [W] | Page « accept invitation » sur `/register?token=` (A4) |
| C15 | Navigation du [MP] (7 entrées) vs pages `recommendations`/`users` de [A2] | [MP] vs [A2] | 7 entrées conservées ; recommandations visibles dans Incident details et Settings ; utilisateurs dans Settings |

### 2.3 Fonctionnalités obligatoires / optionnelles

Obligatoires = tout ce qui figure au §6 « MVP ». Optionnelles/futures = §6 « Extensions ». Aucune fonctionnalité n'a été créée sans source, sauf les ajouts A1–A10 listés et justifiés ci-dessus.

### 2.4 Informations manquantes comblées par des valeurs par défaut (modifiables)

| Sujet | Défaut retenu |
|---|---|
| Intervalle par défaut / timeout / seuil d'échecs / seuil de latence | 60 s / 10 s / 3 / 1000 ms |
| Intervalle minimum système | 30 s |
| Rétention | 30 j brut · 365 j agrégats · 365 j incidents clos · 90 j notifications |
| Limites | 50 monitors/utilisateur · 20 checks simultanés |
| JWT | accès 15 min + refresh 7 j rotatif en cookie HttpOnly |
| Seuils d'alerte par défaut | échecs consécutifs = seuil du monitor (CRITICAL) · P95 > 1000 ms sur 10 min, min 5 échantillons (WARNING) · erreurs > 5 % sur 10 min, min 10 échantillons (WARNING) · cooldown 900 s |
| Recommandations | 5 entrées de [A2] ; `HIGH_ERROR_RATE` n'en a pas dans le MVP |
| Notifications | in-app activé, email désactivé par défaut |
| Thème / fuseau | LIGHT / UTC |
| Méthodes HTTP | GET (défaut) et HEAD ; pas d'en-têtes ni de corps personnalisés |
| Récupération | 1 check non-DOWN suffit |

---

## 3. Cahier des charges consolidé

**Objectif.** Fournir une plateforme de supervision automatique d'APIs/applications, fiable et sécurisée, orientée **observabilité** (pas seulement UP/DOWN) : métriques, détection d'anomalies, incidents, recommandations, temps réel.

**Acteurs.** `USER` (gère ses monitors, alertes, incidents, notifications, préférences) · `ADMIN` (idem + utilisateurs, invitations, paramètres système, catalogue de recommandations, vue transverse en lecture seule) · Système (scheduler, moteur d'alertes, jobs d'agrégation/rétention).

**Règles métier structurantes** (détail normatif §8.3) :
- BR-01 Un monitor est vérifié automatiquement, sans action manuelle, jamais deux fois simultanément.
- BR-02 Un check réussi = pas d'erreur réseau/TLS/timeout, code HTTP attendu, mot-clé présent si configuré. UP si latence ≤ seuil, DEGRADED sinon, DOWN si échec.
- BR-03 Le statut du monitor passe DOWN après *N* échecs consécutifs (hystérésis) ; un seul check non-DOWN le rétablit.
- BR-04 Au plus **une alerte non résolue par règle** et **un incident non résolu par monitor** (garantis par index uniques partiels).
- BR-05 Cooldown après résolution d'une alerte (anti-flapping) ; acquitter ne stoppe pas l'auto-résolution.
- BR-06 Incident créé à partir d'une alerte CRITICAL ; résolu automatiquement quand toutes ses alertes sont résolues et que le monitor n'est plus DOWN.
- BR-07 Les recommandations sont rattachées à la création de l'incident selon sa cause et les préférences du propriétaire ; elles restent dans l'historique.
- BR-08 La base est la source de vérité ; le WebSocket ne fait qu'actualiser l'affichage ; l'UI se resynchronise par REST.
- BR-09 Toute URL est traitée comme non fiable (SSRF) : validation de format **et** de destination, à la création **et** à chaque connexion/redirection.
- BR-10 Les corps de réponse des cibles ne sont jamais stockés ni renvoyés.

## 4. Exigences fonctionnelles

| ID | Exigence | Source | MVP |
|---|---|---|---|
| FR-01 | Login, JWT d'accès + refresh rotatif, logout, restauration de session | [MP] [A3] | Oui |
| FR-02 | Onboarding par invitation (ADMIN invite, invité définit mot de passe) | [W] [A2] | Oui |
| FR-03 | ADMIN : liste, rôle, activation/désactivation des utilisateurs | [W] [A2] | Oui |
| FR-04 | Profil et changement de mot de passe | [W] | Oui |
| FR-05 | CRUD monitors (+ soft delete) avec paramètres de vérification | [MP] [A3] | Oui |
| FR-06 | Pause/reprise d'un monitor ; interrupteur « automatic monitoring » | [W] [A2] | Oui |
| FR-07 | Recherche, filtres, tri, pagination des monitors | [MP] [A2] | Oui |
| FR-08 | Vérifications automatiques, concurrence bornée, timeouts, erreurs réseau, redirections, latence | [MP] [A2] [A3] | Oui |
| FR-09 | Statuts UP/DEGRADED/DOWN/UNKNOWN, codes acceptés, mot-clé | [A3] | Oui |
| FR-10 | Pipeline BlockingQueue + batch ; historique des checks | [A2] | Oui |
| FR-11 | Agrégation horaire, rétention, protection SSRF | [MP] | Oui |
| FR-12 | Indicateurs : compteurs, uptime global, incidents actifs, latence moyenne, P50/P95/P99, taux d'erreur | [MP] [A2] | Oui |
| FR-13 | Séries disponibilité/latence/erreurs ; monitors les plus lents ; filtres période/monitor | [A2] [A3] | Oui |
| FR-14 | Règles d'alerte (3 types) configurables par monitor | [MP] [A2] [A3] | Oui |
| FR-15 | Déduplication, cooldown, cycle OPEN/ACKNOWLEDGED/RESOLVED | [MP] [A3] | Oui |
| FR-16 | Incidents : gravité, statut, timeline, cause, alertes liées | [A2] | Oui |
| FR-17 | Catalogue de recommandations, activation par catégorie, historique des incidents similaires | [W] [A2] | Oui |
| FR-18 | Notifications in-app et email, préférences par utilisateur | [W] [A2] | Oui |
| FR-19 | Événements temps réel STOMP, reconnexion, resynchronisation REST | [W] [A2] | Oui |
| FR-20 | Settings : General (thème), Monitoring, Recommendations, Notifications, Security, Users & Roles, système (ADMIN) | [W] | Oui |
| FR-21 | UI SaaS responsive, mode clair/sombre, états vides/erreur/chargement | [MP] [IMG] | Oui |
| FR-22 | OpenAPI, Actuator/Micrometer, Docker Compose, GitHub Actions | [MP] [A3] | Oui |

## 5. Exigences non fonctionnelles

| ID | Exigence |
|---|---|
| NFR-01 | Sécurité fondamentale (JWT, rôles, autorisations par ressource, SSRF, secrets, CORS, logs sûrs, erreurs sans fuite) |
| NFR-02 | Fiabilité : une cible lente/en erreur ne bloque jamais le moteur ; arrêt gracieux |
| NFR-03 | Performance : dashboard/analytics < 500 ms (50 monitors, 30 jours) ; index vérifiés par `EXPLAIN` |
| NFR-04 | Simplicité : monolithe modulaire, une instance ; pools et files **bornés** |
| NFR-05 | Maintenabilité : couches, DTO/mappers, tests d'architecture |
| NFR-06 | Observabilité : logs structurés avec `traceId`, métriques Micrometer, health |
| NFR-07 | Testabilité : `Clock` injectée, Testcontainers PostgreSQL, WireMock, pas de H2 |
| NFR-08 | Accessibilité WCAG 2.1 AA |
| NFR-09 | Portabilité : `docker compose up` |
| NFR-10 | Intégrité : schéma uniquement par Flyway, contraintes et index uniques partiels |
| NFR-11 | Temps : UTC en base et API, affichage selon le fuseau de l'utilisateur |

## 6. Périmètre

| MVP (à construire) | Extensions (documentées, non construites) |
|---|---|
| Auth JWT + invitations + rôles ADMIN/USER · Settings (6 sections + système) · Monitors HTTP/HTTPS · Moteur automatique + BlockingQueue/batch · Historique, agrégation, rétention · Analytics (uptime, P50/95/99, erreurs, séries, plus lents) · Alertes (3 règles) + incidents + recommandations · Notifications in-app + email · WebSocket/STOMP · UI Angular Flowbite clair/sombre · OpenAPI, Actuator, Micrometer · Docker Compose, GitHub Actions · Tests | Instrumentation interne (`endpoint_metrics`, volume réel) · Checks TCP · Monitoring GitHub Actions / pipelines · Détection d'anomalies par IA · Prometheus/Grafana · En-têtes/corps personnalisés, POST · Verrou distribué / Quartz / multi-instances · Inscription publique · Journal d'audit · Partitionnement · Autres canaux de notification · i18n |

## 7. Architecture globale

```mermaid
flowchart LR
  subgraph Browser
    NG[Angular SPA<br/>REST + STOMP]
  end
  subgraph Nginx
    PX[Static files + reverse proxy<br/>/api, /ws]
  end
  subgraph Backend[Spring Boot - modular monolith]
    API[REST controllers]
    WS[STOMP /ws]
    SCH[Scheduler @Scheduled]
    EX[Bounded check executor]
    Q[(BlockingQueue)]
    BW[Batch writer]
    AL[Alert / Incident / Recommendation engines]
    NT[Notification + Email]
    PUB[Realtime publisher]
  end
  DB[(PostgreSQL)]
  T[(Monitored HTTP targets)]
  SMTP[(SMTP)]
  NG --> PX --> API
  NG <--> PX <--> WS
  SCH -->|claim due monitors| DB
  SCH --> EX -->|HTTP checks, SSRF guarded| T
  EX --> Q --> BW -->|batch insert + state| DB
  BW -. after commit events .-> AL --> DB
  AL -. events .-> NT --> SMTP
  AL -. events .-> PUB --> WS
  BW -. events .-> PUB
  API --> DB
```


Principes : monolithe modulaire (un seul déploiement), `@Scheduled` avec sélection des monitors échus (pas un job par URL), files et pools bornés, événements de domaine entre modules, publication temps réel **après commit**, base de données comme référence. Déploiement : nginx sert Angular et relaie `/api` et `/ws` (même origine → pas de CORS en production ni en développement via proxy Angular).

## 8. Architecture backend

### 8.1 Modules, responsabilités, interactions, règles et tests

Modules du [MP] (`auth, user, monitor, check, metric, analytics, alert, incident, notification, realtime, config, common`) **plus** `recommendation` et `settings` (C12). Pour chaque module : responsabilité, entités/repositories, services, controllers/DTOs, règles et validations, interactions, tests.

#### Layering and boundaries (rules for the whole backend)

- Modular monolith, one deployable. Per module: `controller → service → repository`; DTOs (Java `record`s) at the API edge; explicit mappers; **entities never leave the service layer**; controllers contain no business logic and never touch repositories; services own transactions (`@Transactional` on service methods; `readOnly=true` for queries); no business logic in entities beyond invariants.
- Cross-module calls: only through another module's **public service interface** or through **Spring application events** (never another module's repository or entity internals). The `check` module must not depend on `alert`/`incident`/`notification`/`realtime`; they react to its events.
- Domain events (Java records): `MonitorCreatedEvent` (sync, same transaction → alert module provisions the 3 default rules), `MonitorDeletedEvent`, `CheckBatchPersistedEvent` (AFTER_COMMIT; carries the persisted outcomes and the list of monitors whose state changed), `MonitorStatusChangedEvent`, `AlertCreatedEvent`, `AlertUpdatedEvent`, `IncidentCreatedEvent`, `IncidentUpdatedEvent`, `IncidentResolvedEvent`, `NotificationCreatedEvent`. Listeners that must see committed data use `@TransactionalEventListener(phase = AFTER_COMMIT)` and open their own transaction (`REQUIRES_NEW`).
- Time: inject a `java.time.Clock` bean everywhere (never call `Instant.now()` directly) so tests are deterministic.
- Logging per class with SLF4J; no `System.out`; no `printStackTrace`.
- Code style: constructor injection only; no field `@Autowired`; no Lombok on entities except optionally `@Getter`/`@Setter`; entities implement `equals/hashCode` on id; `FetchType.LAZY` everywhere; no bidirectional collections except where stated; avoid N+1 (use projections/`JOIN FETCH`/`@EntityGraph`).

#### Module specifications

| Module | Responsibility | Entities · repositories | Services | Controllers · main DTOs | Key rules and validations | Interacts with | Tests |
|---|---|---|---|---|---|---|---|
| `auth` | Login, refresh rotation, logout, JWT, invitation acceptance, lockout | uses `User`, `UserInvitation`, `RefreshToken` (entity in `auth`) · `RefreshTokenRepository` | `AuthService`, `TokenService`, `RefreshTokenService`, `LoginAttemptService` | `AuthController` · `LoginRequest`, `AuthResponse`, `AcceptInvitationRequest`, `InvitationInfoDto` | Generic failure responses; password policy; token rules from Security section | `user`, `settings` (create settings row on registration) | B-16, B-17, B-22 |
| `user` | Users, roles, invitations, profile, password change | `User`, `UserInvitation` · repositories | `UserService`, `InvitationService` | `UserController` · `UserDto`, `InviteUserRequest`, `InvitationDto`, `AdminUpdateUserRequest`, `ChangePasswordRequest` | Unique email (case-insensitive); last-ADMIN protection; cannot self-demote/disable; invitation single use + TTL | `auth`, `settings`, `notification` (invite email via `EmailSender`) | B-16, B-17, B-18 |
| `monitor` | Monitor CRUD, defaults, pause/resume, status state fields, soft delete | `Monitor` (ManyToOne `owner`) · `MonitorRepository` (claim query, owner-scoped finders) | `MonitorService`, `MonitorStateService`, `ExpectedStatusParser` | `MonitorController` · `CreateMonitorRequest`, `UpdateMonitorRequest`, `MonitorSummaryDto`, `MonitorDetailDto` | `@SafeUrl`; interval ≥ system minimum; timeout < interval; unique name per owner; per-user limit; optimistic locking | `settings` (defaults), `check` (state), `alert` (events) | B-02, B-03, B-19 |
| `check` | HTTP check engine, scheduler, SSRF guard, result pipeline, history | `CheckResult` (ManyToOne `monitor`) · `CheckResultRepository` | `MonitorScheduler`, `CheckDispatcher`, `HttpCheckExecutor`, `StatusClassifier`, `CheckResultQueue`, `CheckResultBatchWriter`, `UrlValidator`, `IpAddressPolicy` | `CheckController` · `CheckResultDto` | See "Monitoring engine" | `monitor` (state), events out | B-01, B-04…B-09 |
| `metric` | Hourly aggregation and retention | `MetricAggregation` · repository | `HourlyAggregationJob`, `RetentionService`, `RetentionJob` | – | Idempotent upserts; purge only aggregated rows; bounded batches | `check`, `settings` | B-11 |
| `analytics` | Uptime, percentiles, error rate, series, rankings | – (native/JPQL projections over `check_results`) | `AnalyticsService`, `UptimeCalculator`, `PercentileQueries`, `BucketResolver` | `AnalyticsController` · `SummaryDto`, series DTOs | Range/span validation; owner-scoped; ADMIN `scope=all` | `check`, `monitor`, `incident` (active count) | B-10, B-17, B-18 |
| `alert` | Alert rules, evaluation, dedup, cooldown, lifecycle | `AlertRule`, `Alert` · repositories | `AlertEvaluator` (+ `ConsecutiveFailuresEvaluator`, `HighLatencyP95Evaluator`, `HighErrorRateEvaluator`), `CooldownPolicy`, `AlertService`, `AlertRuleService` | `AlertController`, `AlertRuleController` · `AlertDto`, `AlertRuleDto`, `UpdateAlertRuleRequest` | State transitions guarded; bounds on thresholds/windows/cooldown; unique-index race handling | `check` (events in), `incident`, `notification`, `realtime` (events out) | B-12, B-13, B-17, B-18 |
| `incident` | Incident lifecycle, timeline, cause mapping | `Incident`, `IncidentEvent` · repositories | `IncidentService`, `IncidentCauseMapper` | `IncidentController` · `IncidentDto`, `IncidentDetailDto`, `IncidentEventDto` | One unresolved incident per monitor; auto-resolve rules; manual resolve cascades to alerts | `alert`, `recommendation`, `notification` | B-14, B-17, B-18 |
| `recommendation` | Predefined catalogue, matching, attachment | `Recommendation`, `IncidentRecommendation` · repositories | `RecommendationService`, `RecommendationMatcher` | `RecommendationController` · `RecommendationDto`, `UpdateRecommendationRequest` | Respect owner settings (enabled + categories); ADMIN-only edits; no deletes | `incident`, `settings` | B-15 |
| `notification` | Notification persistence, in-app flag, email dispatch | `Notification` · repository | `NotificationService`, `NotificationDispatcher`, `EmailSender`, `EmailTemplates` | `NotificationController` · `NotificationDto` | Owner-only; per-user preferences; async bounded email; no secrets in emails | `alert`, `incident`, `settings`, `realtime` | B-21 |
| `realtime` | STOMP configuration, authentication/authorization, publishing | – | `RealtimePublisher`, `StompAuthChannelInterceptor`, `SessionExpiryReaper` | – (WebSocket `/ws`) | Contract in "Real-time" section | listens to all domain events | B-20, B-25 |
| `settings` | User settings (general/monitoring/recommendations/notifications) and system settings | `UserSettings`, `SystemSetting` · repositories | `UserSettingsService`, `SystemSettingsService` (typed accessors with defaults and validation per key) | `SettingsController` · section DTOs, `SystemSettingsDto` | Bounds as in DDL; interval ≥ system minimum; valid IANA zone; valid categories | `monitor`, `metric`, `notification`, `recommendation` | B-18 |
| `config` | Security, CORS, WebSocket, async, scheduling, OpenAPI, Jackson, Clock, bootstrap admin | – | – | – | `@EnableScheduling`, `@EnableAsync` with named bounded executors | all | B-22 |
| `common` | Exceptions, error codes, validation annotations, `PageResponse`, masking utilities, trace id | – | – | `GlobalExceptionHandler` | RFC 9457 mapping; no leakage | all | B-18, B-22 |

Executors (all bounded and named): `check-exec` (checks), `mail-exec` (email, core 2, queue 100), `scheduling` (Spring `TaskScheduler`, pool size 3). Hibernate: `open-in-view=false`, `jdbc.time_zone=UTC`.


### 8.2 Structure complète des dossiers

#### Repository layout (monorepo)

```
devpulse/
├── backend/                      # Spring Boot (Maven)
├── frontend/                     # Angular workspace
├── docker-compose.yml            # postgres, backend, frontend (nginx), mailpit (profile "dev")
├── docker-compose.override.yml   # optional dev overrides
├── .env.example                  # documented variables, no secrets
├── .github/workflows/ci.yml
├── docs/                         # ARCHITECTURE.md, DECISIONS.md (ADR log), API notes
└── README.md
```

#### Backend — package structure (`com.devpulse`)

```
backend/
├── pom.xml  ·  Dockerfile  ·  .dockerignore
└── src/
    ├── main/
    │   ├── java/com/devpulse/
    │   │   ├── DevPulseApplication.java
    │   │   ├── auth/            controller/ AuthController
    │   │   │                    service/ AuthService, TokenService, RefreshTokenService, LoginAttemptService
    │   │   │                    security/ JwtAuthenticationFilter, JwtService, AuthenticatedUser, CurrentUser
    │   │   │                    dto/ LoginRequest, AuthResponse, AcceptInvitationRequest, InvitationInfoDto
    │   │   ├── user/            entity/ User, UserInvitation, Role      repository/ UserRepository, UserInvitationRepository
    │   │   │                    service/ UserService, InvitationService   controller/ UserController
    │   │   │                    dto/ …   mapper/ UserMapper
    │   │   ├── monitor/         entity/ Monitor, MonitorStatus          repository/ MonitorRepository (+ claim query)
    │   │   │                    service/ MonitorService, MonitorStateService (status transitions), ExpectedStatusParser
    │   │   │                    controller/ MonitorController   dto/ …   mapper/ MonitorMapper
    │   │   ├── check/           engine/ HttpCheckExecutor, CheckOutcome, ErrorType, StatusClassifier
    │   │   │                    client/ SafeHttpClientFactory, GuardedDnsResolver
    │   │   │                    security/ UrlValidator, IpAddressPolicy      (SSRF protection)
    │   │   │                    scheduler/ MonitorScheduler, CheckDispatcher, InFlightRegistry
    │   │   │                    service/ CheckResultService, CheckResultQueue (BlockingQueue), CheckResultBatchWriter
    │   │   │                    entity/ CheckResult  repository/ CheckResultRepository  controller/ CheckController  dto/ …
    │   │   │                    config/ CheckProperties, CheckExecutorConfig
    │   │   ├── metric/          entity/ MetricAggregation  repository/ …  aggregator/ HourlyAggregationJob
    │   │   │                    service/ RetentionService, RetentionJob
    │   │   ├── analytics/       calculator/ UptimeCalculator, PercentileQueries, BucketResolver
    │   │   │                    service/ AnalyticsService  controller/ AnalyticsController  dto/ …
    │   │   ├── alert/           entity/ AlertRule, Alert, AlertRuleType, Severity, LifecycleStatus
    │   │   │                    repository/ …  engine/ AlertEvaluator (+ one RuleEvaluator per type), CooldownPolicy
    │   │   │                    service/ AlertService, AlertRuleService   controller/ AlertController, AlertRuleController  dto/ …
    │   │   ├── incident/        entity/ Incident, IncidentEvent, IncidentCause  repository/ …
    │   │   │                    service/ IncidentService, IncidentCauseMapper   controller/ IncidentController  dto/ …
    │   │   ├── recommendation/  entity/ Recommendation, IncidentRecommendation, RecommendationCategory  repository/ …
    │   │   │                    engine/ RecommendationMatcher  service/ RecommendationService  controller/ RecommendationController  dto/ …
    │   │   ├── notification/    entity/ Notification  repository/ …  service/ NotificationService, NotificationDispatcher
    │   │   │                    email/ EmailSender (JavaMailSender), EmailTemplates   controller/ NotificationController  dto/ …
    │   │   ├── realtime/        config/ WebSocketConfig  security/ StompAuthChannelInterceptor, SessionExpiryReaper
    │   │   │                    event/ RealtimeEvent, EventType, payload records…   publisher/ RealtimePublisher (domain events → STOMP)
    │   │   ├── settings/        general|monitoring|recommendation|notification/ (DTO + service slices over UserSettings)
    │   │   │                    entity/ UserSettings, SystemSetting  repository/ …  service/ UserSettingsService, SystemSettingsService
    │   │   │                    controller/ SettingsController
    │   │   ├── config/          SecurityConfig, WebSocketSecurityConfig, CorsConfig, AsyncConfig, SchedulingConfig,
    │   │   │                    OpenApiConfig, JacksonConfig, ClockConfig, BootstrapAdminInitializer
    │   │   └── common/          exception/ (GlobalExceptionHandler, ApiException subclasses, ErrorCode)
    │   │                        enums/  validation/ (@SafeUrl, @ExpectedStatusCodes …)  response/ (PageResponse, ProblemDetails)
    │   │                        mapper/  util/ (SecretMasker, UrlMasker)  logging/ (TraceIdFilter)
    │   └── resources/
    │       ├── application.yml  ·  application-dev.yml  ·  application-prod.yml  ·  application-test.yml
    │       ├── db/migration/ V1__… to V7__…
    │       └── logback-spring.xml
    └── test/java/com/devpulse/    (mirrors main) + ArchitectureTest, support/ (AbstractIntegrationTest with Testcontainers, fixtures)
```

Extension placeholders (**not created in the MVP**): `integration/github`, `integration/telemetry`, pipelines.


### 8.3 Moteur de monitoring, alertes, incidents, recommandations, notifications (normatif)

Couvre : scheduler et sélection des monitors, limitation des vérifications simultanées, pools de threads, timeouts, erreurs réseau, redirections, mesure de latence, enregistrement, statuts UP/DOWN/DEGRADED/UNKNOWN, concurrence, SSRF, rétention, règles/seuils/échecs consécutifs/déduplication/cooldown/niveaux/cycle de vie.

#### Definitions (normative)

| Term | Definition |
|---|---|
| Check | One HTTP(S) request made by DevPulse to a monitor's URL, producing one `check_results` row. |
| Check status | `UP` = success and latency ≤ `latency_threshold_ms`; `DEGRADED` = success but latency > `latency_threshold_ms`; `DOWN` = any failure. *Success* = no network/TLS/timeout error **and** HTTP status within `expected_status_codes` **and** (if set) `expected_keyword` found in the first 1 MiB of the body. |
| Monitor status | `UNKNOWN` (never checked, paused, or automatic monitoring disabled) · `UP` · `DEGRADED` · `DOWN`. `DOWN` is entered only after `failure_threshold` consecutive DOWN checks (hysteresis). |
| Availability % | `(UP + DEGRADED checks) / total checks × 100` over the window (DEGRADED is reachable, hence available). |
| Error rate % | `DOWN checks / total checks × 100`. |
| Latency statistics | Computed only on checks that obtained a response (`latency_ms IS NOT NULL`): average, P50, P95, P99 using PostgreSQL `percentile_cont(p) WITHIN GROUP (ORDER BY latency_ms)`. |
| Global uptime | Sum of non-DOWN checks / sum of all checks across all the caller's monitors in the window (not an average of averages). |
| Request volume | In the external-monitoring MVP this is the number of **checks** performed, not real traffic. Real per-endpoint traffic requires the future internal instrumentation (extension). |

#### Scheduler and selection

1. `MonitorScheduler.tick()` runs with `@Scheduled(fixedDelayString = "${devpulse.monitoring.tick-interval:PT5S}")` (fixed *delay*, so ticks never overlap). Disabled entirely by `devpulse.monitoring.enabled=false` (used in tests).
2. Selection ("claim") runs in one short transaction:
   ```sql
   SELECT m.id FROM monitors m
   JOIN user_settings s ON s.user_id = m.owner_id
   JOIN users u ON u.id = m.owner_id AND u.enabled
   WHERE m.enabled AND m.deleted_at IS NULL AND s.automatic_monitoring_enabled
     AND m.next_check_at <= now()
   ORDER BY m.next_check_at
   LIMIT :freeCapacity
   FOR UPDATE OF m SKIP LOCKED
   ```
   `freeCapacity = maxConcurrentChecks + queueCapacity − (running + queued)`; if ≤ 0 the tick does nothing. For each claimed monitor, in the same transaction: `next_check_at = now() + interval_seconds × (1 ± 10 % jitter)` (no catch-up burst after downtime: always based on `now()`). The claim makes the selection safe even if two ticks/instances overlapped; a crashed worker costs at most one skipped check.
3. `InFlightRegistry` (`ConcurrentHashMap` of monitor ids) guarantees a monitor is never checked twice concurrently; a monitor already in flight is skipped.
4. Dispatch to a **bounded** `ThreadPoolExecutor` named `check-exec-*`: `corePoolSize = maxPoolSize = maxConcurrentChecks` (default 20), `queueCapacity` 100, rejection ⇒ revert the claim (`next_check_at = now() + 5 s`) and log at WARN with metric `devpulse.checks.rejected`. Do not use `@Async` on the check path and never block the scheduler thread, servlet threads or the WebSocket threads.
5. Operational limits (configuration, not UI): `devpulse.limits.max-monitors-per-user=50`; system minimum interval from `system_settings` (default 30 s).
6. Newly created / resumed monitors get `next_check_at = now()` (first check within one tick).

#### Check execution

- HTTP client: **Apache HttpClient 5** wrapped by Spring `RestClient` (`HttpComponentsClientHttpRequestFactory`), one shared pooled client; automatic redirect handling **disabled** in the client; system proxy settings **ignored**; cookies disabled; `User-Agent: DevPulse-Monitor/1.0`.
- Methods: `GET` (default) or `HEAD`. No custom request headers or bodies in the MVP.
- Timeouts: connect timeout 5 s (property); the monitor's `timeout_ms` is the **total deadline** for the whole check including redirects (each hop gets the remaining budget; deadline exceeded ⇒ `TIMEOUT`).
- Redirects: if `follow_redirects`, follow up to `devpulse.monitoring.max-redirects` (default 5) manually; **every hop re-runs the full URL validation (scheme, port, host, DNS/IP policy)**; only http/https allowed (no downgrade-to-other-scheme); exceeding the limit ⇒ `TOO_MANY_REDIRECTS`. If not following, the 3xx status is judged against `expected_status_codes`.
- DNS/SSRF at connect time: a custom `DnsResolver` resolves the host and **rejects the connection if any resolved address violates the IP policy**, and the connection uses exactly the validated address (defeats DNS rebinding / TOCTOU).
- Body handling: read at most 1 MiB when `expected_keyword` is set, otherwise discard after at most 64 KiB, then close the connection. **Response bodies and headers are never stored, logged or returned to the UI.**
- Latency: `System.nanoTime()` from just before the request until the (bounded) body read completes, in milliseconds (for redirects: cumulative).
- Error types (`ErrorType`): `TIMEOUT`, `CONNECTION_REFUSED`, `DNS_FAILURE`, `SSL_ERROR`, `NETWORK_ERROR`, `TOO_MANY_REDIRECTS`, `UNEXPECTED_STATUS`, `KEYWORD_MISSING`, `BLOCKED_TARGET`. `error_message` is a short generic text (≤ 200 chars, e.g. "Connection timed out after 10000 ms", "Unexpected HTTP status 503", "Target not allowed"); for `BLOCKED_TARGET` never reveal which address/range matched.
- Any unexpected exception inside a check is caught and recorded as `NETWORK_ERROR` for that monitor only; one monitor can never break the loop.

#### Result pipeline (BlockingQueue + batch processing)

1. Workers push a `CheckOutcome` to `CheckResultQueue` (a bounded `LinkedBlockingQueue`, capacity 10 000) with `offer(outcome, 2s)`; if it still fails, the worker persists that outcome synchronously and increments `devpulse.queue.overflow`.
2. A **single consumer thread** (`CheckResultBatchWriter`, a `SmartLifecycle` bean) drains up to `batchSize` (100) outcomes or waits at most `flushInterval` (1 s) and processes the batch in **one transaction**: batch-insert `check_results` (Hibernate JDBC batching, `hibernate.jdbc.batch_size=50`, `order_inserts=true`) → apply the monitor state machine (below) per monitor **in chronological order** → persist state fields on `monitors` → register post-commit domain events.
3. Single consumer + one in-flight check per monitor ⇒ state transitions are race-free without extra locking.
4. Graceful shutdown: stop dispatching, wait for running checks (≤ 15 s), drain the queue, flush the last batch. Crash loss is bounded to the in-memory queue (≤ 1 s of results) — acceptable and documented.
5. After commit, `AFTER_COMMIT` listeners run: alert evaluation (`CheckBatchPersistedEvent` → `AlertEvaluator`), then realtime publication. Alert evaluation failures are logged and never poison the writer loop.

#### Monitor state machine (executed per outcome by `MonitorStateService`)

```
on outcome with checkStatus = DOWN:
    consecutive_failures += 1
    if consecutive_failures >= failure_threshold and status != DOWN:
        previous = status; status = DOWN; status_changed_at = checked_at      -> MonitorStatusChanged(previous, DOWN)
    (else status is unchanged; first-ever check with failures below threshold keeps UNKNOWN)
on outcome with checkStatus in (UP, DEGRADED):
    consecutive_failures = 0
    if status != checkStatus:
        previous = status; status = checkStatus; status_changed_at = checked_at   -> MonitorStatusChanged(previous, checkStatus)
always: last_checked_at, last_latency_ms, last_http_status, last_error_type updated
pause (enabled=false) or automatic monitoring disabled by the owner: status = UNKNOWN, consecutive_failures = 0
```

A single successful check recovers a DOWN monitor (recovery threshold = 1).

#### Hourly aggregation and retention jobs

- `HourlyAggregationJob` (`@Scheduled(cron = "0 5 * * * *")`): for every completed hour not yet aggregated (look back up to 48 h, idempotent `INSERT … ON CONFLICT (monitor_id, bucket_start) DO UPDATE`), compute totals and latency statistics per monitor from `check_results`.
- `RetentionJob` (nightly 03:15 UTC): purge in bounded batches (see "Deletion rules and retention"); raw rows are deleted only if their hour is aggregated. Each purge logs counts and records `devpulse.retention.deleted{table=…}`.
- Analytics read raw `check_results` for ranges ≤ the raw retention (30 d default) and never need aggregates for the MVP ranges; `metric_aggregations` exist to keep long-term history after raw purge (used by future >30-day views) and must be verified by tests.

#### Alert rules (per monitor, provisioned at monitor creation)

| Rule type | Default | Evaluation (after each committed batch, per affected monitor) |
|---|---|---|
| `CONSECUTIVE_FAILURES` | severity `CRITICAL`, cooldown 900 s, uses `monitors.failure_threshold` | Breach when the monitor transitions to `DOWN`. Clear when the monitor status becomes ≠ `DOWN`. |
| `HIGH_LATENCY_P95` | threshold = monitor `latency_threshold_ms` (1000 ms), window 10 min, min_samples 5, `WARNING`, cooldown 900 s | Breach when P95 of response latencies in the window > threshold and sample count ≥ min_samples. Clear when not breaching. |
| `HIGH_ERROR_RATE` | threshold 5 %, window 10 min, min_samples 10, `WARNING`, cooldown 900 s | Breach when error rate in the window > threshold and total checks ≥ min_samples. Clear when not breaching. |

All three are editable per monitor (threshold, window, min samples, severity, cooldown, enabled); disabling a rule auto-resolves its unresolved alert.

#### Alert lifecycle, deduplication, cooldown

- Statuses (alerts **and** incidents): `OPEN → ACKNOWLEDGED → RESOLVED` (acknowledge is optional: `OPEN → RESOLVED` allowed; `RESOLVED` is terminal; any other transition ⇒ 409 `INVALID_STATE_TRANSITION`).
- **Deduplication**: while an unresolved alert exists for a rule, a new breach does **not** create another alert; it increments `occurrences`, updates `last_triggered_at` and `metric_value` (no notification, no event). The partial unique index is the hard guarantee; the service must handle the unique-violation race gracefully.
- **Cooldown**: after an alert of a rule is RESOLVED (auto or manual), no new alert is created for that rule until `resolved_at + cooldown_seconds` has passed, even if the condition breaches again (flapping protection). The first breach after cooldown creates a new alert.
- Acknowledging does not stop auto-resolution; manual resolve while the condition persists is allowed (the cooldown then applies).
- Auto-resolution: when the clear condition holds, `status=RESOLVED, resolution_type=AUTO, resolved_by=NULL`.

#### Incident rules

- An incident represents one problem episode of a monitor; **at most one unresolved incident per monitor** (partial unique index).
- Creation: when an alert with severity `CRITICAL` is created and the monitor has no unresolved incident ⇒ create the incident (`severity=CRITICAL`, `started_at` = first failing check time, title like "Monitor *Name* is DOWN", cause from the cause mapping, description from the last failing check's generic message). If an unresolved incident exists, the new alert is attached to it (and the incident severity is raised to the max severity). `WARNING` alerts attach to the monitor's unresolved incident if one exists; otherwise they stay alert-only.
- Timeline: every creation, alert attachment, acknowledgement, resolution and recommendation attachment writes an `incident_events` row.
- Resolution: automatic when **all** of its alerts are RESOLVED and the monitor status ≠ `DOWN` (`resolution_type=AUTO`); manual resolve resolves the incident and all its unresolved alerts (`MANUAL`). Resolution computes `durationSeconds = resolved_at − started_at`.
- Cause mapping (`IncidentCauseMapper`): `TIMEOUT→TIMEOUT`; `CONNECTION_REFUSED|DNS_FAILURE|SSL_ERROR|NETWORK_ERROR→CONNECTION_ERROR`; `UNEXPECTED_STATUS` with HTTP 500→`HTTP_500`, 502/503/504→`HTTP_503`, any other status/`TOO_MANY_REDIRECTS`→`HTTP_ERROR`; `KEYWORD_MISSING→KEYWORD_MISSING`; `BLOCKED_TARGET→BLOCKED_TARGET`; alert type `HIGH_LATENCY_P95→HIGH_LATENCY`; `HIGH_ERROR_RATE→HIGH_ERROR_RATE`.
- Recommendations: at incident creation, if the owner has `recommendations_enabled` and the matching recommendation (by `cause`) is `enabled` and its `category` is in the owner's `recommendation_categories`, create an `incident_recommendations` row (+ timeline event). Associations persist as history even if settings change later; the UI shows them regardless of current toggles on already-existing incidents.
- Incident history catalogue: `GET /incidents/{id}/similar` returns past resolved incidents with the same cause for the same owner.

#### Notifications

| Trigger | Notification type | Severity |
|---|---|---|
| Alert created | `ALERT_CREATED` | alert severity |
| Incident created | `INCIDENT_CREATED` | incident severity |
| Incident resolved (auto or manual) | `INCIDENT_RESOLVED` | – |
| Monitor recovered (status leaves DOWN) | `MONITOR_RECOVERED` | – |

For the monitor's **owner** only. A `notifications` row is always written (history). `in_app = user.in_app_notifications`; if true, `NOTIFICATION_CREATED` is pushed over WebSocket. If `user.email_notifications` is true and SMTP is configured, an email is sent **asynchronously** (`@Async` bounded executor; `email_status` PENDING → SENT/FAILED; failures are logged without secrets and never affect monitoring; no retry in the MVP). Email content never contains secrets or response bodies and URLs are query-masked.

#### Configuration properties (application.yml, overridable by environment variables)

| Property | Default |
|---|---|
| `devpulse.monitoring.enabled` | `true` |
| `devpulse.monitoring.tick-interval` | `PT5S` |
| `devpulse.monitoring.max-concurrent-checks` | `20` |
| `devpulse.monitoring.queue-capacity` | `100` |
| `devpulse.monitoring.connect-timeout` | `PT5S` |
| `devpulse.monitoring.max-redirects` | `5` |
| `devpulse.monitoring.result-queue-capacity` | `10000` |
| `devpulse.monitoring.batch-size` / `flush-interval` | `100` / `PT1S` |
| `devpulse.limits.max-monitors-per-user` | `50` |
| `devpulse.security.ssrf.allowed-ports` | `80,443,8080,8443` |
| `devpulse.security.ssrf.allow-private-targets` | `false` (**may be true only in `dev`/`test` profiles**; startup fails in `prod` if true) |
| `devpulse.security.jwt.secret` | no default in prod (≥ 32 bytes, from env `DEVPULSE_JWT_SECRET`) |
| `devpulse.security.jwt.access-ttl` / `refresh-ttl` | `PT15M` / `P7D` |
| `devpulse.security.login.max-attempts` / `lock-duration` | `5` / `PT15M` |
| `devpulse.cors.allowed-origins` | `http://localhost:4200` in dev; explicit list in prod |
| `devpulse.bootstrap.admin-email` / `admin-password` | env, used only when the `users` table is empty |
| `devpulse.invitation.ttl` | `P7D` |
| `devpulse.mail.*` / `spring.mail.*` | optional; absent ⇒ email channel reported as unavailable in Settings |


## 9. Architecture frontend

Fonctionnalités de référence du [MP] : `core, shared, auth (authentication), dashboard, monitors, monitor-details (sous-pages de monitors), analytics, alerts, incidents, notifications, settings, realtime (core/realtime), layout`.

#### Technical rules

- Angular with **standalone components only** (no NgModules), the current built-in control flow (`@if`, `@for`, `@switch`), `inject()` for DI, **Signals** for local/feature state (`signal`, `computed`, `effect`, `toSignal`), **RxJS** for HTTP and realtime streams, **Reactive Forms** (typed), functional guards and interceptors, `withComponentInputBinding()` for route params, lazy-loaded feature routes (`loadComponent`/`loadChildren`), `ChangeDetectionStrategy.OnPush` on every component. No NgRx; each feature has a small signal-based store/facade service. Strict TypeScript (`strict: true`), no `any`.
- **Separation:** *page* components (routed, orchestrate store + layout) → *presentational* components (inputs/outputs only, no HTTP, no store) → *services/stores* (HTTP, state, mapping). No business rules in templates. API DTO ↔ UI model mapping happens in services.
- All text, labels and messages in English (i18n not in the MVP). Dates formatted with the user's time zone (from settings) via pipes (`date-fns` allowed).
- Every request goes through `ApiService` (base URL from `environment.apiBaseUrl`); errors are normalized to `AppError { status, code, message, traceId, fieldErrors }`.

#### Routes

| Path | Component (lazy) | Guards |
|---|---|---|
| `/login` | LoginPage | guest |
| `/register?token=` | AcceptInvitationPage | guest |
| `/` | redirect → `/dashboard` | – |
| `/dashboard` | DashboardPage | auth |
| `/monitors` | MonitorListPage | auth |
| `/monitors/new` | MonitorFormPage (create) | auth |
| `/monitors/:id` | MonitorDetailsPage (tabs via child routes: `overview`, `history`, `alert-rules`, `incidents`) | auth |
| `/monitors/:id/edit` | MonitorFormPage (edit) | auth |
| `/analytics` | AnalyticsPage | auth |
| `/alerts` , `/alerts/:id` | AlertListPage (tabs active/history), AlertDetailsPage | auth |
| `/incidents` , `/incidents/:id` | IncidentListPage, IncidentDetailsPage | auth |
| `/notifications` | NotificationListPage | auth |
| `/settings` → `general` · `monitoring` · `recommendations` · `notifications` · `security` · `users` | SettingsPage with child routes (`users` also `role('ADMIN')`) | auth |
| `/403`, `/404`, `**` | ForbiddenPage, NotFoundPage | – |

The main layout (sidebar + navbar + footer) wraps every authenticated route; the layout starts the realtime connection after authentication and stops it on logout.

#### Core services and responsibilities

| Service | Responsibility |
|---|---|
| `AuthService` | In-memory access token (signal), `currentUser`, login/logout/refresh, session restore at startup (APP_INITIALIZER), role helpers. |
| `authInterceptor` | Adds Bearer; on 401 performs a **single-flight** refresh then replays; on refresh failure logs out. Skips `/auth/*`. |
| `errorInterceptor` | Maps problem+json to `AppError`; raises toasts for unexpected errors (5xx, network); lets components handle 400/409/422 field errors. |
| `ThemeService` | Applies/persists theme (see Design). |
| `ToastService` | Queue of toasts rendered by `ToastContainerComponent`. |
| `RealtimeService` / `RealtimeEventsService` | STOMP connection lifecycle, state signal, typed event streams, `resync$`, de-duplication (see Real-time section). |
| Feature services (`MonitorService`, `AlertService`, `IncidentService`, `AnalyticsService`, `NotificationService`, `UserSettingsService`, `UsersAdminService`, `RecommendationService`) | One class per backend domain; thin HTTP + mapping; no UI logic. |
| Feature stores (e.g. `DashboardStore`, `MonitorsStore`, `AlertsStore`, `IncidentsStore`, `NotificationsStore`) | Signals for `data`, `loading`, `error`; subscribe to realtime streams and `resync$`; expose `computed` views. |

#### Forms and validation (client mirrors server; server stays authoritative)

- Monitor form: `name` required 1–120; `url` required, ≤ 2048, `http(s)` only, no `user:pass@`, no whitespace; `httpMethod` GET|HEAD; `expectedStatusCodes` pattern `^\d{3}(-\d{3})?(,\d{3}(-\d{3})?)*$`; `expectedKeyword` ≤ 255; `intervalSeconds` ≥ system minimum (fetched) and ≤ 86400; `timeoutMs` 1000–30000 and `< intervalSeconds × 1000` (cross-field validator); `failureThreshold` 1–10; `latencyThresholdMs` 100–60000.
- Server errors map to controls via `fieldErrors`; `URL_NOT_ALLOWED` shown under the URL control; `MONITOR_NAME_EXISTS` under the name control.
- Alert rule inline form: threshold > 0, window 1–1440 min, min samples ≥ 1, cooldown 0–86400.
- Password: ≥ 12 chars, a letter and a digit, confirmation equals; accept-invitation also requires display name 1–100.

#### TypeScript contracts (representative; define all DTO interfaces in `shared/models`)

```ts
export type MonitorStatus = 'UP' | 'DOWN' | 'DEGRADED' | 'UNKNOWN';
export type CheckStatus = 'UP' | 'DEGRADED' | 'DOWN';
export type Severity = 'WARNING' | 'CRITICAL';
export type LifecycleStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';

export interface PageResponse<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number; }

export interface AppError { status: number; code: string; message: string; traceId?: string; fieldErrors?: { field: string; message: string }[]; }

export interface MonitorSummary {
  id: string; name: string; url: string; status: MonitorStatus; enabled: boolean; intervalSeconds: number;
  lastCheckedAt: string | null; lastLatencyMs: number | null; lastHttpStatus: number | null; uptime24hPct: number | null; ownerId: string;
}

export interface RealtimeEnvelope<T extends string, P> { eventId: string; type: T; occurredAt: string; payload: P; }

export interface MonitorStatusChangedPayload {
  monitorId: string; name: string; previousStatus: MonitorStatus; status: MonitorStatus;
  latencyMs: number | null; httpStatus: number | null; changedAt: string;
}
export type MonitorStatusChangedEvent = RealtimeEnvelope<'MONITOR_STATUS_CHANGED', MonitorStatusChangedPayload>;
```

#### Error handling and loading

Every store exposes `loading` and `error` signals; pages render skeleton/empty/error components accordingly; mutations disable their trigger while pending and always end with a toast (success or error); unhandled errors never leave a blank screen; `404` on a resource navigates to the 404 page; `403` to the 403 page.


## 10. Structure complète des dossiers (frontend et dépôt)

#### Frontend — Angular workspace (`frontend/`)

```
frontend/
├── angular.json · package.json · tsconfig*.json · proxy.conf.json (/api and /ws → backend) · nginx.conf · Dockerfile
├── tailwind config (per Tailwind version in use) · eslint config
└── src/
    ├── main.ts · index.html · styles.css (Tailwind + Flowbite layers, CSS design tokens)
    ├── environments/ (environment.ts, environment.prod.ts: apiBaseUrl="/api/v1", wsUrl="/ws")
    └── app/
        ├── app.config.ts · app.routes.ts · app.component.ts
        ├── core/
        │   ├── auth/            auth.service.ts (signals: currentUser, accessToken, isAuthenticated), auth.store.ts, auth.models.ts, session-restore.initializer.ts
        │   ├── guards/          auth.guard.ts, guest.guard.ts, role.guard.ts
        │   ├── interceptors/    auth.interceptor.ts (Bearer + single-flight refresh on 401), error.interceptor.ts (ProblemDetail → AppError, toasts)
        │   ├── http/            api.service.ts, problem-details.ts, page.models.ts
        │   ├── realtime/        realtime.service.ts, realtime-events.service.ts, realtime.models.ts, resync.ts
        │   ├── settings/        theme.service.ts, user-settings.service.ts
        │   └── services/        toast.service.ts, time-zone.service.ts
        ├── shared/
        │   ├── components/      status-badge, severity-badge, stat-card, data-table, pagination, filter-bar, empty-state,
        │   │                    error-state, loading-skeleton, confirm-modal, modal, dropdown, toast-container, chart (ECharts wrapper),
        │   │                    time-range-picker, recommendation-card, connection-indicator
        │   ├── directives/      (e.g. click-outside, autofocus)
        │   ├── pipes/           duration.pipe, latency.pipe, relative-time.pipe, percent.pipe
        │   ├── models/          monitor.model.ts, check.model.ts, alert.model.ts, incident.model.ts, recommendation.model.ts,
        │   │                    notification.model.ts, analytics.model.ts, settings.model.ts, enums.ts
        │   └── utils/           url.validators.ts, form-errors.ts, echarts-theme.ts
        ├── layout/              main-layout/ (shell), sidebar/, navbar/ (search, live indicator, notification bell, theme toggle, user menu), footer/
        └── features/
            ├── authentication/  login/, accept-invitation/ (route /register?token=)
            ├── dashboard/       dashboard.page.ts, components/ (status-cards, latency-chart, availability-chart, recent-alerts, recent-incidents, monitors-status-table), dashboard.store.ts
            ├── monitors/        monitor-list/, monitor-form/ (create+edit), monitor-details/ (tabs: Overview · History · Alert rules · Incidents), monitor.service.ts, monitors.store.ts
            ├── analytics/       analytics.page.ts, components/ (availability, latency percentiles, error-rate, slowest-monitors), analytics.service.ts
            ├── alerts/          alert-list/ (tabs Active · History), alert-details/, alert.service.ts
            ├── incidents/       incident-list/, incident-details/ (timeline, recommendations, similar incidents), incident.service.ts
            ├── notifications/   notification-list/, notification-bell (used by navbar), notification.service.ts
            └── settings/        settings.page.ts (tabs), general/, monitoring/, recommendations/, notifications/, security/, users-roles/ (ADMIN only)
```

Extension placeholders (**not created in the MVP**): `features/pipelines`.


(La structure du dépôt et du backend est en §8.2.)

## 11. Modèle de données et ERD

15 tables : `users`, `user_invitations`\*, `refresh_tokens`\*, `user_settings`, `system_settings`, `monitors`, `check_results`, `metric_aggregations`, `recommendations`, `incident_recommendations`, `alert_rules`, `alerts`, `incidents`, `incident_events`\*, `notifications` (\* = ajouts d'architecte A5). Les tables `roles`/`user_roles` ne sont pas créées (A1). Tables d'extension non créées : `endpoint_metrics`, `github_repositories`, `pipelines`, `pipeline_executions`, `pipeline_stages`, `telemetry_batches`, `audit_logs`.

#### Entity-relationship diagram

```mermaid
erDiagram
    users ||--o{ user_invitations : "invites (invited_by)"
    users ||--o{ refresh_tokens : "owns"
    users ||--|| user_settings : "has"
    users ||--o{ monitors : "owns (owner_id)"
    users ||--o{ notifications : "receives"
    monitors ||--o{ check_results : "produces"
    monitors ||--o{ metric_aggregations : "rolled up into"
    monitors ||--o{ alert_rules : "configured by"
    monitors ||--o{ alerts : "raises"
    monitors ||--o{ incidents : "suffers"
    alert_rules ||--o{ alerts : "triggers"
    incidents ||--o{ alerts : "groups"
    incidents ||--o{ incident_events : "timeline"
    incidents ||--o{ incident_recommendations : "linked to"
    recommendations ||--o{ incident_recommendations : "suggested in"
    incidents ||--o{ notifications : "about"
    alerts ||--o{ notifications : "about"
    system_settings }o--o| users : "updated_by"
```

#### Flyway migration order (immutable once merged; never edit an applied migration)

| Version | File | Content |
|---|---|---|
| V1 | `V1__users_and_auth.sql` | users, user_invitations, refresh_tokens |
| V2 | `V2__settings.sql` | user_settings, system_settings (+ seed of system settings) |
| V3 | `V3__monitors.sql` | monitors |
| V4 | `V4__checks_and_metrics.sql` | check_results (+ sequence), metric_aggregations |
| V5 | `V5__recommendations.sql` | recommendations (+ seed of the 5 predefined entries) |
| V6 | `V6__alerting_and_incidents.sql` | alert_rules, incidents, alerts, incident_events, incident_recommendations |
| V7 | `V7__notifications.sql` | notifications |

Conventions: snake_case; all timestamps `TIMESTAMPTZ` stored in UTC; enums stored as `VARCHAR` + `CHECK` (never PostgreSQL native enums, never ordinal); UUID primary keys generated by the database (`gen_random_uuid()`, built in since PostgreSQL 13) except `check_results` (sequence-based BIGINT for JDBC batching); Hibernate `ddl-auto=validate` everywhere (Flyway is the only schema authority).

#### DDL (reference schema — the migrations MUST implement exactly this, adjusting syntax only if required)

```sql
-- ===================== V1 =====================
CREATE TABLE users (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email                 VARCHAR(254) NOT NULL,
  display_name          VARCHAR(100) NOT NULL,
  password_hash         VARCHAR(100) NOT NULL,                       -- BCrypt (strength 12)
  role                  VARCHAR(10)  NOT NULL CHECK (role IN ('ADMIN','USER')),
  enabled               BOOLEAN      NOT NULL DEFAULT TRUE,
  failed_login_attempts INT          NOT NULL DEFAULT 0,
  locked_until          TIMESTAMPTZ,
  token_version         INT          NOT NULL DEFAULT 0,             -- bump to invalidate all access tokens
  last_login_at         TIMESTAMPTZ,
  created_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_users_email ON users (lower(email));

CREATE TABLE user_invitations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email       VARCHAR(254) NOT NULL,
  role        VARCHAR(10)  NOT NULL CHECK (role IN ('ADMIN','USER')),
  token_hash  CHAR(64)     NOT NULL UNIQUE,                          -- SHA-256 hex of the raw token (raw token never stored)
  invited_by  UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ  NOT NULL,
  accepted_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_invitations_pending_email ON user_invitations (lower(email)) WHERE accepted_at IS NULL;

CREATE TABLE refresh_tokens (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  family_id  UUID        NOT NULL,                                   -- rotation family, for reuse detection
  token_hash CHAR(64)    NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  user_agent VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_refresh_tokens_user ON refresh_tokens (user_id);
CREATE INDEX idx_refresh_tokens_family ON refresh_tokens (family_id);

-- ===================== V2 =====================
CREATE TABLE user_settings (
  user_id                      UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme                        VARCHAR(5)  NOT NULL DEFAULT 'LIGHT' CHECK (theme IN ('LIGHT','DARK')),
  timezone                     VARCHAR(64) NOT NULL DEFAULT 'UTC',   -- IANA id, display only
  default_interval_seconds     INT NOT NULL DEFAULT 60    CHECK (default_interval_seconds BETWEEN 10 AND 86400),
  request_timeout_ms           INT NOT NULL DEFAULT 10000 CHECK (request_timeout_ms BETWEEN 1000 AND 30000),
  failure_threshold            INT NOT NULL DEFAULT 3     CHECK (failure_threshold BETWEEN 1 AND 10),
  latency_threshold_ms         INT NOT NULL DEFAULT 1000  CHECK (latency_threshold_ms BETWEEN 100 AND 60000),
  automatic_monitoring_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  recommendations_enabled      BOOLEAN NOT NULL DEFAULT TRUE,
  recommendation_categories    JSONB   NOT NULL DEFAULT '["SERVER_ERROR","DEPENDENCY","PERFORMANCE","NETWORK"]',
  email_notifications          BOOLEAN NOT NULL DEFAULT FALSE,
  in_app_notifications         BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at                   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE system_settings (
  key        VARCHAR(100) PRIMARY KEY,
  value      VARCHAR(255) NOT NULL,
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL
);
INSERT INTO system_settings (key, value) VALUES
  ('monitoring.min_interval_seconds', '30'),
  ('retention.check_results_days',    '30'),
  ('retention.aggregates_days',       '365'),
  ('retention.closed_incidents_days', '365'),
  ('retention.notifications_days',    '90');

-- ===================== V3 =====================
CREATE TABLE monitors (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id              UUID          NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  name                  VARCHAR(120)  NOT NULL,
  url                   VARCHAR(2048) NOT NULL,
  http_method           VARCHAR(4)    NOT NULL DEFAULT 'GET' CHECK (http_method IN ('GET','HEAD')),
  expected_status_codes VARCHAR(100)  NOT NULL DEFAULT '200-299',    -- e.g. "200-299,301"
  expected_keyword      VARCHAR(255),
  follow_redirects      BOOLEAN       NOT NULL DEFAULT TRUE,
  interval_seconds      INT NOT NULL CHECK (interval_seconds BETWEEN 10 AND 86400),
  timeout_ms            INT NOT NULL CHECK (timeout_ms BETWEEN 1000 AND 30000),
  failure_threshold     INT NOT NULL CHECK (failure_threshold BETWEEN 1 AND 10),
  latency_threshold_ms  INT NOT NULL CHECK (latency_threshold_ms BETWEEN 100 AND 60000),
  enabled               BOOLEAN       NOT NULL DEFAULT TRUE,
  status                VARCHAR(10)   NOT NULL DEFAULT 'UNKNOWN' CHECK (status IN ('UP','DOWN','DEGRADED','UNKNOWN')),
  status_changed_at     TIMESTAMPTZ,
  consecutive_failures  INT           NOT NULL DEFAULT 0,
  last_checked_at       TIMESTAMPTZ,
  last_latency_ms       INT,
  last_http_status      INT,
  last_error_type       VARCHAR(30),
  next_check_at         TIMESTAMPTZ,
  deleted_at            TIMESTAMPTZ,                                 -- soft delete
  version               BIGINT        NOT NULL DEFAULT 0,            -- optimistic locking
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT ck_monitors_timeout_lt_interval CHECK (timeout_ms < interval_seconds * 1000)
);
CREATE INDEX idx_monitors_owner ON monitors (owner_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_monitors_due   ON monitors (next_check_at) WHERE enabled AND deleted_at IS NULL;
CREATE UNIQUE INDEX uq_monitors_owner_name ON monitors (owner_id, lower(name)) WHERE deleted_at IS NULL;

-- ===================== V4 =====================
CREATE SEQUENCE check_results_seq START WITH 1 INCREMENT BY 50;        -- matches Hibernate allocationSize=50 (JDBC batching)
CREATE TABLE check_results (
  id             BIGINT PRIMARY KEY,
  monitor_id     UUID        NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  checked_at     TIMESTAMPTZ NOT NULL,
  status         VARCHAR(10) NOT NULL CHECK (status IN ('UP','DEGRADED','DOWN')),
  http_status    INT,
  latency_ms     INT CHECK (latency_ms >= 0),                        -- NULL when no HTTP response was obtained
  error_type     VARCHAR(30),
  error_message  VARCHAR(200),                                       -- generic, sanitized; NEVER a response body
  redirect_count SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX idx_check_results_monitor_time ON check_results (monitor_id, checked_at DESC);
CREATE INDEX idx_check_results_time         ON check_results (checked_at);   -- retention purge

CREATE TABLE metric_aggregations (                                   -- hourly roll-ups
  id             BIGSERIAL PRIMARY KEY,
  monitor_id     UUID        NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  bucket_start   TIMESTAMPTZ NOT NULL,                               -- truncated to the hour, UTC
  total_checks   INT NOT NULL,
  up_checks      INT NOT NULL,
  degraded_checks INT NOT NULL,
  down_checks    INT NOT NULL,
  avg_latency_ms NUMERIC(10,2),
  min_latency_ms INT, max_latency_ms INT,
  p50_latency_ms NUMERIC(10,2), p95_latency_ms NUMERIC(10,2), p99_latency_ms NUMERIC(10,2),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_metric_agg UNIQUE (monitor_id, bucket_start)
);

-- ===================== V5 =====================
CREATE TABLE recommendations (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code       VARCHAR(40)   NOT NULL UNIQUE,
  cause      VARCHAR(25)   NOT NULL CHECK (cause IN ('HTTP_500','HTTP_503','TIMEOUT','HIGH_LATENCY','CONNECTION_ERROR','HIGH_ERROR_RATE')),
  category   VARCHAR(20)   NOT NULL CHECK (category IN ('SERVER_ERROR','DEPENDENCY','PERFORMANCE','NETWORK')),
  title      VARCHAR(150)  NOT NULL,
  body       VARCHAR(2000) NOT NULL,
  enabled    BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX idx_recommendations_cause ON recommendations (cause) WHERE enabled;
-- Seed (from the specification): HTTP_500 / HTTP_503 / TIMEOUT / HIGH_LATENCY / CONNECTION_ERROR with the five texts below.
--   HTTP_500        SERVER_ERROR : "Check internal server errors and application logs"
--   HTTP_503        DEPENDENCY   : "Check the availability of dependencies"
--   TIMEOUT         PERFORMANCE  : "Examine service performance and load"
--   HIGH_LATENCY    PERFORMANCE  : "Analyze slow queries and available resources"
--   CONNECTION_ERROR NETWORK     : "Check the network, DNS and service configuration"
-- HIGH_ERROR_RATE has NO seeded recommendation in the MVP (incidents of that cause simply show none).

-- ===================== V6 =====================
CREATE TABLE alert_rules (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  monitor_id       UUID NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  rule_type        VARCHAR(25) NOT NULL CHECK (rule_type IN ('CONSECUTIVE_FAILURES','HIGH_LATENCY_P95','HIGH_ERROR_RATE')),
  threshold_value  NUMERIC(10,2),                                    -- ms for HIGH_LATENCY_P95, percent for HIGH_ERROR_RATE, NULL for CONSECUTIVE_FAILURES (uses monitors.failure_threshold)
  window_minutes   INT CHECK (window_minutes BETWEEN 1 AND 1440),
  min_samples      INT CHECK (min_samples BETWEEN 1 AND 1000),
  severity         VARCHAR(8) NOT NULL CHECK (severity IN ('WARNING','CRITICAL')),
  cooldown_seconds INT NOT NULL DEFAULT 900 CHECK (cooldown_seconds BETWEEN 0 AND 86400),
  enabled          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_alert_rules_monitor_type UNIQUE (monitor_id, rule_type),
  CONSTRAINT ck_alert_rules_shape CHECK (
    (rule_type = 'CONSECUTIVE_FAILURES' AND threshold_value IS NULL)
 OR (rule_type <> 'CONSECUTIVE_FAILURES' AND threshold_value IS NOT NULL AND window_minutes IS NOT NULL AND min_samples IS NOT NULL))
);

CREATE TABLE incidents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  monitor_id      UUID NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  title           VARCHAR(200) NOT NULL,
  description     VARCHAR(1000),
  severity        VARCHAR(8)  NOT NULL CHECK (severity IN ('WARNING','CRITICAL')),
  status          VARCHAR(12) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','ACKNOWLEDGED','RESOLVED')),
  cause           VARCHAR(25) NOT NULL CHECK (cause IN ('HTTP_500','HTTP_503','HTTP_ERROR','TIMEOUT','CONNECTION_ERROR','KEYWORD_MISSING','BLOCKED_TARGET','HIGH_LATENCY','HIGH_ERROR_RATE')),
  started_at      TIMESTAMPTZ NOT NULL,
  acknowledged_at TIMESTAMPTZ,
  acknowledged_by UUID REFERENCES users(id) ON DELETE SET NULL,
  resolved_at     TIMESTAMPTZ,
  resolved_by     UUID REFERENCES users(id) ON DELETE SET NULL,      -- NULL when auto-resolved
  resolution_type VARCHAR(6) CHECK (resolution_type IN ('AUTO','MANUAL')),
  version         BIGINT NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_incidents_resolved CHECK (status <> 'RESOLVED' OR (resolved_at IS NOT NULL AND resolution_type IS NOT NULL))
);
CREATE UNIQUE INDEX uq_incidents_one_unresolved_per_monitor ON incidents (monitor_id) WHERE status <> 'RESOLVED';
CREATE INDEX idx_incidents_monitor_started ON incidents (monitor_id, started_at DESC);
CREATE INDEX idx_incidents_status_started  ON incidents (status, started_at DESC);

CREATE TABLE alerts (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  monitor_id       UUID NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  rule_id          UUID REFERENCES alert_rules(id) ON DELETE SET NULL,
  rule_type        VARCHAR(25) NOT NULL,
  incident_id      UUID REFERENCES incidents(id) ON DELETE SET NULL,
  severity         VARCHAR(8)  NOT NULL CHECK (severity IN ('WARNING','CRITICAL')),
  status           VARCHAR(12) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','ACKNOWLEDGED','RESOLVED')),
  title            VARCHAR(200) NOT NULL,
  message          VARCHAR(500),
  metric_value     NUMERIC(10,2),
  threshold_value  NUMERIC(10,2),
  occurrences      INT NOT NULL DEFAULT 1,
  first_triggered_at TIMESTAMPTZ NOT NULL,
  last_triggered_at  TIMESTAMPTZ NOT NULL,
  acknowledged_at  TIMESTAMPTZ,
  acknowledged_by  UUID REFERENCES users(id) ON DELETE SET NULL,
  resolved_at      TIMESTAMPTZ,
  resolved_by      UUID REFERENCES users(id) ON DELETE SET NULL,
  resolution_type  VARCHAR(6) CHECK (resolution_type IN ('AUTO','MANUAL')),
  version          BIGINT NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_alerts_resolved CHECK (status <> 'RESOLVED' OR (resolved_at IS NOT NULL AND resolution_type IS NOT NULL))
);
-- DEDUPLICATION GUARANTEE enforced by the database: at most one unresolved alert per rule
CREATE UNIQUE INDEX uq_alerts_one_unresolved_per_rule ON alerts (rule_id) WHERE status <> 'RESOLVED' AND rule_id IS NOT NULL;
CREATE INDEX idx_alerts_monitor_status   ON alerts (monitor_id, status);
CREATE INDEX idx_alerts_status_triggered ON alerts (status, first_triggered_at DESC);
CREATE INDEX idx_alerts_incident         ON alerts (incident_id);
CREATE INDEX idx_alerts_rule_resolved    ON alerts (rule_id, resolved_at DESC);      -- cooldown lookup

CREATE TABLE incident_events (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  event_type  VARCHAR(30) NOT NULL CHECK (event_type IN ('CREATED','ALERT_ATTACHED','ACKNOWLEDGED','RESOLVED','RECOMMENDATION_ATTACHED')),
  actor_id    UUID REFERENCES users(id) ON DELETE SET NULL,           -- NULL = system
  message     VARCHAR(500),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_incident_events_incident ON incident_events (incident_id, created_at);

CREATE TABLE incident_recommendations (
  incident_id       UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  recommendation_id UUID NOT NULL REFERENCES recommendations(id) ON DELETE RESTRICT,
  attached_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (incident_id, recommendation_id)
);

-- ===================== V7 =====================
CREATE TABLE notifications (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type         VARCHAR(25) NOT NULL CHECK (type IN ('ALERT_CREATED','INCIDENT_CREATED','INCIDENT_RESOLVED','MONITOR_RECOVERED')),
  severity     VARCHAR(8) CHECK (severity IN ('WARNING','CRITICAL')),
  title        VARCHAR(200) NOT NULL,
  message      VARCHAR(500),
  monitor_id   UUID REFERENCES monitors(id)  ON DELETE SET NULL,
  alert_id     UUID REFERENCES alerts(id)    ON DELETE SET NULL,
  incident_id  UUID REFERENCES incidents(id) ON DELETE SET NULL,
  in_app       BOOLEAN NOT NULL,                                      -- false when the user disabled in-app notifications (row kept for history)
  email_status VARCHAR(14) NOT NULL DEFAULT 'NOT_REQUESTED' CHECK (email_status IN ('NOT_REQUESTED','PENDING','SENT','FAILED')),
  read_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_notifications_user_created ON notifications (user_id, created_at DESC) WHERE in_app;
CREATE INDEX idx_notifications_user_unread  ON notifications (user_id) WHERE in_app AND read_at IS NULL;
```

#### Deletion rules and retention

| Subject | Rule |
|---|---|
| Users | Never hard-deleted in the MVP; ADMIN disables (`enabled=false`, `token_version++`, refresh tokens revoked). FKs to users are therefore `RESTRICT` / `SET NULL` for audit columns. |
| Monitors | Soft delete (`deleted_at`, `enabled=false`). Alerts/incidents/notifications history is kept. A nightly job hard-deletes monitors soft-deleted for longer than `retention.closed_incidents_days`, which cascades to check_results, aggregations, rules, alerts, incidents (and events/links). |
| check_results | Raw rows older than `retention.check_results_days` (default 30) are purged by a nightly batched job (e.g. 10 000 rows per `DELETE … WHERE id IN (SELECT … LIMIT n)`), **only after** the corresponding hour has been rolled up. |
| metric_aggregations | Kept `retention.aggregates_days` (default 365). |
| Closed alerts/incidents | RESOLVED older than `retention.closed_incidents_days` (default 365) are purged (cascade to events/links). |
| notifications | Purged after `retention.notifications_days` (default 90). |
| refresh_tokens / invitations | Expired or revoked rows purged daily. |


## 12. API REST

#### Conventions

- Base path `/api/v1`. JSON UTF-8. Timestamps ISO-8601 UTC (`2026-11-24T10:30:00Z`). Identifiers are UUID strings.
- Authorization legend: **PUBLIC** (no token) · **AUTH** (any authenticated user) · **ADMIN** (role ADMIN) · **OWNER** (resource belongs to the caller). `GET` list endpoints of monitors/alerts/incidents accept `scope=all` for ADMIN only (read-only view of all users' data); **ADMIN can never modify another user's monitor/alert/incident**.
- A resource that exists but belongs to someone else returns **404** `RESOURCE_NOT_FOUND` (never 403) to prevent enumeration.
- Pagination: `page` (0-based, default 0), `size` (default 20, max 100), `sort=field,asc|desc` (whitelisted fields only; unknown field → 400). Response `PageResponse<T> { content, page, size, totalElements, totalPages }`.
- Errors: RFC 9457 `application/problem+json`: `{ type, title, status, detail, instance, code, traceId, errors?: [{ field, message }] }`. Never leak stack traces, SQL, class names or internal hosts.
- Error codes: `VALIDATION_FAILED`(400) · `AUTH_INVALID_CREDENTIALS`(401) · `AUTH_TOKEN_EXPIRED`(401) · `AUTH_TOKEN_INVALID`(401) · `ACCESS_DENIED`(403) · `RESOURCE_NOT_FOUND`(404) · `EMAIL_ALREADY_REGISTERED`(409) · `MONITOR_NAME_EXISTS`(409) · `INVALID_STATE_TRANSITION`(409) · `LAST_ADMIN_PROTECTED`(409) · `OPTIMISTIC_LOCK_CONFLICT`(409) · `INVITATION_EXPIRED`(410) · `URL_NOT_ALLOWED`(422) · `MONITOR_LIMIT_REACHED`(422) · `TOO_MANY_REQUESTS`(429) · `INTERNAL_ERROR`(500).
- `range` query parameter (analytics): one of `1h`, `24h`, `7d`, `30d` (default `24h`); alternatively `from`/`to` (ISO-8601, max span 30 days). Optional `monitorId`.

#### Authentication — `/auth`

| Method | URL | Auth | Request → Response | Codes |
|---|---|---|---|---|
| POST | `/auth/login` | PUBLIC | `LoginRequest{email,password}` → `AuthResponse{accessToken,tokenType:"Bearer",expiresInSeconds,user:UserDto}`; sets HttpOnly refresh cookie | 200, 400, 401 (identical response for unknown user, wrong password, locked or disabled account) |
| POST | `/auth/refresh` | PUBLIC (refresh cookie) | – → `AuthResponse`; rotates the refresh cookie | 200, 401 |
| POST | `/auth/logout` | PUBLIC (cookie) | – → 204; revokes the refresh token family, clears cookie | 204 |
| GET | `/auth/invitations/{token}` | PUBLIC | → `InvitationInfoDto{email,role,expiresAt}` | 200, 404, 410 |
| POST | `/auth/register` | PUBLIC | `AcceptInvitationRequest{token,displayName,password}` → 201 `UserDto` (user then logs in) | 201, 400, 404, 409, 410 |

#### Users — `/users`

| Method | URL | Auth | Request → Response | Codes |
|---|---|---|---|---|
| GET | `/users/me` | AUTH | → `UserDto{id,email,displayName,role,enabled,createdAt,lastLoginAt}` | 200 |
| PATCH | `/users/me` | AUTH | `UpdateProfileRequest{displayName}` → `UserDto` | 200, 400 |
| POST | `/users/me/password` | AUTH | `ChangePasswordRequest{currentPassword,newPassword}` → 204; bumps `token_version`, revokes other refresh tokens | 204, 400, 401 |
| GET | `/users` | ADMIN | `?q&role&enabled&page&size&sort` → `PageResponse<UserDto>` | 200 |
| PATCH | `/users/{id}` | ADMIN | `AdminUpdateUserRequest{role?,enabled?}` → `UserDto` (cannot demote/disable self or the last ADMIN) | 200, 404, 409 `LAST_ADMIN_PROTECTED` |
| POST | `/users/invitations` | ADMIN | `InviteUserRequest{email,role}` → 201 `InvitationDto{id,email,role,expiresAt,inviteLink}` (raw token only in `inviteLink`, only at creation; email sent if SMTP configured) | 201, 400, 409 |
| GET | `/users/invitations` | ADMIN | → `List<InvitationDto>` pending only (no link) | 200 |
| DELETE | `/users/invitations/{id}` | ADMIN | → 204 | 204, 404 |

#### Settings — `/settings`

| Method | URL | Auth | Request → Response | Codes |
|---|---|---|---|---|
| GET | `/settings/me` | AUTH | → `UserSettingsDto{general{theme,timezone}, monitoring{defaultIntervalSeconds,requestTimeoutMs,failureThreshold,latencyThresholdMs,automaticMonitoringEnabled}, recommendations{enabled,categories[]}, notifications{email,inApp}}` | 200 |
| PUT | `/settings/me/general` | AUTH | `{theme,timezone}` → section DTO | 200, 400 |
| PUT | `/settings/me/monitoring` | AUTH | section DTO (bounds as in DDL; interval ≥ system minimum) | 200, 400 |
| PUT | `/settings/me/recommendations` | AUTH | `{enabled,categories[]}` | 200, 400 |
| PUT | `/settings/me/notifications` | AUTH | `{email,inApp}` | 200, 400 |
| GET | `/settings/system` | ADMIN | → `SystemSettingsDto{minCheckIntervalSeconds,retentionCheckResultsDays,retentionAggregatesDays,retentionClosedIncidentsDays,retentionNotificationsDays}` | 200 |
| PUT | `/settings/system` | ADMIN | same shape → same | 200, 400 |

Security Settings = `POST /users/me/password`. Users & Roles = `/users` endpoints above.

#### Monitors — `/monitors`

`MonitorSummaryDto{id,name,url,status,enabled,intervalSeconds,lastCheckedAt,lastLatencyMs,lastHttpStatus,uptime24hPct,ownerId}` · `MonitorDetailDto` = all configurable fields + state fields (`statusChangedAt,consecutiveFailures,lastErrorType,nextCheckAt,createdAt,updatedAt,version`).

| Method | URL | Auth | Request → Response | Codes |
|---|---|---|---|---|
| GET | `/monitors` | OWNER (ADMIN `scope=all`) | `?q&status&enabled&scope&page&size&sort` → `PageResponse<MonitorSummaryDto>` | 200 |
| POST | `/monitors` | AUTH | `CreateMonitorRequest{name,url,httpMethod?,expectedStatusCodes?,expectedKeyword?,followRedirects?,intervalSeconds?,timeoutMs?,failureThreshold?,latencyThresholdMs?}` (omitted numeric fields default from the caller's monitoring settings) → 201 `MonitorDetailDto`; creates the 3 default alert rules; `next_check_at = now()` | 201, 400, 409 `MONITOR_NAME_EXISTS`, 422 `URL_NOT_ALLOWED` / `MONITOR_LIMIT_REACHED` |
| GET | `/monitors/{id}` | OWNER (ADMIN read) | → `MonitorDetailDto` | 200, 404 |
| PUT | `/monitors/{id}` | OWNER | `UpdateMonitorRequest` (full replacement incl. `version`) → `MonitorDetailDto` | 200, 400, 404, 409, 422 |
| DELETE | `/monitors/{id}` | OWNER | → 204 (soft delete) | 204, 404 |
| POST | `/monitors/{id}/pause` | OWNER | → `MonitorDetailDto` (`enabled=false`, status → UNKNOWN) | 200, 404, 409 |
| POST | `/monitors/{id}/resume` | OWNER | → `MonitorDetailDto` (`enabled=true`, `next_check_at=now()`) | 200, 404, 409 |

#### Checks — history

| Method | URL | Auth | Request → Response | Codes |
|---|---|---|---|---|
| GET | `/monitors/{id}/checks` | OWNER (ADMIN read) | `?from&to&status&page&size` (default sort `checkedAt,desc`) → `PageResponse<CheckResultDto{id,checkedAt,status,httpStatus,latencyMs,errorType,errorMessage,redirectCount}>` | 200, 404 |

#### Analytics — `/analytics` (all scoped to the caller's monitors; ADMIN `scope=all` allowed)

| Method | URL | Response |
|---|---|---|
| GET | `/analytics/summary?range&monitorId?` | `SummaryDto{totalMonitors,up,down,degraded,unknown,globalUptimePct,activeIncidents,checksCount,avgLatencyMs,p50LatencyMs,p95LatencyMs,p99LatencyMs,errorRatePct}` (monitor counts ignore `range`; with `monitorId` the counts reflect that monitor) |
| GET | `/analytics/availability?range&monitorId?` | `List<{bucketStart,availabilityPct,totalChecks}>` |
| GET | `/analytics/latency?range&monitorId?` | `List<{bucketStart,avgMs,p50Ms,p95Ms,p99Ms,maxMs}>` |
| GET | `/analytics/error-rate?range&monitorId?` | `List<{bucketStart,errorRatePct,failedChecks,totalChecks}>` |
| GET | `/analytics/slowest-monitors?range&limit=5` | `List<{monitorId,name,p95Ms,avgMs,checksCount}>` ordered by p95 desc (the external-monitoring equivalent of "slowest endpoints") |

Bucket size is chosen server-side: `1h`→1 min, `24h`→15 min, `7d`→1 h, `30d`→6 h. Errors: 400 for invalid `range`/span, 404 for foreign `monitorId`.

#### Alerts and alert rules

`AlertDto{id,monitorId,monitorName,ruleType,severity,status,title,message,metricValue,thresholdValue,occurrences,firstTriggeredAt,lastTriggeredAt,acknowledgedAt,acknowledgedBy,resolvedAt,resolutionType,incidentId}` · `AlertRuleDto{id,monitorId,ruleType,thresholdValue,windowMinutes,minSamples,severity,cooldownSeconds,enabled}`

| Method | URL | Auth | Request → Response | Codes |
|---|---|---|---|---|
| GET | `/alerts` | OWNER (ADMIN `scope=all`) | `?status[]&severity&monitorId&from&to&page&size` → `PageResponse<AlertDto>` ("active" = status in OPEN,ACKNOWLEDGED) | 200 |
| GET | `/alerts/{id}` | OWNER | → `AlertDto` | 200, 404 |
| POST | `/alerts/{id}/acknowledge` | OWNER | → `AlertDto` | 200, 404, 409 `INVALID_STATE_TRANSITION` |
| POST | `/alerts/{id}/resolve` | OWNER | → `AlertDto` | 200, 404, 409 |
| GET | `/monitors/{id}/alert-rules` | OWNER | → `List<AlertRuleDto>` (always 3) | 200, 404 |
| PUT | `/monitors/{id}/alert-rules/{ruleId}` | OWNER | `UpdateAlertRuleRequest{thresholdValue?,windowMinutes?,minSamples?,severity,cooldownSeconds,enabled}` → `AlertRuleDto` | 200, 400, 404 |

Rules are provisioned with the monitor and can only be updated (not created/deleted) in the MVP.

#### Incidents

`IncidentDto{id,monitorId,monitorName,title,description,severity,status,cause,startedAt,acknowledgedAt,acknowledgedBy,resolvedAt,resolutionType,durationSeconds}` · `IncidentDetailDto` = `IncidentDto` + `alerts[]` + `recommendations[RecommendationDto]` + `timeline[IncidentEventDto{id,eventType,actorId,message,createdAt}]`

| Method | URL | Auth | Request → Response | Codes |
|---|---|---|---|---|
| GET | `/incidents` | OWNER (ADMIN `scope=all`) | `?status[]&severity&monitorId&cause&from&to&page&size` → `PageResponse<IncidentDto>` | 200 |
| GET | `/incidents/{id}` | OWNER | → `IncidentDetailDto` | 200, 404 |
| POST | `/incidents/{id}/acknowledge` | OWNER | → `IncidentDetailDto` | 200, 404, 409 |
| POST | `/incidents/{id}/resolve` | OWNER | → `IncidentDetailDto` (resolves its unresolved alerts too) | 200, 404, 409 |
| GET | `/incidents/{id}/similar` | OWNER | `?limit=5` → `List<IncidentDto>` resolved incidents with the same `cause` for the same owner (most recent first) — the "incident history catalogue" | 200, 404 |

#### Recommendations (catalogue)

| Method | URL | Auth | Request → Response | Codes |
|---|---|---|---|---|
| GET | `/recommendations` | AUTH | `?category&cause` → `List<RecommendationDto{id,code,cause,category,title,body,enabled}>` | 200 |
| PUT | `/recommendations/{id}` | ADMIN | `{title,body,enabled}` → `RecommendationDto` | 200, 400, 404 |

#### Notifications

| Method | URL | Auth | Request → Response | Codes |
|---|---|---|---|---|
| GET | `/notifications` | AUTH (own only) | `?unreadOnly&page&size` → `PageResponse<NotificationDto{id,type,severity,title,message,monitorId,alertId,incidentId,readAt,createdAt}>` (only `in_app=true`) | 200 |
| GET | `/notifications/unread-count` | AUTH | → `{count}` | 200 |
| POST | `/notifications/{id}/read` | AUTH | → 204 | 204, 404 |
| POST | `/notifications/read-all` | AUTH | → `{updated}` | 200 |

#### Operations

`/actuator/health` (PUBLIC, no details) · `/actuator/info` · `/actuator/prometheus` and other actuator endpoints: **management port** (default 8081, not published by Docker Compose to the host) · Swagger UI `/swagger-ui.html` and `/v3/api-docs`: enabled in `dev`, disabled in `prod` unless `devpulse.docs.enabled=true`.


## 13. Contrats temps réel (WebSocket / STOMP)

#### Transport and security

- **STOMP over WebSocket** (Spring `spring-boot-starter-websocket`, simple in-memory broker — single instance MVP). Endpoint: `/ws` (native WebSocket, no SockJS). Proxied by Vite/Angular dev proxy and by nginx (`Upgrade`/`Connection` headers) so the browser always connects same-origin.
- Allowed origins come from configuration (`devpulse.cors.allowed-origins`), never `*`.
- **Authentication at CONNECT**: the STOMP `CONNECT` frame must carry `Authorization: Bearer <access JWT>`. A `ChannelInterceptor` validates the token (signature, expiry, `token_version`, user enabled) and sets the `Principal` name to the **user id**. Invalid → `ERROR` frame and close.
- **Authorization at SUBSCRIBE**: only the four destinations below, all under `/user/queue/**` (a user can only receive their own queue). Any `/topic/**` subscription, any other destination, and **any client `SEND`** are rejected (the MVP has no client→server messages). Server publishes with `SimpMessagingTemplate.convertAndSendToUser(userId, "/queue/…", event)`.
- **Token expiry**: the server stores the token expiry in the session and closes sessions whose token has expired (checked every 30 s). The client reacts to the close/`ERROR` by refreshing its access token via REST and reconnecting with the new token (use `beforeConnect` to inject a fresh token).
- Heartbeats: 10 s in both directions. Message size limit 64 KiB. Max 5 concurrent WebSocket sessions per user.

**Deviation from the source notes (justified):** the notes show shared `/topic/*` destinations. Because monitors are *private per user*, shared topics would leak other users' data; per-user queues (`/user/queue/*`) are used instead. Event names are unified: `MONITOR_UP` / `MONITOR_DOWN` / `LATENCY_HIGH` collapse into `MONITOR_STATUS_CHANGED` (status and previous status in the payload) and `ALERT_CREATED` (rule type in the payload); `NEW_ALERT` is named `ALERT_CREATED`.

#### Destinations and events

| Destination (client subscribes to) | Event types |
|---|---|
| `/user/queue/monitors` | `MONITOR_STATUS_CHANGED`, `METRIC_UPDATED` |
| `/user/queue/alerts` | `ALERT_CREATED`, `ALERT_UPDATED` |
| `/user/queue/incidents` | `INCIDENT_CREATED`, `INCIDENT_UPDATED`, `INCIDENT_RESOLVED` |
| `/user/queue/notifications` | `NOTIFICATION_CREATED` |

#### Envelope (every message)

```json
{
  "eventId": "6f1c0d52-6f0e-4b86-9d0e-3d0c7b2f1a11",
  "type": "MONITOR_STATUS_CHANGED",
  "occurredAt": "2026-11-24T10:30:00Z",
  "payload": { }
}
```

`eventId` (UUID) lets the client de-duplicate; `occurredAt` is the server commit time. There is **no replay** and no sequence number: the database is the source of truth.

#### Payloads

| Type | Payload |
|---|---|
| `MONITOR_STATUS_CHANGED` | `{ monitorId, name, previousStatus, status, latencyMs|null, httpStatus|null, changedAt }` (`status` ∈ UP, DOWN, DEGRADED, UNKNOWN) |
| `METRIC_UPDATED` | `{ monitorId, checkedAt, checkStatus, latencyMs|null, httpStatus|null, errorType|null }` (one per completed check) |
| `ALERT_CREATED` | `{ alertId, monitorId, monitorName, ruleType, severity, title, firstTriggeredAt, incidentId|null }` |
| `ALERT_UPDATED` | `{ alertId, monitorId, status, acknowledgedAt|null, resolvedAt|null, resolutionType|null }` (status changes only, not occurrence counters) |
| `INCIDENT_CREATED` | `{ incidentId, monitorId, monitorName, severity, cause, title, startedAt }` |
| `INCIDENT_UPDATED` | `{ incidentId, monitorId, status, acknowledgedAt|null }` |
| `INCIDENT_RESOLVED` | `{ incidentId, monitorId, monitorName, resolvedAt, resolutionType, durationSeconds }` |
| `NOTIFICATION_CREATED` | `{ notificationId, type, severity|null, title, message, monitorId|null, alertId|null, incidentId|null, createdAt }` (only when `in_app=true`) |

#### Publication rules

1. Events are published **after the database transaction commits** (`@TransactionalEventListener(phase = AFTER_COMMIT)`), so a client that reacts by calling REST always sees the new state.
2. A publisher failure never rolls back or blocks monitoring (log + metric `devpulse.realtime.publish.failed`).
3. `METRIC_UPDATED` is emitted per completed check (volume is bounded by the check frequency).

#### Client contract (Angular)

- One `RealtimeService` owns the connection (RxStomp / `@stomp/stompjs`), exposes `connectionState` (signal: `CONNECTING | CONNECTED | RECONNECTING | DISCONNECTED`) and typed streams per event type.
- Reconnection with exponential back-off (1 s → 30 s cap, jitter). Connect only when authenticated; disconnect on logout.
- On **every** (re)connection after a drop, `RealtimeService` emits `resync$`; feature stores then reload their data through REST (dashboard summary, lists, open details). Events received are applied incrementally (idempotent, ignore duplicate `eventId`).
- The UI must stay fully functional (via REST, manual refresh, periodic 60 s soft refresh while disconnected) when the WebSocket is unavailable; the navbar shows a *Live / Reconnecting / Offline* indicator.


## 14. Architecture de sécurité

#### Authentication and sessions

- Spring Security, **stateless**. Passwords hashed with BCrypt (strength 12); minimum 12 characters, at least one letter and one digit, not equal to the email; validated server-side.
- **Access token**: JWT (HS256, secret from env, ≥ 32 bytes, startup failure in `prod` if missing/weak), TTL 15 min, claims `sub`=user id, `role`, `ver`=`token_version`, `iat`, `exp`, `jti`. A token is rejected if `ver` ≠ the user's current `token_version` or the user is disabled.
- **Refresh token**: opaque 256-bit random value, stored only as SHA-256 hash, TTL 7 days, **rotated on every use** inside a *family*. Reuse of a revoked token ⇒ the whole family is revoked (theft detection). Delivered as `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth` cookie (`Secure` relaxed only in `dev`). The Angular app keeps the access token **in memory only** (never `localStorage`/`sessionStorage`) and restores the session at startup via `/auth/refresh`.
- Brute force: after 5 consecutive failed logins the account is locked for 15 min; the response and timing stay identical to a normal failure; failed attempts are logged (without the submitted password) with the account id only.
- Password change or ADMIN disabling/demoting a user bumps `token_version` and revokes refresh tokens.
- First start: if `users` is empty, `BootstrapAdminInitializer` creates an ADMIN from `DEVPULSE_ADMIN_EMAIL` / `DEVPULSE_ADMIN_PASSWORD` (no hard-coded credentials in the repository; if the variables are absent in `prod`, startup fails with a clear message). Registration is **invitation-only**: an ADMIN invites by email; the raw token (≥ 256 bits) is shown/sent once and stored hashed; invitation TTL 7 days; single use.

#### Authorization

- URL rules in `SecurityConfig` (default deny; only `/api/v1/auth/**`, `/actuator/health`, and docs in dev are public) **plus** method security (`@PreAuthorize`) for ADMIN endpoints **plus** service-level ownership checks (`OwnershipGuard` – every repository access for owner-scoped resources filters by `owner_id`/joins the monitor owner; never "load by id then check later in the controller").
- Roles: `ADMIN` (manage users/invitations, system settings, recommendation catalogue, read-only `scope=all`) and `USER`. ADMIN cannot modify other users' monitors/alerts/incidents.
- Cross-tenant access returns **404**. Add automated tests for every owner-scoped endpoint proving user B cannot read/modify user A's resources.

#### SSRF protection (monitor URLs are untrusted input)

Validation is **never** a format check only. `UrlValidator` (used by `@SafeUrl` on create/update **and** again by the check engine before every request and every redirect hop):
1. Parse with `java.net.URI`; scheme ∈ {`http`,`https`}; host present; **no userinfo** (`user:pass@`); length ≤ 2048; no control characters/whitespace.
2. Port ∈ `devpulse.security.ssrf.allowed-ports` (default 80, 443, 8080, 8443; default port per scheme if absent).
3. Reject hosts: `localhost`, names ending `.local`, `.localhost`, `.internal`, `.lan`, `.home`, `.corp`, single-label hostnames (no dot), and numeric hosts in non-canonical encodings (decimal/octal/hex/short forms); accept IP literals only in canonical dotted-quad / bracketed IPv6 form and then apply the IP policy.
4. Resolve the host (A and AAAA) and apply `IpAddressPolicy` to **every** resolved address; reject if **any** is not public. Blocked ranges (IPv4): `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10`, `127.0.0.0/8`, `169.254.0.0/16` (includes cloud metadata `169.254.169.254`), `172.16.0.0/12`, `192.0.0.0/24`, `192.0.2.0/24`, `192.168.0.0/16`, `198.18.0.0/15`, `198.51.100.0/24`, `203.0.113.0/24`, `224.0.0.0/4`, `240.0.0.0/4`, `255.255.255.255/32`. IPv6: `::`, `::1`, `fc00::/7`, `fe80::/10`, `ff00::/8`, `2001:db8::/32`, `64:ff9b::/96` (NAT64) and IPv4-mapped/compatible (`::ffff:0:0/96`, `::/96`) which must be **unwrapped and re-checked as IPv4**, `2002::/16` (6to4).
5. At check time the connection is made **only to the validated address** (custom DNS resolver), preventing DNS rebinding between validation and connection; redirects are followed manually with full re-validation; system proxies are ignored.
6. `allow-private-targets=true` (dev/test only) bypasses steps 3–4 for local demo targets; it must be impossible to enable in `prod`.
7. Error messages for blocked targets are generic (`URL_NOT_ALLOWED` / `Target not allowed`) and never disclose resolution results or internal addresses. Response bodies are never returned (prevents blind-SSRF data exfiltration).

#### Input validation and output safety

- Bean Validation on every request DTO (`@Valid`), custom validators for URL, expected status codes (`^\d{3}(-\d{3})?(,\d{3}(-\d{3})?)*$`, 100–599), time zones (`ZoneId.getAvailableZoneIds()`), enums; reject unknown JSON properties on request DTOs (`FAIL_ON_UNKNOWN_PROPERTIES=true` for requests).
- JPA only with parameterized queries (no string-concatenated SQL/JPQL); sort fields whitelisted.
- Never expose JPA entities; DTOs are Java records; mappers are explicit (MapStruct or hand-written).
- Angular: no `innerHTML`/`bypassSecurityTrust*`; escape everything; text-only rendering of user-provided names/URLs.

#### Transport, headers, CORS

- HTTPS terminated by the reverse proxy in production; `HSTS`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (or CSP `frame-ancestors 'none'`), `Referrer-Policy: no-referrer`, and a restrictive CSP on the nginx that serves Angular (self scripts/styles; `connect-src 'self'` incl. `ws:`/`wss:` same host).
- CORS (`CorsConfig`) from `devpulse.cors.allowed-origins`; credentials allowed only for those origins; never `*` with credentials. In the Docker/nginx deployment and in the Angular dev proxy everything is same-origin.

#### Secrets, logging, errors

- No secret in the repository, in `application.yml` defaults for prod, in Dockerfiles or in CI logs. `.env.example` lists variables with placeholder values; `.env` is git-ignored. In CI use GitHub secrets only.
- Logging: structured, with `traceId` in MDC (`TraceIdFilter`, echoed as `X-Request-Id` and in error bodies). **Never log**: passwords, tokens, refresh cookies, `Authorization` headers, invitation tokens, SMTP credentials, response bodies. Monitor URLs are logged with query string and fragment masked (`UrlMasker`); `SecretMasker` applied to exception messages. Log levels: INFO business events (monitor created, incident opened/resolved), WARN recoverable anomalies (rejection, overflow), ERROR unexpected failures.
- `GlobalExceptionHandler` maps every exception to the RFC 9457 body; unknown exceptions ⇒ 500 `INTERNAL_ERROR` with only `traceId`.
- Actuator: only `health` is public (no details); everything else on the management port.
- Dependency hygiene: Dependabot (Maven, npm, GitHub Actions, Docker) and `npm audit` / Maven dependency check as non-blocking CI reports.
- Docker: backend runs as non-root, read-only filesystem where possible; PostgreSQL credentials from env; database port not published in the production compose.


## 15. Design system Flowbite

#### Reference and rules

Reference: the supplied Flowbite admin-dashboard screenshot. **Reproduce its structure and visual language, not its content** (no products, sales, chat, "Layouts/CRUD/Playground" menu items, GitHub/Docs links). Observed characteristics to reproduce:

- White left **sidebar** (~256 px) with icon + label items, grouped sections, active item highlighted; a white **top navbar** with logo/product name at left, a search input, and at right: connection indicator, notification bell, theme toggle (moon/sun), user avatar menu.
- Main area on a very light gray background (`gray-50`), content in **white cards** with 1 px light border, rounded corners (`rounded-lg`), generous padding, subtle or no shadow.
- **KPI cards**: muted caption, large bold number, small colored trend text (green up / red down), optional mini bar sparkline. **Large line/area chart card** with smooth lines, soft gradient fill, two series (blue primary + orange secondary), legend underneath, range dropdown ("Last 7 days") bottom-left and a text link ("FULL REPORT >") bottom-right. List card with tabs. Horizontal progress bars. Compact tables.
- Typography **Inter**; primary color Flowbite blue (`blue-600`/`#1C64F2`); orange `#FDBA74`-range secondary; neutral grays.
- **Forbidden:** Bootstrap, Angular Material (including its snackbar/dialog/CDK UI components), any second UI kit, any second chart library. Tailwind CSS + Flowbite only.

#### Technology usage

- Flowbite components are used through their **Tailwind markup/classes**; interactive behaviour (dropdowns, modals, tooltips, tabs, drawers, toasts, accordion) is implemented by **thin standalone Angular wrapper components in `shared/components`** driven by Signals. Do not scatter `data-*` attribute behaviour needing `initFlowbite()` through templates; if the `flowbite` JS package is used at all, it is confined to one documented place. Verify Flowbite ↔ Tailwind ↔ Angular version compatibility before installing and pin versions.
- Dark mode: Tailwind `dark:` variant with the **class strategy** (`<html class="dark">`). `ThemeService` applies the theme before first paint (inline script reading a `devpulse-theme` localStorage hint, wrapped in try/catch, default LIGHT), keeps it in sync with `PUT /settings/me/general`, and the navbar toggle persists it. Every component must be reviewed in both themes (contrast ≥ WCAG AA).
- Charts: **Apache ECharts only**, imported modularly (tree-shaken `echarts/core` + only needed charts/components/renderers) behind one `ChartComponent` wrapper (input `option`, `loading`, `empty`; handles resize via `ResizeObserver`, theme switch, dispose on destroy). Shared light/dark ECharts themes in `utils/echarts-theme.ts`. Charts expose an accessible text summary (`aria-label`) and the page offers the underlying table where relevant.

#### Design tokens (CSS variables / Tailwind theme)

| Token | Light | Dark |
|---|---|---|
| Status UP | `green-600` text on `green-100` | `green-400` on `green-900/40` |
| Status DOWN | `red-600` on `red-100` | `red-400` on `red-900/40` |
| Status DEGRADED | `amber-600` on `amber-100` | `amber-400` on `amber-900/40` |
| Status UNKNOWN | `gray-600` on `gray-100` | `gray-300` on `gray-700` |
| Severity WARNING / CRITICAL | amber / red badges (same palette as DEGRADED / DOWN) | idem |
| Lifecycle OPEN / ACKNOWLEDGED / RESOLVED | red-outline / blue / green badges | idem |
| Surface / page background | `white` / `gray-50` | `gray-800` / `gray-900` |
| Border | `gray-200` | `gray-700` |

Status is **never conveyed by color alone**: badges always include a text label and an icon.

#### Navigation (sidebar order)

Dashboard · Monitors · Analytics · Alerts (badge with active count) · Incidents (badge with open count) · Notifications (badge with unread count) · Settings. No Pipelines / CI-CD entry in the MVP. The navbar search filters monitors by name/URL (navigates to `/monitors?q=`).

#### Page blueprints

- **Dashboard** (all data from the API, never mocked): row 1 six KPI cards — Total Monitors, UP, DOWN, DEGRADED, Global Uptime (selected range), Active Incidents. Row 2: large *Latency* chart (avg + P95 lines, range dropdown 1h/24h/7d/30d) and a card with Response Time (avg) + P50/P95/P99 and the *slowest monitors* list. Row 3: *Availability* chart and *Error rate* bars. Row 4: *Recent Alerts* and *Recent Incidents* (5 each, links "View all"). Row 5: *Monitors Status Table* (name, status badge, last latency, last check, uptime 24 h, link to details). Empty state when the user has no monitor ("Add your first monitor"). Live updates via WebSocket events + resync on reconnect.
- **Monitors**: filter bar (search, status, enabled), table with pagination and sorting, row actions (details, edit, pause/resume, delete with confirm modal), "Add monitor" button. **Monitor form** (create/edit): name, URL, method, expected status codes, keyword, follow redirects, interval, timeout, failure threshold, latency threshold, with inline validation and server-error mapping (`URL_NOT_ALLOWED`, `MONITOR_NAME_EXISTS`). **Monitor details**: header (name, URL, status badge, actions) + tabs *Overview* (KPI cards, latency chart, availability chart for the monitor), *History* (paginated checks table with filters), *Alert rules* (the three rules editable inline), *Incidents* (that monitor's incidents).
- **Analytics**: range selector, optional monitor selector; cards (uptime, avg, P50/P95/P99, error rate, checks count), latency percentiles chart, availability chart, error-rate chart, slowest monitors table.
- **Alerts**: tabs *Active* / *History*, filters (severity, monitor, date), row actions Acknowledge / Resolve, alert details page. **Incidents**: list with filters; details page with summary, status actions, **timeline**, linked alerts, **recommendation cards**, *similar past incidents*.
- **Notifications**: list (unread emphasized, mark read / mark all read), navbar bell with unread count and dropdown of latest 5.
- **Settings** (tabs): General (theme, time zone; ADMIN: system retention/minimum interval card) · Monitoring (default interval, request timeout, failure threshold, latency threshold, enable automatic monitoring) · Recommendations (enable, category toggles, ADMIN: catalogue editor) · Notifications (email, in-app; shows "SMTP not configured" notice when applicable) · Security (change password) · Users & Roles (ADMIN: list, invite with link copy, change role, enable/disable, pending invitations).
- **Login** and **Accept invitation** pages: centered card, product logo, no sidebar. Also a 403 and a 404 page.

#### UX states and feedback (mandatory on every data view)

Loading → skeletons (no layout shift) · Empty → illustration/icon + explanation + primary action · Error → inline error state with retry button and the server's `traceId` in small text · Success/failure of mutations → Flowbite-style toast (auto-dismiss 5 s, errors 8 s, `role="status"`/`aria-live`) · Destructive actions → confirmation modal · Forms → inline validation, disabled submit while pending, no double submit · Realtime → connection indicator and subtle highlight when a row updates live.

#### Responsive and accessibility

Mobile first. Sidebar becomes an off-canvas drawer below `lg` (hamburger in navbar, focus trap, Esc closes); tables scroll horizontally or collapse to stacked rows below `md`; KPI grid 1/2/3/6 columns by breakpoint. Semantic landmarks (`header`, `nav`, `main`), visible focus rings, full keyboard operability, modals with focus trap and return focus, labels bound to inputs, `aria-live` for toasts and status changes, `prefers-reduced-motion` respected, contrast AA in both themes, touch targets ≥ 40 px.


## 16. Plan de développement

Les 11 phases du [MP] sont conservées dans leur ordre. Chaque phase livre des **tranches verticales** (backend + écrans Angular connectés au réel) : l'authentification a donc ses pages en phase 2, les monitors leurs écrans en phase 3, etc. (ceci précise le [MP] sans le contredire : la phase 6 reste celle du Dashboard).

General rules for every phase: develop **vertical slices** (backend + the Angular screens that consume it, connected to the real API); run the full test suites at the end of the phase and fix everything before moving on; keep migrations additive; update `README.md` / `docs/DECISIONS.md`; report evidence (commands run, test summaries, screenshots or curl transcripts) in the phase report; **do not start a phase until the previous phase's acceptance criteria are met and demonstrated.**

#### Phase 1 — Initialization and technical foundation
- **Objectives:** runnable skeleton of the whole stack.
- **Features:** Maven Spring Boot 3 project (Java 21), Angular workspace with Tailwind + Flowbite + ECharts + `@stomp/rx-stomp`/`@stomp/stompjs`, PostgreSQL via Docker Compose, Flyway configured with `ddl-auto=validate` (migrations arrive with the phase that needs them: V1–V2 in Phase 2, V3 in Phase 3, V4 in Phase 4, V5–V7 in Phase 7), `GlobalExceptionHandler` + RFC 9457 errors, `ErrorCode`, `PageResponse`, `TraceIdFilter`, profiles (`dev`, `test`, `prod`), Actuator on management port, Springdoc OpenAPI, ArchUnit baseline, Angular app shell (layout: sidebar, navbar, main-layout, theme service with dark mode), routing skeleton, shared `ChartComponent`, `ToastService`, `.env.example`, `README`.
- **Files:** root layout from "Repository layout"; `pom.xml`; `application*.yml`; `config/*`; `common/*`; frontend `app.config.ts`, `app.routes.ts`, `layout/*`, `core/services/toast.service.ts`, `shared/components/{modal,dropdown,toast-container,chart,status-badge,...}` skeletons.
- **Dependencies:** none. **Order:** backend skeleton → DB/Flyway baseline → error model → Angular shell → compose.
- **Acceptance:** `docker compose up` starts postgres + backend + frontend; `GET /actuator/health` is UP; Swagger UI loads in dev; Angular shell renders sidebar/navbar in light and dark; `mvn verify` and the frontend test/build pass; compose shows no secrets in the repo.
- **Tests:** context-loads test with Testcontainers; `GlobalExceptionHandler` shape test; ArchUnit baseline; Angular shell/theme tests (F-10 partial).
- **Expected result:** a clean, building, empty-but-structured product.

#### Phase 2 — Authentication and user management
- **Objectives:** secure access and multi-user foundation.
- **Features:** migrations V1, V2; `auth`, `user`, `settings` (user + system) modules; JWT access + rotating refresh cookie; login lockout; bootstrap admin; invitations (create/list/revoke/accept, optional email); user admin (list, role, enable/disable); change password; settings API (general, monitoring, recommendations, notifications, system); Angular: login, accept-invitation, auth guards/interceptors/session restore, Settings pages General, Security, Users & Roles (monitoring/recommendation/notification tabs can render but their backend sections exist already), theme persistence.
- **Dependencies:** Phase 1. **Order:** entities/migrations → services → security config → controllers → Angular auth core → pages.
- **Acceptance:** bootstrap admin can log in, invite a user, the invitee registers and logs in; refresh rotation works; locked account behaves per spec; USER cannot call ADMIN endpoints; theme persists across reload; no token in browser storage.
- **Tests:** B-16, B-17 (for this scope), B-18 (auth/users/settings), B-22 (JWT/CORS parts), B-23 (V1–V2), F-01, F-02, F-03, F-10.
- **Expected result:** authenticated multi-user shell with working settings.

#### Phase 3 — Monitor management
- **Objectives:** CRUD of monitors with strict URL safety.
- **Features:** migration V3; `monitor` module (entity, repository, service, mapper, controller); `UrlValidator`, `IpAddressPolicy`, `@SafeUrl`, `ExpectedStatusParser`; defaults from user monitoring settings; per-user limit; soft delete; pause/resume; ADMIN `scope=all`; Angular Monitors list, create/edit form, details page shell (tabs not yet backed by data show genuine empty states, never mock data), Settings → Monitoring tab connected.
- **Dependencies:** Phase 2. **Order:** SSRF validators first → service → controller → UI.
- **Acceptance:** a user creates/edits/pauses/resumes/deletes monitors; unsafe URLs are rejected with `URL_NOT_ALLOWED`; names unique per user; other users cannot see them; defaults come from settings.
- **Tests:** B-04, B-05, B-02, B-17/B-18/B-19 (monitors), B-23 (V3), F-04 (monitor form), F-07.
- **Expected result:** persistent, secure monitor configuration (not yet checked automatically).

#### Phase 4 — Automatic verification engine
- **Objectives:** zero-manual-action monitoring.
- **Features:** migration V4 (`check_results`, sequence and `metric_aggregations`); `check` module: scheduler, claim query, bounded executor, in-flight registry, `SafeHttpClientFactory` + guarded DNS resolver, manual redirect handling, classification, `CheckResultQueue` + batch writer, `MonitorStateService`, Micrometer metrics (`devpulse.checks.executed/failed/rejected`, `devpulse.check.duration`, `devpulse.queue.size/overflow`), graceful shutdown; automatic-monitoring toggle respected.
- **Dependencies:** Phase 3. **Order:** HTTP executor → classifier → state machine → queue/writer → scheduler → metrics.
- **Acceptance:** adding a URL once results in automatic periodic checks with correct status, latency and codes; timeouts/connection errors/redirects/keyword/SSRF cases behave per spec; no double checks; concurrency never exceeds the configured limit; shutdown loses nothing already queued.
- **Tests:** B-01, B-03, B-06, B-07, B-08, B-09, B-23 (V4).
- **Expected result:** a reliable engine filling `check_results` and monitor status.

#### Phase 5 — History and metrics
- **Objectives:** queryable history and indicators.
- **Features:** history endpoint; `metric` module (hourly aggregation job, retention job and its settings); percentile/uptime/error-rate calculators and queries; `GET /monitors/{id}/checks`; Angular Monitor details tabs *Overview* (KPIs) and *History* (paginated table + filters), retention settings card (ADMIN).
- **Dependencies:** Phase 4. **Order:** queries → aggregation → retention → endpoints → UI.
- **Acceptance:** history shows real checks with filters/pagination; KPI values match SQL ground truth; retention/aggregation jobs run safely and idempotently.
- **Tests:** B-10, B-11, B-18 (checks), F-07 (history).
- **Expected result:** durable, correct history and indicators.

#### Phase 6 — Angular dashboard
- **Objectives:** the operational home screen.
- **Features:** `analytics` summary/availability/latency/error-rate/slowest endpoints (needed by the dashboard); Dashboard page per blueprint with all cards/charts/tables using real data; empty/loading/error states; recent alerts/incidents sections render real empty states until Phase 7.
- **Dependencies:** Phase 5. **Order:** analytics API → store → components.
- **Acceptance:** Dashboard numbers equal API/DB values; charts render in both themes; with zero monitors the CTA state appears; no hard-coded or fake data anywhere.
- **Tests:** B-10 (via API), B-17/B-18 (analytics), F-06, F-11.
- **Expected result:** a professional dashboard reading live backend data.

#### Phase 7 — Alerts, incidents, recommendations, notifications
- **Objectives:** detect, track and explain problems.
- **Features:** migrations V5–V7; modules `alert`, `incident`, `recommendation`, `notification` (+ email); domain-event wiring from the check pipeline; rule provisioning at monitor creation (backfill for existing monitors); dedup, cooldown, lifecycle, incident timeline, cause mapping, recommendation attachment, similar incidents, notification persistence/email; Angular: Alerts (active/history/details), Incidents (list/details with timeline & recommendations), Notifications page + bell, Monitor details *Alert rules* and *Incidents* tabs, Settings → Recommendations and Notifications tabs, dashboard recent alerts/incidents.
- **Dependencies:** Phase 6 (and 4). **Order:** rules → evaluator → incidents → recommendations → notifications → API → UI.
- **Acceptance:** a failing API produces exactly one alert and one incident after the threshold, with the matching recommendation and a notification; repeated failures do not duplicate; recovery auto-resolves; acknowledge/resolve work from the UI; settings toggles change behaviour.
- **Tests:** B-12, B-13, B-14, B-15, B-17/B-18 (alerts/incidents/notifications/recommendations), B-21, B-23 (V5–V7), F-07 (rules/incidents tabs), F-08, F-09.
- **Expected result:** automatic detection with an actionable incident workflow.

#### Phase 8 — Real time with WebSocket/STOMP
- **Objectives:** live UI without reloads, REST remaining the source of truth.
- **Features:** `realtime` module (config, STOMP auth interceptor, destination authorization, session expiry reaper, after-commit publisher, event payload records); Angular `core/realtime` (service, typed streams, reconnect, resync, connection indicator); live updates for dashboard, monitors, details, alerts, incidents, notifications and sidebar badges.
- **Dependencies:** Phase 7. **Order:** server security → publisher → client service → feature integration.
- **Acceptance:** killing a target flips the UI to DOWN within one check cycle without refresh; opening two users in two browsers shows isolation; after cutting and restoring the network the UI reconnects and resyncs via REST; with the WebSocket blocked the app still works via REST.
- **Tests:** B-20, B-25, F-05, F-06 (live), F-08/F-09 (live).
- **Expected result:** a live, resilient dashboard.

#### Phase 9 — Analytics
- **Objectives:** analytical depth.
- **Features:** Analytics page (range/monitor selectors, percentile chart, availability, error rate, slowest monitors, summary cards), per-monitor analytics reuse; performance review of analytics queries (`EXPLAIN` evidence, indexes verified).
- **Dependencies:** Phase 6 endpoints. **Order:** verify API → page → polish.
- **Acceptance:** all ranges return correct series; page usable with 50 monitors and ~30 days of data (seed script for performance test, not shipped as fake data in the UI).
- **Tests:** B-10 extensions, F-11 (charts), page tests.
- **Expected result:** complete analytics.

#### Phase 10 — Security, tests and optimization
- **Objectives:** harden and prove quality.
- **Features:** complete security review against the "Security" section; authorization matrix tests for all endpoints; log-masking review; CSP/headers in nginx; coverage gaps; query/index optimization; frontend bundle budgets, lazy-loaded routes; accessibility pass (keyboard, contrast, ARIA); error-path polish; remove dead code/unused files.
- **Dependencies:** Phases 1–9. **Order:** security → tests → performance → accessibility.
- **Acceptance:** all B-xx and F-xx suites green; no endpoint without an authorization test; no secret/token/body in logs; Lighthouse accessibility ≥ 90 on main pages; no placeholder buttons or dead UI.
- **Tests:** B-17, B-22, B-24, full regression, F-12.
- **Expected result:** a hardened, regression-protected application.

#### Phase 11 — Dockerization and CI/CD
- **Objectives:** reproducible delivery.
- **Features:** multi-stage Dockerfiles (backend: JRE 21, non-root, healthcheck; frontend: build → nginx with proxy for `/api` and `/ws`, security headers, SPA fallback); `docker-compose.yml` (postgres with volume + healthcheck, backend depends on healthy DB, frontend, mailpit under profile `dev`); `.env.example`; GitHub Actions `ci.yml` (backend `mvn verify` with Testcontainers, frontend install/lint/test/build, Docker build, cache, test reports as artifacts); Dependabot config; final README (quick start, configuration table, architecture, security notes, how to run tests, how to add the first admin) and `docs/DECISIONS.md`.
- **Dependencies:** Phases 1–10. **Order:** Dockerfiles → compose → CI → docs.
- **Acceptance:** from a clean clone, `cp .env.example .env` + edit secrets + `docker compose up --build` gives a working application (login, create monitor, see live updates); CI is green; README instructions verified by following them literally.
- **Tests:** compose smoke test (health endpoints), CI run.
- **Expected result:** a deployable, documented MVP.


## 17. Stratégie de tests

Pyramide : tests unitaires rapides (classification, machine à états, politiques IP/URL, évaluateurs d'alertes) → tests d'intégration sur **PostgreSQL réel** (Testcontainers : index uniques partiels, percentiles, claim du scheduler, Flyway) → tests HTTP avec WireMock (moteur de check) → tests WebSocket (STOMP) → scénario complet B-25 → tests Angular (composants, services, formulaires, guards, interceptors, interactions) → build de production. Les scénarios critiques et résultats attendus sont définis ci-dessous.

#### Backend (JUnit 5, Mockito, AssertJ, Spring Boot Test, Testcontainers PostgreSQL, WireMock; no H2 — tests run against real PostgreSQL)

| ID | Area | Scenario → expected result |
|---|---|---|
| B-01 | StatusClassifier | 200 in 100 ms (threshold 1000) → `UP`; 200 in 1500 ms → `DEGRADED`; 503 with expected `200-299` → `DOWN`/`UNEXPECTED_STATUS`; 200 but keyword absent → `DOWN`/`KEYWORD_MISSING`; timeout → `DOWN`/`TIMEOUT`; 301 with `follow_redirects=false` and expected `200-299` → `DOWN`; same with expected `301` → `UP`. |
| B-02 | ExpectedStatusParser | `"200-299,301"` accepts 204 and 301, rejects 302; invalid strings (`"abc"`, `"99"`, `"600"`, `"200-"`) rejected. |
| B-03 | MonitorStateService (threshold 3) | Previous UP: DOWN → still UP, failures 1; DOWN → still UP, failures 2; DOWN → status DOWN, failures 3, one `MonitorStatusChanged(UP→DOWN)`; then UP → status UP, failures 0, one event `(DOWN→UP)`. First-ever check DOWN with threshold 3 → status stays `UNKNOWN`. Threshold 1 → DOWN immediately. DOWN→DEGRADED counts as recovery. Pause → `UNKNOWN`. |
| B-04 | IpAddressPolicy | Allowed: `8.8.8.8`, `1.1.1.1`, `172.32.0.1`, `2606:4700:4700::1111`. Blocked: `127.0.0.1`, `10.1.2.3`, `172.16.0.1`, `172.31.255.255`, `192.168.1.1`, `169.254.169.254`, `100.64.0.1`, `0.0.0.0`, `224.0.0.1`, `::1`, `fc00::1`, `fe80::1`, `::ffff:127.0.0.1`, `::ffff:10.0.0.1`, `64:ff9b::7f00:1`. |
| B-05 | UrlValidator (stub resolver) | Accepted: `https://example.com/health`. Rejected: `ftp://x`, `file:///etc/passwd`, `http://user:pass@example.com`, `http://localhost`, `http://service.internal`, `http://0x7f000001`, `http://2130706433`, `http://127.1`, `http://[::1]`, port 22 / 5432, a host whose A records mix one public and one private address, a redirect hop to a private host. Error code `URL_NOT_ALLOWED`, message generic. |
| B-06 | HTTP engine (WireMock) | 200 → UP with latency ≥ stubbed delay; 500 → DOWN `UNEXPECTED_STATUS`; delay > `timeout_ms` → `TIMEOUT` within timeout + margin; closed port → `CONNECTION_REFUSED`; redirect chain of 5 followed, 6 → `TOO_MANY_REDIRECTS`; keyword present/absent; `HEAD` honored; 5 MiB body → read capped, no OOM; response body never present in stored `error_message`. |
| B-07 | SSRF end-to-end | With `allow-private-targets=false`, a monitor pointing to the local WireMock server yields `DOWN`/`BLOCKED_TARGET` and **no HTTP request reaches WireMock** (verify request count = 0). |
| B-08 | Scheduler claim (Testcontainers) | Only monitors that are enabled, not deleted, owner enabled, owner automatic-monitoring on, and `next_check_at <= now()` are claimed; claimed rows get `next_check_at ≈ now()+interval` (±10 %); two concurrent ticks never claim the same monitor; limit = free capacity; rejected submission reverts the claim; a monitor in flight is not dispatched twice. |
| B-09 | Result pipeline | 250 outcomes → persisted in order across ≥ 3 batches; per-monitor chronological order preserved; queue full → synchronous fallback and overflow counter incremented; shutdown drains remaining outcomes; an exception in alert evaluation does not stop the writer. |
| B-10 | Percentiles/uptime queries | Dataset latencies 100,200,…,1000 ms for one monitor → avg 550, P50 550, P95 955, P99 991; 8 UP + 1 DEGRADED + 1 DOWN → availability 90 %, error rate 10 %; DOWN rows (null latency) excluded from latency stats. |
| B-11 | Aggregation & retention | Aggregation is idempotent (run twice → same rows); raw rows older than retention and already aggregated are deleted; raw rows older than retention **not yet** aggregated are kept; soft-deleted monitors older than retention are hard-deleted with cascade. |
| B-12 | AlertEvaluator | Threshold 3: 2 failures → no alert; 3rd → one CRITICAL alert + one incident + notification; 10 more failures → still one alert, `occurrences` increases, no extra notification; recovery → alert and incident `RESOLVED`/`AUTO`; new failure within cooldown → no new alert; after cooldown → new alert. P95 rule: fewer than `min_samples` → no alert; breach → WARNING alert (no incident if none open; attached if an incident is open). Error-rate rule analogous. Disabling a rule auto-resolves its alert. |
| B-13 | DB guarantees | Inserting a second unresolved alert for the same rule or a second unresolved incident for the same monitor fails with unique violation; the service converts a concurrent race into "already exists" without a 500. |
| B-14 | Incident lifecycle | OPEN→ACKNOWLEDGED→RESOLVED ok; OPEN→RESOLVED ok; RESOLVED→anything → 409; manual resolve resolves its alerts; timeline contains CREATED, ALERT_ATTACHED, ACKNOWLEDGED, RESOLVED in order; `durationSeconds` correct. |
| B-15 | Recommendations | Incident cause `HTTP_503` → recommendation `HTTP_503` attached when enabled and category allowed; user disabled recommendations → none attached; category disabled → none; `HIGH_ERROR_RATE` → none; `similar` returns only same-owner, same-cause, resolved, newest first. |
| B-16 | Auth | Login ok; wrong password and unknown email → identical 401 body; 5 failures → locked, even a correct password then fails; refresh rotates and old refresh token reuse revokes the family; logout revokes; password change invalidates previous access tokens (`ver`); disabled user rejected; invitation: valid, expired (410), reused (404/410), duplicate email (409). |
| B-17 | Authorization matrix | For each owner-scoped endpoint: no token → 401; USER on ADMIN endpoint → 403; user B on user A's resource → 404; ADMIN `scope=all` can GET but not PUT/POST/DELETE another user's monitor; ADMIN cannot demote/disable the last ADMIN or self. |
| B-18 | Controllers (MockMvc) | Valid requests → documented status and body shape; validation failure → 400 `VALIDATION_FAILED` with `errors[]`; unknown JSON property → 400; `size=1000` → capped at 100; unknown sort field → 400; every error is `application/problem+json` with `traceId` and no stack trace. |
| B-19 | Monitor rules | Create → 201 with 3 alert rules; duplicate name (case-insensitive, same owner) → 409, same name for another owner OK; interval below system minimum → 400; timeout ≥ interval → 400; 51st monitor → 422 `MONITOR_LIMIT_REACHED`; delete → soft delete, history of incidents kept, name reusable; optimistic-lock conflict → 409. |
| B-20 | WebSocket (Spring Boot test + STOMP client) | CONNECT without/invalid/expired token rejected; valid token connects; SUBSCRIBE `/topic/anything` or another user's queue rejected; client SEND rejected; user A receives only A's events; events arrive only after commit (a rolled-back transaction emits nothing); token expiry closes the session. |
| B-21 | Notifications | Alert/incident/recovery create rows; `in_app=false` rows excluded from list/unread count and not pushed; email enabled → `email_status` PENDING→SENT with a stubbed `JavaMailSender`; mail failure → FAILED and monitoring unaffected. |
| B-22 | Security hardening | Tampered/expired/wrong-`ver` JWT → 401; CORS preflight from non-allowed origin rejected; 500 response contains no stack/class name; logs of a login failure and a monitor creation with `?token=abc` contain neither the password nor the token value; `allow-private-targets=true` with `prod` profile fails startup. |
| B-23 | Flyway | Empty DB → V1…V7 apply; Hibernate `validate` passes; seeds present (5 recommendations, 5 system settings); re-run is a no-op. |
| B-24 | Architecture (ArchUnit) | Controllers do not access repositories; entities are not used in controller signatures; no cyclic dependencies between modules; `check` does not depend on `alert`/`incident`/`notification`/`realtime` (communication via domain events only). |
| B-25 | Full flow (integration) | Create monitor against WireMock (200) → first check within 15 s, status UP, METRIC_UPDATED received; switch stub to 500 → after `failure_threshold` checks status DOWN, one incident with `HTTP_500` recommendation, notification stored, WebSocket events received in order; switch back to 200 → status UP, alert and incident auto-resolved, `INCIDENT_RESOLVED` received. |

#### Frontend (Angular test runner of the generated workspace; HttpTestingController; no real network)

| ID | Area | Scenario → expected result |
|---|---|---|
| F-01 | AuthService / session | Login stores access token in memory only (nothing in `localStorage`); app initializer restores session via refresh, falls back to login on failure; logout clears state and disconnects realtime. |
| F-02 | Interceptors | Auth interceptor adds `Authorization`; on 401 it refreshes **once** (concurrent requests share the same refresh) and replays; refresh failure → logout + redirect to `/login`; error interceptor maps problem+json to `AppError` and raises a toast (no toast for 401 handled silently, 404 on details → navigates to 404 page). |
| F-03 | Guards | `authGuard` redirects anonymous users to `/login?returnUrl=`; `guestGuard` redirects authenticated users to `/dashboard`; `roleGuard('ADMIN')` sends USER to `/403`. |
| F-04 | Forms | Monitor form: required name/URL, URL scheme must be http/https, no credentials, interval/timeout/threshold bounds, timeout < interval; server `URL_NOT_ALLOWED`/`MONITOR_NAME_EXISTS` shown on the right field; submit disabled while pending. Password form: policy rules and confirm match. Settings forms: bounds + dirty/pristine behaviour. |
| F-05 | RealtimeService | Connects only when authenticated; exposes state signal; exponential reconnect (fake timers); emits `resync$` on reconnect; de-duplicates by `eventId`; disconnects on logout; refreshes token before reconnect. |
| F-06 | Stores/pages (dashboard) | Loading skeleton → data; empty state with CTA; error state with retry; `MONITOR_STATUS_CHANGED` event updates the right card/row without refetch; `resync$` triggers a refetch; WebSocket down → soft refresh every 60 s. |
| F-07 | Monitors | List filters/sort/pagination call the API with correct params; pause/resume/delete (with confirm modal) update the list and toast; details tabs load lazily. |
| F-08 | Alerts & incidents | Acknowledge/resolve buttons call the API, update badges, disabled in terminal state; incident details renders timeline, recommendation cards, similar incidents; live `ALERT_CREATED` increments sidebar badge and toasts. |
| F-09 | Notifications | Bell shows unread count, opens latest 5, mark-read and mark-all-read work, `NOTIFICATION_CREATED` increments count. |
| F-10 | Theme & layout | Toggle switches `dark` class and persists via API and local hint; sidebar becomes drawer on small viewport; navigation highlights the active item; ADMIN-only items hidden for USER. |
| F-11 | Shared components | `StatusBadge` shows text+icon for each status; `ChartComponent` disposes on destroy and handles empty data; `DataTable`/`Pagination` emit correct events; modal traps focus and restores it. |
| F-12 | Smoke build | `ng build --configuration production` succeeds with no warnings about budgets being exceeded beyond configured limits; lint passes. |


## 18. Critères d'acceptation globaux

1. Depuis un clone propre : `.env` → `docker compose up --build` → connexion de l'ADMIN initial → invitation et onboarding d'un USER.
2. Un monitor ajouté une fois est vérifié automatiquement à l'intervalle choisi ; statut, latence et code HTTP exacts.
3. Cibles dangereuses (localhost, plages privées, IP de métadonnées, schémas non http, identifiants dans l'URL, DNS vers IP privée, redirection vers hôte privé) rejetées/bloquées **et testées**.
4. Panne d'une cible → après *N* échecs : **une** alerte, **un** incident, recommandation et notification ; pas de doublon ; auto-résolution au retour ; cooldown anti-flapping.
5. Chiffres du dashboard/analytics = vérité SQL ; graphiques OK en clair et sombre ; états chargement/vide/erreur présents.
6. UI mise à jour en direct sans rechargement ; reconnexion + resynchronisation après coupure ; isolation entre utilisateurs ; application utilisable sans WebSocket.
7. Matrice d'autorisation testée ; aucun secret/token/mot de passe/corps de réponse dans les logs ni les réponses API.
8. Tests backend et frontend verts en local et en CI ; Flyway sur base vide + `validate` Hibernate OK.
9. Aucune donnée fictive, aucun bouton mort, aucune page vide factice.
10. Aucune extension (§6) présente dans le produit.

## 19. Contrôle de cohérence

### 19.1 Matrice de traçabilité

| Exigence | Tables | Endpoints | Modules | Phase | Tests |
|---|---|---|---|---|---|
| FR-01…04 | users, user_invitations, refresh_tokens, user_settings | `/auth/*`, `/users/*` | auth, user, settings | 2 | B-16, B-17, F-01…F-03 |
| FR-05…07 | monitors | `/monitors*` | monitor, settings | 3 | B-02…B-05, B-19, F-04, F-07 |
| FR-08…11 | monitors, check_results, metric_aggregations | `/monitors/{id}/checks` | check, metric | 4–5 | B-01, B-03, B-06…B-11 |
| FR-12…13 | check_results, metric_aggregations | `/analytics/*` | analytics | 5–6, 9 | B-10, F-06 |
| FR-14…16 | alert_rules, alerts, incidents, incident_events | `/alerts*`, `/incidents*`, `/monitors/{id}/alert-rules*` | alert, incident | 7 | B-12…B-14, F-08 |
| FR-17 | recommendations, incident_recommendations | `/recommendations*`, `/incidents/{id}/similar` | recommendation | 7 | B-15 |
| FR-18 | notifications | `/notifications*` | notification | 7 | B-21, F-09 |
| FR-19 | – | WS `/ws` | realtime | 8 | B-20, B-25, F-05 |
| FR-20 | user_settings, system_settings | `/settings/*` | settings | 2–3, 7 | B-18, F-04 |
| FR-21 | – | – | frontend | 1, 6–10 | F-10…F-12 |
| FR-22 | – | `/actuator/*`, OpenAPI | config | 1, 11 | B-23, CI |

### 19.2 Vérifications effectuées

- Chaque événement WebSocket défini en §13 a une source (événement de domaine, §8.1) et un type TypeScript côté frontend (§9).
- Chaque règle de déduplication/état unique est garantie par un index unique partiel du DDL **et** testée (B-13).
- Les enums utilisés dans le DDL (`CHECK`), les DTO et les règles de mapping des causes (§8.3) portent les mêmes valeurs.
- Chaque endpoint de la Partie B figure dans la matrice d'autorisation B-17.
- Les écrans du [W] (Dashboard, Monitors, Analytics, Alerts, Settings) et du [A2] (Incidents, Notifications) sont tous présents dans le plan.
- Aucun élément d'extension n'apparaît dans les structures de dossiers ni dans la navigation.

### 19.3 Risques et parades

| Risque | Parade |
|---|---|
| SSRF / DNS rebinding | Résolveur DNS gardé + connexion à l'IP validée + redirections revalidées + tests B-04…B-07 |
| DevPulse utilisé comme amplificateur d'attaque | Intervalle minimum, limite de monitors par utilisateur, ports restreints, concurrence bornée |
| Croissance de `check_results` | Index `(monitor_id, checked_at)`, rétention par lots, agrégation horaire |
| Perte d'événements WebSocket | Resynchronisation REST à chaque reconnexion ; base = référence |
| Alertes en rafale (flapping) | Hystérésis, déduplication, cooldown |
| Courses dans l'état des monitors | Un seul consommateur de file, un check en vol par monitor, claim `SKIP LOCKED` |
| Incompatibilités de versions (Boot, Angular, Tailwind, Flowbite) | Vérification obligatoire avant installation, versions épinglées, ADR |
| Dérive de l'agent de code | Phases à portes d'acceptation, preuves exigées, rapports de phase |

### 19.4 Prochaine étape

Valider les décisions A1–A10 (§0.2) — ou me dire lesquelles modifier — puis copier la **Partie B** dans Google Antigravity.
