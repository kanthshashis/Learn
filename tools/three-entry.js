/* The parts of three.js that web/js/scene uses. To change them or to take a new version:
   npm install --no-save three@0.188.0 esbuild
   npx esbuild tools/three-entry.js --bundle --minify --format=esm --outfile=web/vendor/three.js */
export {
  AmbientLight,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
