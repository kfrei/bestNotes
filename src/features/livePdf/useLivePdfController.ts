import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import type { Notebook, NotePage } from '../../types/note';
import { isShowcaseNotebook } from '../../services/storage/publicShowcaseLogic';
import { getMonotonicIsoTimestamp } from '../../services/storage/firestoreSync';
import { copyShareUrlToClipboard, parseInitialDeepLinkParams } from '../share/deepLinkSharing';
import {
  buildLivePdfShareUrl,
  fetchPublishedLivePdfNotebook,
  publishNotebookToLivePdfCloud,
  unpublishNotebookFromLivePdfCloud,
} from './livePdfCloudService';
import { setLivePdfBaselineNotebookSnapshot } from './hookeLivePdfLock';

export interface UseLivePdfControllerParams {
  activeNotebook: Notebook;
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  activePage: NotePage;
  activePageIndex: number;
  activePlanName: string;
  applyPaperTransformDirect: (
    nextZoom: number,
    nextPanX: number,
    nextPanY: number,
    commitReact?: boolean,
    forceBroadcast?: boolean
  ) => void;
  canUseLiveBroadcast: boolean;
  computeFitWidthZoom: (customPageWidth?: number, forceZeroMargin?: boolean) => number;
  currentUser: { uid: string; email?: string | null } | null;
  deviceIdRef: React.MutableRefObject<string>;
  hasLoadedShowcaseMeta: boolean;
  isLivePdfMode: boolean;
  isLivePdfModeRef: React.MutableRefObject<boolean>;
  isSimulating: boolean;
  isSpringPaused: boolean;
  isSpringSimulating: boolean;
  notebooks: Notebook[];
  notebooksRef: React.MutableRefObject<Notebook[]>;
  pushNotebookToCloudTracked: (uid: string, nb: Notebook, explicitJson?: string) => void;
  remoteUpdatedAtMapRef: React.MutableRefObject<Map<string, string>>;
  renderStaticSceneRef: React.MutableRefObject<(forceActive?: boolean) => void>;
  repairNotebookPagesAndMetrisiMazas: (nb: Notebook) => { nb: Notebook; repaired: boolean };
  setActiveNodeStrokeId: React.Dispatch<React.SetStateAction<string | null>>;
  setActiveNotebookId: React.Dispatch<React.SetStateAction<string>>;
  setActivePageIndex: React.Dispatch<React.SetStateAction<number>>;
  setAuthMode: React.Dispatch<React.SetStateAction<'signin' | 'signup'>>;
  setEditingTextId: React.Dispatch<React.SetStateAction<string | null>>;
  setIsLivePdfMode: React.Dispatch<React.SetStateAction<boolean>>;
  setIsSimulating: React.Dispatch<React.SetStateAction<boolean>>;
  setIsSpringPaused: React.Dispatch<React.SetStateAction<boolean>>;
  setIsSpringSimulating: React.Dispatch<React.SetStateAction<boolean>>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setOpenNotebookIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedImageId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedImageIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedLassoTextIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedTextId: React.Dispatch<React.SetStateAction<string | null>>;
  setShowAuthModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowLayersPanel: React.Dispatch<React.SetStateAction<boolean>>;
  setShowShapeLibraryPanel: React.Dispatch<React.SetStateAction<boolean>>;
  setShowSimulationPanel: React.Dispatch<React.SetStateAction<boolean>>;
  setShowToolSubBar: React.Dispatch<React.SetStateAction<boolean>>;
  setUpgradeModalContext: React.Dispatch<React.SetStateAction<any>>;
  setViewMode: React.Dispatch<React.SetStateAction<'landing' | 'editor' | 'library'>>;
  showToast: (msg: string) => void;
  springSimElapsedRef: React.MutableRefObject<number>;
  springSimLastFrameTimeRef: React.MutableRefObject<number | null>;
  staticPageRenderCacheRef: React.MutableRefObject<Map<string, any>>;
  updateActivePage: (updater: (prev: NotePage) => NotePage, recordUndo?: boolean) => void;
  userEditedInSessionRef: React.MutableRefObject<Set<string>>;
  wakeSimCanvas: () => void;
}

