/** Kept apart from atlasSurface.js so loading the image does not pull three.js into the main bundle. */
export const loadAtlasImage = () => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error("The terrain detail could not be loaded."));
  image.src = `/world-circuits/earth-terrain-${window.innerWidth <= 850 ? "2k" : "4k"}.webp`;
});
