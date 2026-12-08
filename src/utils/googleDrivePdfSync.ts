/**
 * Backward-compatible facade for PDF rendering/export and Google Drive sync.
 * Modularized under .
 */
export type { PageRulerSnapshotState, PdfExportOptions } from '../services/pdfAndDrive/pdfTypesAndHelpers';
export { exportNotebookToPdfBlob } from '../services/pdfAndDrive/pdfRulerAndExporter';
export {
  DEFAULT_DRIVE_BASE_PATH,
  clearDriveFolderResolutionCache,
  verifyDriveAccessToken,
  syncDriveFolderStructureToGoogleDrive,
  syncNotebookPdfToGoogleDrive,
} from '../services/pdfAndDrive/googleDriveApiClient';
