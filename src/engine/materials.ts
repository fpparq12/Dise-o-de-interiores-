import * as THREE from 'three';
import { CoohomMaterialCategory, MaterialDef, RenderStyle } from '../types/cad';

export const COOHOM_MATERIAL_CATEGORIES: (
  | 'Integral'
  | CoohomMaterialCategory
  | 'Pinturas y Estucos'
  | 'Vidrios'
  | 'Metales'
  | 'Personas'
  | 'Árboles y Arbustos'
  | 'Iluminación'
)[] = [
  'Integral',
  'Iluminación',
  'Personas',
  'Árboles y Arbustos',
  'Pinturas y Estucos',
  'Vidrios',
  'Metales',
  'Cartografía',
  'Molduras',
  'Cerámica',
  'Piedra',
  'Suelo',
  'Placa de hebilla',
  'Panel de pared',
  'Revestimiento',
  'Alfombras',
];

export const MATERIAL_LIBRARY: MaterialDef[] = [
  // Original SketchUp Architectural Materials (preserved IDs)
  {
    id: 'plaster_white',
    name: 'Yeso Blanco Mate',
    category: 'Acabados',
    coohomCategory: 'Revestimiento',
    color: '#F3F2EE',
    roughness: 0.88,
    metalness: 0.02,
    pattern: 'plaster',
  },
  {
    id: 'concrete_raw',
    name: 'Hormigón Visto',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Cartografía',
    color: '#A7ACB2',
    roughness: 0.84,
    metalness: 0.04,
    pattern: 'concrete',
  },
  {
    id: 'concrete_dark',
    name: 'Hormigón Antracita',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Piedra',
    color: '#4B5058',
    roughness: 0.78,
    metalness: 0.06,
    pattern: 'concrete',
  },
  {
    id: 'marble_carrara',
    name: 'Mármol Carrara',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Piedra',
    color: '#EAE9E4',
    roughness: 0.25,
    metalness: 0.05,
    pattern: 'marble',
  },
  {
    id: 'brick_terracotta',
    name: 'Ladrillo Caravista',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Panel de pared',
    color: '#B35D43',
    roughness: 0.88,
    metalness: 0.02,
    pattern: 'brick',
  },
  {
    id: 'slate_roof',
    name: 'Pizarra Oscura',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Piedra',
    color: '#34383E',
    roughness: 0.65,
    metalness: 0.08,
    pattern: 'tile',
  },
  {
    id: 'wood_oak',
    name: 'Roble Natural',
    category: 'Maderas',
    coohomCategory: 'Suelo',
    color: '#C79B6B',
    roughness: 0.62,
    metalness: 0.02,
    pattern: 'wood',
  },
  {
    id: 'wood_walnut',
    name: 'Nogal Tostado',
    category: 'Maderas',
    coohomCategory: 'Suelo',
    color: '#6C4932',
    roughness: 0.56,
    metalness: 0.03,
    pattern: 'wood',
  },
  {
    id: 'wood_teak',
    name: 'Teca Exterior',
    category: 'Maderas',
    coohomCategory: 'Suelo',
    color: '#9C6B3F',
    roughness: 0.68,
    metalness: 0.02,
    pattern: 'wood',
  },
  {
    id: 'metal_aluminum',
    name: 'Aluminio Anodizado',
    category: 'Metales',
    coohomCategory: 'Placa de hebilla',
    color: '#C4CAD0',
    roughness: 0.32,
    metalness: 0.88,
    pattern: 'brushed',
  },
  {
    id: 'metal_steel',
    name: 'Acero Negro Mate',
    category: 'Metales',
    coohomCategory: 'Molduras',
    color: '#2B3037',
    roughness: 0.42,
    metalness: 0.82,
    pattern: 'brushed',
  },
  {
    id: 'metal_corten',
    name: 'Acero Corten',
    category: 'Metales',
    coohomCategory: 'Panel de pared',
    color: '#8E4930',
    roughness: 0.72,
    metalness: 0.55,
    pattern: 'concrete',
  },
  {
    id: 'glass_clear',
    name: 'Vidrio Arquitectónico',
    category: 'Vidrios',
    coohomCategory: 'Molduras',
    color: '#CFE8F5',
    roughness: 0.03,
    metalness: 0.12,
    opacity: 0.34,
  },
  {
    id: 'grass_park',
    name: 'Césped Paisajismo',
    category: 'Paisaje',
    coohomCategory: 'Revestimiento',
    color: '#4F7739',
    roughness: 0.92,
    metalness: 0.0,
    pattern: 'grass',
  },
  {
    id: 'water_pool',
    name: 'Lámina de Agua',
    category: 'Paisaje',
    coohomCategory: 'Cartografía',
    color: '#1E6582',
    roughness: 0.03,
    metalness: 0.12,
    opacity: 0.84,
    pattern: 'water',
  },

  // Coohom Catalog Materials
  {
    id: 'mosaic_sage',
    name: 'Mosaico Salvia',
    category: 'Acabados',
    coohomCategory: 'Cerámica',
    color: '#8E9987',
    roughness: 0.45,
    metalness: 0.05,
    pattern: 'mosaic',
  },
  {
    id: 'ceramic_lattice',
    name: 'Celosía Cerámica',
    category: 'Acabados',
    coohomCategory: 'Cerámica',
    color: '#D5D2CA',
    roughness: 0.36,
    metalness: 0.04,
    pattern: 'lattice_tile',
  },
  {
    id: 'ceramic_teal',
    name: 'Azulejo Turquesa',
    category: 'Acabados',
    coohomCategory: 'Cerámica',
    color: '#2B6D7C',
    roughness: 0.24,
    metalness: 0.08,
    pattern: 'tile',
  },
  {
    id: 'ceramic_sand',
    name: 'Porcelánico Arena',
    category: 'Acabados',
    coohomCategory: 'Cerámica',
    color: '#D5C7A5',
    roughness: 0.48,
    metalness: 0.02,
    pattern: 'tile',
  },
  {
    id: 'stone_travertine',
    name: 'Travertino Dorado',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Piedra',
    color: '#A9966E',
    roughness: 0.62,
    metalness: 0.03,
    pattern: 'marble',
  },
  {
    id: 'stone_basalt',
    name: 'Basalto Gris',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Piedra',
    color: '#63686E',
    roughness: 0.76,
    metalness: 0.05,
    pattern: 'concrete',
  },
  {
    id: 'stone_terrazzo',
    name: 'Terrazo Veneciano',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Piedra',
    color: '#D8D4CD',
    roughness: 0.38,
    metalness: 0.04,
    pattern: 'terrazzo',
  },
  {
    id: 'floor_parquet_oak',
    name: 'Parquet Espiga Roble',
    category: 'Maderas',
    coohomCategory: 'Suelo',
    color: '#B5895A',
    roughness: 0.52,
    metalness: 0.02,
    pattern: 'parquet',
  },
  {
    id: 'floor_microcement',
    name: 'Microcemento Humo',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Suelo',
    color: '#888B8E',
    roughness: 0.7,
    metalness: 0.04,
    pattern: 'plaster',
  },
  {
    id: 'panel_oak_fluted',
    name: 'Palillería Roble',
    category: 'Maderas',
    coohomCategory: 'Panel de pared',
    color: '#B88B5D',
    roughness: 0.64,
    metalness: 0.02,
    pattern: 'slats',
  },
  {
    id: 'panel_charcoal_slats',
    name: 'Panel Acústico Negro',
    category: 'Acabados',
    coohomCategory: 'Panel de pared',
    color: '#32363C',
    roughness: 0.72,
    metalness: 0.08,
    pattern: 'slats',
  },
  {
    id: 'buckle_white_ceiling',
    name: 'Placa Techo Blanca',
    category: 'Acabados',
    coohomCategory: 'Placa de hebilla',
    color: '#E9ECEF',
    roughness: 0.45,
    metalness: 0.25,
    pattern: 'tile',
  },
  {
    id: 'buckle_oak_acoustic',
    name: 'Placa Lama Madera',
    category: 'Maderas',
    coohomCategory: 'Placa de hebilla',
    color: '#A57E56',
    roughness: 0.58,
    metalness: 0.04,
    pattern: 'slats',
  },
  {
    id: 'molding_white_gesso',
    name: 'Moldura Escayola',
    category: 'Acabados',
    coohomCategory: 'Molduras',
    color: '#F5F4F0',
    roughness: 0.68,
    metalness: 0.02,
    pattern: 'plaster',
  },
  {
    id: 'molding_brass',
    name: 'Perfil Latón Cepillado',
    category: 'Metales',
    coohomCategory: 'Molduras',
    color: '#B9985A',
    roughness: 0.28,
    metalness: 0.88,
    pattern: 'brushed',
  },
  {
    id: 'coat_olive_stucco',
    name: 'Estuco Oliva Suave',
    category: 'Acabados',
    coohomCategory: 'Revestimiento',
    color: '#6C7A72',
    roughness: 0.82,
    metalness: 0.02,
    pattern: 'plaster',
  },
  {
    id: 'coat_sand_lime',
    name: 'Revestimiento Cal Arena',
    category: 'Acabados',
    coohomCategory: 'Revestimiento',
    color: '#C7BB9C',
    roughness: 0.86,
    metalness: 0.02,
    pattern: 'plaster',
  },
  {
    id: 'coat_teal_mineral',
    name: 'Pintura Mineral Azul',
    category: 'Acabados',
    coohomCategory: 'Revestimiento',
    color: '#346F7C',
    roughness: 0.82,
    metalness: 0.03,
    pattern: 'plaster',
  },
  {
    id: 'map_plaster_linen',
    name: 'Mapa Lino Crudo',
    category: 'Acabados',
    coohomCategory: 'Cartografía',
    color: '#D3CFC7',
    roughness: 0.85,
    metalness: 0.01,
    pattern: 'woven',
  },
  {
    id: 'map_slate_vein',
    name: 'Mapa Pizarra Mineral',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Cartografía',
    color: '#5C5B55',
    roughness: 0.72,
    metalness: 0.04,
    pattern: 'marble',
  },
  {
    id: 'rug_sisal_beige',
    name: 'Alfombra Sisal Beige',
    category: 'Acabados',
    coohomCategory: 'Alfombras',
    color: '#C4B395',
    roughness: 0.95,
    metalness: 0.0,
    pattern: 'woven',
  },
  {
    id: 'rug_boucle_gray',
    name: 'Alfombra Bouclé Gris',
    category: 'Acabados',
    coohomCategory: 'Alfombras',
    color: '#737679',
    roughness: 0.96,
    metalness: 0.0,
    pattern: 'woven',
  },
  {
    id: 'rug_moss_woven',
    name: 'Tapiz Tejido Musgo',
    category: 'Paisaje',
    coohomCategory: 'Alfombras',
    color: '#6A7868',
    roughness: 0.94,
    metalness: 0.0,
    pattern: 'woven',
  },
  // Nuevos Materiales de Revestimiento de Paredes y Pisos
  {
    id: 'wall_panel_marble_white',
    name: 'Panel Mármol Blanco Veteado',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Panel de pared',
    color: '#F4F3EE',
    roughness: 0.22,
    metalness: 0.05,
    pattern: 'marble',
  },
  {
    id: 'wall_panel_wood_walnut',
    name: 'Panelado Mural Nogal',
    category: 'Maderas',
    coohomCategory: 'Panel de pared',
    color: '#5C3E2A',
    roughness: 0.55,
    metalness: 0.03,
    pattern: 'wood',
  },
  {
    id: 'wall_panel_concrete_3d',
    name: 'Panel Hormigón Arquitectónico 3D',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Panel de pared',
    color: '#959A9F',
    roughness: 0.82,
    metalness: 0.04,
    pattern: 'concrete',
  },
  {
    id: 'wall_cladding_brick_whitewashed',
    name: 'Ladrillo Blanco Encalado',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Revestimiento',
    color: '#EFECE6',
    roughness: 0.88,
    metalness: 0.01,
    pattern: 'brick',
  },
  {
    id: 'wall_cladding_limestone',
    name: 'Aplacado de Piedra Caliza',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Revestimiento',
    color: '#D4C9B4',
    roughness: 0.78,
    metalness: 0.02,
    pattern: 'concrete',
  },
  {
    id: 'wall_cladding_slate',
    name: 'Lajas de Pizarra para Muro',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Revestimiento',
    color: '#42464C',
    roughness: 0.7,
    metalness: 0.05,
    pattern: 'tile',
  },
  {
    id: 'wall_panel_ceramic_zellige',
    name: 'Azulejo Zellige Brillante',
    category: 'Acabados',
    coohomCategory: 'Cerámica',
    color: '#6AA8A4',
    roughness: 0.18,
    metalness: 0.06,
    pattern: 'tile',
  },
  {
    id: 'wall_panel_fluted_mdf',
    name: 'Panel Acanalado MDF Antracita',
    category: 'Acabados',
    coohomCategory: 'Panel de pared',
    color: '#2E3238',
    roughness: 0.62,
    metalness: 0.05,
    pattern: 'slats',
  },
  {
    id: 'wall_cladding_stucco_venetian',
    name: 'Estuco Veneciano Perlado',
    category: 'Acabados',
    coohomCategory: 'Revestimiento',
    color: '#E5DFD3',
    roughness: 0.35,
    metalness: 0.08,
    pattern: 'plaster',
  },
  {
    id: 'floor_terrazzo_palladiana',
    name: 'Terrazo Palladiana Gran Formato',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Suelo',
    color: '#E2DDD4',
    roughness: 0.32,
    metalness: 0.04,
    pattern: 'terrazzo',
  },
  {
    id: 'floor_tile_hydraulic',
    name: 'Suelo Hidráulico Geométrico',
    category: 'Acabados',
    coohomCategory: 'Suelo',
    color: '#4B6B82',
    roughness: 0.45,
    metalness: 0.03,
    pattern: 'tile',
  },
  {
    id: 'floor_wood_chevron',
    name: 'Parquet Chevron Roble Francés',
    category: 'Maderas',
    coohomCategory: 'Suelo',
    color: '#C49A6C',
    roughness: 0.5,
    metalness: 0.02,
    pattern: 'parquet',
  },
  {
    id: 'floor_epoxy_white',
    name: 'Suelo Epoxi Blanco Brillo',
    category: 'Acabados',
    coohomCategory: 'Suelo',
    color: '#F8F9FA',
    roughness: 0.12,
    metalness: 0.1,
    pattern: 'plaster',
  },
  {
    id: 'floor_concrete_polished',
    name: 'Hormigón Pulido Espejo',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Suelo',
    color: '#90959B',
    roughness: 0.28,
    metalness: 0.08,
    pattern: 'concrete',
  },
  {
    id: 'floor_stone_slate',
    name: 'Loseta Pizarra Antideslizante',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Suelo',
    color: '#3A3E45',
    roughness: 0.78,
    metalness: 0.04,
    pattern: 'tile',
  },
  {
    id: 'floor_tile_hex_nero',
    name: 'Hexagonal Nero Marquina',
    category: 'Hormigón y Piedra',
    coohomCategory: 'Suelo',
    color: '#22252A',
    roughness: 0.35,
    metalness: 0.06,
    pattern: 'tile',
  },
  {
    id: 'floor_wood_smoked_oak',
    name: 'Roble Ahumado Gran Tabla',
    category: 'Maderas',
    coohomCategory: 'Suelo',
    color: '#523B2B',
    roughness: 0.58,
    metalness: 0.03,
    pattern: 'wood',
  },
  {
    id: 'floor_cork_natural',
    name: 'Suelo de Corcho Natural Aislante',
    category: 'Maderas',
    coohomCategory: 'Suelo',
    color: '#BA8C5C',
    roughness: 0.85,
    metalness: 0.01,
    pattern: 'woven',
  },
  // Gama de Pinturas y Estucos
  {
    id: 'paint_pure_white',
    name: 'Pintura Vinílica Blanco Puro',
    category: 'Acabados',
    coohomCategory: 'Pinturas y Estucos' as any,
    color: '#FAFAFC',
    roughness: 0.9,
    metalness: 0.01,
    pattern: 'plaster',
  },
  {
    id: 'paint_pearl_gray',
    name: 'Pintura Mate Gris Perla',
    category: 'Acabados',
    coohomCategory: 'Pinturas y Estucos' as any,
    color: '#D8DBDE',
    roughness: 0.88,
    metalness: 0.01,
    pattern: 'plaster',
  },
  {
    id: 'paint_warm_sand',
    name: 'Pintura Mineral Arena Cálida',
    category: 'Acabados',
    coohomCategory: 'Pinturas y Estucos' as any,
    color: '#E6DEC9',
    roughness: 0.86,
    metalness: 0.02,
    pattern: 'plaster',
  },
  {
    id: 'paint_sage_green',
    name: 'Pintura Satinada Verde Salvia',
    category: 'Acabados',
    coohomCategory: 'Pinturas y Estucos' as any,
    color: '#9CA89E',
    roughness: 0.75,
    metalness: 0.02,
    pattern: 'plaster',
  },
  {
    id: 'paint_deep_navy',
    name: 'Pintura Azul Noche Mineral',
    category: 'Acabados',
    coohomCategory: 'Pinturas y Estucos' as any,
    color: '#283B4C',
    roughness: 0.8,
    metalness: 0.03,
    pattern: 'plaster',
  },
  {
    id: 'paint_terracotta_soft',
    name: 'Pintura Arcilla Terracota',
    category: 'Acabados',
    coohomCategory: 'Pinturas y Estucos' as any,
    color: '#C87D65',
    roughness: 0.84,
    metalness: 0.02,
    pattern: 'plaster',
  },
  {
    id: 'stucco_venetian_ivory',
    name: 'Estuco Veneciano Marfil',
    category: 'Acabados',
    coohomCategory: 'Pinturas y Estucos' as any,
    color: '#F2EFE9',
    roughness: 0.35,
    metalness: 0.06,
    pattern: 'marble',
  },
  {
    id: 'stucco_venetian_charcoal',
    name: 'Estuco Veneciano Antracita',
    category: 'Acabados',
    coohomCategory: 'Pinturas y Estucos' as any,
    color: '#3A3F46',
    roughness: 0.32,
    metalness: 0.08,
    pattern: 'marble',
  },
  {
    id: 'stucco_lime_ochre',
    name: 'Estuco a la Cal Ocre',
    category: 'Acabados',
    coohomCategory: 'Pinturas y Estucos' as any,
    color: '#D4A359',
    roughness: 0.78,
    metalness: 0.02,
    pattern: 'concrete',
  },
  {
    id: 'stucco_mineral_taupe',
    name: 'Estuco Mineral Topo',
    category: 'Acabados',
    coohomCategory: 'Pinturas y Estucos' as any,
    color: '#8C8275',
    roughness: 0.76,
    metalness: 0.03,
    pattern: 'concrete',
  },
  // Gama de Vidrios Avanzados
  {
    id: 'glass_extra_clear',
    name: 'Vidrio Templado Extraclaro',
    category: 'Vidrios',
    coohomCategory: 'Vidrios' as any,
    color: '#E8F4FA',
    roughness: 0.04,
    metalness: 0.12,
    opacity: 0.28,
  },
  {
    id: 'glass_frosted_acid',
    name: 'Vidrio Esmerilado al Ácido',
    category: 'Vidrios',
    coohomCategory: 'Vidrios' as any,
    color: '#F0F4F8',
    roughness: 0.45,
    metalness: 0.05,
    opacity: 0.55,
    pattern: 'plaster',
  },
  {
    id: 'glass_bronze_tint',
    name: 'Vidrio Ahumado Bronce',
    category: 'Vidrios',
    coohomCategory: 'Vidrios' as any,
    color: '#5C4433',
    roughness: 0.12,
    metalness: 0.25,
    opacity: 0.45,
  },
  {
    id: 'glass_reflective_blue',
    name: 'Vidrio Control Solar Azul',
    category: 'Vidrios',
    coohomCategory: 'Vidrios' as any,
    color: '#1B4965',
    roughness: 0.1,
    metalness: 0.45,
    opacity: 0.5,
  },
  {
    id: 'glass_mesh_wire',
    name: 'Vidrio Armado con Malla',
    category: 'Vidrios',
    coohomCategory: 'Vidrios' as any,
    color: '#D0D9DE',
    roughness: 0.18,
    metalness: 0.4,
    opacity: 0.42,
    pattern: 'tile',
  },
  // Gama de Metales Avanzados
  {
    id: 'metal_brushed_inox',
    name: 'Acero Inoxidable Cepillado',
    category: 'Metales',
    coohomCategory: 'Metales' as any,
    color: '#D2D6DC',
    roughness: 0.28,
    metalness: 0.94,
    pattern: 'brushed',
  },
  {
    id: 'metal_aged_copper',
    name: 'Cobre Envejecido (Pátina)',
    category: 'Metales',
    coohomCategory: 'Metales' as any,
    color: '#4B7B6B',
    roughness: 0.52,
    metalness: 0.78,
    pattern: 'concrete',
  },
  {
    id: 'metal_polished_brass',
    name: 'Latón Dorado Pulido',
    category: 'Metales',
    coohomCategory: 'Metales' as any,
    color: '#E0B95B',
    roughness: 0.18,
    metalness: 0.92,
    pattern: 'brushed',
  },
  {
    id: 'metal_black_anodized',
    name: 'Aluminio Anodizado Negro',
    category: 'Metales',
    coohomCategory: 'Metales' as any,
    color: '#1F242B',
    roughness: 0.36,
    metalness: 0.88,
    pattern: 'brushed',
  },
  {
    id: 'metal_architectural_titanium',
    name: 'Titanio Arquitectónico',
    category: 'Metales',
    coohomCategory: 'Metales' as any,
    color: '#7C848E',
    roughness: 0.32,
    metalness: 0.9,
    pattern: 'brushed',
  },
  {
    id: 'metal_dark_bronze',
    name: 'Bronce Arquitectónico Oscuro',
    category: 'Metales',
    coohomCategory: 'Metales' as any,
    color: '#4E3E32',
    roughness: 0.42,
    metalness: 0.86,
    pattern: 'brushed',
  },

  // Luminous / Emissive Architectural Lighting Materials
  {
    id: 'light_led_warm',
    name: 'Luz LED Cálida 2700K',
    category: 'Iluminación',
    coohomCategory: 'Iluminación',
    color: '#FFE8BD',
    roughness: 0.2,
    metalness: 0.0,
    emissiveColor: '#FFC062',
    emissiveIntensity: 2.35,
  },
  {
    id: 'light_led_neutral',
    name: 'Luz LED Neutra 4000K',
    category: 'Iluminación',
    coohomCategory: 'Iluminación',
    color: '#FFFDF5',
    roughness: 0.18,
    metalness: 0.0,
    emissiveColor: '#FFF2D8',
    emissiveIntensity: 2.35,
  },
  {
    id: 'light_led_cool',
    name: 'Luz LED Fría 6500K',
    category: 'Iluminación',
    coohomCategory: 'Iluminación',
    color: '#EAF7FF',
    roughness: 0.18,
    metalness: 0.0,
    emissiveColor: '#BAE6FD',
    emissiveIntensity: 2.25,
  },
  {
    id: 'light_amber_filament',
    name: 'Filamento Ámbar Vintage',
    category: 'Iluminación',
    coohomCategory: 'Iluminación',
    color: '#FFD48B',
    roughness: 0.25,
    metalness: 0.05,
    emissiveColor: '#FF9A2E',
    emissiveIntensity: 2.65,
  },
];

