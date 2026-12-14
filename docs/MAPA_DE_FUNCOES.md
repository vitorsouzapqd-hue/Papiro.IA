# Mapa de Funções, Módulos e RPCs

Gerado automaticamente por `node tools/gen-code-map.cjs`. Consulte este índice antes de abrir arquivos grandes ou varrer `supabase/migrations/`.

## 1. Páginas HTML

### Ecossistema Papiragram

| Arquivo | Linhas | Título |
| --- | ---: | --- |
| `ligas.html` | 107 | Ligas Mensais · Papiragram |
| `loja.html` | 107 | Loja · Papiragram |
| `progresso.html` | 194 | Progresso por Assunto · Papiragram |
| `reels.html` | 284 | Papiragram · Dopamina que aprova. |
| `studio.html` | 358 | Studio Editorial · Papiragram |

### Acervo Offline (Papiro IA)

| Arquivo | Linhas | Título |
| --- | ---: | --- |
| `bateria.html` | 95 | Bateria · Papiro IA |
| `caderno-erros.html` | 1006 | Caderno de Erros e Chutes · Papiro IA |
| `guia.html` | 477 | Guia do Sistema · Papiro IA |
| `index.html` | 2446 | Papiragram · Dopamina que aprova. |
| `mapa.html` | 110 | Mapa Mental · Papiro IA |
| `painel.html` | 501 | Painel de Evolução · Papiro IA |
| `simulado.html` | 422 | Simulado Misto · Papiro IA |

## 2. Índice de Módulos JS (`core/`, `api/`, `server/`)

### `core/`

- **`core/bateria-engine.js`** (1501 linhas) · Namespace: `window.mhInitBateria`
  - Funções: svgIcon() (L2), normalizeItem() (L29), syncBateriaThemeIcon() (L315), formatTime() (L386), fmtSec() (L392), stopTimer() (L396), startTimer() (L403), setPaused() (L414), togglePause() (L435), togglePractice() (L437), toggleZen() (L445), shuffleArray() (L465), updateModeUi() (L476), updateFlagUi() (L486), toggleFlagCurrent() (L502), syncQnoteUi() (L510), toggleQnoteBox() (L520), renderQnav() (L527), toggleQnavPanel() (L591), updateDoubtUi() (L601), syncSelectionUi() (L616), toggleEliminateBtn() (L631), interactOption() (L648), paintFeedbackBanner() (L671), renderQuestion() (L695), handleAnswer() (L810), finishExam() (L916), showSummary() (L957), prevStep() (L1190), nextStep() (L1197), saveDraftProgress() (L1207), tryRestoreProgress() (L1232), startQuiz() (L1273), toggleDoubt() (L1300), getFilteredInitialItems() (L1467)