export function useLivePdfController(params: UseLivePdfControllerParams) {
  const {
    activeNotebook,
    activeNotebookLiveRef,
    activePage,
    activePlanName,
    applyPaperTransformDirect,
    canUseLiveBroadcast,
    computeFitWidthZoom,
    currentUser,
    deviceIdRef,
    hasLoadedShowcaseMeta,
    isLivePdfMode,
    isLivePdfModeRef,
    isSimulating,
    isSpringPaused,
    isSpringSimulating,
    notebooks,
    notebooksRef,
    pushNotebookToCloudTracked,
    remoteUpdatedAtMapRef,
    renderStaticSceneRef,
    repairNotebookPagesAndMetrisiMazas,
    setActiveNodeStrokeId,
    setActiveNotebookId,
    setActivePageIndex,
    setAuthMode,
    setEditingTextId,
    setIsLivePdfMode,
    setIsSimulating,
    setIsSpringPaused,
    setIsSpringSimulating,
    setNotebooks,
    setOpenNotebookIds,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShowAuthModal,
    setShowLayersPanel,
    setShowShapeLibraryPanel,
    setShowSimulationPanel,
    setShowToolSubBar,
    setUpgradeModalContext,
    setViewMode,
    showToast,
    springSimElapsedRef,
    springSimLastFrameTimeRef,
    staticPageRenderCacheRef,
    updateActivePage,
    userEditedInSessionRef,
    wakeSimCanvas,
  } = params;

  const initialLiveParamRef = useRef<string | null>(parseInitialDeepLinkParams().liveParam);

  const [isExternalStudentViewer, setIsExternalStudentViewer] = useState<boolean>(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      return Boolean(sp.get('live')?.trim()) || sp.get('livepdf') === '1';
    } catch {
      return false;
    }
  });
  const isExternalStudentViewerRef = useRef<boolean>(isExternalStudentViewer);
  isExternalStudentViewerRef.current = isExternalStudentViewer;

  const [isLoadingExternalLivePdf, setIsLoadingExternalLivePdf] = useState<boolean>(() =>
    Boolean(initialLiveParamRef.current)
  );
  const [isPublishingLivePdf, setIsPublishingLivePdf] = useState<boolean>(false);

  const livePdfBaselineNotebookRef = useRef<Notebook | null>(null);
  const hasResolvedInitialLiveLinkRef = useRef<boolean>(!initialLiveParamRef.current);

  const prepareStudentCanvasStateForPage = useCallback(
    (page: NotePage | undefined) => {
      setSelectedStrokeIds([]);
      setSelectedImageIds([]);
      setSelectedImageId(null);
      setSelectedLassoTextIds([]);
      setActiveNodeStrokeId(null);
      setSelectedTextId(null);
      setEditingTextId(null);
      setShowToolSubBar(false);
      setShowSimulationPanel(false);
      setShowLayersPanel(false);
      setShowShapeLibraryPanel(false);

      if (page) {
        const hasCircuits = (page.circuitSims || []).length > 0;
        if (hasCircuits) {
          // Ensure charge carriers (e⁻ / I) are visible by default in Student View even if saved hidden
          const needsShowCharges = (page.circuitSims || []).some(
            (cs) => cs.showElectrons !== true
          );
          if (needsShowCharges) {
            updateActivePage(
              (p) => ({
                ...p,
                circuitSims: (p.circuitSims || []).map((cs) => ({
                  ...cs,
                  showElectrons: true,
                })),
              }),
              false
            );
          }
        }
        setIsSimulating(hasCircuits);
        // Springs & Hooke's Law start calmly at exact equilibrium so students can measure with the ruler or drag weights, and press Play whenever they want oscillation!
        setIsSpringSimulating(false);
        setIsSpringPaused(false);
      }
      window.requestAnimationFrame(() => {
        staticPageRenderCacheRef.current.clear();
        renderStaticSceneRef.current?.(true);
        wakeSimCanvas();
      });
    },
    [
      renderStaticSceneRef,
      setActiveNodeStrokeId,
      setEditingTextId,
      setIsSimulating,
      setIsSpringPaused,
      setIsSpringSimulating,
      setSelectedImageId,
      setSelectedImageIds,
      setSelectedLassoTextIds,
      setSelectedStrokeIds,
      setSelectedTextId,
      setShowLayersPanel,
      setShowShapeLibraryPanel,
      setShowSimulationPanel,
      setShowToolSubBar,
      staticPageRenderCacheRef,
      wakeSimCanvas,
    ]
  );

  // Incoming `?live=<slug>` Student Link Loader (zero login required)
  useEffect(() => {
    const rawLiveSlug = initialLiveParamRef.current;
    if (!rawLiveSlug || hasResolvedInitialLiveLinkRef.current) return;

    let cancelled = false;
    void (async () => {
      try {
        const resolved = await fetchPublishedLivePdfNotebook(rawLiveSlug, notebooks);
        if (cancelled) return;

        if (resolved) {
          hasResolvedInitialLiveLinkRef.current = true;
          const repaired = repairNotebookPagesAndMetrisiMazas(resolved).nb;
          const baselineClone = structuredClone(repaired);
          livePdfBaselineNotebookRef.current = baselineClone;
          setLivePdfBaselineNotebookSnapshot(baselineClone);
          isExternalStudentViewerRef.current = true;
          setIsExternalStudentViewer(true);
          isLivePdfModeRef.current = true;
          setIsLivePdfMode(true);
          notebooksRef.current = [repaired];
          activeNotebookLiveRef.current = repaired;
          setNotebooks([repaired]);
          setOpenNotebookIds([repaired.id]);
          setActiveNotebookId(repaired.id);
          setActivePageIndex(0);
          setViewMode('editor');
          setIsLoadingExternalLivePdf(false);
          prepareStudentCanvasStateForPage(repaired.pages[0]);
          return;
        }

        // Wait for Public Showcase hydration before declaring not-found (in case slug is a Showcase note)
        if (!hasLoadedShowcaseMeta) {
          return;
        }

        hasResolvedInitialLiveLinkRef.current = true;
        isExternalStudentViewerRef.current = false;
        setIsExternalStudentViewer(false);
        isLivePdfModeRef.current = false;
        setIsLivePdfMode(false);
        setIsLoadingExternalLivePdf(false);
        setViewMode('library');
        showToast('⚠️ Ο σύνδεσμος Live PDF δεν βρέθηκε ή έχει απενεργοποιηθεί από τον καθηγητή.');
      } catch (err) {
        if (cancelled) return;
        console.error('[LivePDF] Failed to open ?live= link:', err);
        if (hasLoadedShowcaseMeta) {
          hasResolvedInitialLiveLinkRef.current = true;
          isExternalStudentViewerRef.current = false;
          setIsExternalStudentViewer(false);
          isLivePdfModeRef.current = false;
          setIsLivePdfMode(false);
          setIsLoadingExternalLivePdf(false);
          setViewMode('library');
          showToast('⚠️ Αδυναμία φόρτωσης του συνδέσμου Live PDF.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    activeNotebookLiveRef,
    hasLoadedShowcaseMeta,
    isLivePdfModeRef,
    notebooks,
    notebooksRef,
    prepareStudentCanvasStateForPage,
    repairNotebookPagesAndMetrisiMazas,
    setActiveNotebookId,
    setActivePageIndex,
    setIsLivePdfMode,
    setNotebooks,
    setOpenNotebookIds,
    setViewMode,
    showToast,
  ]);

  const fitHelpersRef = useRef({ applyPaperTransformDirect, computeFitWidthZoom });
  fitHelpersRef.current = { applyPaperTransformDirect, computeFitWidthZoom };

  // Responsive Auto Fit-to-Width ONCE when entering Live PDF (or rotating phone) — NEVER resets zoom when tapping simulation buttons!
  useEffect(() => {
    if (!isLivePdfMode) return;
    const applyResponsiveFit = () => {
      const vw = window.innerWidth || 1024;
      const isNarrowViewport = vw < 768;
      const rawFit = fitHelpersRef.current.computeFitWidthZoom(undefined, isNarrowViewport);
      // On phones/tablets fit 100% of page width cleanly; on wide desktop cap at comfortable reading zoom (1.25x)
      const targetZ = isNarrowViewport
        ? Math.max(0.25, Math.min(1.2, rawFit * 0.985))
        : Math.max(0.45, Math.min(1.25, rawFit));
      const topPad = isNarrowViewport ? 10 : 20;
      fitHelpersRef.current.applyPaperTransformDirect(targetZ, 0, Math.round(topPad * targetZ), true, true);
    };

    // Wait 2 frames (+ 220ms fallback for Suspense mount on cold ?live= load)
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(applyResponsiveFit);
    });
    const fallbackTimer = window.setTimeout(applyResponsiveFit, 220);

    let resizeTimer = 0;
    let lastWinW = window.innerWidth;
    const handleViewportChange = () => {
      // Ignore mobile browser URL-bar vertical-only height changes so scrolling never jumps zoom!
      if (Math.abs((window.innerWidth || 0) - lastWinW) < 4) return;
      lastWinW = window.innerWidth;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(applyResponsiveFit, 120);
    };
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', applyResponsiveFit);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(fallbackTimer);
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('orientationchange', applyResponsiveFit);
    };
  }, [isLivePdfMode, activeNotebook.id]);

  const enterStudentLivePdfView = useCallback(
    (explicitNb?: Notebook) => {
      const targetNb = explicitNb || activeNotebookLiveRef.current || activeNotebook;
      if (!targetNb) return;

      if (!canUseLiveBroadcast && !isShowcaseNotebook(targetNb)) {
        setUpgradeModalContext({
          reason: 'live_broadcast',
          featureLabel: 'Live PDF & Προβολή Μαθητή',
          currentValue: activePlanName || 'Επισκέπτης',
          limitValue: 'PLUS / ULTRA',
        });
        return;
      }

      const baselineClone = structuredClone(targetNb);
      livePdfBaselineNotebookRef.current = baselineClone;
      setLivePdfBaselineNotebookSnapshot(baselineClone);
      isExternalStudentViewerRef.current = false;
      setIsExternalStudentViewer(false);
      isLivePdfModeRef.current = true;
      setIsLivePdfMode(true);

      if (explicitNb && !notebooksRef.current.some((n) => n.id === explicitNb.id)) {
        const nextList = [explicitNb, ...notebooksRef.current];
        notebooksRef.current = nextList;
        setNotebooks(nextList);
      }
      setOpenNotebookIds((prev) => (prev.includes(targetNb.id) ? prev : [...prev, targetNb.id]));
      if (targetNb.id !== activeNotebook.id) {
        activeNotebookLiveRef.current = targetNb;
        setActiveNotebookId(targetNb.id);
        setActivePageIndex(0);
      }
      setViewMode('editor');
      const targetPage =
        targetNb.id === activeNotebook.id ? activePage : targetNb.pages[0];
      prepareStudentCanvasStateForPage(targetPage);
      showToast(
        '👁️ Προβολή Μαθητή (Live PDF): Βλέπετε ακριβώς την οθόνη του μαθητή — δοκιμάστε ελατήρια, βαρίδια & διακόπτες άφοβα!'
      );
    },
    [
      activeNotebook,
      activeNotebookLiveRef,
      activePage,
      activePlanName,
      canUseLiveBroadcast,
      isLivePdfModeRef,
      prepareStudentCanvasStateForPage,
      setActiveNotebookId,
      setActivePageIndex,
      setIsLivePdfMode,
      setOpenNotebookIds,
      setUpgradeModalContext,
      setViewMode,
      showToast,
    ]
  );

  const resetStudentLivePdfSandbox = useCallback(() => {
    const baseline = livePdfBaselineNotebookRef.current;
    if (!baseline) {
      springSimElapsedRef.current = 0;
      springSimLastFrameTimeRef.current = null;
      prepareStudentCanvasStateForPage(activePage);
      showToast('↺ Επαναφορά προσομοιώσεων!');
      return;
    }

    const freshCopy = structuredClone(baseline);
    const nextList = notebooksRef.current.map((n) => (n.id === freshCopy.id ? freshCopy : n));
    notebooksRef.current = nextList;
    activeNotebookLiveRef.current = freshCopy;
    setNotebooks(nextList);
    springSimElapsedRef.current = 0;
    springSimLastFrameTimeRef.current = null;
    const restoredPage = freshCopy.pages[0] || activePage;
    prepareStudentCanvasStateForPage(restoredPage);
    showToast('↺ Επαναφορά στην αρχική κατάσταση του καθηγητή!');
  }, [
    activeNotebookLiveRef,
    activePage,
    notebooksRef,
    prepareStudentCanvasStateForPage,
    setNotebooks,
    showToast,
    springSimElapsedRef,
    springSimLastFrameTimeRef,
  ]);

  const exitTeacherLivePdfPreview = useCallback(() => {
    const baseline = livePdfBaselineNotebookRef.current;
    livePdfBaselineNotebookRef.current = null;
    setLivePdfBaselineNotebookSnapshot(null);

    if (baseline) {
      const freshCopy = structuredClone(baseline);
      const nextList = notebooksRef.current.map((n) => (n.id === freshCopy.id ? freshCopy : n));
      notebooksRef.current = nextList;
      activeNotebookLiveRef.current = freshCopy;
      setNotebooks(nextList);
    }

    isLivePdfModeRef.current = false;
    setIsLivePdfMode(false);
    setSelectedStrokeIds([]);
    setActiveNodeStrokeId(null);
    setIsSimulating(false);
    setIsSpringSimulating(false);
    setIsSpringPaused(false);
    springSimElapsedRef.current = 0;
    springSimLastFrameTimeRef.current = null;

    window.requestAnimationFrame(() => {
      staticPageRenderCacheRef.current.clear();
      renderStaticSceneRef.current?.(true);
    });
    showToast('✏️ Επιστροφή στην Επεξεργασία — το αρχείο σας παρέμεινε 100% ανέπαφο.');
  }, [
    activeNotebookLiveRef,
    isLivePdfModeRef,
    notebooksRef,
    renderStaticSceneRef,
    setActiveNodeStrokeId,
    setIsLivePdfMode,
    setIsSimulating,
    setIsSpringPaused,
    setIsSpringSimulating,
    setNotebooks,
    setSelectedStrokeIds,
    showToast,
    springSimElapsedRef,
    springSimLastFrameTimeRef,
    staticPageRenderCacheRef,
  ]);

  const anyLivePdfSimPlaying =
    isSimulating ||
    (isSpringSimulating && !isSpringPaused) ||
    (activePage.forceSims || []).some((s) => !s.isPaused) ||
    (activePage.atomSims || []).some((s) => s.isRotating !== false) ||
    (activePage.heatSims || []).some((s) => Boolean(s.isRunning));

  const handleToggleLivePdfPlayAll = useCallback(() => {
    const nextPlay = !anyLivePdfSimPlaying;
    if ((activePage.circuitSims || []).length > 0) {
      setIsSimulating(nextPlay);
    }
    if ((activePage.springSims || []).length > 0) {
      setIsSpringSimulating(true);
      setIsSpringPaused(!nextPlay);
    }
    updateActivePage(
      (page) => ({
        ...page,
        forceSims: (page.forceSims || []).map((s) => ({ ...s, isPaused: !nextPlay })),
        atomSims: (page.atomSims || []).map((s) => ({ ...s, isRotating: nextPlay })),
        heatSims: (page.heatSims || []).map((s) => ({ ...s, isRunning: nextPlay })),
      }),
      false
    );
    wakeSimCanvas();
  }, [
    activePage.atomSims,
    activePage.circuitSims,
    activePage.forceSims,
    activePage.heatSims,
    activePage.springSims,
    anyLivePdfSimPlaying,
    setIsSimulating,
    setIsSpringPaused,
    setIsSpringSimulating,
    updateActivePage,
    wakeSimCanvas,
  ]);

  const handlePublishAndCopyLivePdfLink = useCallback(
    async (explicitNb?: Notebook) => {
      const candidate = explicitNb || activeNotebookLiveRef.current || activeNotebook;
      if (!candidate) return;

      // Always publish the clean teacher baseline if currently previewing in Student View!
      const cleanSource =
        isLivePdfMode &&
        livePdfBaselineNotebookRef.current &&
        livePdfBaselineNotebookRef.current.id === candidate.id
          ? livePdfBaselineNotebookRef.current
          : candidate;

      // Public Showcase notebooks already live in public read-only storage -> instant 0-write URL!
      if (isShowcaseNotebook(cleanSource)) {
        const shareUrl = buildLivePdfShareUrl(cleanSource, currentUser?.uid);
        const copied = await copyShareUrlToClipboard(shareUrl);
        showToast(
          copied
            ? `🔗 Αντιγράφηκε το Link Μαθητή Live PDF για «${cleanSource.title}»!`
            : `🔗 Link Live PDF: ${shareUrl}`
        );
        return;
      }

      if (!currentUser) {
        setAuthMode('signin');
        setShowAuthModal(true);
        showToast('Συνδεθείτε για να δημοσιεύσετε σύνδεσμο Live PDF στους μαθητές σας.');
        return;
      }

      if (!canUseLiveBroadcast) {
        setUpgradeModalContext({
          reason: 'live_broadcast',
          featureLabel: 'Δημοσίευση Link Live PDF',
          currentValue: activePlanName || 'Δωρεάν',
          limitValue: 'PLUS / ULTRA',
        });
        return;
      }

      setIsPublishingLivePdf(true);
      try {
        const published = await publishNotebookToLivePdfCloud({
          ownerUid: currentUser.uid,
          notebook: cleanSource,
          deviceId: deviceIdRef.current,
        });

        const nextUpdatedAt = getMonotonicIsoTimestamp(
          cleanSource.updatedAt,
          published.livePdfPublishedAt,
          remoteUpdatedAtMapRef.current.get(cleanSource.id)
        );

        let updatedOwnerNb: Notebook | null = null;
        const nextList = notebooksRef.current.map((n) => {
          if (n.id !== cleanSource.id) return n;
          const merged: Notebook = {
            ...n,
            livePdfId: published.livePdfId,
            livePdfSlug: published.livePdfSlug,
            livePdfPublishedAt: published.livePdfPublishedAt,
            updatedAt: nextUpdatedAt,
          };
          updatedOwnerNb = merged;
          return merged;
        });

        if (livePdfBaselineNotebookRef.current?.id === cleanSource.id) {
          livePdfBaselineNotebookRef.current = {
            ...livePdfBaselineNotebookRef.current,
            livePdfId: published.livePdfId,
            livePdfSlug: published.livePdfSlug,
            livePdfPublishedAt: published.livePdfPublishedAt,
            updatedAt: nextUpdatedAt,
          };
        }

        notebooksRef.current = nextList;
        if (updatedOwnerNb && activeNotebookLiveRef.current.id === cleanSource.id) {
          activeNotebookLiveRef.current = updatedOwnerNb;
        }
        userEditedInSessionRef.current.add(cleanSource.id);
        setNotebooks(nextList);

        // Persist the Live PDF badge metadata on the teacher's private notebook as well
        const ownerPayloadForCloud: Notebook = {
          ...cleanSource,
          livePdfId: published.livePdfId,
          livePdfSlug: published.livePdfSlug,
          livePdfPublishedAt: published.livePdfPublishedAt,
          updatedAt: nextUpdatedAt,
        };
        pushNotebookToCloudTracked(currentUser.uid, ownerPayloadForCloud);

        const copied = await copyShareUrlToClipboard(published.shareUrl);
        showToast(
          copied
            ? `🔗 Δημοσιεύτηκε & αντιγράφηκε το Link Live PDF για «${cleanSource.title}»!`
            : `🔗 Δημοσιεύτηκε: ${published.shareUrl}`
        );
      } catch (err) {
        console.error('[LivePDF] Publish failed:', err);
        showToast('⚠️ Αποτυχία δημοσίευσης του Live PDF στο Cloud.');
      } finally {
        setIsPublishingLivePdf(false);
      }
    },
    [
      activeNotebook,
      activeNotebookLiveRef,
      activePlanName,
      canUseLiveBroadcast,
      currentUser,
      deviceIdRef,
      isLivePdfMode,
      notebooksRef,
      pushNotebookToCloudTracked,
      remoteUpdatedAtMapRef,
      setAuthMode,
      setNotebooks,
      setShowAuthModal,
      setUpgradeModalContext,
      showToast,
      userEditedInSessionRef,
    ]
  );

  const handleUnpublishLivePdfLink = useCallback(
    async (explicitNb?: Notebook) => {
      const target = explicitNb || activeNotebookLiveRef.current || activeNotebook;
      if (!target || !currentUser || isShowcaseNotebook(target)) return;

      setIsPublishingLivePdf(true);
      try {
        await unpublishNotebookFromLivePdfCloud({
          ownerUid: currentUser.uid,
          notebook: target,
          deviceId: deviceIdRef.current,
        });

        const nextUpdatedAt = getMonotonicIsoTimestamp(
          target.updatedAt,
          remoteUpdatedAtMapRef.current.get(target.id)
        );
        const cleanBase =
          livePdfBaselineNotebookRef.current?.id === target.id
            ? livePdfBaselineNotebookRef.current
            : target;

        if (livePdfBaselineNotebookRef.current?.id === target.id) {
          livePdfBaselineNotebookRef.current = {
            ...livePdfBaselineNotebookRef.current,
            livePdfPublishedAt: undefined,
            updatedAt: nextUpdatedAt,
          };
        }

        const nextList = notebooksRef.current.map((n) =>
          n.id !== target.id
            ? n
            : {
                ...n,
                livePdfPublishedAt: undefined,
                updatedAt: nextUpdatedAt,
              }
        );
        notebooksRef.current = nextList;
        const found = nextList.find((n) => n.id === target.id);
        if (found && activeNotebookLiveRef.current.id === target.id) {
          activeNotebookLiveRef.current = found;
        }
        userEditedInSessionRef.current.add(target.id);
        setNotebooks(nextList);

        pushNotebookToCloudTracked(currentUser.uid, {
          ...cleanBase,
          livePdfPublishedAt: undefined,
          updatedAt: nextUpdatedAt,
        });
        showToast(`🗑️ Απενεργοποιήθηκε το δημόσιο Link Live PDF για «${target.title}».`);
      } catch (err) {
        console.error('[LivePDF] Unpublish failed:', err);
        showToast('⚠️ Αδυναμία απενεργοποίησης του συνδέσμου Live PDF.');
      } finally {
        setIsPublishingLivePdf(false);
      }
    },
    [
      activeNotebook,
      activeNotebookLiveRef,
      currentUser,
      deviceIdRef,
      notebooksRef,
      pushNotebookToCloudTracked,
      remoteUpdatedAtMapRef,
      setNotebooks,
      showToast,
      userEditedInSessionRef,
    ]
  );

  return {
    anyLivePdfSimPlaying,
    enterStudentLivePdfView,
    exitTeacherLivePdfPreview,
    handlePublishAndCopyLivePdfLink,
    handleToggleLivePdfPlayAll,
    handleUnpublishLivePdfLink,
    isExternalStudentViewer,
    isExternalStudentViewerRef,
    isLoadingExternalLivePdf,
    isPublishingLivePdf,
    resetStudentLivePdfSandbox,
  };
}