const textureCache = new Map<string, THREE.CanvasTexture>();
const bumpTextureCache = new Map<string, THREE.CanvasTexture>();
const roughnessTextureCache = new Map<string, THREE.CanvasTexture>();
const swatchCache = new Map<string, string>();

function drawPatternToCanvas(
  pattern: MaterialDef['pattern'],
  baseHex: string,
  size: number
): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const base = new THREE.Color(baseHex);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const b = Math.round(base.b * 255);

  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, size, size);

  if (pattern === 'concrete' || pattern === 'plaster') {
    const variance = pattern === 'concrete' ? 24 : 12;
    const count = Math.round((size / 256) * 3200);
    for (let i = 0; i < count; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const y = (Math.sin(i * 78.233) * 19341.123) % 1;
      const px = Math.abs(x) * size;
      const py = Math.abs(y) * size;
      const d = ((i % 13) - 6) * (variance / 6);
      ctx.fillStyle = `rgba(${Math.max(0, Math.min(255, r + d))},${Math.max(
        0,
        Math.min(255, g + d)
      )},${Math.max(0, Math.min(255, b + d))},0.34)`;
      ctx.fillRect(px, py, 2 + (i % 4), 2 + (i % 3));
    }
    if (pattern === 'concrete') {
      ctx.strokeStyle = 'rgba(0,0,0,0.07)';
      ctx.lineWidth = Math.max(1, size / 256);
      ctx.strokeRect(1, 1, size - 2, size / 2 - 1);
      ctx.strokeRect(1, size / 2, size - 2, size / 2 - 1);
      // Subtle formwork tie holes
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      const dotR = Math.max(1.5, size / 140);
      for (const tx of [size * 0.25, size * 0.75]) {
        for (const ty of [size * 0.25, size * 0.75]) {
          ctx.beginPath();
          ctx.arc(tx, ty, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (pattern === 'wood') {
    const stepY = Math.max(1, Math.round(size / 256));
    for (let y = 0; y < size; y += stepY) {
      const wave = Math.sin(y * 0.11) * 12 + Math.cos(y * 0.035) * 9;
      ctx.fillStyle = `rgba(${Math.max(0, r - 26)},${Math.max(0, g - 21)},${Math.max(
        0,
        b - 16
      )},${0.07 + 0.09 * Math.sin(y * 0.21 + wave)})`;
      ctx.fillRect(0, y, size, stepY);
    }
    // Subtle organic wood knots & plank seams
    ctx.strokeStyle = 'rgba(20,12,5,0.18)';
    ctx.lineWidth = Math.max(1.2, size / 170);
    for (let y = size / 4; y < size; y += size / 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    for (let k = 0; k < 3; k++) {
      const kx = ((k * 0.31 + 0.18) % 1) * size;
      const ky = ((k * 0.37 + 0.12) % 1) * size;
      ctx.strokeStyle = 'rgba(30,16,6,0.12)';
      ctx.lineWidth = Math.max(1, size / 256);
      ctx.beginPath();
      ctx.ellipse(kx, ky, size * 0.06, size * 0.015, 0.06, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (pattern === 'parquet') {
    const step = size / 4;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const shade = ((row * 5 + col * 9) % 22) - 11;
        ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + shade))},${Math.max(
          0,
          Math.min(255, g + shade)
        )},${Math.max(0, Math.min(255, b + shade))})`;
        ctx.fillRect(col * step + 1, row * step + 1, step - 2, step - 2);
        ctx.strokeStyle = 'rgba(30,18,8,0.13)';
        ctx.lineWidth = Math.max(1, size / 256);
        const horiz = (row + col) % 2 === 0;
        const grainStep = Math.max(3, Math.round(step / 10));
        for (let k = 4; k < step; k += grainStep) {
          ctx.beginPath();
          if (horiz) {
            ctx.moveTo(col * step + 2, row * step + k);
            ctx.lineTo((col + 1) * step - 2, row * step + k);
          } else {
            ctx.moveTo(col * step + k, row * step + 2);
            ctx.lineTo(col * step + k, (row + 1) * step - 2);
          }
          ctx.stroke();
        }
      }
    }
  } else if (pattern === 'brick') {
    const rows = 8;
    const cols = 4;
    const rowH = size / rows;
    const colW = size / cols;
    for (let row = 0; row < rows; row++) {
      const offset = row % 2 === 0 ? 0 : colW / 2;
      for (let col = -1; col <= cols; col++) {
        const shade = ((row * 7 + col * 13) % 22) - 11;
        ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + shade))},${Math.max(
          0,
          Math.min(255, g + shade)
        )},${Math.max(0, Math.min(255, b + shade))})`;
        ctx.fillRect(col * colW + offset + 2, row * rowH + 2, colW - 4, rowH - 4);
      }
    }
    ctx.strokeStyle = 'rgba(225,220,210,0.58)';
    ctx.lineWidth = Math.max(1.5, size / 85);
    for (let row = 0; row <= rows; row++) {
      ctx.beginPath();
      ctx.moveTo(0, row * rowH);
      ctx.lineTo(size, row * rowH);
      ctx.stroke();
    }
  } else if (pattern === 'tile') {
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = Math.max(1.2, size / 128);
    const step = size / 4;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const shade = (((row * 3 + col * 7) % 7) - 3) * 2;
        ctx.fillStyle = `rgba(${Math.max(0, Math.min(255, r + shade))},${Math.max(
          0,
          Math.min(255, g + shade)
        )},${Math.max(0, Math.min(255, b + shade))},0.35)`;
        ctx.fillRect(col * step + 2, row * step + 2, step - 4, step - 4);
      }
    }
    for (let x = 0; x <= size; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    for (let y = 0; y <= size; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
  } else if (pattern === 'mosaic') {
    const cells = 4;
    const step = size / cells;
    for (let row = 0; row < cells; row++) {
      for (let col = 0; col < cells; col++) {
        const delta = (((row * 3 + col * 5) % 5) - 2) * 18;
        ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + delta))},${Math.max(
          0,
          Math.min(255, g + delta)
        )},${Math.max(0, Math.min(255, b + delta))})`;
        ctx.fillRect(col * step + 1, row * step + 1, step - 2, step - 2);
      }
    }
  } else if (pattern === 'lattice_tile') {
    const step = size / 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = Math.max(1.5, size / 48);
    for (let row = -1; row <= 4; row++) {
      for (let col = -1; col <= 4; col++) {
        const cx = col * step + (row % 2 === 0 ? 0 : step / 2);
        const cy = row * step;
        ctx.beginPath();
        ctx.ellipse(cx, cy, step * 0.42, step * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else if (pattern === 'marble') {
    for (let v = 0; v < 11; v++) {
      ctx.strokeStyle = v % 2 === 0 ? 'rgba(255,255,255,0.26)' : 'rgba(55,50,45,0.16)';
      ctx.lineWidth = (0.9 + (v % 3) * 0.65) * Math.max(1, size / 256);
      ctx.beginPath();
      let y = (v / 11) * size;
      ctx.moveTo(0, y);
      const stepX = Math.max(4, Math.round(size / 40));
      for (let x = 0; x <= size; x += stepX) {
        y += Math.sin(x * (0.04 * (256 / size)) + v * 2.1) * (size * 0.015);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (pattern === 'terrazzo') {
    const chipColors = ['#9A8B7A', '#5E646B', '#C27E66', '#E8E6E0', '#3E4247'];
    const chipCount = Math.round((size / 256) * 160);
    for (let i = 0; i < chipCount; i++) {
      const px = Math.abs((Math.sin(i * 19.3) * 9182.1) % 1) * size;
      const py = Math.abs((Math.cos(i * 31.7) * 5123.4) % 1) * size;
      const rad = 2 + (i % 5) * (size / 170);
      ctx.fillStyle = chipColors[i % chipColors.length];
      ctx.beginPath();
      ctx.moveTo(px, py - rad);
      ctx.lineTo(px + rad, py + rad * 0.4);
      ctx.lineTo(px - rad * 0.8, py + rad);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === 'slats') {
    const slatCount = 12;
    const slatW = size / slatCount;
    for (let i = 0; i < slatCount; i++) {
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(i * slatW, 0, Math.max(2, slatW * 0.25), size);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(i * slatW + slatW * 0.25, 0, Math.max(1.5, size / 180), size);
    }
  } else if (pattern === 'woven') {
    const step = Math.max(4, Math.round(size / 28));
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const alt = ((x / step + y / step) | 0) % 2 === 0;
        ctx.fillStyle = alt ? 'rgba(255,255,255,0.11)' : 'rgba(0,0,0,0.11)';
        ctx.fillRect(x, y, step - 1, step - 1);
      }
    }
  } else if (pattern === 'brushed') {
    for (let y = 0; y < size; y++) {
      const delta = ((y * 17) % 16) - 8;
      ctx.fillStyle = `rgba(${Math.max(0, Math.min(255, r + delta))},${Math.max(
        0,
        Math.min(255, g + delta)
      )},${Math.max(0, Math.min(255, b + delta))},0.22)`;
      ctx.fillRect(0, y, size, 1);
    }
  } else if (pattern === 'grass') {
    // Rich botanical lawn / leaf canopy variation with directional blades & root depth
    const count = Math.round((size / 256) * 6500);
    for (let i = 0; i < count; i++) {
      const px = Math.abs((Math.sin(i * 41.23) * 9123.1) % 1) * size;
      const py = Math.abs((Math.cos(i * 19.77) * 5321.4) % 1) * size;
      const d = ((i % 15) - 7) * 5.2;
      const warm = (i % 5) === 0 ? 8 : 0;
      ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + d + warm))},${Math.max(
        0,
        Math.min(255, g + d + 4)
      )},${Math.max(0, Math.min(255, b + d - 2))})`;
      const bw = Math.max(1.5, size / 220);
      const bh = Math.max(3.5, size / 75);
      ctx.fillRect(px, py, bw, bh);
    }
  } else if (pattern === 'water') {
    // Smooth multi-directional caustic ripples for realistic pool bump & reflection
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, `rgb(${Math.max(0, r - 12)},${Math.max(0, g - 8)},${Math.min(255, b + 8)})`);
    grad.addColorStop(0.5, `rgb(${r},${g},${b})`);
    grad.addColorStop(1, `rgb(${Math.max(0, r - 8)},${Math.min(255, g + 6)},${Math.min(255, b + 12)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 64; i++) {
      const y = (i / 64) * size;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(10,35,55,0.14)';
      ctx.lineWidth = Math.max(1.5, size / 140);
      ctx.beginPath();
      for (let x = 0; x <= size; x += Math.max(6, size / 32)) {
        const wy =
          y +
          Math.sin((x / size) * Math.PI * 4 + i * 0.7) * (size * 0.012) +
          Math.cos((x / size) * Math.PI * 6 - i * 0.4) * (size * 0.008);
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  }

  return canvas;
}

/**
 * Generates a linear grayscale heightmap (for bumpMap) or roughness variation map
 * derived deterministically from the material pattern so surfaces catch real PBR specular light.
 */
function drawHeightCanvas(
  pattern: MaterialDef['pattern'],
  size: number,
  invertForRoughness = false
): HTMLCanvasElement | null {
  if (!pattern) return null;
  const source = drawPatternToCanvas(pattern, '#808080', size);
  if (!source) return null;
  const ctx = source.getContext('2d');
  if (!ctx) return null;
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    if (invertForRoughness) {
      // Grout/recesses slightly rougher, raised face slightly smoother
      lum = Math.max(80, Math.min(250, 255 - lum * 0.65));
    }
    d[i] = lum;
    d[i + 1] = lum;
    d[i + 2] = lum;
  }
  ctx.putImageData(img, 0, 0);
  return source;
}

function createProceduralTexture(
  pattern: MaterialDef['pattern'],
  baseHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture | null {
  if (!pattern) return null;
  const key = `${pattern}_${baseHex}`;
  if (textureCache.has(key)) {
    return textureCache.get(key)!;
  }

  const canvas = drawPatternToCanvas(pattern, baseHex, 512);
  if (!canvas) return null;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(8, maxAnisotropy || 4);
  texture.needsUpdate = true;
  textureCache.set(key, texture);
  return texture;
}

function createProceduralBumpMap(
  pattern: MaterialDef['pattern'],
  maxAnisotropy: number
): THREE.CanvasTexture | null {
  if (!pattern) return null;
  const key = `bump_${pattern}`;
  if (bumpTextureCache.has(key)) {
    return bumpTextureCache.get(key)!;
  }
  const canvas = drawHeightCanvas(pattern, 512, false);
  if (!canvas) return null;
  const tex = new THREE.CanvasTexture(canvas);
  // Data texture — leave linear (NoColorSpace)
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  tex.needsUpdate = true;
  bumpTextureCache.set(key, tex);
  return tex;
}

function createProceduralRoughnessMap(
  pattern: MaterialDef['pattern'],
  maxAnisotropy: number
): THREE.CanvasTexture | null {
  if (!pattern) return null;
  const key = `rough_${pattern}`;
  if (roughnessTextureCache.has(key)) {
    return roughnessTextureCache.get(key)!;
  }
  const canvas = drawHeightCanvas(pattern, 256, true);
  if (!canvas) return null;
  const tex = new THREE.CanvasTexture(canvas);
  // Data texture — leave linear (NoColorSpace)
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  tex.needsUpdate = true;
  roughnessTextureCache.set(key, tex);
  return tex;
}

/**
 * Generates a cached data-URL swatch preview so material tiles match WebGL PBR surfaces 1:1
 */
export function getMaterialSwatchUrl(mat: MaterialDef): string {
  const key = `${mat.id}_${mat.pattern ?? (mat.emissiveColor ? 'glow' : 'solid')}_${mat.color}`;
  if (swatchCache.has(key)) return swatchCache.get(key)!;
  if (typeof document === 'undefined') return '';
  if (mat.emissiveColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#141923';
      ctx.fillRect(0, 0, 96, 96);
      const grad = ctx.createRadialGradient(48, 48, 4, 48, 48, 44);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.28, mat.color);
      grad.addColorStop(0.62, mat.emissiveColor);
      grad.addColorStop(1, 'rgba(20, 25, 35, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 96, 96);
      const url = canvas.toDataURL('image/png');
      swatchCache.set(key, url);
      return url;
    }
  }
  const canvas = drawPatternToCanvas(mat.pattern, mat.color, 96);
  if (!canvas) return '';
  const url = canvas.toDataURL('image/png');
  swatchCache.set(key, url);
  return url;
}

export function getMaterialDef(id: string): MaterialDef {
  return MATERIAL_LIBRARY.find((m) => m.id === id) ?? MATERIAL_LIBRARY[0];
}

export function createThreeMaterial(
  options: {
    materialId: string;
    customColor?: string;
    customRoughness?: number;
    customMetalness?: number;
    renderStyle: RenderStyle;
    isSelected?: boolean;
    clippingPlanes?: THREE.Plane[];
    maxAnisotropy?: number;
  }
): THREE.Material {
  const def = getMaterialDef(options.materialId);
  const colorHex = options.customColor ?? def.color;
  const roughness = options.customRoughness ?? def.roughness;
  const metalness = options.customMetalness ?? def.metalness;
  const baseOpacity = def.opacity ?? 1;
  const clippingPlanes = options.clippingPlanes ?? [];

  if (options.renderStyle === 'wireframe') {
    return new THREE.MeshBasicMaterial({
      color: options.isSelected ? '#2563EB' : '#1E242B',
      wireframe: true,
      clippingPlanes,
      clipShadows: true,
    });
  }

  if (options.renderStyle === 'hidden_line') {
    return new THREE.MeshBasicMaterial({
      color: options.isSelected ? '#E0ECFF' : '#FFFFFF',
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      clippingPlanes,
      clipShadows: true,
    });
  }

  if (options.renderStyle === 'xray') {
    return new THREE.MeshStandardMaterial({
      color: options.renderStyle === 'xray' ? colorHex : '#FFFFFF',
      roughness: 0.65,
      metalness: 0.05,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
      emissive: options.isSelected ? new THREE.Color('#2563EB') : new THREE.Color('#000000'),
      emissiveIntensity: options.isSelected ? 0.25 : 0,
      clippingPlanes,
      clipShadows: true,
    });
  }

  if (options.renderStyle === 'monochrome') {
    return new THREE.MeshStandardMaterial({
      color: baseOpacity < 1 ? '#DDEAF0' : '#F4F5F7',
      roughness: 0.82,
      metalness: 0.02,
      transparent: baseOpacity < 1,
      opacity: baseOpacity,
      side: THREE.DoubleSide,
      emissive: options.isSelected ? new THREE.Color('#2563EB') : new THREE.Color('#000000'),
      emissiveIntensity: options.isSelected ? 0.18 : 0,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      clippingPlanes,
      clipShadows: true,
    });
  }

  // 'architectural' or 'shaded' — Full Physical PBR Materials
  const aniso = options.maxAnisotropy ?? 4;
  const map = createProceduralTexture(def.pattern, colorHex, aniso);
  const bumpMap = createProceduralBumpMap(def.pattern, aniso);
  const roughnessMap =
    def.pattern && def.pattern !== 'water' && def.pattern !== 'plaster'
      ? createProceduralRoughnessMap(def.pattern, aniso)
      : null;
  const isTransparent = baseOpacity < 1;

  const bumpScale =
    def.pattern === 'brick' || def.pattern === 'slats'
      ? 0.045
      : def.pattern === 'tile' ||
        def.pattern === 'mosaic' ||
        def.pattern === 'parquet' ||
        def.pattern === 'wood' ||
        def.pattern === 'concrete' ||
        def.pattern === 'grass'
      ? 0.026
      : def.pattern === 'water'
      ? 0.024
      : 0.014;

  const isGlass = def.category === 'Vidrios' || def.pattern === 'water';
  const isPolishedStoneOrTile =
    (def.pattern === 'marble' || def.pattern === 'terrazzo' || def.pattern === 'tile' || def.pattern === 'mosaic') &&
    roughness < 0.35;
  const isFabric = def.pattern === 'woven' || def.coohomCategory === 'Alfombras';

  if (isGlass || isPolishedStoneOrTile || isFabric) {
    return new THREE.MeshPhysicalMaterial({
      color: map ? '#FFFFFF' : colorHex,
      map: map ?? null,
      bumpMap: bumpMap ?? null,
      bumpScale: isGlass && def.pattern !== 'water' ? 0.004 : bumpScale,
      roughness,
      metalness,
      ior: isGlass ? 1.52 : 1.5,
      reflectivity: isGlass ? 1.0 : 0.75,
      clearcoat: isGlass ? 1.0 : isPolishedStoneOrTile ? 0.65 : 0.0,
      clearcoatRoughness: isGlass ? 0.02 : 0.1,
      sheen: isFabric ? 0.72 : 0.0,
      sheenRoughness: 0.7,
      sheenColor: isFabric ? new THREE.Color(colorHex).lerp(new THREE.Color('#FFFFFF'), 0.35) : new THREE.Color('#FFFFFF'),
      envMapIntensity: isGlass ? 2.65 : isPolishedStoneOrTile ? 1.55 : 0.95,
      transparent: isTransparent,
      opacity: baseOpacity,
      depthWrite: !isTransparent,
      side: THREE.DoubleSide,
      emissive: options.isSelected ? new THREE.Color('#2563EB') : new THREE.Color('#000000'),
      emissiveIntensity: options.isSelected ? 0.16 : 0,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      clippingPlanes,
      clipShadows: true,
    });
  }

  const emissiveCol = options.isSelected
    ? new THREE.Color('#2563EB')
    : def.emissiveColor
    ? new THREE.Color(options.customColor ?? def.emissiveColor)
    : new THREE.Color('#000000');
  const emissiveInt = options.isSelected
    ? 0.24
    : def.emissiveColor
    ? def.emissiveIntensity ?? 2.2
    : 0;

  return new THREE.MeshStandardMaterial({
    color: map ? '#FFFFFF' : colorHex,
    map: map ?? null,
    bumpMap: bumpMap ?? null,
    bumpScale,
    roughnessMap: roughnessMap ?? null,
    roughness,
    metalness,
    envMapIntensity: metalness > 0.6 ? 1.65 : 1.05,
    transparent: isTransparent,
    opacity: baseOpacity,
    depthWrite: !isTransparent,
    side: THREE.DoubleSide,
    emissive: emissiveCol,
    emissiveIntensity: emissiveInt,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    clippingPlanes,
    clipShadows: true,
  });
}
