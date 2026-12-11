import type { AppLocale } from '../types';

/**
 * Raster `.webp` assets in `/mind_maps/premium_pdf/` whose pixels contain baked-in Greek words
 * (verified via white-composited high-accuracy OCR scan across all 1,185 `.webp` assets).
 *
 * - In Greek (`locale === 'el'`), all of these appear normally.
 * - In non-Greek locales (`'en'`, `'de'`, `'fr'`, `'es'`, ...), these raster-only Greek items
 *   are hidden automatically so users never see untranslated Greek words baked inside sketches,
 *   AND this manifest documents the exact file list if localized raster variants are ever created.
 * - Note: All 224 STEM Vector `.svg` diagrams (`/vectors_stem/...`) and 3D SVG callout stickmen
 *   are pure XML SVGs and ARE dynamically translated into `/vectors_stem_en/...` (and future locales)!
 */
export const GREEK_BAKED_RASTER_URLS: ReadonlySet<string> = new Set<string>([
  '/mind_maps/premium_pdf/premium_acids_hero_vinegar_yogurt_hcl_fruits.webp',
  '/mind_maps/premium_pdf/premium_acids_inorganic_test_tubes_rack.webp',
  '/mind_maps/premium_pdf/premium_acids_metal_zn_hcl_h2_reaction.webp',
  '/mind_maps/premium_pdf/premium_acids_neutralization_4flasks.webp',
  '/mind_maps/premium_pdf/premium_acids_ph_scale_spectrum.webp',
  '/mind_maps/premium_pdf/premium_alkanes_everyday_uses_7icons_row.webp',
  '/mind_maps/premium_pdf/premium_alkanes_fractional_distillation_tower.webp',
  '/mind_maps/premium_pdf/premium_alkanes_states_gas_liquid_solid.webp',
  '/mind_maps/premium_pdf/premium_amino_amphoteric_balance_scale.webp',
  '/mind_maps/premium_pdf/premium_amino_hero_structure_protein_jar.webp',
  '/mind_maps/premium_pdf/premium_amoeba_vertical_labeled.webp',
  '/mind_maps/premium_pdf/premium_arthropod_molting_3stages.webp',
  '/mind_maps/premium_pdf/premium_atm_earth_atmosphere_molecular_zoom.webp',
  '/mind_maps/premium_pdf/premium_atm_effects_straw_lungs_cooker_house.webp',
  '/mind_maps/premium_pdf/premium_atm_torricelli_experiment_5steps.webp',
  '/mind_maps/premium_pdf/premium_atm_variations_altitude_weather_isobars_barometer.webp',
  '/mind_maps/premium_pdf/premium_bases_baking_soda_box.webp',
  '/mind_maps/premium_pdf/premium_bases_hero_naoh_nh3_caoh2_soap.webp',
  '/mind_maps/premium_pdf/premium_bases_neutralization_naoh_hcl.webp',
  '/mind_maps/premium_pdf/premium_bases_strong_test_tubes_rack.webp',
  '/mind_maps/premium_pdf/premium_bile_production_pathway.webp',
  '/mind_maps/premium_pdf/premium_boiling_3stages_molecular_columns.webp',
  '/mind_maps/premium_pdf/premium_boiling_bottom_5summary_icons.webp',
  '/mind_maps/premium_pdf/premium_boiling_conditions_altitude_pressure_purity.webp',
  '/mind_maps/premium_pdf/premium_boiling_process_6steps_sequence.webp',
  '/mind_maps/premium_pdf/premium_boiling_water_pot_labeled.webp',
  '/mind_maps/premium_pdf/premium_bone_internal_structure.webp',
  '/mind_maps/premium_pdf/premium_carbon_atom_tetrahedral_bonds.webp',
  '/mind_maps/premium_pdf/premium_carbon_bottom_7summary_icons.webp',
  '/mind_maps/premium_pdf/premium_carbon_cycle_ecosystem_diagram.webp',
  '/mind_maps/premium_pdf/premium_carbon_periodic_table_tile.webp',
  '/mind_maps/premium_pdf/premium_cell_animal_eukaryotic_labeled.webp',
  '/mind_maps/premium_pdf/premium_cell_plant_eukaryotic_labeled.webp',
  '/mind_maps/premium_pdf/premium_cell_prokaryotic_vs_eukaryotic.webp',
  '/mind_maps/premium_pdf/premium_chemotaxis_unicellular.webp',
  '/mind_maps/premium_pdf/premium_chitin_chemical_structure.webp',
  '/mind_maps/premium_pdf/premium_chitin_chemical_structure_blue_sketch.webp',
  '/mind_maps/premium_pdf/premium_cicada_molting_renewal.webp',
  '/mind_maps/premium_pdf/premium_cilia_propulsion_mechanism.webp',
  '/mind_maps/premium_pdf/premium_circulation_closed_network.webp',
  '/mind_maps/premium_pdf/premium_curie_polonium_radium_ores.webp',
  '/mind_maps/premium_pdf/premium_curie_polonium_radium_ores_blue_sketch.webp',
  '/mind_maps/premium_pdf/premium_diff_connective_cells_osteocyte_adipocyte_fibroblast.webp',
  '/mind_maps/premium_pdf/premium_diff_pathway_4stages.webp',
  '/mind_maps/premium_pdf/premium_diff_stem_cell_summary_tree.webp',
  '/mind_maps/premium_pdf/premium_diff_stem_cells_5types_diagram.webp',
  '/mind_maps/premium_pdf/premium_eco_energy_flow_vertical.webp',
  '/mind_maps/premium_pdf/premium_eco_matter_cycle_circular.webp',
  '/mind_maps/premium_pdf/premium_eco_producers_consumers_decomposers_cycle.webp',
  '/mind_maps/premium_pdf/premium_exoskeleton_internal_body_grasshopper.webp',
  '/mind_maps/premium_pdf/premium_exoskeleton_internal_muscles_joint.webp',
  '/mind_maps/premium_pdf/premium_exoskeleton_jointed_limb.webp',
  '/mind_maps/premium_pdf/premium_hepatic_lobule_magnified.webp',
  '/mind_maps/premium_pdf/premium_ice_floating_cube_density_hero.webp',
  '/mind_maps/premium_pdf/premium_ice_freezing_6stages_flowchart.webp',
  '/mind_maps/premium_pdf/premium_ice_h2o_polar_molecule_labeled.webp',
  '/mind_maps/premium_pdf/premium_ice_hexagonal_crystal_lattice.webp',
  '/mind_maps/premium_pdf/premium_insect_anatomy_grasshopper.webp',
  '/mind_maps/premium_pdf/premium_insect_bee_anatomy.webp',
  '/mind_maps/premium_pdf/premium_insect_mouthparts_comparison.webp',
  '/mind_maps/premium_pdf/premium_insect_tracheal_respiration.webp',
  '/mind_maps/premium_pdf/premium_liver_full_anatomy.webp',
  '/mind_maps/premium_pdf/premium_muscle_tendon_bone_elbow.webp',
  '/mind_maps/premium_pdf/premium_myriapod_millipede_centipede.webp',
  '/mind_maps/premium_pdf/premium_nucleotide_hero_chemical_structure.webp',
  '/mind_maps/premium_pdf/premium_nucleotide_phosphodiester_chain_3_5.webp',
  '/mind_maps/premium_pdf/premium_nucleotide_purines_pyrimidines_5bases.webp',
  '/mind_maps/premium_pdf/premium_nucleotide_ribose_deoxyribose_pair.webp',
  '/mind_maps/premium_pdf/premium_nucleotide_rna_dna_8examples.webp',
  '/mind_maps/premium_pdf/premium_organism_environment_interaction.webp',
  '/mind_maps/premium_pdf/premium_organs_5systems_cooperation_cards.webp',
  '/mind_maps/premium_pdf/premium_organs_tissues_to_stomach_diagram.webp',
  '/mind_maps/premium_pdf/premium_phases_3molecular_states_comparison.webp',
  '/mind_maps/premium_pdf/premium_phases_transitions_6changes_diagram.webp',
  '/mind_maps/premium_pdf/premium_photo_chloroplast_labeled_anatomy.webp',
  '/mind_maps/premium_pdf/premium_photo_dark_phase_calvin_cycle.webp',
  '/mind_maps/premium_pdf/premium_photo_leaf_to_plant_cell_zoom.webp',
  '/mind_maps/premium_pdf/premium_photo_light_phase_thylakoids.webp',
  '/mind_maps/premium_pdf/premium_photo_plant_sun_co2_h2o_o2_glucose.webp',
  '/mind_maps/premium_pdf/premium_phototaxis_unicellular.webp',
  '/mind_maps/premium_pdf/premium_resp_active_organs_seed_root_flower_fruit.webp',
  '/mind_maps/premium_pdf/premium_resp_lenticels_stem_gas_exchange.webp',
  '/mind_maps/premium_pdf/premium_resp_plant_cell_mitochondrion_labeled.webp',
  '/mind_maps/premium_pdf/premium_resp_products_plant_o2_co2_atp.webp',
  '/mind_maps/premium_pdf/premium_resp_stomata_leaf_gas_exchange.webp',
  '/mind_maps/premium_pdf/premium_salts_5common_salts_column.webp',
  '/mind_maps/premium_pdf/premium_salts_hero_nacl_nahco3_caco3_crystals.webp',
  '/mind_maps/premium_pdf/premium_salts_overview_5icons_row.webp',
  '/mind_maps/premium_pdf/premium_skeleton_labeled_overview.webp',
  '/mind_maps/premium_pdf/premium_support_stem_cross_section_labeled.webp',
  '/mind_maps/premium_pdf/premium_support_tissues_collenchyma_sclerenchyma_xylem.webp',
  '/mind_maps/premium_pdf/premium_support_without_vs_with_support_sunflower.webp',
  '/mind_maps/premium_pdf/premium_systems_6way_cooperation_hub.webp',
  '/mind_maps/premium_pdf/premium_tissues_connective_bone_blood_fat.webp',
  '/mind_maps/premium_pdf/premium_tissues_hierarchy_cell_to_organism.webp',
  '/mind_maps/premium_pdf/premium_tissues_muscle_striated_smooth_cardiac.webp',
  '/mind_maps/premium_pdf/premium_unicellular_movement_comparison.webp',
  '/mind_maps/premium_pdf/premium_upper_limb_arm_bones.webp',
  '/mind_maps/premium_pdf/premium_weight_altitude_labeled.webp',
]);

