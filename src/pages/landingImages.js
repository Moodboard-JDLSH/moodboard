const landingAssetModules = import.meta.glob("../assets/landing/*.{png,jpg}", {
  eager: true,
  import: "default",
});

function resolveLandingImage(baseName) {
  return (
    landingAssetModules[`../assets/landing/${baseName}.png`] ||
    landingAssetModules[`../assets/landing/${baseName}.jpg`] ||
    ""
  );
}

export const LANDING_IMAGES = {
  heroLinenTexture: {
    baseName: "hero-linen-texture",
    src: resolveLandingImage("hero-linen-texture"),
    alt: "Woven oatmeal linen fabric texture",
    width: 802,
    height: 513,
  },
  heroTerracotta: {
    baseName: "hero-terracotta",
    src: resolveLandingImage("hero-terracotta"),
    alt: "Handcrafted terracotta clay vessels stacked on stone",
    width: 838,
    height: 562,
  },
  heroSlowMornings: {
    baseName: "hero-slow-mornings",
    src: resolveLandingImage("hero-slow-mornings"),
    alt: "Sunlit linen bedding with a terracotta cushion and steaming ceramic mug",
    width: 1024,
    height: 1024,
  },
  heroRattanChair: {
    baseName: "hero-rattan-chair",
    src: resolveLandingImage("hero-rattan-chair"),
    alt: "Two woven rattan hanging egg chairs on a shaded courtyard patio",
    width: 771,
    height: 514,
  },
  boardOversizedCoat: {
    baseName: "board-oversized-coat",
    src: resolveLandingImage("board-oversized-coat"),
    alt: "Tailored beige oversized coat worn on a balcony overlooking city buildings",
    width: 841,
    height: 556,
  },
  boardOatmealLinen: {
    baseName: "board-oatmeal-linen",
    src: resolveLandingImage("board-oatmeal-linen"),
    alt: "Soft oatmeal linen fabric swatch",
    width: 1003,
    height: 562,
  },
  boardStonewarePitcher: {
    baseName: "board-stoneware-pitcher",
    src: resolveLandingImage("board-stoneware-pitcher"),
    alt: "Sculptural matte stoneware vessel on a light studio background",
    width: 646,
    height: 523,
  },
  boardGridStudy: {
    baseName: "board-grid-study",
    src: resolveLandingImage("board-grid-study"),
    alt: "Modular layout grid sheets arranged with colour swatches, ruler, and pencil",
    width: 1024,
    height: 682,
  },
  boardRattanLounge: {
    baseName: "board-rattan-lounge",
    src: resolveLandingImage("board-rattan-lounge"),
    alt: "Warm evening patio lounge with woven rattan sofa, round coffee table, and fireplace",
    width: 841,
    height: 562,
  },
  boardTerracottaPlaster: {
    baseName: "board-terracotta-plaster",
    src: resolveLandingImage("board-terracotta-plaster"),
    alt: "Ornate historic doorway set in a warm terracotta plaster facade",
    width: 835,
    height: 553,
  },
  doorVisionBoard: {
    baseName: "door-vision-board",
    src: resolveLandingImage("door-vision-board"),
    alt: "Pinned vision board collage with travel photos, colour swatches, and botanical stems",
    width: 1024,
    height: 682,
  },
};
