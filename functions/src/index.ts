/**
 * BestNotes / ExplainBoards — Firebase Cloud Functions (2nd Gen, europe-west1)
 * Thin entrypoint re-exporting all modular Cloud Function domains.
 */
export { exchangeDriveAuthCode, getFreshDriveAccessToken } from './driveAuth';
export { getAdminFirebaseUsageStats } from './adminBillingAndMetrics';
export { geminiGenerateProxy } from './geminiProxy';
export { aiSketchImageProxy } from './aiSketchImageProxy';
export { fetchLessonPageText } from './lessonPageFetcher';
export { albertStudentTutor } from './albertTutorProxy';
export { recordUniqueVisitor } from './trafficAnalytics';