- **`core/brand.js`** (17 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.brand`
  - Funções: *(sem funções nomeadas no escopo superior)*
- **`core/catalog.js`** (7 linhas)
  - Funções: *(sem funções nomeadas no escopo superior)*
- **`core/estudos-runtime.js`** (587 linhas) · Namespace: `window.mhEstudosSaveResult`, `window.mhEstudosSaveReport`, `window.mhEstudosSaveSummary`, `window.mhEstudosGetHistory`, `window.mhEstudosRecordIssue`, `window.mhEstudosGetIssues`, `window.mhEstudosRecordMasteryHit`, `window.mhEstudosRemoveIssue`, `window.mhEstudosClearIssues`, `window.mhEstudosRestoreIssues`, `window.mhEstudosRestoreIssue`, `window.mhEstudosSaveProgress`, `window.mhEstudosLoadProgress`, `window.mhEstudosClearProgress`, `window.mhEstudosGetAllProgress`, `window.mhEstudosGetNotes`, `window.mhEstudosSaveNote`, `window.mhEstudosGetQuestionNotes`, `window.mhEstudosGetQuestionNote`, `window.mhEstudosSaveQuestionNote`, `window.mhEstudosRecordQuestionStatus`, `window.mhEstudosGetBatteryQuestionStatus`, `window.mhEstudosExportBackup`, `window.mhEstudosImportBackup`, `window.mhEstudosShowToast`, `window.mhEstudosRecordDailyHit`, `window.mhEstudosGetDailyStats`
  - Funções: mapLegacyKey() (L22), getBatteryKey() (L76), inferSubjectFromKey() (L86), formatToday() (L103), localIsoDate() (L536)
- **`core/library.js`** (235 linhas) · Namespace: `window.mhLibraryLoad`, `window.mhLibraryGetRevision`, `window.mhLibraryList`, `window.mhLibraryGetItem`, `window.mhLibrarySaveItem`, `window.mhLibraryRemoveItem`, `window.mhLibraryImportPayload`, `window.mhLibraryExportPackage`, `window.mhLibraryBuildCatalog`
  - Funções: getRevision() (L11), safeParse() (L15), slugify() (L20), loadStore() (L29), saveStore() (L37), normalizeEntry() (L45), listItems() (L99), getItem() (L109), saveItem() (L117), removeItem() (L126), importPayload() (L134), exportPackage() (L176), buildCatalog() (L184)
- **`core/mapa-engine.js`** (688 linhas) · Namespace: `window.mhInitMapa`
  - Funções: svgIcon() (L2), escapeHtml() (L20), toggleMapZen() (L238), saveState() (L277), openMobileDrawer() (L285), closeMobileDrawer() (L296), updateProgress() (L307), itemMatches() (L315), renderExampleRows() (L325), drawConnectors() (L341), renderTree() (L389), selectLesson() (L468), renderQuiz() (L537), handleSearchInput() (L611)
- **`core/mobile-nav.js`** (93 linhas)
  - Funções: getActiveKey() (L8), svg() (L18), renderNav() (L22)
- **`core/motion.js`** (424 linhas) · Namespace: `window.mhMotion`
  - Funções: canAnimate() (L15), toArray() (L19), stagger() (L27), enterQuestion() (L49), enterModal() (L60), enterBanner() (L76), pop() (L87), countUp() (L120), fmt() (L128), fillBars() (L149), celebrate() (L166), bindGlobalInteractions() (L209), releasePress() (L225), startObserve() (L302), ensureThemeVeilStyle() (L316), toggleTheme() (L329), apply() (L333)
- **`core/papiragram-acervo.js`** (2130 linhas) · Namespace: `window.mhCreatePapiragramFeed`
  - Funções: refillQuestions() (L18), nextQuestion() (L33), nextAccessory() (L45), escHtml() (L358), richInline() (L366), fmtRich() (L373), flush() (L376), liHtml() (L381), haptic() (L406), computeItemUid() (L414), loadSavedList() (L418), isItemSaved() (L422), toggleItemSaved() (L426), isoDay() (L442), computePgStreak() (L456), pgRecordAction() (L457), openProfileSheet() (L461), triggerComboBanner() (L472), syncThemeUi() (L502), clampTweet() (L521), hashNumber() (L528), normalizeQuestion() (L537), buildCarouselFromBranch() (L578), slugifySubject() (L615), initials() (L624), shortSubjectLabel() (L630), loadLibraryPools() (L640), addTweet() (L646), readFeedReview() (L760), flushFeedReview() (L765), rememberFeedQuestion() (L777), refreshPapiragramData() (L788), updateSessionHud() (L850), getFilteredPools() (L866), discardUnseenFeed() (L895), fillFeed() (L903), visitSlide() (L913), rebuildDeck() (L943), renderStories() (L958), makeCardHeader() (L1024), attachDoubleTapAndHold() (L1037), clearHold() (L1044), refreshBookmarkButton() (L1094), makePostFooter() (L1103), recordAnswerResult() (L1157), buildQuestionCard() (L1171), renderComment() (L1233), syncOptionStates() (L1260), buildTweetCard() (L1324), buildPollCard() (L1387), renderPollOptions() (L1425), buildPhotoCard() (L1479), buildCarouselCard() (L1529), buildSlideElement() (L1673), renderDeckSlides() (L1698), animateTransform() (L1753), goToSlide() (L1768), triggerRouletteShuffle() (L1802), beginVerticalDrag() (L1874), moveVerticalDrag() (L1891), endVerticalDrag() (L1968)
- **`core/papiragram-achievements-catalog.js`** (193 linhas)
  - Funções: *(sem funções nomeadas no escopo superior)*
- **`core/papiragram-achievements-client.js`** (127 linhas)
  - Funções: account() (L12), latestUnlocks() (L24), cached() (L28), store() (L32), publish() (L37), load() (L43), confirmed() (L68), acknowledge() (L91), events() (L99), fact() (L109), progressExpanded() (L113)
- **`core/papiragram-achievements-view.js`** (338 linhas)
  - Funções: el() (L33), icon() (L40), appendBadgeArt() (L50), renderTrailBadgeFrame() (L67), renderAchievementBadge() (L79), progress() (L100), reward() (L108), appendPhrase() (L113), revealed() (L120), secretTile() (L133), trailRow() (L147), mount() (L210), render() (L228), openCelebration() (L281)
- **`core/papiragram-achievements.js`** (1030 linhas) · Namespace: `window.mhPapiragramAchievements`
  - Funções: computeLevel() (L8), svgFromPaths() (L15), gamIconNode() (L50), domEl() (L55), readSprintBest() (L62), achSvg() (L74), achIcon() (L121), isoDay() (L243), haptic() (L248), create() (L254), loadMeta() (L272), saveMeta() (L278), isDayComplete() (L289), protectPreviousDay() (L293), computeStreak() (L308), showNextBanner() (L325), enqueueAch() (L370), announce() (L375), evaluate() (L397), checkTimeOfDayTag() (L428), rewardStreak() (L436), recordAction() (L444), renderSheet() (L479), openSheet() (L964), closeSheet() (L973)
- **`core/papiragram-analytics.js`** (449 linhas) · Namespace: `window.Papiragram`
  - Funções: formatStageCriteria() (L14), getProficiencyGuide() (L25), requirements() (L57), getNextLevelHint() (L75), getNextLevelProgress() (L91), filterSeries() (L106), getFilteredSeries() (L110), getTopicStats() (L114), getPromotions() (L122), publish() (L138), setContext() (L147), load() (L164), refresh() (L208), loadTopicProgress() (L213), applyErrorNotebook() (L220), flashcardCorrectness() (L226), recordLocalAttempt() (L232), applyAttempt() (L262), applyObjectiveMetrics() (L281), summarizeTopics() (L323), summarize() (L325), tick() (L349), observeQuestion() (L355), finishResponse() (L369), readCarousels() (L378), recordCarousel() (L394), afterCarousel() (L409), markCardDisputed() (L428)
- **`core/papiragram-api.js`** (1149 linhas) · Namespace: `window.mhPapiragramApi`
  - Funções: normalizeCatalogPolicy() (L13), getCatalogPolicy() (L20), apiError() (L35), request() (L42), rows() (L81), ownRows() (L85), rpc() (L89), isAdmin() (L93), createStudioClient() (L97), optionalId() (L151), requiredId() (L157), date() (L163), page() (L170), getProfile() (L178), getAccess() (L190), getProfilePhoto() (L199), saveProfilePhoto() (L206), ensureProfile() (L213), listOnboardingReferences() (L223), listExamTemplates() (L236), listExamTemplateNodes() (L242), listTaxonomyNodes() (L250), listActiveNodes() (L260), listNodeFsrs() (L264), listApprovedCards() (L272), getCatalogSupplementCards() (L303), getStudyNextQuestion() (L319), listCardInteractions() (L342), listLatestCardInteractions() (L360), listDailyStats() (L365), listForYouQuestionsSince() (L372), listSavedCards() (L383), listDailyQuests() (L389), listStoreItems() (L397), listInventory() (L401), listLeagues() (L405), listLeagueMemberships() (L409), listLeagueLeaderboard() (L413), getOnboardingSequence() (L422), completeConceptKeys() (L431), getExploreFeed() (L440), getUserAnalyticsDashboard() (L487), getUserAnalyticsSnapshot() (L495), getErrorNotebook() (L500), countMockExamCandidates() (L511), startMockExam() (L527), finishMockExam() (L567), getMockExamHistory() (L573), createSharedMockExam() (L577), getSharedMockExam() (L609), submitSharedMockExam() (L615), getUnbeatenRecords() (L625), startUnbeatenRun() (L629), submitUnbeatenAnswer() (L636), abortUnbeatenRun() (L646), purchaseStoreItem() (L650), openPapiroVault() (L655), equipCosmetic() (L661), completeOnboarding() (L693), getFirstCard() (L698), getCheckoutStatus() (L703), updateOnboardingPreferences() (L707), submitCardAnswer() (L716), getFocusCatalogCounts() (L750), searchFocusCards() (L756), getForYouQueue() (L781), getSandwichPair() (L792), setCareerGroup() (L801), upsertOwnRows() (L808), addActiveNodes() (L815), upsertNodeFsrs() (L822), setCardSaved() (L830), publicRequest() (L839), submitCardReport() (L863), listResolvedCardReports() (L872), fetchPublicTaxonomyMap() (L886), listGuestStoryDisciplines() (L898), getApprovedCardById() (L903), registerPublishedChallenge() (L925), getPublishedChallengeCard() (L932), listGuestMiniSeriesQuestions() (L954), listNextChallengeQuestion() (L1031)
- **`core/papiragram-auth.js`** (558 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.auth`
  - Funções: el() (L7), svgIcon() (L14), decodeJwtPayload() (L63), persistSession() (L75), humanizeAuthError() (L94), postAuth() (L106), isValidEmail() (L130), buildField() (L134), renderAuthCard() (L179), makeAlert() (L227), setButtonLoading() (L233), syncTabs() (L243), renderForm() (L252), openAuthModal() (L489)
- **`core/papiragram-cards.js`** (891 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.cards`
  - Funções: bindCardSave() (L21), sync() (L28), createCardRenderer() (L75), updateMastery() (L76), disciplineHandle() (L89), cardMeta() (L98), makeCardHeader() (L145), triggerReportFlow() (L179), attachDoubleTap() (L204), makeScrollTip() (L243), makePostFooter() (L254), syncFooter() (L383), renderQuestion() (L411), syncQuestionState() (L511), renderPoll() (L686), syncPoll() (L714), renderShortPost() (L737), renderPhoto() (L784), renderFlashcard() (L821), renderCard() (L833)
- **`core/papiragram-carousel.js`** (321 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.__carouselAxisLockUntil`, `window.Papiragram.carousel`
  - Funções: appendRichLines() (L28), renderMicroCheck() (L41), sync() (L60), renderCarousel() (L72), moveSlide() (L226), updateSlide() (L232)
- **`core/papiragram-celebrations.js`** (907 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.celebrations`
  - Funções: prefersReducedMotion() (L14), isSoundEnabled() (L22), setSoundEnabled() (L30), toggleSound() (L37), ensureAudio() (L41), bindFirstGesture() (L54), playNote() (L63), playAchievementFanfare() (L77), triggerSubtleHaptic() (L92), playLevelUpFanfare() (L99), playDailyGoalChord() (L113), playQuickHitTone() (L124), vibrate() (L133), vibrateQuickHit() (L144), vibrateError() (L145), vibrateLevelUp() (L146), vibrateSlotThreshold() (L147), vibrateSlotConfirm() (L148), playSlotTick() (L150), playSlotLock() (L158), readPaletteColors() (L175), launchConfetti() (L185), frame() (L218), createLevelMedallion() (L300), openLevelUpDialog() (L324), showLevelUpBanner() (L384), playLevelMedallionChime() (L419), showXpLevelUp() (L429), detectLevelChange() (L469), celebrateLevelUp() (L482), todayKey() (L491), readDailyGoalRaw() (L496), writeDailyGoalRaw() (L515), toDailyGoalState() (L521), getDailyGoalState() (L536), setDailyGoalTarget() (L540), recordDailyGoalProgress() (L550), shuffleIndices() (L710), hydrateHitStreakBags() (L721), persistHitStreakBags() (L751), drawFromStreakPool() (L758), getHitStreakMessage() (L779), ensureComboBanner() (L792), showComboToast() (L809), createHitStreakTracker() (L829), maybeNotify() (L834)
- **`core/papiragram-charts.js`** (233 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.charts`
  - Funções: svg() (L17), chart() (L24), renderProficiencyBadge() (L28), renderDonutGauge() (L49), renderActivityHeatmap() (L77), select() (L98), renderTrendSparkline() (L137), renderDualProgressBar() (L167), renderSpeedAccuracyBars() (L186), renderTopicMasteryPill() (L217)
- **`core/papiragram-checkout.js`** (46 linhas) · Namespace: `window.mhPapiragramCheckout`
  - Funções: checkoutError() (L11), start() (L18)
- **`core/papiragram-contracts.js`** (521 linhas) · Namespace: `window.mhPapiragramContracts`
  - Funções: normalizeBoard() (L44), computeAnswerXp() (L58), isCardStatus() (L86), isCardType() (L87), isFlashcard() (L88), isDifficultyTier() (L92), isCognitiveTier() (L93), classifyQuestionComplexity() (L94), isEditorialTier() (L111), isFeedSource() (L112), invalid() (L114), object() (L118), text() (L123), list() (L128), integer() (L133), uuid() (L138), boolean() (L143), choiceId() (L148), normalizeChoices() (L154), normalizeNormativeBasis() (L168), field() (L172), normalizeQuestion() (L201), normalizeFlashcard() (L223), field() (L224), textList() (L245), normalizeCarouselSide() (L249), normalizeCarousel() (L257), normalizeShortPost() (L328), normalizePoll() (L337), normalizePhotoPost() (L348), normalizePayload() (L379), normalizeCard() (L389), normalizeApprovedCard() (L415), normalizeOnboarding() (L434), normalizeExplore() (L457), normalizeCardAnswer() (L477)
- **`core/papiragram-core.js`** (522 linhas) · Namespace: `window.Papiragram`
  - Funções: on() (L14), emit() (L21), setProfile() (L29), patchProfile() (L35), getProfile() (L40), swr() (L44), invalidate() (L62), el() (L72), clearNode() (L79), appendCapsOrPlain() (L85), appendCodeAndText() (L98), hasMathDelimiters() (L115), renderMathNode() (L119), hydratePendingMath() (L132), loadKatexScript() (L146), ensureKatex() (L161), appendInline() (L181), appendInlineBold() (L228), normativeBasisBlock() (L249), syncLabel() (L262), appendRichText() (L275), levelFromXp() (L329), fluencyLabel() (L388), generateClientEventId() (L396), readCycleStorage() (L408), writeCycleStorage() (L419), cycleBucketKey() (L425), getCycleIds() (L429), setCycleIds() (L435), resolveActiveCycleIds() (L444), compareTaxonomyNodes() (L460), orderTaxonomyTree() (L467), appendChildren() (L476)
- **`core/papiragram-economy.js`** (302 linhas)
  - Funções: itemIcon() (L30), shortTileDesc() (L57), titleLabel() (L63), renderVaultMeter() (L68), updateVaultMeter() (L73), buildPreviewCard() (L77), refresh() (L127), render() (L137), act() (L256), start() (L279)
- **`core/papiragram-exam-engine.js`** (428 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.examEngine`
  - Funções: examStorageKey() (L9), normalizeSelectedBancas() (L13), computeAutoScoringRule() (L24), computeExamTimerSeconds() (L29), isMultipleChoiceQuestion() (L50), score() (L58), createRun() (L78), pause() (L125), resume() (L131), go() (L135), choose() (L143), toggleStrike() (L160), isStruck() (L182), toggleDoubt() (L186), isDoubt() (L196), questionState() (L200), getQuestionElapsed() (L209), elapsed() (L215), remainingMs() (L220), isTimeExpired() (L227), submission() (L232), beginDelivery() (L253), failDelivery() (L260), exportState() (L264), saveExamState() (L310), loadExamState() (L322), clearExamState() (L335), computeLostTimeRadar() (L343), filterReportQuestions() (L368), reportQuestionOutcome() (L376), reportDisciplineScores() (L383), formatTime() (L397)
- **`core/papiragram-exam-picker.js`** (219 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.examPicker`
  - Funções: openTopicPicker() (L4), renderList() (L52), preserveFocus() (L55), updateFooter() (L204)
- **`core/papiragram-exam-report.js`** (481 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.examReport`
  - Funções: buildReportModule() (L11), makeHeader() (L16), makeMetric() (L23), renderLockedSharedPreview() (L32), render() (L102), renderSummary() (L149), metricRow() (L222), appendSaveControl() (L324), renderAnswerKey() (L347)
- **`core/papiragram-exam-run-view.js`** (306 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.examRunView`
  - Funções: create() (L4), openQuestionMap() (L10), textBlock() (L56), render() (L62), syncMapStates() (L145), choose() (L162), confirmFinish() (L250)
- **`core/papiragram-exam-setup.js`** (529 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.examSetup`
  - Funções: buildCatalogFallback() (L22), buildSetupModule() (L59), createDefaultConfig() (L70), summarizeSelection() (L83), buildChipsRow() (L100), buildFilterPayload() (L110), readExamTitles() (L122), getExamTitle() (L132), setExamTitle() (L138), openRenameModal() (L149), updateHistory() (L183), render() (L232), syncScoringRule() (L340), syncTimerFields() (L425), openLinkOptions() (L470), updatePrimaryCta() (L475), queueStock() (L496)
- **`core/papiragram-exam-shared.js`** (251 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.examShared`
  - Funções: parseSharedToken() (L8), newAttemptId() (L22), saveSharedRun() (L31), loadSharedRun() (L38), clearSharedRun() (L50), savePendingSubmission() (L55), loadPendingSubmission() (L63), clearPendingSubmission() (L75), listSharedDrafts() (L80), loadSharedAttempt() (L107), openLinkSheet() (L119), publishAndCopyLink() (L182)
- **`core/papiragram-exam.js`** (555 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.exam`
  - Funções: create() (L4), notifyExamState() (L28), persistRun() (L39), syncClock() (L52), setViewActive() (L78), ensureCatalog() (L90), loadHistory() (L102), renderSetup() (L184), resumeSavedExam() (L208), startExam() (L216), go() (L271), renderQuestion() (L291), finish() (L299), renderLockedPreview() (L361), tryUnlockPendingShared() (L380), openShared() (L403), renderReport() (L463), openReport() (L472), open() (L488), close() (L515)
- **`core/papiragram-feed-engine.js`** (1007 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.feedEngine`
  - Funções: getQuestionComplexity() (L22), isLightCard() (L34), flashcardCadence() (L38), isDense() (L50), complexityBonus() (L55), resolveConsolidationCounts() (L83), normalizeBoardName() (L103), scoreCard() (L111), normalizeSearchText() (L150), compactSearchToken() (L159), extractCardSearchText() (L163), cardMatchesNode() (L187), matchesSearchTerm() (L194), filterCardsByFocus() (L221), topicCapped() (L234), rankCards() (L240), needsLightForBlock() (L306), editorialCadence() (L311), selectNextWithCadence() (L326), findReinforcement() (L347), injectReinforcement() (L354), createAdaptiveQueue() (L368), resetCadence() (L392), setContext() (L402), remember() (L427), prepare() (L431), shown() (L451), answer() (L494), validationMatches() (L498), validationFor() (L504), pick() (L511), needsBreak() (L553), addBreather() (L555), reinforceFromMemory() (L577), scheduleDirectValidation() (L584), fetchReinforcement() (L592), readReinforcement() (L628), setActiveDisciplines() (L641), setPreferredBoards() (L645), setFocusFilter() (L653), setObjectiveOnly() (L660), interleaveByDiscipline() (L670), createExplorePager() (L684), createSessionHistory() (L730), push() (L735), canGoBack() (L748), canGoForward() (L749), isAtStart() (L750), back() (L752), forward() (L758), clear() (L764), canActivatePullToRefresh() (L783), shouldIgnoreDoubleTap() (L803), shouldUseContinuousFeed() (L807), createContinuousBatchTracker() (L818), createVisibilityTimerController() (L840), now() (L843), read() (L854), finish() (L858), paint() (L867), tick() (L878), setActive() (L884), createExposureObserver() (L901), setTimer() (L906), cancelTimer() (L915), cleanupTarget() (L922), fire() (L930), handleEntries() (L939), observe() (L963), triggerNow() (L976), disconnect() (L980), quotaBlocks() (L990)
- **`core/papiragram-feed.js`** (2230 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.feed`
  - Funções: createOfficialFeed() (L4), isLocallyReported() (L67), markItemShown() (L71), triggerItemShown() (L80), resolvePreferredBoards() (L86), hasCustomFilters() (L99), storyShortLabel() (L161), activeCycleIds() (L172), renderStories() (L184), describeExploreFilter() (L277), renderExploreControls() (L298), closeFilterModal() (L321), normSearch() (L329), renderProficiencyPill() (L335), seedCountsFromSnapshot() (L341), loadFocusCountsDetailed() (L354), loadFocusCounts() (L378), ensureTaxonomyCatalog() (L383), renderQuotaNotice() (L420), renderFocusControls() (L447), closeSearchDrawer() (L471), configureFocus() (L478), enterFocusMode() (L503), clearFocusMode() (L510), cardSnippet() (L523), openSearchDrawer() (L530), openFilterModal() (L773), disposeFilterModal() (L870), loadFeed() (L1160), startRecovery() (L1293), switchFeed() (L1313), fillMixedQueue() (L1344), pullSingleItem() (L1375), addOpenQuotaCandidates() (L1566), loadMoreContinuous() (L1592), resetExplorePager() (L1617), refresh() (L1624), finishRecoverySession() (L1636), advance() (L1650), afterQuestion() (L1777), activeAchievementSession() (L1819), recordAchievementEvent() (L1828), reinforcementRead() (L1836), complete() (L1843), next() (L2079), prev() (L2127), openCycle() (L2139), snapshotCustomPage() (L2157), openQuickReview() (L2169), openSavedMode() (L2176)
- **`core/papiragram-flashcard.js`** (153 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.flashcard`
  - Funções: render() (L4), paint() (L56), sync() (L65), reveal() (L86), syncTimer() (L100), moved() (L105), cancelPress() (L117)
- **`core/papiragram-funnel.js`** (15 linhas)
  - Funções: record() (L5)
- **`core/papiragram-gamification.js`** (310 linhas)
  - Funções: levelFromXp() (L22), heatmapIntensity() (L82), buildDailyActivityHeatmap() (L92), buildGamificationData() (L172)
- **`core/papiragram-guest.js`** (262 linhas) · Namespace: `window.Papiragram.guest`
  - Funções: create() (L4), readGuestSession() (L13), saveGuestSession() (L25), guestSubjectName() (L49), renderGuestProgressStrip() (L57), showGuestQuestion() (L78), recordGuestAnswer() (L89), startGuestMiniSeries() (L98), renderGuestConversionScreen() (L127), advanceGuestFlow() (L189), showGuestSeriesQuestion() (L201), openGuestChallenge() (L211)
- **`core/papiragram-leagues.js`** (450 linhas)
  - Funções: isWeekendOpen() (L32), trophySvg() (L41), memberAvatar() (L60), memberTitle() (L82), memberLevel() (L89), crownSvg() (L94), divisionMeta() (L113), podiumSlot() (L121), rankingRow() (L143), updateSeasonStrip() (L164), zoneDivider() (L185), loadRanking() (L191), showChallenge() (L251), begin() (L296), finalize() (L317), renderQuestion() (L329), countdown() (L345), send() (L353), start() (L408)
- **`core/papiragram-notebook.js`** (583 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.notebook`
  - Funções: progressLabel() (L4), dueReviews() (L10), createSession() (L19), appendFormattedInline() (L60), create() (L70), begin() (L135), renderRecoveryBar() (L233), renderPriorityChips() (L247), renderDisciplineChips() (L279), softPill() (L306), priorityLevel() (L312), cardRow() (L319), syncActionButtons() (L369), renderAnalytics() (L377), cursor() (L429), loadPending() (L434), loadHistory() (L506), open() (L539), close() (L569)
- **`core/papiragram-official.js`** (2171 linhas)
  - Funções: setGuestChallengeBodyClass() (L76), cleanChallengeUrl() (L81), sanitizeCachedCard() (L100), readFeedCache() (L116), writeFeedCache() (L130), readAccessCache() (L144), writeAccessCache() (L157), isSlideAnswered() (L176), showStatus() (L211), showCombo() (L217), showToast() (L232), buildTopbar() (L237), makeXpChip() (L346), makeHudPill() (L376), openOfficialSheet() (L395), updateHUD() (L429), renderEmptyState() (L524), panel() (L555), openPaywall() (L561), pauseInstallInvite() (L570), installPapiragram() (L574), maybeOfferInstall() (L630), applyQuota() (L639), refreshAccess() (L655), block() (L665), animateTransition() (L707), canShuffleFeed() (L732), triggerRouletteShuffle() (L737), ensureExposureObserver() (L760), cleanupExposureObserver() (L771), cleanupFlashcardObservers() (L776), cleanupContinuousObservers() (L783), setContinuousMode() (L791), observeFlashcardTimer() (L801), appendMoreContinuous() (L826), renderContinuousBatch() (L843), scrollContinuousCard() (L911), cleanInvictaUrl() (L1134), openExam() (L1170), closeExam() (L1202), openSharedExam() (L1215), openUnbeaten() (L1230), openUnbeatenFilters() (L1246), mountTrainingHost() (L1250), closeUnbeaten() (L1269), exitNotebook() (L1278), openNotebook() (L1290), closeNotebook() (L1305), openFeed() (L1320), openSavedLibrary() (L1412), closeSavedLibrary() (L1425), setSlotPull() (L1523), resetSlotDrawer() (L1539), runSlotRefresh() (L1555), getScrollableContainer() (L1602), isBodyAtTop() (L1610), isBodyAtBottom() (L1615), isGuestMiniSwipeUnlocked() (L1620), hasOpenOverlay() (L1628), canPullFrom() (L1636), refreshFromTop() (L1651), frame() (L1662), renderAuthGate() (L1912), openVisitorSetup() (L1958), resolveIncomingChallenge() (L1966), unavailableChallenge() (L1984), start() (L1989)
- **`core/papiragram-offline-queue.js`** (207 linhas)
  - Funções: create() (L8), key() (L17), read() (L19), publish() (L36), settle() (L41), releaseWaiting() (L51), retryLater() (L57), drain() (L63), flush() (L102), submit() (L121), savedValue() (L142)
- **`core/papiragram-onboarding.js`** (432 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.onboarding`
  - Funções: setupChoice() (L8), createOnboarding() (L29), setupFirstCard() (L30), finish() (L68), setup() (L126), renderOptions() (L236), showStep() (L283), sequenceHistory() (L367), restoreSequence() (L376)
- **`core/papiragram-paywall.js`** (274 linhas)
  - Funções: uiKit() (L32), ctaButton() (L36), sheet() (L46), radioGroup() (L89), open() (L133), showWelcomePro() (L207), handleCheckoutReturn() (L224), check() (L234)
- **`core/papiragram-proficiency.js`** (154 linhas) · Namespace: `window.Papiragram.proficiency`
  - Funções: studyDate() (L34), windowStats() (L45), classifyWithCoverage() (L54), classify() (L78), reviewSince() (L82), updateTopic() (L93)
- **`core/papiragram-progress-share.js`** (458 linhas)
  - Funções: dailyData() (L38), dayModel() (L52), profileModel() (L70), text() (L97), rect() (L103), divider() (L107), drawAvatar() (L111), start() (L127), metrics() (L149), dayVolume() (L158), accuracyTrend() (L180), drawRun() (L198), dayAccuracy() (L249), collectionLabel() (L272), periodLabel() (L276), profileCalendar() (L280), profilePanel() (L327), dayDisciplines() (L354), loadDayDisciplines() (L384), loadStoryIdentity() (L399), openDay() (L407), openProfile() (L433)
- **`core/papiragram-progresso.js`** (410 linhas)
  - Funções: parseTarget() (L10), groupByDiscipline() (L19), summarize() (L48), filterTopics() (L79), renderLevelBadge() (L131), renderProficiencyGuide() (L135), bar() (L201), renderSummary() (L216), renderNotice() (L233), renderTopic() (L240), disciplineSubtitle() (L262), renderDiscipline() (L273), renderList() (L312), selectFilter() (L348), renderSnapshot() (L354), load() (L361), showLogin() (L400)
- **`core/papiragram-reports.js`** (258 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.reports`
  - Funções: readJson() (L22), writeJson() (L33), getReporterKey() (L39), computeReportWeight() (L50), buildCardSnapshot() (L57), getReportedMap() (L69), isCardReported() (L74), getReportedCardIds() (L79), getDisputedSet() (L83), isCardDisputed() (L88), setCardDisputed() (L93), enqueueOutbox() (L102), flushOutbox() (L110), submitReport() (L130), getCuratorSummary() (L191), syncAndPurgeResolved() (L199)
- **`core/papiragram-saved.js`** (503 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.saved`
  - Funções: stripRawMarkdown() (L4), appendFormattedInline() (L12), appendFormattedRich() (L22), normSearch() (L34), isSavedQuestionCard() (L40), resolveCorrectOptionId() (L48), formatSavedCount() (L56), create() (L61), extractMeta() (L169), syncCounters() (L186), renderDisciplineChips() (L202), renderEmpty() (L237), softPill() (L243), buildSavedCard() (L249), renderList() (L393), loadPage() (L430), open() (L468), close() (L489)
- **`core/papiragram-share-card.js`** (561 linhas)
  - Funções: createCard() (L14), exportCelebration() (L30), circle() (L36), box() (L43), glow() (L54), enamel() (L64), backdrop() (L71), textStyle() (L98), wrap() (L103), textBlock() (L119), pill() (L133), drawWordmark() (L142), drawStorySignature() (L150), metal() (L160), rimHighlight() (L167), laurel() (L178), generateLevelUpShareCard() (L203), drawAchievementArt() (L257), generateAchievementShareCard() (L285), shareGeneratedCard() (L332), createShareButton() (L355), openStoryPreview() (L390), select() (L471)
- **`core/papiragram-share.js`** (1294 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.share`
  - Funções: hashKey() (L20), stripRichMarkers() (L30), firstText() (L38), resolveActiveTheme() (L45), getPalette() (L51), extractShareContent() (L119), drawRoundedRect() (L265), tokenizeRichRuns() (L276), layoutRichLines() (L299), layoutPlainLines() (L349), drawVerifiedBadge() (L376), loadImageSafe() (L394), loadDisciplineAvatar() (L406), renderCardCanvas() (L427), canvasToBlob() (L866), downloadBlob() (L875), ensureBrandFontLoaded() (L886), shareCardAsPng() (L894), normalizeSenderHit() (L934), slugifyDiscipline() (L940), shortCardId() (L949), buildChallengeUrl() (L953), nextChallengeTeaser() (L986), buildChallengeShareText() (L993), shareChallengeLink() (L1007), openShareSheet() (L1039), tryNativeStoriesShare() (L1187), close() (L1261)
- **`core/papiragram-shell.js`** (1595 linhas) · Namespace: `window.Papiragram`
  - Funções: normalizeTab() (L10), resolveTabFromUrl() (L14), buildTabUrl() (L27), shouldHideShell() (L50), readActiveMockExamSummary() (L54), shouldHideDock() (L77), readThemePreference() (L81), writeThemePreference() (L90), readSoundPreference() (L97), writeSoundPreference() (L105), userInitials() (L112), photoAccount() (L198), readLocalPhoto() (L207), readPhoto() (L214), applyAccountPhoto() (L218), refreshAccountPhoto() (L227), saveAccountPhoto() (L243), profileAvatar() (L253), cropPhoto() (L265), isShellHidden() (L288), normSearch() (L296), makeNativeHeader() (L302), buildNativeRow() (L306), buildNativeToggleRow() (L336), formatInvictaBadge() (L358), updateInvictaBadge() (L363), trainCardSnippet() (L370), ensureTrainFocusCounts() (L383), renderTrainMaterias() (L432), renderTrainModes() (L530), renderTrainSearchResults() (L642), executeTrainSearch() (L756), renderExplore() (L813), renderProfile() (L893), ensureShellViews() (L1168), setTrainUnbeatenScreen() (L1195), setTrainSavedScreen() (L1210), refreshTrainView() (L1223), ensureDock() (L1229), hasOpenAnswerModal() (L1289), isExamViewActive() (L1296), renderSimuladoHub() (L1306), refreshSimuladoHub() (L1336), syncDockActive() (L1343), syncDock() (L1397), syncViews() (L1409), navigate() (L1451), sync() (L1488)
- **`core/papiragram-story-templates.js`** (410 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.storyTemplates`
  - Funções: time() (L10), model() (L15), extractExam() (L34), extractTopic() (L55), extractWeekly() (L75), iconUrl() (L94), renderExamStoryCard() (L104), openExamPreview() (L228), unbeatenStoryPhrase() (L259), renderUnbeatenStoryCard() (L267), openUnbeatenPreview() (L366), share() (L394)
- **`core/papiragram-studio-catalog.js`** (312 linhas)
  - Funções: deficit() (L14), summarize() (L18), healthAlerts() (L35), catalogGroups() (L46), makeCsv() (L89), markdownText() (L112), scopeLabels() (L116), makeMarkdown() (L128), createRenderer() (L164), countCells() (L166), sortButton() (L206), renderCatalog() (L216)
- **`core/papiragram-studio-curate.js`** (403 linhas)
  - Funções: init() (L13), openEdit() (L53), validateEdit() (L67), setStatus() (L94), updateSelection() (L106), check() (L126), reportCell() (L133), loadReports() (L147), render() (L195), fetchPage() (L277), applyFilters() (L302), load() (L334)
- **`core/papiragram-studio-factory-form.js`** (299 linhas) · Namespace: `window.Papiragram.studioFactoryForm`
  - Funções: createEditForm() (L16), add() (L21), applyPreviewPatch() (L90), cardTitle() (L132), shortBatchRef() (L138), renderPreviewFallback() (L144), buildInlineRejectForm() (L190), buildInlineEditForm() (L241)
- **`core/papiragram-studio-factory.js`** (747 linhas)
  - Funções: init() (L24), pagination() (L62), openDialog() (L74), field() (L85), select() (L91), configureTarget() (L98), archiveBlock() (L125), previewArchive() (L135), mrpDetails() (L166), mrpList() (L186), loadMrp() (L287), nextIndexAfterDecision() (L308), reviewAction() (L317), formatBatchOption() (L345), renderPreviewPane() (L350), closeInlineForm() (L362), openInlineReject() (L370), openInlineEdit() (L386), stepCard() (L403), cardShortcuts() (L411), renderDecisionPane() (L435), renderListItem() (L512), activateCard() (L532), updateReviewStats() (L553), togglePendingOnly() (L567), renderQueue() (L573), loadReview() (L633), scrollPreview() (L665), reviewKey() (L674)
- **`core/papiragram-studio-import.js`** (248 linhas)
  - Funções: buildPreviewCard() (L7), buildPreviewItem() (L21), renderMobilePreview() (L46), init() (L88), renderPreview() (L106), invalidate() (L114), validateBatch() (L122), saveBatch() (L190)
- **`core/papiragram-studio.js`** (503 linhas)
  - Funções: tabUrl() (L13), matrixFallback() (L23), draftApprovalCopy() (L50), evaluateCoverage() (L57), button() (L97), table() (L104), notice() (L125), toast() (L132), copy() (L140), mutationError() (L144), confirm() (L151), filters() (L174), pill() (L183), renderCatalog() (L193), allPages() (L201), refreshCatalog() (L210), pendingLoad() (L213), refreshAfterMutation() (L239), renderMatrixList() (L249), loadMatrix() (L313), saveScope() (L350), studioLink() (L357), selectTab() (L368), addOptions() (L404), start() (L469)
- **`core/papiragram-study.js`** (227 linhas) · Namespace: `window.mhPapiragramStudy`
  - Funções: all() (L9), cardRating() (L18), updateMemory() (L24), create() (L54), disciplineFor() (L64), readStudyCache() (L69), writeStudyCache() (L79), load() (L85), fillFocus() (L110), activate() (L129), nextQuestion() (L138), recordQuestion() (L170), sandwich() (L183)
- **`core/papiragram-sync.js`** (456 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.sync`
  - Funções: isQuotaError() (L21), compactStorage() (L30), safeSetItem() (L60), readJson() (L78), createUnifiedSync() (L89), getApi() (L91), getUserId() (L92), isOnline() (L93), readQueue() (L103), writeQueue() (L108), enqueue() (L112), scheduleFlush() (L125), flush() (L133), readAnonProgress() (L189), writeAnonProgress() (L201), recordAnonymousAttempt() (L205), recordAnonymousSaved() (L222), recordAnonymousSprintBest() (L232), mergeAnonymousIntoUser() (L242), exportBackup() (L297), importBackup() (L324), cancelPendingTimer() (L405)
- **`core/papiragram-ui-kit.js`** (532 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.uiKit`
  - Funções: doc() (L6), element() (L10), svgEl() (L17), setupIcon() (L115), button() (L127), actionButton() (L134), toggleClassSafe() (L147), chipBar() (L157), nativeHeader() (L197), bottomSheet() (L245), finalizeClose() (L267), close() (L294), open() (L304), appendHighlightedText() (L329), richInto() (L341), number() (L368), hashText() (L370), applyAvatarStyle() (L380), disciplineAvatar() (L412), disciplineInitials() (L417), renderDisciplinePortrait() (L423), applyDisciplineAvatar() (L432), engagementFor() (L448), isSoundEnabled() (L453), haptic() (L458), playFeedbackSound() (L464), spawnXpPop() (L495), selectionCheck() (L505), setSelectionCheck() (L512)
- **`core/papiragram-ui-sheets.js`** (420 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.uiSheets`
  - Funções: createSelectionChecks() (L6), openCycleModal() (L22), syncSelection() (L117), select() (L129), disciplineId() (L145), filterExams() (L223), chooseExam() (L237), openReportSheet() (L266), openShareChoiceMenu() (L365)
- **`core/papiragram-ui.js`** (95 linhas) · Namespace: `window.mhPapiragramUi`
  - Funções: element() (L4), button() (L11), httpsUrl() (L18), localDate() (L26), dialog() (L34), bindSubpageChrome() (L43), icon() (L48), sync() (L66), computeLevel() (L87)
- **`core/papiragram-unbeaten.js`** (773 linhas) · Namespace: `window.Papiragram`, `window.Papiragram.unbeaten`
  - Funções: create() (L4), appendFeedbackExtras() (L30), endCopy() (L62), formatOptionText() (L83), loadRecords() (L92), makeHeader() (L109), returnToTrain() (L122), changeFilters() (L134), exitRun() (L142), requestExit() (L154), shareStory() (L173), recordRow() (L188), closeFilterSheet() (L194), openFilters() (L202), refreshSheet() (L279), startRun() (L318), renderQuestion() (L394), syncProfileAccess() (L483), submitAnswer() (L501), renderEndScreen() (L595), open() (L729), close() (L750)
- **`core/pwa.js`** (403 linhas)
  - Funções: claimReloadSlot() (L9), initMobileSurface() (L26), watchOverlays() (L50), tabStops() (L61), focusOverlay() (L66), syncOverlays() (L75), canScroll() (L113), onTouchMove() (L131), onWheel() (L141), outsideDialog() (L170), watchKeyboard() (L199), queueReload() (L267), activateWaiting() (L282), observeInstall() (L288), controllerVersion() (L297), checkUpdate() (L313), inFlight() (L317), renderInstall() (L341), boot() (L379)
- **`core/sync-config.js`** (13 linhas)
  - Funções: *(sem funções nomeadas no escopo superior)*
- **`core/sync.js`** (1005 linhas) · Namespace: `window.mhSync`
  - Funções: lget() (L45), lset() (L46), ldel() (L47), jget() (L48), jset() (L53), esc() (L54), hhmm() (L70), tipText() (L76), updateButton() (L84), setState() (L92), markSynced() (L101), getSession() (L109), decodeJwt() (L111), decodeOAuthErr() (L119), captureHash() (L125), token() (L152), refreshAccessToken() (L171), signOut() (L193), signOutAndReload() (L251), saveAuthResponse() (L257), authRequest() (L273), signInWithPassword() (L292), signUpWithPassword() (L298), markDirty() (L307), schedulePush() (L327), isPlainObject() (L334), mergePapiragramReview() (L336), papiragramSavedId() (L353), mergePapiragramSaved() (L358), add() (L361), readPapiragramSaved() (L380), togglePapiragramSaved() (L388), maxMap() (L405), mergePapiragramMeta() (L417), papiragramMetaView() (L462), readPapiragramMeta() (L498), writePapiragramMeta() (L502), mergeValues() (L537), applyPapiragramFromCloud() (L586), notifyPull() (L595), pushPapiragram() (L599), push() (L644), pull() (L695), addDirty() (L712), afterPull() (L776), syncNow() (L788), closePanel() (L816), renderPanel() (L822), openPanel() (L883), init() (L960)

### `api/`

- **`api/create-checkout.js`** (37 linhas)
  - Funções: *(sem funções nomeadas no escopo superior)*
- **`api/desafio.js`** (208 linhas)
  - Funções: escapeHtml() (L15), fetchJson() (L24), parseSlugOrQuery() (L38), fetchRpc() (L59), resolveCard() (L76), resolveDisciplineName() (L98), buildDescription() (L114)
- **`api/payment-webhook.js`** (106 linhas)
  - Funções: eventTime() (L19), normalize() (L27)

### `server/`

- **`server/papiragram-billing.js`** (140 linhas)
  - Funções: settings() (L22), safeOrigin() (L36), json() (L46), account() (L56), rpc() (L70), providerRequest() (L78), input() (L86), send() (L95), failure() (L100), returnLinks() (L105), checkoutPayload() (L112), checkoutLink() (L128)

## 3. Índice de RPCs e Funções SQL (`RPC → última migration vigente`)

| Função / RPC | Última migration vigente | Linha |
| --- | --- | ---: |
| `papiragram_private.accumulate_topic_event` | `supabase/migrations/20261214100000_fix_motores_fsrs_proficiency_feed.sql` | L167 |
| `papiragram_private.accumulate_topic_insert` | `supabase/migrations/20261211185838_motor_proficiencia_v2.sql` | L353 |
| `papiragram_private.achievement_add_distinct` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L335 |
| `papiragram_private.achievement_answer` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L434 |
| `papiragram_private.achievement_board` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L240 |
| `papiragram_private.achievement_credit` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L253 |
| `papiragram_private.achievement_daily` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L341 |
| `papiragram_private.achievement_local` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L311 |
| `papiragram_private.achievement_metrics` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L281 |
| `papiragram_private.achievement_once` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L232 |
| `papiragram_private.achievement_ready` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L321 |
| `papiragram_private.achievement_report` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L780 |
| `papiragram_private.achievement_uuid` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L306 |
| `papiragram_private.backfill_achievements` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L799 |
| `papiragram_private.consume_card` | `supabase/migrations/20261212233000_papiragram_access.sql` | L128 |
| `papiragram_private.count_daily_discipline_answer` | `supabase/migrations/20261212222144_papiragram_daily_discipline_totals.sql` | L15 |
| `papiragram_private.factory_can_restore` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L101 |
| `papiragram_private.factory_check_text_patch` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L256 |
| `papiragram_private.factory_current_reviewer` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L94 |
| `papiragram_private.factory_latest_decision` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L81 |
| `papiragram_private.factory_lock_draft` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L173 |
| `papiragram_private.factory_matches_version` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L87 |
| `papiragram_private.factory_memory_excerpt` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L611 |
| `papiragram_private.factory_memory_payload` | `supabase/migrations/20261214130000_editorial_continuous_learning.sql` | L30 |
| `papiragram_private.factory_patch_card` | `supabase/migrations/20261213250000_factory_patch_legal_anchor.sql` | L3 |
| `papiragram_private.factory_publish_locked` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L546 |
| `papiragram_private.factory_record_decision` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L188 |
| `papiragram_private.factory_require_reviewer` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L72 |
| `papiragram_private.factory_v2_catalog_only` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L17 |
| `papiragram_private.freemium_enabled` | `supabase/migrations/20261212233000_papiragram_access.sql` | L81 |
| `papiragram_private.funnel_on_answer` | `supabase/migrations/20261212233400_papiragram_funnel.sql` | L98 |
| `papiragram_private.funnel_on_checkout` | `supabase/migrations/20261212233400_papiragram_funnel.sql` | L122 |
| `papiragram_private.funnel_on_onboarding` | `supabase/migrations/20261212233400_papiragram_funnel.sql` | L87 |
| `papiragram_private.funnel_on_signup` | `supabase/migrations/20261212233400_papiragram_funnel.sql` | L73 |
| `papiragram_private.funnel_on_usage` | `supabase/migrations/20261212233400_papiragram_funnel.sql` | L109 |
| `papiragram_private.generate_short_exam_token` | `supabase/migrations/20261213210000_onda3b_shared_exams_invicta.sql` | L84 |
| `papiragram_private.is_pro` | `supabase/migrations/20261212233000_papiragram_access.sql` | L67 |
| `papiragram_private.objective_questions_only` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L8 |
| `papiragram_private.on_card_invalidated` | `supabase/migrations/20261212044949_studio_editorial_stage_one.sql` | L36 |
| `papiragram_private.pick_unbeaten_question` | `supabase/migrations/20261213210000_onda3b_shared_exams_invicta.sql` | L678 |
| `papiragram_private.public_exam_questions` | `supabase/migrations/20261213210000_onda3b_shared_exams_invicta.sql` | L46 |
| `papiragram_private.record_funnel` | `supabase/migrations/20261212233400_papiragram_funnel.sql` | L23 |
| `papiragram_private.refresh_notebook_totals` | `supabase/migrations/20261211185838_motor_proficiencia_v2.sql` | L388 |
| `papiragram_private.replay_topic` | `supabase/migrations/20261211185838_motor_proficiencia_v2.sql` | L363 |
| `papiragram_private.resolve_node_discipline_id` | `supabase/migrations/20261214110000_focus4_e_sanduiche_direto.sql` | L9 |
| `papiragram_private.sample_mock_exam_questions` | `supabase/migrations/20261213230000_simulado_invicta_fluxos.sql` | L9 |
| `papiragram_private.sao_paulo_day` | `supabase/migrations/20261212233000_papiragram_access.sql` | L86 |
| `papiragram_private.schedule_topic` | `supabase/migrations/20261211185838_motor_proficiencia_v2.sql` | L240 |
| `papiragram_private.stage_difficulty_rank` | `supabase/migrations/20261214100000_fix_motores_fsrs_proficiency_feed.sql` | L275 |
| `public.abort_unbeaten_run` | `supabase/migrations/20261213230000_simulado_invicta_fluxos.sql` | L1043 |
| `public.accumulate_papiragram_analytics` | `supabase/migrations/20261211185838_motor_proficiencia_v2.sql` | L446 |
| `public.activate_custom_nodes` | `supabase/migrations/20261209235500_fase1_papiragram.sql` | L226 |
| `public.activate_exam_template` | `supabase/migrations/20261209235500_fase1_papiragram.sql` | L286 |
| `public.apply_papiragram_asaas_event` | `supabase/migrations/20261212233200_papiragram_asaas.sql` | L102 |
| `public.apply_papiragram_error_attempt` | `supabase/migrations/20261211185838_motor_proficiencia_v2.sql` | L541 |
| `public.archive_legacy_node_cards` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L1818 |
| `public.attach_papiragram_checkout` | `supabase/migrations/20261212233200_papiragram_asaas.sql` | L82 |
| `public.card_version_token` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L52 |
| `public.complete_papiragram_onboarding` | `supabase/migrations/20261212233300_papiragram_first_card.sql` | L3 |
| `public.compute_topic_proficiency` | `supabase/migrations/20261214100000_fix_motores_fsrs_proficiency_feed.sql` | L18 |
| `public.count_mock_exam_candidates` | `supabase/migrations/20261213230000_simulado_invicta_fluxos.sql` | L146 |
| `public.create_shared_mock_exam` | `supabase/migrations/20261213230000_simulado_invicta_fluxos.sql` | L573 |
| `public.factory_approve_batch` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L581 |
| `public.factory_edit_review_card` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L452 |
| `public.factory_guard_card_update` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L112 |
| `public.factory_legacy_archive_preview` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L1736 |
| `public.factory_list_mrp` | `supabase/migrations/20261212050544_studio_editorial_stage_two.sql` | L124 |
| `public.factory_return_card` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L463 |
| `public.factory_review_queue` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L541 |
| `public.factory_set_mrp_target` | `supabase/migrations/20261212050544_studio_editorial_stage_two.sql` | L156 |
| `public.factory_stage_batch` | `supabase/migrations/20261213140841_factory_batch_matrix.sql` | L131 |
| `public.finish_papiragram_mock_exam` | `supabase/migrations/20261213200000_onda3a_simulados.sql` | L671 |
| `public.fn_evaluate_card_report_quarantine` | `supabase/migrations/20261211191030_pesos_quarentena_proficiencia_v2.sql` | L2 |
| `public.get_catalog_supplement_cards` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L1470 |
| `public.get_error_notebook` | `supabase/migrations/20261213240000_estabilizacao_pre_pausa.sql` | L358 |
| `public.get_explore_feed` | `supabase/migrations/20261213240000_estabilizacao_pre_pausa.sql` | L141 |
| `public.get_focus_catalog_counts` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L1037 |
| `public.get_for_you_queue` | `supabase/migrations/20261214110000_focus4_e_sanduiche_direto.sql` | L38 |
| `public.get_guest_mini_series_questions` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L1584 |
| `public.get_latest_card_interactions` | `supabase/migrations/20261211185838_motor_proficiencia_v2.sql` | L207 |
| `public.get_mrp_editorial_memory` | `supabase/migrations/20261214130000_editorial_continuous_learning.sql` | L52 |
| `public.get_mrp_production_order` | `supabase/migrations/20261213140841_factory_batch_matrix.sql` | L12 |
| `public.get_next_challenge_question` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L1674 |
| `public.get_onboarding_sequence` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L190 |
| `public.get_papiragram_access` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L114 |
| `public.get_papiragram_achievements` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L286 |
| `public.get_papiragram_catalog_policy` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L62 |
| `public.get_papiragram_checkout_status` | `supabase/migrations/20261212233200_papiragram_asaas.sql` | L94 |
| `public.get_papiragram_daily_disciplines` | `supabase/migrations/20261212222144_papiragram_daily_discipline_totals.sql` | L42 |
| `public.get_papiragram_first_card` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L326 |
| `public.get_papiragram_mock_exams` | `supabase/migrations/20261213240000_estabilizacao_pre_pausa.sql` | L452 |
| `public.get_papiragram_story_disciplines` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L1427 |
| `public.get_published_challenge_card` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L411 |
| `public.get_sandwich_pair` | `supabase/migrations/20261213190000_onda2_feed_banca_metricas.sql` | L623 |
| `public.get_shared_mock_exam` | `supabase/migrations/20261213210000_onda3b_shared_exams_invicta.sql` | L366 |
| `public.get_studio_catalog_summary` | `supabase/migrations/20261212150000_studio_editorial_stage_three.sql` | L3 |
| `public.get_studio_curate_page` | `supabase/migrations/20261212150000_studio_editorial_stage_three.sql` | L216 |
| `public.get_studio_exam_coverage` | `supabase/migrations/20261212150000_studio_editorial_stage_three.sql` | L230 |
| `public.get_study_next_question` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L1531 |
| `public.get_unbeaten_records` | `supabase/migrations/20261213210000_onda3b_shared_exams_invicta.sql` | L732 |
| `public.get_user_analytics_dashboard` | `supabase/migrations/20261213240000_estabilizacao_pre_pausa.sql` | L498 |
| `public.get_user_analytics_snapshot` | `supabase/migrations/20261211235110_canonical_taxonomy_order.sql` | L305 |
| `public.is_papiragram_admin` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L751 |
| `public.open_papiro_vault` | `supabase/migrations/20261210000500_fase5_performance_rpcs.sql` | L389 |
| `public.papiragram_card_matches_catalog_policy` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L40 |
| `public.papiragram_is_objective_question` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L30 |
| `public.papiragram_league_leaderboard_rows` | `supabase/migrations/20261213220000_fix_league_leaderboard_privacy.sql` | L5 |
| `public.papiragram_normalize_banca` | `supabase/migrations/20261213190000_onda2_feed_banca_metricas.sql` | L4 |
| `public.papiragram_normalize_cognitive_tier` | `supabase/migrations/20261213200000_onda3a_simulados.sql` | L69 |
| `public.papiragram_proficiency_kind` | `supabase/migrations/20261211185838_motor_proficiencia_v2.sql` | L171 |
| `public.papiragram_question_level` | `supabase/migrations/20261211185838_motor_proficiencia_v2.sql` | L179 |
| `public.pg_norm_search` | `supabase/migrations/20261211020000_busca_modo_foco.sql` | L1 |
| `public.recalculate_user_stats` | `supabase/migrations/20261209235500_fase1_papiragram.sql` | L156 |
| `public.recompute_topic_analytics_for_card` | `supabase/migrations/20261212044949_studio_editorial_stage_one.sql` | L4 |
| `public.record_papiragram_achievement_events` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L614 |
| `public.record_papiragram_funnel` | `supabase/migrations/20261214120000_commercial_freemium_alignment.sql` | L25 |
| `public.register_published_challenge` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L371 |
| `public.reserve_papiragram_checkout` | `supabase/migrations/20261212233200_papiragram_asaas.sql` | L54 |
| `public.resolve_papiragram_card_report` | `supabase/migrations/20261212003500_papiragram_achievements.sql` | L762 |
| `public.resolve_safe_tz` | `supabase/migrations/20261210000500_fase5_performance_rpcs.sql` | L4 |
| `public.search_focus_cards` | `supabase/migrations/20261213240000_estabilizacao_pre_pausa.sql` | L13 |
| `public.set_papiragram_card_saved` | `supabase/migrations/20261212233100_papiragram_access_rpcs.sql` | L496 |
| `public.set_papiragram_catalog_policy` | `supabase/migrations/20261213180000_catalog_objective_v2_policy.sql` | L80 |
| `public.set_papiragram_topic_focus` | `supabase/migrations/20261211185838_motor_proficiencia_v2.sql` | L221 |
| `public.start_papiragram_mock_exam` | `supabase/migrations/20261213230000_simulado_invicta_fluxos.sql` | L336 |
| `public.start_unbeaten_run` | `supabase/migrations/20261213210000_onda3b_shared_exams_invicta.sql` | L780 |
| `public.studio_approve_factory_card` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L201 |
| `public.studio_approve_filtered_drafts` | `supabase/migrations/20261212150000_studio_editorial_stage_three.sql` | L223 |
| `public.studio_batch_update_card_status` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L586 |
| `public.studio_edit_and_approve_factory_card` | `supabase/migrations/20261214140000_studio_preserve_note_on_noop_edit.sql` | L5 |
| `public.studio_matches_radar` | `supabase/migrations/20261212150000_studio_editorial_stage_three.sql` | L121 |
| `public.studio_matches_search` | `supabase/migrations/20261211141425_studio_editorial.sql` | L123 |
| `public.studio_publish_factory_batch` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L576 |
| `public.studio_reject_factory_card` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L218 |
| `public.studio_set_factory_gold_example` | `supabase/migrations/20261213160000_factory_individual_review.sql` | L236 |
| `public.submit_card_answer` | `supabase/migrations/20261214110000_focus4_e_sanduiche_direto.sql` | L961 |
| `public.submit_shared_mock_exam` | `supabase/migrations/20261213230000_simulado_invicta_fluxos.sql` | L752 |
| `public.submit_unbeaten_answer` | `supabase/migrations/20261213240000_estabilizacao_pre_pausa.sql` | L970 |
| `public.sync_papiragram_error_notebook` | `supabase/migrations/20261210235100_caderno_erros_revisao.sql` | L65 |
| `public.sync_user_daily_state` | `supabase/migrations/20261213190000_onda2_feed_banca_metricas.sql` | L1241 |
| `public.sync_user_syllabus` | `supabase/migrations/20261209235500_fase1_papiragram.sql` | L314 |
