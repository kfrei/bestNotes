/**
 * BestNotes / ExplainBoards Circuit Simulation Engine — Domain Barrel
 * Splits the circuit subsystem into 4 focused modules:
 * 1. `circuitSymbolClassifierAndTerminals` — component classification, terminal extraction, wire splitting & adaptive rail snapping
 * 2. `circuitHandDrawnRecognizer` — freehand sketch -> circuit component recognition
 * 3. `circuitAutoAlignAndPictorial` — orthogonal wire routing, alignment & schematic <-> pictorial conversion
 * 4. `circuitKirchhoffSolver` — Modified Nodal Analysis (MNA) Kirchhoff linear solver & electron flow segments
 */

export * from './circuitSymbolClassifierAndTerminals';
export * from './circuitHandDrawnRecognizer';
export * from './circuitAutoAlignAndPictorial';
export * from './circuitKirchhoffSolver';
