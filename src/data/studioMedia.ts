/**
 * Studio media manifest.
 *
 * To enable a real photo: drop the file at the matching `src` path inside
 * `public/` (so `/studio/interior-1.png` lives at `public/studio/interior-1.png`)
 * and flip `available` to `true`. Until then, `<StudioImage />` renders a
 * branded placeholder so the layout stays intact.
 */

export type StudioPhoto = {
  src: string;
  alt: string;
  available: boolean;
  caption?: string;
};

export const interiorPhotos: StudioPhoto[] = [
  {
    src: '/studio/interior-1.png',
    alt: '23 Photo Studio main shooting area with backdrop',
    available: true,
    caption: 'Main shooting area',
  },
  {
    src: '/studio/interior-2.png',
    alt: 'Backdrop stand zone with rollers and modifiers at 23 Photo Studio',
    available: true,
    caption: 'Dedicated backdrop stand area',
  },
  {
    src: '/studio/interior-3.png',
    alt: 'Artistic textured backdrops with professional lighting setup at 23 Photo Studio',
    available: true,
    caption: 'Artistic backdrop setup',
  },
  {
    src: '/studio/interior-4.png',
    alt: 'Wide interior view of 23 Photo Studio from another angle',
    available: true,
    caption: 'Another angle of the space',
  },
  {
    src: '/studio/interior-5.png',
    alt: 'Studio interior with gallery wall, mirror, and equipment at 23 Photo Studio',
    available: true,
    caption: 'Gallery wall area',
  },
  {
    src: '/studio/interior-6.png',
    alt: 'On-site restroom with neon decor used as an optional creative set at 23 Photo Studio',
    available: true,
    caption: 'On-site restroom (creative set)',
  },
];

export const floorPlan: StudioPhoto = {
  src: '/studio/floor-plan.png',
  alt: 'Studio floor plan with dimensions 26 ft 3 in by 22 ft 11 in, 9 ft 10 in height, and 601.3 sq ft total area',
  available: true,
};

export const backstagePhotos: StudioPhoto[] = [
  {
    src: '/studio/backstage-1.jpg',
    alt: 'Warm close-up with hair across the model’s face',
    available: true,
    caption: 'Warm cinematic close-up',
  },
  {
    src: '/studio/backstage-2.jpg',
    alt: 'Black and white studio portrait of a seated model wearing sunglasses',
    available: true,
    caption: 'Black and white fashion portrait',
  },
  {
    src: '/studio/backstage-3.jpg',
    alt: 'Seated portrait under red light',
    available: true,
    caption: 'Creative red-light setup',
  },
  {
    src: '/studio/backstage-4.jpg',
    alt: 'Side portrait on a stool against a grey backdrop',
    available: true,
    caption: 'Moody editorial pose',
  },
  {
    src: '/studio/backstage-5.jpg',
    alt: 'Portrait in a narrow strip of warm light against a blue circle',
    available: true,
    caption: 'Color gel close-up',
  },
  {
    src: '/studio/backstage-6.jpg',
    alt: 'Black and white portrait beside a sink in the studio restroom',
    available: true,
    caption: 'Black and white portrait on film',
  },
  {
    src: '/studio/studio-action-07.jpg',
    alt: 'Portrait with a diagonal beam of light across the studio wall',
    available: true,
    caption: 'Sunlight sculpted portrait',
  },
  {
    src: '/studio/studio-action-08.jpg',
    alt: 'Full-length fashion portrait in red light with a cast shadow',
    available: true,
    caption: 'Red editorial full-body',
  },
  {
    src: '/studio/studio-action-09.jpg',
    alt: 'Black and white portrait of a model leaning over a chair',
    available: true,
    caption: 'Monochrome seated portrait',
  },
  {
    src: '/studio/studio-action-10.jpg',
    alt: 'Close-up through warm translucent fabric',
    available: true,
    caption: 'Warm veil close-up',
  },
  {
    src: '/studio/studio-action-11.jpg',
    alt: 'Model on the floor in directional studio light',
    available: true,
    caption: 'Directional light floor pose',
  },
  {
    src: '/studio/studio-action-angel-look.jpg',
    alt: 'Concept portrait with large white wings on a pink background',
    available: true,
    caption: 'Concept portrait with styled wings',
  },
  {
    src: '/studio/studio-action-12.jpg',
    alt: 'Winter set with falling snow and skis',
    available: true,
    caption: 'Custom set with practical effects',
  },
  {
    src: '/studio/studio-action-13.jpg',
    alt: 'Monochrome close-up of a man raising one finger',
    available: true,
    caption: 'Classic monochrome portrait',
  },
  {
    src: '/studio/studio-action-14.jpg',
    alt: 'Seated black and white fashion portrait in a dark jacket',
    available: true,
    caption: 'Monochrome editorial chair pose',
  },
  {
    src: '/studio/studio-action-15.jpg',
    alt: 'Woman in a white top in a monochrome editorial portrait',
    available: true,
    caption: 'Automotive monochrome portrait',
  },
  {
    src: '/studio/studio-action-16.jpg',
    alt: 'Close-up with red and blue gels',
    available: true,
    caption: 'Red and blue gel close-up',
  },
  {
    src: '/studio/studio-action-17.jpg',
    alt: 'Reclining portrait against a wall divided by shadow',
    available: true,
    caption: 'Editorial portrait on film',
  },
  {
    src: '/studio/studio-action-projector-blue.jpg',
    alt: 'Blue-lit portrait with red text projected across the face',
    available: true,
    caption: 'Blue projector lighting look',
  },
];