/**
 * Returns true when an asset URL or sticker `iconifyId` points to a raster image
 * containing baked-in Greek words (so it should be hidden when `locale !== 'el'`).
 */
export function hasBakedGreekRasterText(urlOrIconifyId: string): boolean {
  if (!urlOrIconifyId) return false;
  if (GREEK_BAKED_RASTER_URLS.has(urlOrIconifyId)) return true;
  // Also handle `sketch-png:/mind_maps/premium_pdf/...:#1d4ed8` or `local-png:/mind_maps/...`
  if (urlOrIconifyId.startsWith('sketch-png:') || urlOrIconifyId.startsWith('local-png:')) {
    const rest = urlOrIconifyId.replace(/^(?:sketch-png|local-png):/, '');
    const pathOnly = rest.split(':')[0] || '';
    if (GREEK_BAKED_RASTER_URLS.has(pathOnly)) return true;
    const baseWithoutBlue = pathOnly.replace('_blue_sketch.webp', '.webp');
    if (GREEK_BAKED_RASTER_URLS.has(baseWithoutBlue)) return true;
  }
  if (urlOrIconifyId.endsWith('_blue_sketch.webp')) {
    const baseWithoutBlue = urlOrIconifyId.replace('_blue_sketch.webp', '.webp');
    if (GREEK_BAKED_RASTER_URLS.has(baseWithoutBlue)) return true;
  }
  return false;
}

/**
 * Resolves a STEM Vector SVG URL (`/vectors_stem/<subject>/<file>.svg`) to its localized
 * SVG asset folder (`/vectors_stem_en/<subject>/<file>.svg`, and future `/vectors_stem_de/`, etc.).
 */
export function getLocalizedStemVectorUrl(url: string, locale: AppLocale): string {
  if (!url || locale === 'el') return url;
  if (url.startsWith('/vectors_stem/')) {
    // Future locales (de, fr, es) fall back to `_en` until their SVG folder is generated
    const folderSuffix = 'en';
    return `/vectors_stem_${folderSuffix}/${url.slice('/vectors_stem/'.length)}`;
  }
  return url;
}
