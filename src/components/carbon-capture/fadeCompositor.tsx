'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, type MutableRefObject } from 'react';
import * as THREE from 'three';

/** Fades whole parts of the model in and out as one flat picture.
 *
 *  Fading a vehicle by lowering each material's opacity can't work: every part
 *  then shows the parts behind it, in whatever order they happen to be sorted,
 *  and the depth setting that hides this has to flip at some opacity, which
 *  shows up as pipes and tanks snapping from see-through to solid. So nothing
 *  here changes opacity. While something is mid-fade the scene is drawn once
 *  without it and once with it, both fully solid, and the two pictures are
 *  blended. At 0 and 1 it is a single ordinary render. */

export type FadeLayer = {
  /** 0 = hidden, 1 = shown */
  amount: () => number;
  show: (on: boolean) => void;
};

/** Every blended picture a set of amounts needs, with its share of the frame.
 *  Layers sharing an amount switch together, so they cost no extra render. */
export function fadePasses(amounts: number[]): { on: boolean[]; weight: number }[] {
  const clamped = amounts.map((a) => (a < 0.002 ? 0 : a > 0.998 ? 1 : a));
  const cuts = [...new Set([0, ...clamped, 1])].sort((a, b) => a - b);
  return cuts.slice(1).map((hi, i) => ({
    on: clamped.map((a) => a >= hi),
    weight: hi - cuts[i],
  }));
}

export function FadeCompositor({
  layers,
}: {
  layers: MutableRefObject<FadeLayer[]>;
}) {
  const quad = useMemo(() => {
    const material = new THREE.ShaderMaterial({
      uniforms: { map: { value: null } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      // a straight copy: the picture is already tone-mapped and colour-converted
      fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = texture2D(map, vUv); }',
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.ConstantAlphaFactor,
      blendDst: THREE.OneMinusConstantAlphaFactor,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    return { scene, material, mesh, camera: new THREE.Camera(), size: new THREE.Vector2() };
  }, []);
  const store = useMemo(() => ({ texture: null as THREE.FramebufferTexture | null, passes: 1 }), []);

  useEffect(
    () => () => {
      store.texture?.dispose();
      quad.material.dispose();
      quad.mesh.geometry.dispose();
    },
    [store, quad],
  );

  // priority 1: takes over rendering from react-three-fiber, after every other
  // frame callback has moved things
  useFrame(({ gl, scene, camera }) => {
    const list = layers.current.filter(Boolean);
    const amounts = list.map((l) => l.amount());
    const passes = fadePasses(amounts);
    if (passes.length === 1) {
      list.forEach((l, i) => l.show(passes[0].on[i]));
      if (store.passes > 1) gl.shadowMap.needsUpdate = true;
      store.passes = 1;
      gl.render(scene, camera);
      return;
    }
    store.passes = passes.length;
    const { width, height } = gl.getDrawingBufferSize(quad.size);
    if (!store.texture || store.texture.image.width !== width || store.texture.image.height !== height) {
      store.texture?.dispose();
      store.texture = new THREE.FramebufferTexture(width, height);
      quad.material.uniforms.map.value = store.texture;
    }
    let done = 0;
    passes.forEach((pass, i) => {
      list.forEach((l, j) => l.show(pass.on[j]));
      // shadows differ between pictures too
      gl.shadowMap.needsUpdate = true;
      gl.render(scene, camera);
      if (i > 0) {
        // mix the running result back over this picture
        quad.material.blendAlpha = done / (done + pass.weight);
        const autoClear = gl.autoClear;
        gl.autoClear = false;
        gl.render(quad.scene, quad.camera);
        gl.autoClear = autoClear;
      }
      done += pass.weight;
      if (i < passes.length - 1) gl.copyFramebufferToTexture(store.texture!);
    });
    // leave things shown if at all visible, for clicks and labels between frames
    list.forEach((l, i) => l.show(amounts[i] >= 0.5));
  }, 1);

  return null;
}
