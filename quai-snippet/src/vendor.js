import * as W from 'three/webgpu'; import * as S from 'three/tsl';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js'; import { denoise } from 'three/addons/tsl/display/DenoiseNode.js'; import { godrays } from 'three/addons/tsl/display/GodraysNode.js';
import { bilateralBlur } from 'three/addons/tsl/display/BilateralBlurNode.js'; import { traa } from 'three/addons/tsl/display/TRAANode.js'; import { bloom } from 'three/addons/tsl/display/BloomNode.js';
window.THREE = { ...W, mergeGeometries, mergeVertices }; window.TSL = S; window.TSLFX = { ao, denoise, godrays, bilateralBlur, traa, bloom };
