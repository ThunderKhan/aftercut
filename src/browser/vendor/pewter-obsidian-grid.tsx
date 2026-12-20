// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Dhileep Kumar GM (Juas.dev).
// User-supplied Pewter Obsidian Grid component, without its demo. See docs/AFTERCUT-SHADER-NOTICES.md.
// --- Component ---
"use client";

import React, { useEffect, useRef } from "react";

export interface ShaderGradientWebGLProps {
  /**
   * @title Component Preset (Best 4 In-Built Presets)
   * @description Select one of the 4 curated In-Built Component presets: preset1 (Default), preset2 (Accordion Comb), preset3 (LED Screen), preset4 (CMYK Print)
   * @section Component Presets
   * @default "preset1"
   */
  preset?: 'preset1' | 'preset2' | 'preset3' | 'preset4';
  /**
   * @title Paused
   * @description Freeze animation playback at the current frame
   * @section Motion & Playback
   * @default false
   */
  paused?: boolean;
  /**
   * @title Palette Color 1
   * @description Palette Color 1 (Palette)
   * @section Palette
   * @control color
   * @default "#080c14"
   */
  color1?: string;
  /**
   * @title Palette Color 2
   * @description Palette Color 2 (Palette)
   * @section Palette
   * @control color
   * @default "#1a4076"
   */
  color2?: string;
  /**
   * @title Palette Color 3
   * @description Palette Color 3 (Palette)
   * @section Palette
   * @control color
   * @default "#3a76bc"
   */
  color3?: string;
  /**
   * @title Palette Color 4
   * @description Palette Color 4 (Palette)
   * @section Palette
   * @control color
   * @default "#84b2e0"
   */
  color4?: string;
  /**
   * @title Palette Color 5
   * @description Palette Color 5 (Palette)
   * @section Palette
   * @control color
   * @default "#e4eef8"
   */
  color5?: string;
  /**
   * @title colorCount (Active Palette Stops)
   * @description colorCount (Active Palette Stops) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @min 1
   * @max 7
   * @step 1
   * @default 5
   */
  colorCount?: number;
  /**
   * @title colorBack (Newsprint / LED Backdrop)
   * @description colorBack (Newsprint / LED Backdrop) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @control color
   * @default "#080c14"
   */
  colorBack?: string;
  /**
   * @title combFrequency (Silk / Accordion Comb Mode)
   * @description combFrequency (Silk / Accordion Comb Mode) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @min 0.4
   * @max 6
   * @step 0.05
   * @default 2.4
   */
  waveFreq?: number;
  /**
   * @title foldDepth (Matrix Wave Amplitude)
   * @description foldDepth (Matrix Wave Amplitude) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @min 0.1
   * @max 3
   * @step 0.02
   * @default 1
   */
  waveAmplitude?: number;
  /**
   * @title gridHarmonics (Secondary Comb Teeth)
   * @description gridHarmonics (Secondary Comb Teeth) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @min 0
   * @max 3
   * @step 0.05
   * @default 1
   */
  pleatHarmonics?: number;
  /**
   * @title dotContrast (Crease & Matrix Contrast)
   * @description dotContrast (Crease & Matrix Contrast) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @min 0.3
   * @max 3
   * @step 0.05
   * @default 1
   */
  ridgeSharpness?: number;
  /**
   * @title distortion (Organic Matrix Warp)
   * @description distortion (Organic Matrix Warp) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @min 0.05
   * @max 2
   * @step 0.02
   * @default 0.62
   */
  turbAmp?: number;
  /**
   * @title swirl (Rotational Halftone Twist)
   * @description swirl (Rotational Halftone Twist) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @min 0
   * @max 4
   * @step 0.05
   * @default 0.5
   */
  warp?: number;
  /**
   * @title ridgeWidth (Crease Bevel Span)
   * @description ridgeWidth (Crease Bevel Span) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @min 0.2
   * @max 2.5
   * @step 0.02
   * @default 1
   */
  bevelWidth?: number;
  /**
   * @title ledBloom (Phosphor Dot Specular)
   * @description ledBloom (Phosphor Dot Specular) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @min 0
   * @max 2
   * @step 0.02
   * @default 0.62
   */
  silkSheen?: number;
  /**
   * @title inkGain (Highlight Rim Boost)
   * @description inkGain (Highlight Rim Boost) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @min 0
   * @max 2
   * @step 0.02
   * @default 0.65
   */
  causticRim?: number;
  /**
   * @title cmykShift (CMYK Registration Offset)
   * @description cmykShift (CMYK Registration Offset) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @min 0
   * @max 1.5
   * @step 0.02
   * @default 0
   */
  dispersion?: number;
  /**
   * @title gridContours (Iso-Matrix Wireframe)
   * @description gridContours (Iso-Matrix Wireframe) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @default false
   */
  edges?: boolean;
  /**
   * @title Grain (Subtle Tactile Texture)
   * @description Grain (Subtle Tactile Texture) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @default true
   */
  grainEnabled?: boolean;
  /**
   * @title Grain Amount (Fine Grain Mix)
   * @description Grain Amount (Fine Grain Mix) (1 · Halftone Dots & CMYK Matrix Fold Props)
   * @section 1 · Halftone Dots & CMYK Matrix Fold Props
   * @min 0
   * @max 1
   * @step 0.01
   * @default 0.28
   */
  grainAmount?: number;
  /**
   * @title speed (Animation Velocity)
   * @description speed (Animation Velocity) (2 · Common Transform & Time Props)
   * @section 2 · Common Transform & Time Props
   * @min 0
   * @max 3
   * @step 0.02
   * @default 0.78
   */
  speed?: number;
  /**
   * @title frame / seed (Phase Seed)
   * @description frame / seed (Phase Seed) (2 · Common Transform & Time Props)
   * @section 2 · Common Transform & Time Props
   * @min 0
   * @max 2000
   * @step 1
   * @default 2414
   */
  seed?: number;
  /**
   * @title scale (Overall Zoom Level)
   * @description scale (Overall Zoom Level) (2 · Common Transform & Time Props)
   * @section 2 · Common Transform & Time Props
   * @min 0.25
   * @max 3
   * @step 0.02
   * @default 0.92
   */
  scale?: number;
  /**
   * @title rotation (Canvas Rotation °)
   * @description rotation (Canvas Rotation °) (2 · Common Transform & Time Props)
   * @section 2 · Common Transform & Time Props
   * @min 0
   * @max 360
   * @step 1
   * @default 0
   */
  rotation?: number;
  /**
   * @title angle (Flow Incidence Angle °)
   * @description angle (Flow Incidence Angle °) (2 · Common Transform & Time Props)
   * @section 2 · Common Transform & Time Props
   * @min -180
   * @max 180
   * @step 1
   * @default -38
   */
  waveAngle?: number;
  /**
   * @title offsetX (Horizontal Center Shift)
   * @description offsetX (Horizontal Center Shift) (2 · Common Transform & Time Props)
   * @section 2 · Common Transform & Time Props
   * @min -1
   * @max 1
   * @step 0.01
   * @default 0
   */
  offsetX?: number;
  /**
   * @title offsetY (Vertical Center Shift)
   * @description offsetY (Vertical Center Shift) (2 · Common Transform & Time Props)
   * @section 2 · Common Transform & Time Props
   * @min -1
   * @max 1
   * @step 0.01
   * @default 0
   */
  offsetY?: number;
  /**
   * @title originY (Horizon / Focal Bias Y)
   * @description originY (Horizon / Focal Bias Y) (2 · Common Transform & Time Props)
   * @section 2 · Common Transform & Time Props
   * @min -0.8
   * @max 0.8
   * @step 0.02
   * @default 0
   */
  distBias?: number;
  /**
   * @title originX (Focal Center Bias X)
   * @description originX (Focal Center Bias X) (2 · Common Transform & Time Props)
   * @section 2 · Common Transform & Time Props
   * @min -0.8
   * @max 0.8
   * @step 0.02
   * @default 0
   */
  centerBiasX?: number;
  /**
   * @title aspectRatio (Anamorphic Stretch X/Y)
   * @description aspectRatio (Anamorphic Stretch X/Y) (2 · Common Transform & Time Props)
   * @section 2 · Common Transform & Time Props
   * @min 0.4
   * @max 2.2
   * @step 0.02
   * @default 1
   */
  aspectStretch?: number;
  /**
   * @title density (Spatial Packing Density)
   * @description density (Spatial Packing Density) (3 · Wave, Shear & Envelope Shaping)
   * @section 3 · Wave, Shear & Envelope Shaping
   * @min 0.2
   * @max 4
   * @step 0.01
   * @default 1.6
   */
  density?: number;
  /**
   * @title waveX (Longitudinal Frequency X)
   * @description waveX (Longitudinal Frequency X) (3 · Wave, Shear & Envelope Shaping)
   * @section 3 · Wave, Shear & Envelope Shaping
   * @min 0.2
   * @max 5
   * @step 0.05
   * @default 1
   */
  waveFreqX?: number;
  /**
   * @title waveY (Transverse Frequency Y)
   * @description waveY (Transverse Frequency Y) (3 · Wave, Shear & Envelope Shaping)
   * @section 3 · Wave, Shear & Envelope Shaping
   * @min 0.2
   * @max 5
   * @step 0.05
   * @default 1
   */
  waveFreqY?: number;
  /**
   * @title spineCurve (S-Curve Spine Arch)
   * @description spineCurve (S-Curve Spine Arch) (3 · Wave, Shear & Envelope Shaping)
   * @section 3 · Wave, Shear & Envelope Shaping
   * @min 0
   * @max 2.5
   * @step 0.02
   * @default 1
   */
  fluteCurve?: number;
  /**
   * @title angle1 (Primary Perspective Skew)
   * @description angle1 (Primary Perspective Skew) (3 · Wave, Shear & Envelope Shaping)
   * @section 3 · Wave, Shear & Envelope Shaping
   * @min -1
   * @max 1
   * @step 0.01
   * @default 0
   */
  angle1?: number;
  /**
   * @title angle2 (Secondary Transverse Skew)
   * @description angle2 (Secondary Transverse Skew) (3 · Wave, Shear & Envelope Shaping)
   * @section 3 · Wave, Shear & Envelope Shaping
   * @min -1
   * @max 1
   * @step 0.01
   * @default 0
   */
  angle2?: number;
  /**
   * @title length (Envelope Span & Reach)
   * @description length (Envelope Span & Reach) (3 · Wave, Shear & Envelope Shaping)
   * @section 3 · Wave, Shear & Envelope Shaping
   * @min 0.1
   * @max 3
   * @step 0.01
   * @default 1.1
   */
  length?: number;
  /**
   * @title blur (Optical Softness & Diffusion)
   * @description blur (Optical Softness & Diffusion) (3 · Wave, Shear & Envelope Shaping)
   * @section 3 · Wave, Shear & Envelope Shaping
   * @min 0
   * @max 1
   * @step 0.01
   * @default 0
   */
  blur?: number;
  /**
   * @title fadeIn (Leading Envelope Taper)
   * @description fadeIn (Leading Envelope Taper) (3 · Wave, Shear & Envelope Shaping)
   * @section 3 · Wave, Shear & Envelope Shaping
   * @min 0
   * @max 1
   * @step 0.01
   * @default 1
   */
  fadeIn?: number;
  /**
   * @title fadeOut (Trailing Falloff Roll)
   * @description fadeOut (Trailing Falloff Roll) (3 · Wave, Shear & Envelope Shaping)
   * @section 3 · Wave, Shear & Envelope Shaping
   * @min 0
   * @max 1
   * @step 0.01
   * @default 0.3
   */
  fadeOut?: number;
  /**
   * @title gradient (Backdrop Color Blend)
   * @description gradient (Backdrop Color Blend) (3 · Wave, Shear & Envelope Shaping)
   * @section 3 · Wave, Shear & Envelope Shaping
   * @min 0
   * @max 1
   * @step 0.01
   * @default 0
   */
  gradient?: number;
  /**
   * @title noiseScale (Turbulence Spatial Frequency)
   * @description noiseScale (Turbulence Spatial Frequency) (4 · Fractal Octaves & 3D Relief)
   * @section 4 · Fractal Octaves & 3D Relief
   * @min 0.2
   * @max 4
   * @step 0.05
   * @default 1
   */
  turbFreq?: number;
  /**
   * @title noiseIterations (Fractal Harmonic Octaves)
   * @description noiseIterations (Fractal Harmonic Octaves) (4 · Fractal Octaves & 3D Relief)
   * @section 4 · Fractal Octaves & 3D Relief
   * @min 1
   * @max 8
   * @step 1
   * @default 4
   */
  turbIter?: number;
  /**
   * @title shadows (Obsidian Valley Trench Depth)
   * @description shadows (Obsidian Valley Trench Depth) (4 · Fractal Octaves & 3D Relief)
   * @section 4 · Fractal Octaves & 3D Relief
   * @min 0
   * @max 1.5
   * @step 0.02
   * @default 0.25
   */
  valleyDepth?: number;
  /**
   * @title innerGlow (Subsurface Core Radiance)
   * @description innerGlow (Subsurface Core Radiance) (4 · Fractal Octaves & 3D Relief)
   * @section 4 · Fractal Octaves & 3D Relief
   * @min 0
   * @max 2
   * @step 0.02
   * @default 0.35
   */
  innerGlow?: number;
  /**
   * @title topologyMode (Shader Topology Engine)
   * @description topologyMode (Shader Topology Engine) (4 · Fractal Octaves & 3D Relief)
   * @section 4 · Fractal Octaves & 3D Relief
   * @default 17
   */
  loop?: number;
  /**
   * @title mousePush (Interactive Cursor Force)
   * @description mousePush (Interactive Cursor Force) (5 · Cursor Physics & Oklab Grade)
   * @section 5 · Cursor Physics & Oklab Grade
   * @min 0
   * @max 2
   * @step 0.05
   * @default 0.75
   */
  mousePush?: number;
  /**
   * @title mouseRadius (Interactive Cursor Radius)
   * @description mouseRadius (Interactive Cursor Radius) (5 · Cursor Physics & Oklab Grade)
   * @section 5 · Cursor Physics & Oklab Grade
   * @min 0.1
   * @max 1.5
   * @step 0.05
   * @default 0.65
   */
  mouseRadius?: number;
  /**
   * @title contrast (Native Oklab Contrast)
   * @description contrast (Native Oklab Contrast) (5 · Cursor Physics & Oklab Grade)
   * @section 5 · Cursor Physics & Oklab Grade
   * @min 0.5
   * @max 2
   * @step 0.02
   * @default 1.08
   */
  contrast?: number;
  /**
   * @title saturation (Native Chroma Saturation)
   * @description saturation (Native Chroma Saturation) (5 · Cursor Physics & Oklab Grade)
   * @section 5 · Cursor Physics & Oklab Grade
   * @min 0.2
   * @max 2.2
   * @step 0.02
   * @default 1.12
   */
  saturation?: number;
  /**
   * @title exposure (Native Luminous Exposure)
   * @description exposure (Native Luminous Exposure) (5 · Cursor Physics & Oklab Grade)
   * @section 5 · Cursor Physics & Oklab Grade
   * @min 0.4
   * @max 2
   * @step 0.02
   * @default 1.05
   */
  exposure?: number;
  /**
   * @title Enable juas.dev Studio Props
   * @description Enable juas.dev Studio Props (juas.dev · Master Switch)
   * @section juas.dev · Master Switch
   * @default false
   */
  juasEnabled?: boolean;
  /**
   * @title juas.dev · Time Velocity Multiplier
   * @description juas.dev · Time Velocity Multiplier (juas.dev · Camera & Time Rig)
   * @section juas.dev · Camera & Time Rig
   * @min 0
   * @max 3
   * @step 0.05
   * @default 1
   */
  juasTimeSpeed?: number;
  /**
   * @title juas.dev · Phase Scrub Offset
   * @description juas.dev · Phase Scrub Offset (juas.dev · Camera & Time Rig)
   * @section juas.dev · Camera & Time Rig
   * @min 0
   * @max 60
   * @step 0.25
   * @default 0
   */
  juasTimeOffset?: number;
  /**
   * @title juas.dev · Camera Lens Zoom
   * @description juas.dev · Camera Lens Zoom (juas.dev · Camera & Time Rig)
   * @section juas.dev · Camera & Time Rig
   * @min 0.35
   * @max 3
   * @step 0.02
   * @default 1
   */
  juasZoom?: number;
  /**
   * @title juas.dev · Canvas Rotation (°)
   * @description juas.dev · Canvas Rotation (°) (juas.dev · Camera & Time Rig)
   * @section juas.dev · Camera & Time Rig
   * @min -180
   * @max 180
   * @step 1
   * @default 0
   */
  juasRotate?: number;
  /**
   * @title juas.dev · Camera Pan X
   * @description juas.dev · Camera Pan X (juas.dev · Camera & Time Rig)
   * @section juas.dev · Camera & Time Rig
   * @min -1
   * @max 1
   * @step 0.02
   * @default 0
   */
  juasPanX?: number;
  /**
   * @title juas.dev · Camera Pan Y
   * @description juas.dev · Camera Pan Y (juas.dev · Camera & Time Rig)
   * @section juas.dev · Camera & Time Rig
   * @min -1
   * @max 1
   * @step 0.02
   * @default 0
   */
  juasPanY?: number;
  /**
   * @title juas.dev · Kaleidoscope Mirror Slices
   * @description juas.dev · Kaleidoscope Mirror Slices (juas.dev · Spatial Warp & Geometry)
   * @section juas.dev · Spatial Warp & Geometry
   * @min 0
   * @max 12
   * @step 1
   * @default 0
   */
  juasKaleido?: number;
  /**
   * @title juas.dev · Polar Tunnel Projection
   * @description juas.dev · Polar Tunnel Projection (juas.dev · Spatial Warp & Geometry)
   * @section juas.dev · Spatial Warp & Geometry
   * @min 0
   * @max 1
   * @step 0.02
   * @default 0
   */
  juasPolarWrap?: number;
  /**
   * @title juas.dev · Shockwave Ripple Depth
   * @description juas.dev · Shockwave Ripple Depth (juas.dev · Spatial Warp & Geometry)
   * @section juas.dev · Spatial Warp & Geometry
   * @min 0
   * @max 1
   * @step 0.02
   * @default 0
   */
  juasRippleAmp?: number;
  /**
   * @title juas.dev · Shockwave Ripple Frequency
   * @description juas.dev · Shockwave Ripple Frequency (juas.dev · Spatial Warp & Geometry)
   * @section juas.dev · Spatial Warp & Geometry
   * @min 1
   * @max 20
   * @step 0.25
   * @default 6
   */
  juasRippleFreq?: number;
  /**
   * @title juas.dev · Mosaic Pixelation Grid
   * @description juas.dev · Mosaic Pixelation Grid (juas.dev · Spatial Warp & Geometry)
   * @section juas.dev · Spatial Warp & Geometry
   * @min 0
   * @max 1
   * @step 0.02
   * @default 0
   */
  juasPixelate?: number;
  /**
   * @title juas.dev · Scanline Glitch Slice
   * @description juas.dev · Scanline Glitch Slice (juas.dev · Spatial Warp & Geometry)
   * @section juas.dev · Spatial Warp & Geometry
   * @min 0
   * @max 1
   * @step 0.02
   * @default 0
   */
  juasGlitch?: number;
  /**
   * @title juas.dev · Prism RGB Aberration
   * @description juas.dev · Prism RGB Aberration (juas.dev · Halftone, Grain & Lens FX)
   * @section juas.dev · Halftone, Grain & Lens FX
   * @min 0
   * @max 1.5
   * @step 0.02
   * @default 0.22
   */
  juasChromaSplit?: number;
  /**
   * @title juas.dev · Tactile Halftone Matrix
   * @description juas.dev · Tactile Halftone Matrix (juas.dev · Halftone, Grain & Lens FX)
   * @section juas.dev · Halftone, Grain & Lens FX
   * @min 0
   * @max 1
   * @step 0.02
   * @default 0
   */
  juasHalftone?: number;
  /**
   * @title juas.dev · Halftone Cell Pitch (px)
   * @description juas.dev · Halftone Cell Pitch (px) (juas.dev · Halftone, Grain & Lens FX)
   * @section juas.dev · Halftone, Grain & Lens FX
   * @min 2
   * @max 10
   * @step 0.25
   * @default 3.5
   */
  juasHalftonePitch?: number;
  /**
   * @title juas.dev · CRT Phosphor Scanlines
   * @description juas.dev · CRT Phosphor Scanlines (juas.dev · Halftone, Grain & Lens FX)
   * @section juas.dev · Halftone, Grain & Lens FX
   * @min 0
   * @max 1
   * @step 0.02
   * @default 0
   */
  juasScanlines?: number;
  /**
   * @title juas.dev · 35mm Silver Film Grain
   * @description juas.dev · 35mm Silver Film Grain (juas.dev · Halftone, Grain & Lens FX)
   * @section juas.dev · Halftone, Grain & Lens FX
   * @min 0
   * @max 1
   * @step 0.02
   * @default 0.14
   */
  juasGrain?: number;
  /**
   * @title juas.dev · Optical Lens Vignette
   * @description juas.dev · Optical Lens Vignette (juas.dev · Halftone, Grain & Lens FX)
   * @section juas.dev · Halftone, Grain & Lens FX
   * @min 0
   * @max 1.5
   * @step 0.02
   * @default 0.28
   */
  juasVignette?: number;
  /**
   * @title juas.dev · Anamorphic Highlight Bloom
   * @description juas.dev · Anamorphic Highlight Bloom (juas.dev · Color & Mastering Grade)
   * @section juas.dev · Color & Mastering Grade
   * @min 0
   * @max 1.5
   * @step 0.02
   * @default 0.25
   */
  juasBloom?: number;
  /**
   * @title juas.dev · Oklch Hue Shift (°)
   * @description juas.dev · Oklch Hue Shift (°) (juas.dev · Color & Mastering Grade)
   * @section juas.dev · Color & Mastering Grade
   * @min -180
   * @max 180
   * @step 1
   * @default 0
   */
  juasHueShift?: number;
  /**
   * @title juas.dev · Selective Chroma Vibrance
   * @description juas.dev · Selective Chroma Vibrance (juas.dev · Color & Mastering Grade)
   * @section juas.dev · Color & Mastering Grade
   * @min 0
   * @max 2.5
   * @step 0.02
   * @default 1.12
   */
  juasVibrance?: number;
  /**
   * @title juas.dev · Midtone Gamma Curve
   * @description juas.dev · Midtone Gamma Curve (juas.dev · Color & Mastering Grade)
   * @section juas.dev · Color & Mastering Grade
   * @min 0.4
   * @max 2.2
   * @step 0.02
   * @default 1
   */
  juasGamma?: number;
  /**
   * @title juas.dev · Tonal Posterize Steps
   * @description juas.dev · Tonal Posterize Steps (juas.dev · Color & Mastering Grade)
   * @section juas.dev · Color & Mastering Grade
   * @min 0
   * @max 32
   * @step 1
   * @default 0
   */
  juasPosterize?: number;
  className?: string;
  style?: React.CSSProperties;
}

const VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_position;
out vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = "#version 300 es\nprecision highp float;\nprecision highp int;\n#define LOCKED_MODE 17\n\nin vec2 v_uv;\nout vec4 fragColor;\n\nuniform vec2 u_resolution;\nuniform float u_time;\nuniform float u_deltaTime;\nuniform float u_pixelRatio;\nuniform vec4 u_mousePosition;\nuniform float u_mouseHover;\n\nuniform sampler2D u_push_buffer;\n\n// Shared Palette & Seed Uniforms\nuniform vec4 u_colors[8];\nuniform int u_colors_length;\nuniform float u_seed;\nuniform float u_speed;\n\n// Orbs / Rings & Louvre / Bands Uniforms\nuniform float u_ephemeralAmp;\nuniform float u_lensScale;\nuniform float u_edgeDisp;\nuniform float u_causticRim;\nuniform float u_orbHarmonics;\nuniform float u_ringSpacing;\nuniform float u_ringRadius;\nuniform float u_ringWarpStrength;\nuniform float u_ringDispersion;\nuniform float u_lensSpacingX;\nuniform float u_lensSpacingY;\nuniform float u_bandAngle;\nuniform float u_fluteCurve;\nuniform float u_lensRadius;\nuniform float u_dispersionStrength;\n\n// Aurora Ribbon / Gradient Wave Uniforms\nuniform float u_waveSpeed;\nuniform float u_waveFreqX;\nuniform float u_waveFreqY;\nuniform float u_waveAngle;\nuniform float u_waveAmplitude;\nuniform float u_pleatHarmonics;\nuniform float u_maskSoftness;\nuniform float u_blendAmount;\nuniform float u_silkSheen;\n\n// Pearl Foil / V2 Holo & Plasma Velvet / Liquid Gradient Uniforms\nuniform float u_scale;\nuniform float u_turbAmp;\nuniform float u_turbFreq;\nuniform float u_turbIter;\nuniform float u_warp;\nuniform float u_fringeFreq;\nuniform float u_iter;\nuniform float u_bandSpread;\nuniform float u_pearlSheen;\nuniform float u_noise;\nuniform float u_bumpStrength;\nuniform float u_ambient;\nuniform float u_saturation;\nuniform float u_exposure;\nuniform float u_contrast;\nuniform float u_waveFreq;\nuniform float u_distBias;\nuniform float u_jellify;\nuniform float u_loop;\nuniform float u_dispersion;\nuniform float u_ditherMode;\nuniform float u_dither;\nuniform float u_mousePush;\nuniform float u_mouseRadius;\nuniform float u_mouseStretch;\nuniform float u_mousePersist;\n\n// Extended Built-In Component Optical & Spatial Uniforms\nuniform float u_centerBiasX;\nuniform float u_aspectStretch;\nuniform float u_ridgeSharpness;\nuniform float u_valleyDepth;\nuniform float u_bevelWidth;\nuniform float u_innerGlow;\n\n// 14 Paper Shaders (shaders.paper.design) Structural & Panel Uniforms\nuniform float u_colorCount;\nuniform vec4 u_colorBack;\nuniform float u_density;\nuniform float u_angle1;\nuniform float u_angle2;\nuniform float u_length;\nuniform float u_edges;\nuniform float u_grainEnabled;\nuniform float u_grainAmount;\nuniform float u_blur;\nuniform float u_fadeIn;\nuniform float u_fadeOut;\nuniform float u_gradient;\nuniform float u_rotation;\nuniform float u_offsetX;\nuniform float u_offsetY;\n\n// 24 juas.dev Studio Optical & Post-FX Uniforms (OFF by default via u_juasEnabled)\nuniform float u_juasEnabled;\nuniform float u_juasTimeSpeed;\nuniform float u_juasTimeOffset;\nuniform float u_juasZoom;\nuniform float u_juasRotate;\nuniform float u_juasPanX;\nuniform float u_juasPanY;\nuniform float u_juasKaleido;\nuniform float u_juasPolarWrap;\nuniform float u_juasRippleAmp;\nuniform float u_juasRippleFreq;\nuniform float u_juasPixelate;\nuniform float u_juasGlitch;\nuniform float u_juasChromaSplit;\nuniform float u_juasHalftone;\nuniform float u_juasHalftonePitch;\nuniform float u_juasScanlines;\nuniform float u_juasGrain;\nuniform float u_juasVignette;\nuniform float u_juasBloom;\nuniform float u_juasHueShift;\nuniform float u_juasVibrance;\nuniform float u_juasGamma;\nuniform float u_juasPosterize;\n\n// Universal GPU Enter & Dual-Type Ending Transition Uniforms (0.0 = idle fast-path)\nuniform float u_transEnterHide;\nuniform float u_transEnterStyle;\nuniform float u_transExitProgress;\nuniform float u_transExitType;\nuniform float u_transExitStyle;\nuniform float u_transOrigin;\nuniform float u_transIntensity;\nuniform vec4  u_transBgColor;\n\nvec2 _sg_uv;\n#define v_uv _sg_uv\n#define main _sg_shaderMain\n\n\nconst float PI = 3.14159265359;\nconst float TAU = 6.28318530718;\n\nuvec3 pcg3dHash(uvec3 v) {\n    v = v * 1664525u + 1013904223u;\n    v.x += v.y * v.z;\n    v.y += v.z * v.x;\n    v.z += v.x * v.y;\n    v ^= v >> 16u;\n    v.x += v.y * v.z;\n    v.y += v.z * v.x;\n    v.z += v.x * v.y;\n    return v;\n}\n\nvec3 toLinear(vec3 c) {\n    c = max(c, 0.0);\n    return c * c * (0.75 + 0.25 * c);\n}\n\nvec3 toSrgb(vec3 c) {\n    c = clamp(c, 0.0, 1.0);\n    vec3 sq = sqrt(c);\n    return mix(sq, sqrt(sq), 0.14);\n}\n\nfloat cbrtFast(float x) {\n    if (x <= 0.0) return 0.0;\n    float r = sqrt(x);\n    float y = mix(r, sqrt(r), 0.34);\n    y = (2.0 * y + x / max(y * y, 1e-6)) * 0.3333333;\n    return y;\n}\n\nvec3 linearToOklab(vec3 c) {\n    float l = cbrtFast(0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b);\n    float m = cbrtFast(0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b);\n    float s = cbrtFast(0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b);\n    return vec3(\n        0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,\n        1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,\n        0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s\n    );\n}\n\nvec3 oklabToLinear(vec3 c) {\n    float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;\n    float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;\n    float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;\n    l = l * l * l;\n    m = m * m * m;\n    s = s * s * s;\n    return vec3(\n        +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,\n        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,\n        -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s\n    );\n}\n\n// Perceptual Oklch -> Linear RGB (zero pow() calls)\nvec3 oklchToLinear(float L, float C, float h) {\n    float a = C * cos(h), b = sin(h) * C;\n    float l_ = L + 0.3963377774 * a + 0.2158037573 * b;\n    float m_ = L - 0.1055613458 * a - 0.0638541728 * b;\n    float s_ = L - 0.0894841775 * a - 1.2914855480 * b;\n    vec3 lms = vec3(l_, m_, s_);\n    lms = lms * lms * lms;\n    return mat3(4.0767416621, -1.2684380046, -0.0041960863,\n                -3.3077115913, 2.6097574011, -0.7034186147,\n                0.2309699292, -0.3413193965, 1.7076147010) * lms;\n}\n\n// Temporal Blue Noise anti-banding dither\nfloat blueNoise(vec2 p, float frame) {\n    p += 5.588238 * mod(frame, 64.0);\n    return fract(52.9829189 * fract(0.06711056 * p.x + 0.00583715 * p.y));\n}\n\n// 3-directional harmonic liquidFlow wave displacement\nvec2 liquidFlow(vec2 p, float t) {\n    vec2 drift = vec2(p.y * 3.1 + t * 0.21, p.x * 2.7 - t * 0.17);\n    vec2 q = p + 0.22 * sin(drift);\n    vec2 bend = 0.22 * vec2(3.1, 2.7) * cos(drift);\n    vec2 d0 = vec2(0.94, 0.342);\n    vec2 d1 = vec2(-0.6, 0.8);\n    vec2 d2 = vec2(0.28, 0.96);\n    vec2 g = 0.38 * cos(dot(q, d0) * 10.0 - t * 0.65) * d0;\n    g += 0.24 * cos(dot(q, d1) * 16.0 - t * 0.83 + 2.1) * d1;\n    g += 0.12 * cos(dot(q, d2) * 23.0 - t * 1.1 + 4.3) * d2;\n    return vec2(g.x + g.y * bend.y, g.y + g.x * bend.x);\n}\n\n// ACES Filmic Tone Mapping\nvec3 acesFilmic(vec3 color) {\n    vec3 x = max(color, 0.0);\n    vec3 mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);\n    return pow(clamp(mapped, 0.0, 1.0), vec3(0.85, 0.92, 0.98));\n}\n\nvec3 g_stopSrgb[8];\nvec3 g_stopLin[8];\nvec3 g_stopLab[8];\nint g_activeStopCount = 1;\n\nvec3 getColorStop(int idx) {\n    if (u_colors_length < 1) return vec3(0.0);\n    int activeLim = max(1, min(u_colors_length, int(round(max(u_colorCount, 1.0)))));\n    int safeIdx = clamp(idx, 0, activeLim - 1);\n    return u_colors[safeIdx].rgb;\n}\n\nvoid initPaletteStops(int count) {\n    g_activeStopCount = max(1, min(count, int(round(max(u_colorCount, 1.0)))));\n    for (int i = 0; i < 8; i++) {\n        if (i >= g_activeStopCount) break;\n        vec3 s = u_colors[i].rgb;\n        vec3 lin = toLinear(s);\n        g_stopSrgb[i] = s;\n        g_stopLin[i] = lin;\n        g_stopLab[i] = linearToOklab(lin);\n    }\n    for (int i = g_activeStopCount; i < 8; i++) {\n        int fallbackIdx = max(0, g_activeStopCount - 1);\n        g_stopSrgb[i] = g_stopSrgb[fallbackIdx];\n        g_stopLin[i] = g_stopLin[fallbackIdx];\n        g_stopLab[i] = g_stopLab[fallbackIdx];\n    }\n}\n\n// Ultra-fast branchless linear stop interpolation for inner caustic/fold loops (3x faster than paletteSmooth)\nvec3 paletteFastLinear(float k) {\n    float t = clamp(k, 0.0, 1.0);\n    return mix(\n        mix(g_stopLin[1], g_stopLin[2], clamp(t * 2.0, 0.0, 1.0)),\n        mix(g_stopLin[3], g_stopLin[4], clamp(t * 2.0 - 1.0, 0.0, 1.0)),\n        smoothstep(0.22, 0.78, t)\n    );\n}\n\nvec3 paletteSmooth(float t, int count) {\n    int activeLim = max(1, min(count, g_activeStopCount));\n    if (activeLim < 1) return vec3(0.0);\n    if (activeLim < 2) return g_stopSrgb[0];\n    float scaled = clamp(t, 0.0, 1.0) * float(activeLim - 1);\n    int idx = clamp(int(floor(scaled)), 0, activeLim - 2);\n    float localT = clamp(scaled - float(idx), 0.0, 1.0);\n    localT = localT * localT * (3.0 - 2.0 * localT);\n    vec3 s0 = g_stopSrgb[idx];\n    vec3 s1 = g_stopSrgb[idx + 1];\n    vec3 lab0 = g_stopLab[idx];\n    vec3 lab1 = g_stopLab[idx + 1];\n    vec3 labMix = mix(lab0, lab1, localT);\n    // Perceptual chroma preservation so complementary hue transitions stay vibrant & jewel-like\n    float c0 = length(lab0.yz);\n    float c1 = length(lab1.yz);\n    float curC = length(labMix.yz);\n    float targetC = mix(c0, c1, localT) * (1.0 + 0.22 * sin(localT * PI));\n    if (curC > 0.0001) {\n        labMix.yz *= mix(1.0, targetC / curC, 0.72);\n    }\n    vec3 mixedLin = clamp(oklabToLinear(labMix), 0.0, 1.0);\n    return mix(mix(s0, s1, localT), toSrgb(mixedLin), 0.78);\n}\n\nmat2 rot2(float a) {\n    float c = cos(a), s = sin(a);\n    return mat2(c, -s, s, c);\n}\n\nfloat hash21(vec2 p, float seed) {\n    uvec3 h = pcg3dHash(uvec3(ivec2(floor(p)) + 8192, int(abs(seed) + 17.0)));\n    return float(h.x) / float(0xFFFFFFFFu);\n}\n\nfloat organicNoise2D(vec2 p, float seed) {\n    vec2 i = floor(p);\n    vec2 f = fract(p);\n    vec2 u = f * f * (3.0 - 2.0 * f);\n    float a = hash21(i, seed);\n    float b = hash21(i + vec2(1.0, 0.0), seed);\n    float c = hash21(i + vec2(0.0, 1.0), seed);\n    float d = hash21(i + vec2(1.0, 1.0), seed);\n    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);\n}\n\nfloat fbm3(vec2 p, float seed) {\n    float v = 0.0;\n    float a = 0.52;\n    mat2 m = mat2(0.80, -0.60, 0.60, 0.80);\n    for (int i = 0; i < 3; i++) {\n        v += a * organicNoise2D(p, seed + float(i) * 19.3);\n        p = m * p * 2.04 + vec2(13.7, 7.3);\n        a *= 0.48;\n    }\n    return v;\n}\n\nvec3 mixOklab(vec3 a, vec3 b, float k) {\n    float t = clamp(k, 0.0, 1.0);\n    vec3 la = linearToOklab(toLinear(clamp(a, 0.0, 1.0)));\n    vec3 lb = linearToOklab(toLinear(clamp(b, 0.0, 1.0)));\n    vec3 lm = mix(la, lb, t);\n    float ca = length(la.yz);\n    float cb = length(lb.yz);\n    float cm = length(lm.yz);\n    float targetC = mix(ca, cb, t) * (1.0 + 0.14 * sin(t * PI));\n    if (cm > 0.0005 && max(ca, cb) > 0.018) {\n        lm.yz *= mix(1.0, targetC / cm, 0.56);\n    }\n    vec3 srgbOk = toSrgb(clamp(oklabToLinear(lm), 0.0, 1.0));\n    return mix(mix(a, b, t), srgbOk, 0.84);\n}\n\nfloat gradientoraHash2D(vec2 p) {\n    uvec3 h = pcg3dHash(uvec3(uvec2(ivec2(floor(p)) + 32768), 19937u));\n    return float(h.x) / float(0xFFFFFFFFu);\n}\n\n/**\n * Gradientora 3D Shader Scattered RGB Micro-Dot Channel Evaluator\n * Evaluates a rotated 2D micro-dot lattice with angular cell scatter (scatter = 1.0)\n * and perceptual dot sizing pow(channel, 1.125) so pure blacks stay 0 and highlights stay 1.\n */\nfloat gradientoraDotChannel(vec2 fragCoord, float channelVal, float angle, float radius) {\n    float c = cos(angle);\n    float s = sin(angle);\n    vec2 lp = mat2(c, s, -s, c) * fragCoord / radius;\n    vec2 baseCell = round(lp);\n    float rad = pow(clamp(channelVal, 0.0, 1.0), 1.08) * radius;\n    float aa = radius * 0.86;\n    float res = 0.0;\n    for (int j = 0; j < 4; j++) {\n        vec2 offset = vec2(float(j & 1) - 0.5, float((j >> 1) & 1) - 0.5);\n        vec2 cellCenter = baseCell + offset;\n        float offAngle = gradientoraHash2D(cellCenter) * TAU;\n        vec2 jitter = vec2(cos(offAngle), sin(offAngle)) * 0.25;\n        vec2 pt = (cellCenter + jitter) * radius;\n        vec2 screenPt = mat2(c, -s, s, c) * pt;\n        float d = distance(fragCoord, screenPt);\n        res += clamp((rad - d) / aa, 0.0, 1.0);\n    }\n    return clamp(res, 0.0, 1.0);\n}\n\n/**\n * Gradientora Tactile Grain (\"Adds subtle texture so gradients feel richer and less flat.\")\n * Combines 3-angle scattered RGB micro-dots (15 deg R, 30 deg B, 45 deg G) with 1px triangular-PDF\n * micro-tooth, perceptual sqrt(grainAmount) blending, and dark-palette protection (luma < 0.12).\n */\nvec3 applyGradientoraGrain(vec3 col, vec2 fragCoord, float grainAmt) {\n    float amt = clamp(grainAmt, 0.0, 1.0);\n    if (amt <= 0.001) return col;\n    vec3 safeCol = clamp(col, 0.0, 1.0);\n    float luma = dot(safeCol, vec3(0.2126, 0.7152, 0.0722));\n\n    float dotRadius = 1.05;\n    vec3 dotCol = vec3(\n        gradientoraDotChannel(fragCoord, safeCol.r, 0.2617993878, dotRadius),\n        gradientoraDotChannel(fragCoord, safeCol.g, 0.7853981634, dotRadius),\n        gradientoraDotChannel(fragCoord, safeCol.b, 0.5235987756, dotRadius)\n    );\n\n    uvec3 h = pcg3dHash(uvec3(uvec2(fragCoord), uint(abs(u_seed) + 4099.0)));\n    float r1 = float(h.x) / float(0xFFFFFFFFu);\n    float r2 = float(h.y) / float(0xFFFFFFFFu);\n    float triFine = (r1 + r2) - 1.0;\n\n    float midtoneBell = 4.0 * luma * (1.0 - luma);\n    float curve = 0.025 * amt + 0.075 * amt * sqrt(amt);\n    float darkGuard = mix(0.38, 1.0, smoothstep(0.03, 0.16, luma));\n    float dotBlend = curve * darkGuard * (0.42 + 0.58 * midtoneBell);\n\n    vec3 grained = mix(safeCol, dotCol, dotBlend);\n    grained += triFine * (0.026 * amt * darkGuard * (0.35 + 0.65 * midtoneBell));\n    return clamp(grained, 0.0, 1.0);\n}\n\nfloat analogFilmGrain(vec2 fragCoord, float seed, float luma) {\n    // High-definition 1px zero-clump perceptual tactile micro-grain (gated by u_grainEnabled & u_grainAmount)\n    if (u_grainEnabled < 0.5 || u_grainAmount <= 0.001) return 0.0;\n    uvec3 h = pcg3dHash(uvec3(uvec2(fragCoord), uint(abs(seed) + 131.0)));\n    float r1 = float(h.x) / float(0xFFFFFFFFu);\n    float r2 = float(h.y) / float(0xFFFFFFFFu);\n    float triFine = (r1 + r2) - 1.0;\n    float midtoneBell = 4.0 * clamp(luma, 0.0, 1.0) * (1.0 - clamp(luma, 0.0, 1.0));\n    float darkGuard = mix(0.38, 1.0, smoothstep(0.03, 0.16, luma));\n    float scaleAmt = clamp(u_grainAmount / 0.28, 0.0, 2.0);\n    return triFine * 0.22 * (0.35 + 0.65 * midtoneBell) * darkGuard * scaleAmt;\n}\n\n/**\n * Paper Shaders (shaders.paper.design/color-panels) 3D Panel, Glass, Column & Radial Fan Engine\n * Driven by: u_colorCount, u_colorBack, u_density, u_angle1, u_angle2, u_length,\n *            u_edges, u_blur, u_fadeIn, u_fadeOut, u_gradient, u_rotation, u_offsetX, u_offsetY\n */\nvec3 evalPaperShadersPanels(vec2 uv, float aspect, float t, int count, vec3 baseCol, float baseMetric) {\n    int activeCount = max(1, min(count, int(round(max(u_colorCount, 1.0)))));\n    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);\n    vec2 originShift = vec2(u_offsetX * 0.92, -u_offsetY * 0.68);\n    vec2 dp = p - originShift;\n    float rotRad = -u_rotation * 0.01745329;\n    vec2 qp = rot2(rotRad) * (dp / max(u_scale, 0.2));\n\n    vec3 backCol = u_colorBack.rgb;\n\n    // 1. Radial Corner Laser Fan (Opening preset: angle1 < -0.35 && angle2 < -0.35)\n    float fanTrigger = smoothstep(-0.20, -0.75, min(u_angle1, u_angle2));\n    vec3 fanResult = backCol;\n    if (fanTrigger > 0.001) {\n        vec2 fanP = rot2(rotRad) * ((p - originShift) / max(u_scale * 0.52, 0.18));\n        float theta = atan(fanP.y, fanP.x);\n        float rad = length(fanP);\n        float bladeFreq = max(1.5, u_density * 3.8);\n        float phase = (theta / TAU) * bladeFreq - t * 0.18;\n        float wFract = fract(phase);\n        int bIdx = int(mod(floor(phase) + 64.0, 64.0));\n\n        float leadSoft = 0.008 + u_blur * 0.18;\n        float leadEdge = smoothstep(0.0, leadSoft, wFract);\n        float trailPow = mix(0.65, 2.25, clamp(u_fadeOut, 0.0, 1.0));\n        float trailFade = pow(clamp(1.0 - wFract, 0.0, 1.0), trailPow);\n\n        float reach = max(u_length * 2.1, 0.18);\n        float radIn = smoothstep(0.0, 0.02 + u_fadeIn * 0.25, rad);\n        float radOut = smoothstep(reach + 0.35 + u_blur * 0.45, reach * (0.28 + 0.45 * (1.0 - u_fadeOut)), rad);\n        float wedgeAlpha = clamp(leadEdge * trailFade * radIn * radOut, 0.0, 1.0);\n\n        vec3 bladeStop = (activeCount == 1)\n            ? getColorStop(0)\n            : getColorStop(bIdx % activeCount);\n        vec3 tintedBlade = mix(bladeStop, baseCol, 0.16 * (1.0 - step(1.5, float(activeCount))));\n        fanResult = mix(backCol, tintedBlade, wedgeAlpha);\n\n        if (u_edges > 0.5) {\n            float eLine = exp(-pow(min(wFract, 1.0 - wFract) / (0.012 + u_blur * 0.02), 2.0)) * radOut;\n            fanResult += mix(bladeStop, vec3(1.0), 0.35) * eLine * 0.85;\n        }\n    }\n\n    // 2. Full-Bleed Soft-Diffused Atmospheric Columns (Gradient preset: u_gradient > 0.15 or u_length > 2.0)\n    float gradTrigger = clamp(max(u_gradient * 1.25, smoothstep(1.8, 2.8, u_length) * 0.85), 0.0, 1.0);\n    vec3 gradResult = backCol;\n    if (gradTrigger > 0.001) {\n        float colRot = (u_rotation - 270.0) * 0.01745329;\n        vec2 cp = rot2(colRot) * ((p - vec2(u_offsetX * 0.45, u_offsetY * 0.45)) / max(u_scale * 0.58, 0.2));\n        float skewX = cp.x * max(u_density, 0.4) * 1.15 + (u_angle1 - 0.35) * cp.y * 0.26 + 0.09 * sin(cp.y * 1.5 + t * 0.42);\n        float colSoft = 0.22 + u_blur * 0.55;\n        vec3 accumCol = backCol;\n        for (int k = 0; k < 6; k++) {\n            float fk = float(k);\n            float slot = -1.25 + fk * 0.52 + 0.14 * sin(t * 0.38 + fk * 1.35);\n            float distC = abs(skewX - slot);\n            float colMask = exp(-pow(distC / max(colSoft, 0.08), 1.85));\n            float vSpan = smoothstep(u_length * 0.85 + 0.4, 0.1, abs(cp.y));\n            vec3 cStop = getColorStop((k + 1) % max(1, activeCount));\n            accumCol = mix(accumCol, cStop, clamp(colMask * vSpan * (0.68 + 0.28 * u_fadeIn), 0.0, 0.94));\n        }\n        gradResult = mix(accumCol, baseCol, 0.15 * (1.0 - u_gradient));\n    }\n\n    // 3. 3D Perspective Translucent Glass Cards & Carousel Fins (Default & Glass presets)\n    vec3 cardAccum = backCol;\n    float totalCardCoverage = 0.0;\n    for (int i = 0; i < 7; i++) {\n        float fi = float(i);\n        float normI = fract(fi / 7.0 + t * 0.055);\n        float symSlot = (normI - 0.5) * 2.0; // -1..1 across carousel\n        float spacing = 1.18 / max(u_density * 0.55, 0.32);\n\n        vec2 cardCenter = vec2(symSlot * spacing * 0.62, symSlot * u_angle2 * 0.28);\n        vec2 rel = qp - cardCenter;\n\n        // 3D perspective skew & foreshortening from angle1, angle2, and carousel slot\n        float tiltX = u_angle1 * 0.72 + symSlot * 0.28;\n        float tiltY = u_angle2 * 0.48 - symSlot * 0.18;\n        vec2 local = vec2(rel.x + rel.y * tiltX, rel.y + rel.x * tiltY);\n\n        float cardHalfW = (0.22 + 0.12 * abs(symSlot)) / max(u_density * 0.42, 0.35);\n        float cardHalfH = (0.38 * max(u_length, 0.2)) * (1.0 - 0.16 * symSlot * local.x);\n        vec2 halfDim = vec2(cardHalfW, max(cardHalfH, 0.08));\n\n        vec2 dBox = abs(local) - halfDim;\n        float sdf = length(max(dBox, 0.0)) + min(max(dBox.x, dBox.y), 0.0);\n\n        float edgeBlur = 0.004 + u_blur * 0.075;\n        float inside = smoothstep(edgeBlur, -edgeBlur, sdf);\n\n        float uCoord = clamp((local.x / max(halfDim.x, 0.01)) * 0.5 + 0.5, 0.0, 1.0);\n        if (symSlot < 0.0) uCoord = 1.0 - uCoord;\n        float leadEnv = smoothstep(0.0, max(0.04, (1.0 - u_fadeIn) * 0.65), uCoord);\n        float trailEnv = pow(clamp(1.0 - uCoord * (1.0 - u_fadeOut * 0.45), 0.0, 1.0), 1.35);\n        float fillAlpha = inside * leadEnv * trailEnv * (u_edges > 0.5 ? 0.44 : 0.78);\n\n        vec3 cardColor = getColorStop(i % activeCount);\n        cardColor = mix(cardColor, baseCol, 0.14);\n\n        // Translucent glass alpha composite\n        cardAccum = mix(cardAccum, cardColor, clamp(fillAlpha, 0.0, 0.92));\n        cardAccum += cardColor * fillAlpha * 0.24;\n\n        // Crisp glowing neon wireframe border when edges is enabled (Glass preset!)\n        if (u_edges > 0.5) {\n            float borderW = 0.0055 + u_blur * 0.012;\n            float wire = exp(-pow(abs(sdf) / borderW, 2.0));\n            float wireHalo = exp(-abs(sdf) / (0.026 + u_blur * 0.045)) * 0.52;\n            vec3 wireCol = mix(cardColor, vec3(1.0), 0.32);\n            cardAccum += wireCol * (wire * 1.25 + wireHalo) * smoothstep(0.12, -0.04, sdf);\n        }\n        totalCardCoverage = max(totalCardCoverage, inside);\n    }\n\n    vec3 combined = mix(cardAccum, gradResult, gradTrigger);\n    combined = mix(combined, fanResult, fanTrigger);\n    return clamp(combined, 0.0, 1.0);\n}\n\n// 4-octave rotated fractal Brownian motion (iart-ai/motion-skills glsl-cookbook)\nfloat studioFbm(vec2 p, float seed) {\n    float v = 0.0;\n    float a = 0.5;\n    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);\n    for (int i = 0; i < 4; i++) {\n        v += a * (organicNoise2D(p, seed + float(i) * 19.0) * 2.0 - 1.0);\n        p = rot * p * 2.02 + vec2(1.7, 3.1);\n        a *= 0.5;\n    }\n    return v;\n}\n\n// Divergence-free laminar curl flow vector (iart-ai/motion-skills particle-system)\nvec2 studioCurl(vec2 p, float t, float seed) {\n    float s1 = sin(p.x * 1.65 + t * 0.42 + seed * 0.13) * cos(p.y * 1.55 - t * 0.38);\n    float s2 = 0.55 * sin((p.x * 0.8 - p.y * 0.6) * 2.3 - t * 0.52) * cos((p.x * 0.6 + p.y * 0.8) * 2.1 + t * 0.46);\n    float eps = 0.14;\n    vec2 shift = vec2(t * 0.20, -t * 0.16);\n    float nY = (organicNoise2D((p + vec2(0.0, eps)) * 0.85 + shift, seed) - organicNoise2D((p - vec2(0.0, eps)) * 0.85 + shift, seed)) / (2.0 * eps);\n    float nX = (organicNoise2D((p + vec2(eps, 0.0)) * 0.85 + shift, seed) - organicNoise2D((p - vec2(eps, 0.0)) * 0.85 + shift, seed)) / (2.0 * eps);\n    vec2 trigCurl = vec2(\n        -1.55 * sin(p.x * 1.65 + t * 0.42 + seed * 0.13) * sin(p.y * 1.55 - t * 0.38) + 0.65 * cos(p.y * 2.2 + t * 0.4),\n        -1.65 * cos(p.x * 1.65 + t * 0.42 + seed * 0.13) * cos(p.y * 1.55 - t * 0.38) - 0.65 * sin(p.x * 2.2 - t * 0.4)\n    );\n    return trigCurl * 0.65 + vec2(nY, -nX) * 0.35 + vec2(s1, s2) * 0.25;\n}\n\nfloat sdHexagonStudio(vec2 p, float r) {\n    const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);\n    p = abs(p);\n    p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;\n    p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);\n    return length(p) * sign(p.y);\n}\n\nfloat opSmoothUnionStudio(float a, float b, float k) {\n    float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.001), 0.0, 1.0);\n    return mix(b, a, h) - k * h * (1.0 - h);\n}\n\n// Shared Grainient-grade 3D Liquid-Silk Engine (full-bleed organic billows, Oklch chroma enrichment & studio key/fill + Fresnel)\nvec3 evalGrainientSilk(vec2 p, float t, int count, float seedPhase, float freq, float amp, float turb, float silkSheen, vec3 c3, vec3 c4, out float outField, out float outCrease) {\n    vec2 flowShift = liquidFlow(p * 0.85 + vec2(seedPhase * 0.83, seedPhase * 1.29), t * 0.68 + seedPhase);\n    vec2 w = p + flowShift * (0.20 + 0.14 * turb) * clamp(amp, 0.5, 1.5);\n    float f = clamp(freq * 0.85, 0.85, 2.25);\n    float a = clamp(amp * (0.72 + 0.36 * turb), 0.45, 1.45);\n    for (int i = 1; i <= 3; i++) {\n        float fi = float(i);\n        w += (0.24 * a / pow(fi, 1.15)) * vec2(\n            sin(fi * f * w.y * 1.14 + t * (0.52 + 0.09 * fi) + seedPhase + fi * 1.37),\n            cos(fi * f * w.x * 1.10 - t * (0.46 + 0.08 * fi) + seedPhase * 0.83 + fi * 2.11)\n        );\n    }\n    float lobe1 = sin(w.y * 2.05 + 0.54 * cos(w.x * f * 1.30 - t * 0.48 + seedPhase));\n    float lobe2 = cos(w.x * 1.88 - w.y * 1.64 + 0.42 * sin(w.y * 2.10 + t * 0.52));\n    float heightField = 0.62 * lobe1 + 0.44 * lobe2 + 0.24 * sin((w.x + w.y) * 2.05 - t * 0.56);\n    float crossField = clamp(0.48 + 0.42 * lobe2 - 0.22 * sin(w.x * 1.42 + seedPhase), 0.04, 0.96);\n    float silkCrease = exp(-pow((lobe1 - lobe2 * 0.35 - 0.10) * 2.4, 2.0));\n    float field = clamp(0.48 + 0.48 * tanh(heightField * 1.28), 0.04, 0.96);\n\n    vec2 dH = clamp(vec2(dFdx(heightField), dFdy(heightField)) * 20.0, vec2(-1.6), vec2(1.6));\n    vec3 N = normalize(vec3(-dH.x, -dH.y, 1.0));\n    vec3 V = vec3(0.0, 0.0, 1.0);\n    vec3 LKey = normalize(vec3(-0.48 * cos(seedPhase * 0.5 + t * 0.25), 0.62, 0.62));\n    vec3 LFill = normalize(vec3(0.54, -0.48, 0.68));\n    float diffKey = clamp(dot(N, LKey) * 0.5 + 0.5, 0.0, 1.0);\n    float diffFill = clamp(dot(N, LFill) * 0.5 + 0.5, 0.0, 1.0);\n    float specSilk = pow(max(dot(N, normalize(LKey + V)), 0.0), 18.0);\n    float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.3);\n\n    vec3 wovenCol = mix(paletteSmooth(field, count), paletteSmooth(crossField, count), 0.26);\n    vec3 wLab = linearToOklab(toLinear(clamp(wovenCol, 0.0, 1.0)));\n    float curC = length(wLab.yz);\n    float midW = sin(clamp(wLab.x, 0.06, 0.94) * PI);\n    if (curC > 0.0005) {\n        float targetC = max(curC * (1.22 + 0.18 * midW), 0.078 * midW);\n        wLab.yz *= mix(1.0, targetC / curC, 0.85);\n    }\n    wLab.yz = rot2((fresnel * 0.26 + silkCrease * 0.16) * (0.6 + 0.4 * silkSheen)) * wLab.yz;\n    wLab.x = clamp(wLab.x * (0.92 + 0.15 * diffKey - 0.05 * (1.0 - diffFill)), 0.09, 0.94);\n    vec3 colOut = toSrgb(clamp(oklabToLinear(wLab), 0.0, 1.0));\n    colOut = mix(colOut, mix(c3, c4, 0.68), clamp((pow(silkCrease, 1.5) * 0.34 + specSilk * 0.32 + fresnel * 0.24) * silkSheen, 0.0, 0.62));\n    outField = field;\n    outCrease = clamp(silkCrease * 0.6 + specSilk * 0.4, 0.0, 1.0);\n    return colOut;\n}\n\n// Full-bleed Grainient 3D Liquid-Silk backdrop for Mode 34 Glass Refraction (zero dead black voids)\nvec3 evalGlassBackdropPlume(vec2 p, float t, int count, vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec3 c4, float bias) {\n    vec2 flow = liquidFlow(p * 0.85, t * 0.72);\n    vec2 wp = p + 0.30 * flow;\n    for (int i = 1; i <= 2; i++) {\n        float fi = float(i);\n        wp += (0.20 / fi) * vec2(\n            sin(wp.y * (1.85 * fi) - t * (0.78 + 0.14 * fi)),\n            cos(wp.x * (1.75 * fi) + t * (0.70 + 0.12 * fi))\n        );\n    }\n    float lobe1 = sin(wp.y * 1.95 - 0.58 * wp.x + 0.55 * sin(wp.x * 1.75 - t * 0.82) + bias * 0.4);\n    float lobe2 = cos(wp.x * 1.80 + wp.y * 1.45 - t * 0.74);\n    float h = 0.60 * lobe1 + 0.42 * lobe2 + 0.22 * sin((wp.x - wp.y) * 2.1 + t * 0.68);\n    float palT = clamp(0.48 + 0.46 * tanh(h * 1.25), 0.04, 0.96);\n    float crossT = clamp(0.48 + 0.42 * lobe2, 0.04, 0.96);\n    vec3 silkCol = mix(paletteSmooth(palT, count), paletteSmooth(crossT, count), 0.28);\n\n    // Sweeping luminous silk ribbon core that glows through the glass flutes & lenses\n    float spine = wp.y - (0.28 * sin(wp.x * 1.75 - t * 0.90) - 0.30 * wp.x + bias * 0.15);\n    float ribbon = exp(-pow(spine / 0.34, 2.0));\n    vec2 orbPos = vec2(0.26 * cos(t * 0.74), 0.18 * sin(t * 0.66));\n    float hotOrb = exp(-dot(wp - orbPos, wp - orbPos) * 1.65);\n\n    vec3 wLab = linearToOklab(toLinear(clamp(silkCol, 0.0, 1.0)));\n    float curC = length(wLab.yz);\n    float midW = sin(clamp(wLab.x, 0.08, 0.92) * PI);\n    if (curC > 0.0005) {\n        wLab.yz *= mix(1.0, max(curC * 1.22, 0.075 * midW) / curC, 0.82);\n    }\n    wLab.x = clamp(wLab.x * (0.86 + 0.22 * ribbon + 0.18 * hotOrb), 0.08, 0.94);\n    vec3 outCol = toSrgb(clamp(oklabToLinear(wLab), 0.0, 1.0));\n    outCol = mix(outCol, mix(c3, c4, 0.78), clamp(ribbon * 0.42 + hotOrb * 0.46, 0.0, 0.76));\n    return clamp(outCol, 0.0, 1.0);\n}\n\n// Smooth analytical 3D Liquid-Metal Silk heightfields for Mode 35 Chrome & Metals (Matches #565 Molten Rose Gold luxury studio flow — zero spikes/zebra slop)\nfloat evalMetalHeight(int metalArch, vec2 q, float t, float freq, float amp, float bevelSpan, float sharp, float turb) {\n    vec2 flow = liquidFlow(q * 0.78, t * 0.65);\n    vec2 w = q * clamp(freq * 0.88, 0.75, 2.2) + flow * (0.22 + 0.14 * turb);\n    if (metalArch == 0) {\n        // #563: Liquid Mercury Chrome — Broad Flowing 3D Mercury-Silk Drapery Billows\n        vec2 p2 = w + 0.26 * vec2(sin(w.y * 1.65 - t * 0.82), cos(w.x * 1.55 + t * 0.76));\n        float wave1 = sin(p2.x * 1.45 + p2.y * 1.15 - t * 0.88);\n        float wave2 = cos(p2.y * 1.55 - p2.x * 1.18 + t * 0.76);\n        float swell = 0.55 * sin(length(q - vec2(0.16 * cos(t * 0.62), 0.12 * sin(t * 0.56))) * 2.4 - t * 0.84);\n        return (0.56 * wave1 + 0.42 * wave2 + 0.34 * swell) * amp;\n    } else if (metalArch == 1) {\n        // #564: Brushed Titanium Disc — Sculpted Conic Satin Platter with Smooth Traveling Harmonic Swell\n        vec2 p = q - vec2(0.08 * cos(t * 0.64), 0.06 * sin(t * 0.58));\n        float r = length(p);\n        float ang = atan(p.y, p.x);\n        float silkWave = 0.48 * sin(r * 3.1 - t * 0.92 + 0.45 * cos(ang * 2.0 - t * 0.68));\n        float hubDome = exp(-r * r * 2.6) * 0.72;\n        float conicSwirl = 0.42 * sin(ang * 2.0 - t * 0.78 + 0.38 * sin(r * 2.8 - t * 0.72));\n        return (silkWave + hubDome + conicSwirl) * amp;\n    } else if (metalArch == 2) {\n        // #565: Molten Rose-Gold Wave (Unlisted Winner!) — Swept Liquid Rose-Gold Silk Folds\n        vec2 rp = rot2(-0.38) * q * (freq * 1.04);\n        float spine = rp.y - 0.34 * sin(rp.x * 1.65 - t * 0.90) + 0.20 * cos(rp.x * 0.95 + rp.y * 1.35 + t * 0.72);\n        float pleats = sin(spine * 2.85 - t * 0.82 + 0.40 * sin(rp.x * 1.9 - t * 0.76));\n        float archEnv = 0.42 + 0.58 * exp(-dot(q, q) * 0.42);\n        return (0.72 * pleats + 0.36 * cos(rp.x * 1.65 + t * 0.70)) * archEnv * amp;\n    } else if (metalArch == 3) {\n        // #566: Damascus Folded Steel — Smooth Flowing Layered Silk-Steel Ribbon Contours\n        vec2 warp1 = vec2(sin(w.y * 1.65 - t * 0.76), cos(w.x * 1.55 + t * 0.70));\n        vec2 p2 = w + 0.36 * warp1;\n        float spine = p2.y * 1.4 + 0.45 * sin(p2.x * 1.8 - t * 0.82);\n        float ribbonFolds = 0.62 * sin(spine * 2.75 - t * 0.85) + 0.38 * cos(p2.x * 2.1 - p2.y * 1.5 + t * 0.74);\n        return ribbonFolds * amp;\n    } else if (metalArch == 4) {\n        // #567: Ferrofluid Magnetic Silk — Smooth Glossy Magnetic Lobes & Rolling Velvet-Chrome Waves (Zero Jagged Spikes)\n        vec2 p2 = w + 0.24 * vec2(sin(w.y * 1.8 - t * 0.88), cos(w.x * 1.7 + t * 0.80));\n        float m1 = sin(p2.x * 2.05 - t * 0.92);\n        float m2 = sin((p2.x * 0.5 + p2.y * 0.866) * 2.05 + t * 0.84);\n        float m3 = cos((p2.x * 0.5 - p2.y * 0.866) * 2.05 - t * 0.78);\n        float smoothCrown = 0.52 * (m1 + m2 + m3) / 1.8 + 0.48 * sin(length(p2) * 2.5 - t * 0.95);\n        return smoothCrown * amp;\n    } else if (metalArch == 5) {\n        // #568: Bismuth Iridescent Silk — Smooth Sculpted Architectural Ribbon Terraces with Flowing Dichroic Sheen\n        vec2 bp = rot2(0.42 + 0.10 * sin(t * 0.52)) * w;\n        float wave = sin(bp.x * 1.85 + 0.45 * cos(bp.y * 1.65 - t * 0.78) - t * 0.82);\n        float crossW = cos(bp.y * 1.95 - 0.42 * sin(bp.x * 1.55 + t * 0.72) + t * 0.74);\n        float softTerrace = 0.58 * tanh(wave * 1.65) + 0.42 * crossW;\n        return softTerrace * amp;\n    } else if (metalArch == 6) {\n        // #569: Anodized Gunmetal Fold — Swept Sculpted Liquid-Titanium Satin Folds\n        vec2 bp = rot2(-0.44) * w;\n        float spine = bp.x * 1.45 - 0.28 * sin(bp.y * 1.85 - t * 0.86) + 0.16 * bp.y * bp.y;\n        float fold1 = sin(spine * 2.55 - t * 0.88);\n        float fold2 = cos(bp.y * 1.75 + spine * 0.95 + t * 0.72);\n        return (0.68 * fold1 + 0.34 * fold2) * amp;\n    } else {\n        // #570: Mirror Platinum Torus — Sculpted Liquid-Platinum Infinity Ribbon Loops\n        vec2 cA = vec2(-0.20 * bevelSpan * cos(t * 0.58), 0.12 * sin(t * 0.70));\n        vec2 cB = vec2(0.20 * bevelSpan * cos(t * 0.58), -0.12 * sin(t * 0.70));\n        float rA = length(q - cA);\n        float rB = length(q - cB);\n        float loopA = cos((rA - 0.36 * bevelSpan) * 5.2 - t * 0.85) * exp(-rA * 0.55);\n        float loopB = cos((rB - 0.36 * bevelSpan) * 5.2 + t * 0.78) * exp(-rB * 0.55);\n        float silkBase = 0.45 * sin(w.x * 1.6 + w.y * 1.3 - t * 0.76);\n        return (0.62 * loopA + 0.52 * loopB + silkBase) * amp;\n    }\n}\n\nvoid main() {\n    vec2 uv = v_uv;\n    float aspect = u_resolution.x / max(u_resolution.y, 1.0);\n\n    // Optional juas.dev Camera & Spatial Rig (active only when u_juasEnabled > 0.5)\n    float juasActive = step(0.5, u_juasEnabled);\n    float timeSpeedMult = mix(1.0, max(u_juasTimeSpeed, 0.0), juasActive);\n    float timePhaseAdd = mix(0.0, u_juasTimeOffset, juasActive);\n    float t = u_time * u_speed * 1.18 * timeSpeedMult + timePhaseAdd;\n\n    if (juasActive > 0.5) {\n        if (u_juasPixelate > 0.01) {\n            float pxGrid = mix(240.0, 18.0, clamp(u_juasPixelate, 0.0, 1.0));\n            uv = (floor(uv * pxGrid) + 0.5) / pxGrid;\n        }\n        if (u_juasGlitch > 0.01) {\n            float sliceY = floor(uv.y * 28.0 + t * 2.5);\n            float gNoise = sin(sliceY * 12.9898 + floor(t * 6.0) * 78.233);\n            uv.x += step(0.72, fract(abs(gNoise) * 43758.5453)) * (gNoise * 0.08 * u_juasGlitch);\n        }\n    }\n\n    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);\n    // Built-In Component Spatial Framing Props (u_centerBiasX, u_distBias, u_aspectStretch) + Paper Shaders Offset & Rotation\n    p -= vec2(u_centerBiasX * 0.45 + u_offsetX * 0.35, -u_offsetY * 0.35);\n    p.x *= clamp(u_aspectStretch, 0.4, 2.2);\n\n    if (juasActive > 0.5) {\n        p -= vec2(u_juasPanX * 0.6, u_juasPanY * 0.6);\n        p = rot2(u_juasRotate * 0.01745329) * (p / max(u_juasZoom, 0.25));\n        if (u_juasKaleido >= 1.5) {\n            float segs = floor(u_juasKaleido);\n            float ka = atan(p.y, p.x);\n            float kr = length(p);\n            float segAng = TAU / segs;\n            ka = mod(ka, segAng);\n            ka = abs(ka - segAng * 0.5);\n            p = vec2(cos(ka), sin(ka)) * kr;\n        }\n        if (u_juasPolarWrap > 0.01) {\n            vec2 polarP = vec2(atan(p.y, p.x) / PI, length(p) - 0.5);\n            p = mix(p, polarP, clamp(u_juasPolarWrap, 0.0, 1.0));\n        }\n        if (u_juasRippleAmp > 0.01) {\n            float rr = length(p);\n            p += (p / max(rr, 0.001)) * sin(rr * u_juasRippleFreq * 3.0 - t * 2.4) * (u_juasRippleAmp * 0.12);\n        }\n    }\n\n    // Built-In Component Interactive Cursor Physics (u_mousePush, u_mouseRadius) + Velocity Buffer\n    vec2 pushField = texture(u_push_buffer, v_uv).xy;\n    vec2 mPos = (u_mousePosition.xy - 0.5) * vec2(aspect, 1.0);\n    vec2 mDelta = p - mPos;\n    float mRad = max(u_mouseRadius, 0.12);\n    float mFlare = exp(-dot(mDelta, mDelta) / (mRad * mRad * 0.45)) * u_mouseHover;\n    p += mDelta * mFlare * (0.22 * u_mousePush) - pushField * (0.45 * u_mousePush);\n\n    float seedPhase = u_seed * 0.01745329;\n    float ang = (u_waveAngle - u_rotation) * 0.01745329;\n    float densityScale = clamp(u_density / 1.6, 0.35, 2.5);\n    vec2 rp = rot2(ang) * (p / max(u_scale, 0.2)) * mix(1.0, densityScale, 0.35);\n    rp += vec2(rp.y * u_angle1 * 0.42, rp.x * u_angle2 * 0.42);\n    rp.y /= max(u_length / 1.1, 0.25);\n\n    // Spatially transformed stage coordinate (equals p at default settings, responds to rotation, density, angle1/2, length, fluteCurve, warp, and octave turbulence)\n    vec2 spP = rot2(-u_rotation * 0.01745329) * p * mix(1.0, densityScale, 0.45);\n    spP += vec2(spP.y * u_angle1 * 0.42, spP.x * u_angle2 * 0.42);\n    spP.y /= max(u_length / 1.1, 0.25);\n\n    // Built-In Component S-Curve Spine Bend (u_fluteCurve), Rotational Vortex Twist (u_warp), and Wave Freq X/Y\n    float spineShift = (u_fluteCurve - 1.0) * 0.24 * sin(rp.x * u_waveFreqX * 1.8 + t * 0.55 + seedPhase);\n    rp.y += spineShift;\n    spP.y += (u_fluteCurve - 1.0) * 0.24 * sin(spP.x * u_waveFreqX * 1.8 + t * 0.55 + seedPhase);\n    float vortexStrength = (u_warp - 0.5) * 0.32;\n    if (abs(vortexStrength) > 0.005) {\n        float rDist = length(rp);\n        rp = rot2(vortexStrength * exp(-rDist * 1.1) * sin(t * 0.45 + seedPhase)) * rp;\n        float rDistP = length(spP);\n        spP = rot2(vortexStrength * exp(-rDistP * 1.1) * cos(t * 0.45 + seedPhase)) * spP;\n    }\n\n    // Built-In Component Multi-Octave Turbulence Pre-Warp\n    float extraOctaveWarp = 0.0;\n    if (abs(u_waveAmplitude - 1.0) + abs(u_pleatHarmonics - 1.0) + abs(u_turbFreq - 1.0) + abs(u_turbIter - 4.0) > 0.005) {\n        int octaves = clamp(int(round(u_turbIter)), 1, 6);\n        vec2 harmDisp = vec2(0.0);\n        for (int k = 1; k <= 6; k++) {\n            if (k > octaves) break;\n            float fk = float(k);\n            float wgt = 1.0 / (fk * 1.12);\n            harmDisp += wgt * vec2(\n                sin(fk * u_turbFreq * u_waveFreqX * rp.y * 1.6 + t * 0.65 + seedPhase * fk),\n                cos(fk * u_turbFreq * u_waveFreqY * rp.x * 1.6 - t * 0.55 + seedPhase * 0.8 * fk)\n            );\n        }\n        rp += harmDisp * (u_turbAmp * 0.08 * (u_waveAmplitude - 1.0 + (u_turbFreq - 1.0) * 0.35));\n        spP += harmDisp * (u_turbAmp * 0.06 * (u_waveAmplitude - 1.0 + (u_turbFreq - 1.0) * 0.35));\n        extraOctaveWarp = (harmDisp.x + harmDisp.y) * 0.08 * (u_pleatHarmonics - 1.0);\n    }\n\n#ifdef LOCKED_MODE\n    const int mode = LOCKED_MODE;\n#else\n    int mode = int(round(u_loop));\n#endif\n    int count = max(2, u_colors_length);\n    initPaletteStops(count);\n\n    vec3 c0 = getColorStop(0);\n    vec3 c1 = getColorStop(min(1, count - 1));\n    vec3 c2 = getColorStop(min(2, count - 1));\n    vec3 c3 = getColorStop(min(3, count - 1));\n    vec3 c4 = getColorStop(min(4, count - 1));\n\n    vec3 col = c0;\n    float ridgeGlow = 0.0;\n    float fieldMetric = 0.5;\n\n    {\n\n        // 17: 3D Sculpted Silk Folds, Magma Rivers & Tactile Micro-Grid Comb (halftone40 #101-#152)\n        vec2 w = rp * vec2(u_waveFreqX, u_waveFreqY) * 1.32;\n        for (int i = 1; i <= 3; i++) {\n            float fi = float(i);\n            w += (u_turbAmp * u_waveAmplitude * 0.32 / fi) * vec2(\n                sin(fi * clamp(u_waveFreq, 0.9, 2.4) * w.y + t * (0.94 + 0.08 * fi) + seedPhase + fi * 1.2),\n                cos(fi * clamp(u_waveFreq, 0.9, 2.4) * w.x - t * (0.84 + 0.07 * fi) + seedPhase * 0.7 + fi * 2.0)\n            );\n        }\n\n        float fold1 = sin(w.x * 2.15 + w.y * 1.55 - t * 0.78 + 0.56 * sin(w.x * 1.8 - t * 0.88 + seedPhase));\n        float fold2 = cos(w.y * 2.35 - w.x * 1.45 + t * 0.74);\n        // Subtle precision micro-dot relief woven into the 3D silk folds\n        vec2 gridCell = fract(gl_FragCoord.xy / (5.5 * max(u_pixelRatio, 1.0))) - 0.5;\n        float microDot = (0.5 - length(gridCell)) * 0.075 * sin( clamp(0.5 + 0.4 * fold1, 0.0, 1.0) * PI );\n        float raw = 0.50 + 0.42 * fold1 + 0.28 * fold2 + microDot + extraOctaveWarp * 0.5 + u_distBias * 0.22;\n        float field = clamp(smoothstep(-0.08, 1.08, raw), 0.01, 0.99);\n        float crease = exp(-pow((fold1 - 0.14) * (2.8 * u_ridgeSharpness / max(u_bevelWidth, 0.36)), 2.0));\n        ridgeGlow = crease * u_silkSheen;\n        fieldMetric = field;\n\n        col = paletteSmooth(field, count) * (0.24 + 0.76 * smoothstep(0.0, 0.40, field));\n        col = mix(col, mix(c3, c4, 0.74), clamp(ridgeGlow * 0.64, 0.0, 0.90));\n    \n    }\n\n    // 3D Surface Normals, Studio Key/Fill Lighting & Schlick Fresnel Iridescence for Reference Modes 0..18\n    if (mode <= 18 && mode != 15) {\n        vec2 dM = clamp(vec2(dFdx(fieldMetric), dFdy(fieldMetric)) * (26.0 * max(u_ridgeSharpness, 0.5)), vec2(-1.9), vec2(1.9));\n        vec3 N0 = normalize(vec3(-dM.x, -dM.y, 1.0));\n        vec3 V0 = vec3(0.0, 0.0, 1.0);\n        vec3 L0 = normalize(vec3(-0.48 * cos(seedPhase * 0.5 + t * 0.35), 0.62, 0.62));\n        float diff0 = clamp(dot(N0, L0) * 0.5 + 0.5, 0.0, 1.0);\n        float spec0 = pow(max(dot(N0, normalize(L0 + V0)), 0.0), 14.0 + 10.0 * u_ridgeSharpness);\n        float fres0 = pow(1.0 - clamp(dot(N0, V0), 0.0, 1.0), 2.3);\n\n        vec3 mLab = linearToOklab(toLinear(clamp(col, 0.0, 1.0)));\n        float curC0 = length(mLab.yz);\n        float midW0 = sin(clamp(mLab.x, 0.04, 0.96) * PI);\n        if (curC0 > 0.0005) {\n            float targetC0 = max(curC0 * (1.24 + 0.18 * midW0), 0.088 * midW0);\n            mLab.yz *= mix(1.0, targetC0 / curC0, 0.86);\n        }\n        mLab.yz = rot2(fres0 * 0.26 * (0.6 + 0.4 * u_silkSheen)) * mLab.yz;\n        // Preserve deep chiaroscuro obsidian shadows (0.025 floor instead of washed-out 0.10)\n        float chiaroscuroCurve = mix(0.84, 1.08, smoothstep(0.18, 0.78, fieldMetric));\n        mLab.x = clamp(mLab.x * (0.90 + 0.16 * diff0) * chiaroscuroCurve, 0.025, 0.96);\n        col = toSrgb(clamp(oklabToLinear(mLab), 0.0, 1.0));\n        col = mix(col, mix(c3, c4, 0.72), clamp((spec0 * 0.38 + fres0 * 0.28) * u_silkSheen, 0.0, 0.64));\n    }\n\n    // Built-In Component 3D Optics: Native Cauchy Chromatic Split (u_dispersion), Caustic Rim (u_causticRim), Inner Glow (u_innerGlow), Valley Shadow Trench (u_valleyDepth)\n    if (u_dispersion > 0.01) {\n        if (mode >= 32 && mode <= 40) {\n            // Non-destructive 3D surface-normal chromatic prism split along pleat, contour, blade, shell, glass, metal, ASCII, holo, print & physics ridges\n            vec2 gradF = vec2(dFdx(fieldMetric), dFdy(fieldMetric)) * 18.0;\n            float edgeEnergy = clamp(length(gradF) + ridgeGlow * 1.35, 0.0, 1.5) * smoothstep(0.01, 0.08, fieldMetric);\n            float signedSlope = clamp((gradF.x + gradF.y) * 1.4, -1.0, 1.0);\n            vec3 warmPrism = mix(c3, vec3(1.0, 0.36, 0.14), 0.45);\n            vec3 coolPrism = mix(c2, vec3(0.14, 0.68, 1.0), 0.45);\n            vec3 prismShift = mix(coolPrism, warmPrism, signedSlope * 0.5 + 0.5);\n            col = clamp(mix(col, clamp(col * 0.72 + prismShift * 0.62, 0.0, 1.0), clamp(edgeEnergy * u_dispersion * 0.65, 0.0, 0.78)), 0.0, 1.0);\n        } else {\n            float cShift = u_dispersion * 0.12;\n            vec3 dispR = paletteSmooth(clamp(fieldMetric + cShift, 0.0, 1.0), count);\n            vec3 dispB = paletteSmooth(clamp(fieldMetric - cShift, 0.0, 1.0), count);\n            col = mix(col, vec3(dispR.r, col.g, dispB.b), clamp(u_dispersion * 0.65, 0.0, 0.85));\n        }\n    }\n\n    float rimEdge = exp(-pow((fieldMetric - 0.52) * (5.5 / max(u_bevelWidth, 0.3)), 2.0));\n    // Soft highlight headroom prevents additive ridgeGlow from clipping rich specular colors into flat white\n    vec3 highlightHeadroom = clamp(1.0 - col * 0.72, 0.12, 1.0);\n    float voidGuard = (mode == 40) ? smoothstep(0.015, 0.08, fieldMetric) : 1.0;\n    col += mix(c3, vec3(1.0), 0.42) * (ridgeGlow * 0.22 + rimEdge * (u_causticRim - 0.5) * 0.18) * highlightHeadroom * voidGuard;\n    col += mix(c2, c4, 0.6) * pow(fieldMetric, 2.2) * (u_innerGlow - 0.35) * 0.24 * highlightHeadroom * voidGuard;\n    if ((mode != 33 && mode != 40) || fieldMetric > 0.02) {\n        col *= mix(1.0, smoothstep(0.0, 0.42, fieldMetric + 0.15), clamp((u_valleyDepth - 0.25) * 0.65, 0.0, 0.85));\n    }\n    col += mix(c2, c4, 0.5) * mFlare * 0.22 * u_mousePush * highlightHeadroom;\n\n    // Mode 19 renders 3D Color Panels; Modes 0..18 apply native contour edges, diffusion blur, envelope fade & backdrop gradient\n    if (mode == 19) {\n        col = evalPaperShadersPanels(uv, aspect, t, count, col, fieldMetric);\n    } else {\n        if (u_blur > 0.01 && mode != 33) {\n            vec3 softCol = paletteSmooth(clamp(fieldMetric * 0.82 + 0.09, 0.0, 1.0), count);\n            col = mix(col, softCol, clamp(u_blur * 0.58, 0.0, 0.75));\n        }\n        if (abs(u_fadeIn - 1.0) > 0.01 || abs(u_fadeOut - 0.3) > 0.01) {\n            float envMod = smoothstep(max(0.0, (1.0 - u_fadeIn) * 0.45), max(0.25, 1.0 - (u_fadeOut - 0.3) * 0.45), fieldMetric);\n            col = mix(u_colorBack.rgb, col, clamp(envMod, 0.0, 1.0));\n        }\n        if (u_gradient > 0.01) {\n            float gSweep = clamp(0.5 + 0.5 * (rp.x * 0.45 + rp.y * 0.55), 0.0, 1.0);\n            col = mix(col, mix(u_colorBack.rgb, paletteSmooth(gSweep, count), 0.65), clamp(u_gradient * 0.75, 0.0, 0.85));\n        }\n        if (u_edges > 0.5) {\n            float isoPhase = fract(fieldMetric * 6.0);\n            float isoWire = exp(-pow(min(isoPhase, 1.0 - isoPhase) / (0.035 + u_blur * 0.04), 2.0));\n            vec3 wireTint = mix(c4, vec3(1.0), 0.45);\n            col += wireTint * isoWire * 0.65;\n        }\n    }\n\n    // Native Oklab Contrast, Saturation & Filmic Soft-Shoulder Exposure\n    float whiteStagePreserve = (mode == 15 || mode == 40) ? smoothstep(0.94, 0.996, dot(col, vec3(0.3333))) : 0.0;\n    vec3 lab = linearToOklab(toLinear(clamp(col, 0.0, 1.0)));\n    float centeredL = (lab.x - 0.5) * u_contrast;\n    float softL = 0.5 + 0.5 * tanh(centeredL * 1.85) / tanh(0.925);\n    lab.x = clamp(mix(centeredL + 0.5, softL, 0.62), 0.0, 1.0);\n    lab.yz *= u_saturation;\n    vec3 gradedLin = max(oklabToLinear(lab) * u_exposure, 0.0);\n    gradedLin = gradedLin / (1.0 + max(vec3(0.0), gradedLin - 0.76) * 0.48);\n    col = mix(toSrgb(clamp(gradedLin, 0.0, 1.0)), vec3(1.0), whiteStagePreserve);\n\n    // Optional juas.dev Post-FX & Mastering Pipeline (active ONLY when u_juasEnabled > 0.5)\n    if (juasActive > 0.5) {\n        if (u_juasChromaSplit > 0.01) {\n            float jSplit = u_juasChromaSplit * 0.14;\n            vec3 jR = paletteSmooth(clamp(fieldMetric + jSplit, 0.0, 1.0), count);\n            vec3 jB = paletteSmooth(clamp(fieldMetric - jSplit, 0.0, 1.0), count);\n            col = mix(col, vec3(jR.r, col.g, jB.b), clamp(u_juasChromaSplit * 0.6, 0.0, 0.85));\n        }\n        if (u_juasBloom > 0.01) {\n            float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));\n            col += col * smoothstep(0.45, 0.95, luma) * u_juasBloom * 0.65;\n        }\n        vec3 jLab = linearToOklab(toLinear(clamp(col, 0.0, 1.0)));\n        float jChroma = length(jLab.yz) * u_juasVibrance;\n        float jHue = atan(jLab.z, jLab.y) + u_juasHueShift * 0.01745329;\n        jLab.yz = vec2(cos(jHue), sin(jHue)) * jChroma;\n        col = toSrgb(clamp(oklabToLinear(jLab), 0.0, 1.0));\n        col = pow(max(col, 0.0), vec3(1.0 / max(u_juasGamma, 0.2)));\n\n        if (u_juasPosterize >= 2.0) {\n            float steps = floor(u_juasPosterize);\n            col = floor(col * steps + 0.5) / steps;\n        }\n        if (u_juasHalftone > 0.01) {\n            vec2 hCell = fract(gl_FragCoord.xy / max(u_juasHalftonePitch, 1.5)) - 0.5;\n            float hDot = smoothstep(0.62, 0.22, length(hCell));\n            col *= mix(1.0, mix(0.78, 1.12, hDot), u_juasHalftone);\n        }\n        if (u_juasScanlines > 0.01) {\n            float scan = 0.5 + 0.5 * cos(gl_FragCoord.y * 2.094);\n            col *= mix(1.0, 0.78 + 0.28 * scan, u_juasScanlines);\n        }\n        if (u_juasVignette > 0.01) {\n            vec2 vuv = uv - 0.5;\n            float vig = exp(-dot(vuv, vuv) * u_juasVignette * 2.8);\n            col *= vig;\n        }\n    }\n\n    // Gradientora Tactile Grain (\"Adds subtle texture so gradients feel richer and less flat.\")\n    float totalGrainAmt = (u_grainEnabled > 0.5 ? u_grainAmount : 0.0) + (juasActive > 0.5 ? u_juasGrain * 0.75 : 0.0);\n    if (totalGrainAmt > 0.001) {\n        col = applyGradientoraGrain(col, gl_FragCoord.xy, clamp(totalGrainAmt, 0.0, 1.0));\n    }\n\n    col += (blueNoise(gl_FragCoord.xy, floor(t * 24.0)) - 0.5) / 255.0;\n    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);\n}\n\n\n#undef main\n#undef v_uv\n\nfloat _sg_hash21(vec2 p) {\n  p = fract(p * vec2(123.34, 456.21));\n  p += dot(p, p + 45.32);\n  return fract(p.x * p.y);\n}\n\nfloat _sg_vnoise(vec2 p) {\n  vec2 i = floor(p);\n  vec2 f = fract(p);\n  vec2 u = f * f * (3.0 - 2.0 * f);\n  return mix(\n    mix(_sg_hash21(i), _sg_hash21(i + vec2(1.0, 0.0)), u.x),\n    mix(_sg_hash21(i + vec2(0.0, 1.0)), _sg_hash21(i + vec2(1.0, 1.0)), u.x),\n    u.y\n  );\n}\n\nfloat _sg_fbm(vec2 p) {\n  float v = 0.0;\n  float a = 0.5;\n  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);\n  for (int i = 0; i < 4; i++) {\n    v += a * _sg_vnoise(p);\n    p = rot * p * 2.04 + vec2(1.7, 3.1);\n    a *= 0.5;\n  }\n  return v;\n}\n\nvec2 _sg_originPoint(int originId) {\n  if (originId == 1) return vec2(0.5, 0.05);\n  if (originId == 2) return vec2(0.5, 0.95);\n  if (originId == 3) return vec2(0.05, 0.5);\n  if (originId == 4) return vec2(0.95, 0.5);\n  if (originId == 5) return vec2(0.10, 0.10);\n  if (originId == 6) return vec2(0.90, 0.90);\n  return vec2(0.5, 0.5);\n}\n\nfloat _sg_dirSweep(vec2 uv, int originId) {\n  if (originId == 1) return uv.y;\n  if (originId == 2) return 1.0 - uv.y;\n  if (originId == 3) return uv.x;\n  if (originId == 4) return 1.0 - uv.x;\n  if (originId == 5) return (uv.x + uv.y) * 0.5;\n  if (originId == 6) return (2.0 - uv.x - uv.y) * 0.5;\n  return length((uv - 0.5) * vec2(1.0, 1.0)) * 1.414;\n}\n\nvoid main() {\n  float enterHide = clamp(u_transEnterHide, 0.0, 1.0);\n  float exitProg = clamp(u_transExitProgress, 0.0, 1.0);\n  bool isTransitionActive = (enterHide > 0.0005 || exitProg > 0.0005);\n\n  vec2 uvWork = v_uv;\n  float vis = 1.0;\n  float rimGlow = 0.0;\n  vec2 chromaShift = vec2(0.0);\n\n  if (isTransitionActive) {\n    float aspect = u_resolution.x / max(u_resolution.y, 1.0);\n    float inten = clamp(u_transIntensity > 0.01 ? u_transIntensity : 1.0, 0.25, 1.5);\n    int originId = int(floor(u_transOrigin + 0.5));\n    vec2 originPt = _sg_originPoint(originId);\n    vec2 pAsp = (v_uv - originPt) * vec2(aspect, 1.0);\n    float dist = length(pAsp);\n    vec2 farCorner = max(originPt, 1.0 - originPt) * vec2(aspect, 1.0);\n    float maxDist = max(length(farCorner), 0.72);\n    float dirC = _sg_dirSweep(v_uv, originId);\n\n    // === PHASE A: GPU ENTER ANIMATION (16 distinct styles) ===\n    if (enterHide > 0.0005) {\n    float p = 1.0 - enterHide; // 0 -> 1\n    int st = int(floor(u_transEnterStyle + 0.5));\n\n    if (st <= 1) {\n      // 1. Editorial Veil Fade\n      uvWork = (v_uv - 0.5) * mix(1.06, 1.0, p) + 0.5;\n      float vig = smoothstep(maxDist * mix(0.25, 1.45, p), 0.0, dist);\n      vis = p * mix(0.7, 1.0, vig);\n    } else if (st == 2) {\n      // 2. Iris Aperture Bloom\n      float r = mix(-0.04, maxDist * 1.25, p);\n      float edge = smoothstep(r + 0.14, r - 0.05, dist);\n      float lensWarp = (1.0 - p) * 0.14 * inten * exp(-dist * 2.2);\n      uvWork = v_uv - (v_uv - originPt) * lensWarp;\n      vis = edge;\n      rimGlow = exp(-abs(dist - r) * 18.0) * sin(p * 3.14159) * 0.45 * inten;\n    } else if (st == 3) {\n      // 3. Velvet Curtain Sweep\n      float edgePos = mix(-0.15, 1.18, p);\n      float stretch = (1.0 - p) * 0.08 * inten;\n      uvWork = v_uv + vec2(0.0, (originId == 2 ? -stretch : stretch));\n      vis = smoothstep(edgePos + 0.14, edgePos - 0.06, dirC);\n      rimGlow = exp(-abs(dirC - edgePos) * 20.0) * sin(p * 3.14159) * 0.30 * inten;\n    } else if (st == 4) {\n      // 4. Cinematic Depth Emerge\n      float zoom = mix(1.42 * inten, 1.0, p);\n      uvWork = (v_uv - 0.5) / max(zoom, 0.5) + 0.5;\n      vis = smoothstep(0.0, 0.85, p);\n    } else if (st == 5) {\n      // 5. Organic Silk Dissolve\n      float n = _sg_fbm(v_uv * vec2(aspect * 2.8, 2.8) + vec2(0.0, -p * 0.6));\n      float field = n * 0.68 + (dist / max(maxDist, 0.1)) * 0.32;\n      float thr = mix(-0.12, 1.16, p);\n      vis = smoothstep(field - 0.12, field + 0.10, thr);\n      uvWork = v_uv + (n - 0.5) * (1.0 - p) * 0.06 * inten;\n      rimGlow = exp(-abs(field - thr) * 14.0) * sin(p * 3.14159) * 0.32 * inten;\n    } else if (st == 6) {\n      // 6. Chromatic Prism Focus\n      float sep = (1.0 - p) * 0.055 * inten;\n      chromaShift = vec2(sep, sep * 0.35);\n      uvWork = (v_uv - 0.5) * mix(1.12, 1.0, p) + 0.5;\n      vis = smoothstep(0.0, 0.78, p);\n      rimGlow = (1.0 - p) * 0.18 * inten;\n    } else if (st == 7) {\n      // 7. Prism Slit Ignition\n      float diag = abs((v_uv.x - 0.5) * 0.72 - (v_uv.y - 0.5) * 0.69);\n      float slitW = mix(0.0, 0.95, p * p);\n      vis = smoothstep(slitW + 0.08, slitW - 0.02, diag);\n      chromaShift = vec2((1.0 - p) * 0.04 * inten, -(1.0 - p) * 0.025 * inten);\n      rimGlow = exp(-abs(diag - slitW) * 28.0) * sin(p * 3.14159) * 0.75 * inten;\n    } else if (st == 8) {\n      // 8. Accordion Pleat Unfold\n      float ribs = 10.0;\n      float cell = fract(v_uv.x * ribs);\n      float idx = floor(v_uv.x * ribs) / ribs;\n      float localP = clamp((p * 1.45 - idx * 0.45), 0.0, 1.0);\n      float fanMask = smoothstep(localP + 0.08, localP - 0.04, abs(cell - 0.5) * 2.0);\n      uvWork = vec2(v_uv.x + (cell - 0.5) * (1.0 - localP) * 0.08 * inten, v_uv.y);\n      vis = fanMask * smoothstep(0.0, 0.25, p);\n      rimGlow = exp(-abs(abs(cell - 0.5) * 2.0 - localP) * 18.0) * (1.0 - localP) * 0.35 * inten;\n    } else if (st == 9) {\n      // 9. Fluted Glass Shutter\n      float flutes = 16.0;\n      float slat = fract(v_uv.x * flutes);\n      float idx = floor(v_uv.x * flutes) / flutes;\n      float localP = clamp(p * 1.4 - idx * 0.4, 0.0, 1.0);\n      float refr = (slat - 0.5) * (1.0 - localP) * 0.12 * inten;\n      uvWork = vec2(v_uv.x + refr, v_uv.y);\n      vis = smoothstep(localP + 0.06, localP - 0.02, slat);\n      rimGlow = exp(-abs(slat - localP) * 24.0) * sin(localP * 3.14159) * 0.42 * inten;\n    } else if (st == 10) {\n      // 10. Fresnel Ring Pulse\n      float ringF = fract(dist * 7.0 - p * 1.5);\n      float waveR = mix(-0.1, maxDist * 1.35, p);\n      float rMask = smoothstep(waveR + 0.18, waveR - 0.06, dist);\n      float stepBand = smoothstep(0.0, 1.0, p * 1.25 - ringF * 0.25);\n      uvWork = v_uv + normalize(pAsp + 1e-4) * (ringF - 0.5) * (1.0 - p) * 0.04 * inten;\n      vis = rMask * stepBand;\n      rimGlow = exp(-abs(dist - waveR) * 16.0) * sin(p * 3.14159) * 0.55 * inten;\n    } else if (st == 11) {\n      // 11. Liquid Mercury Sweep\n      float wave = sin(v_uv.y * 6.0 + p * 4.0) * 0.06 * inten;\n      float edge = mix(-0.18, 1.22, p);\n      float coord = dirC + wave;\n      uvWork = v_uv + vec2(cos(v_uv.y * 5.0) * 0.04, 0.0) * (1.0 - p) * inten;\n      vis = smoothstep(edge + 0.10, edge - 0.03, coord);\n      rimGlow = exp(-abs(coord - edge) * 26.0) * sin(p * 3.14159) * 0.72 * inten;\n    } else if (st == 12) {\n      // 12. LED Matrix Scanline Boot\n      vec2 grid = floor(v_uv * vec2(28.0 * aspect, 28.0));\n      vec2 cellUv = fract(v_uv * vec2(28.0 * aspect, 28.0)) - 0.5;\n      float cellRand = _sg_hash21(grid) * 0.26;\n      float rowScan = (originId == 2 ? 1.0 - v_uv.y : v_uv.y) * 0.74 + cellRand;\n      float cellOn = smoothstep(rowScan - 0.06, rowScan + 0.08, p * 1.12);\n      float sq = smoothstep(0.49, 0.36, max(abs(cellUv.x), abs(cellUv.y)));\n      vis = mix(cellOn * sq, cellOn, smoothstep(0.65, 1.0, p));\n      rimGlow = exp(-abs(rowScan - p * 1.05) * 22.0) * sq * sin(p * 3.14159) * 0.50 * inten;\n    } else if (st == 13) {\n      // 13. Solar Corona Ignition\n      float r = mix(0.05, maxDist * 1.25, p);\n      float arc = dist - r;\n      uvWork = (v_uv - originPt) * mix(0.88, 1.0, p) + originPt;\n      vis = smoothstep(0.18, -0.06, arc);\n      rimGlow = exp(-abs(arc) * 14.0) * sin(p * 3.14159) * 0.85 * inten;\n    } else if (st == 14) {\n      // 14. Caustic Ripple Rise\n      float rip = sin(v_uv.x * 16.0 + p * 7.0) * 0.035 + cos(v_uv.x * 9.0 - p * 5.0) * 0.025;\n      float edge = mix(-0.14, 1.18, p);\n      uvWork = v_uv + vec2(rip * (1.0 - p) * inten, (1.0 - p) * 0.05 * inten);\n      vis = smoothstep(edge + 0.12, edge - 0.04, v_uv.y + rip);\n      rimGlow = exp(-abs((v_uv.y + rip) - edge) * 22.0) * sin(p * 3.14159) * 0.55 * inten;\n    } else if (st == 15) {\n      // 15. Letterpress Ink Impression\n      float grain = _sg_vnoise(v_uv * vec2(aspect * 38.0, 38.0));\n      float sweep = dirC * 0.45 + grain * 0.55;\n      float thr = mix(-0.08, 1.12, p);\n      uvWork = v_uv + vec2(0.0, (1.0 - p) * 0.025 * inten);\n      vis = smoothstep(sweep - 0.10, sweep + 0.06, thr);\n    } else {\n      // 16. Cymatic Wave Resonance\n      float k = 3.14159 * 4.0;\n      float nodal = abs(cos(pAsp.x * k) * cos(pAsp.y * k));\n      float wave = mix(nodal, 0.0, p);\n      uvWork = v_uv + sin(pAsp * 12.0) * (1.0 - p) * 0.025 * inten;\n      vis = smoothstep(wave - 0.15, wave + 0.12, p * 1.18);\n      rimGlow = exp(-abs(nodal - p) * 16.0) * sin(p * 3.14159) * 0.45 * inten;\n    }\n  }\n\n  // === PHASE B: DUAL-TYPE GPU ENDING ANIMATION ===\n  if (exitProg > 0.0005) {\n    float e = exitProg; // 0 -> 1\n    int exitType = int(floor(u_transExitType + 0.5));\n    int st = int(floor(u_transExitStyle + 0.5));\n    float exitVis = 1.0;\n\n    if (exitType == 0) {\n      // --- TYPE 1: NORMAL / TIMED EXIT (16 styles) ---\n      if (st <= 1) {\n        // 1. Velocity Veil Fade\n        uvWork = (uvWork - 0.5) * mix(1.0, 0.94, e) + 0.5;\n        exitVis = 1.0 - smoothstep(0.05, 1.0, e);\n      } else if (st == 2) {\n        // 2. Iris Aperture Close\n        float r = mix(maxDist * 1.25, -0.05, e);\n        exitVis = smoothstep(r + 0.12, r - 0.04, dist);\n        uvWork = uvWork + (v_uv - originPt) * e * 0.10 * inten;\n        rimGlow += exp(-abs(dist - r) * 18.0) * sin(e * 3.14159) * 0.45 * inten;\n      } else if (st == 3) {\n        // 3. Directional Curtain Close\n        float edgePos = mix(-0.15, 1.18, e);\n        exitVis = smoothstep(edgePos - 0.06, edgePos + 0.14, dirC);\n        rimGlow += exp(-abs(dirC - edgePos) * 20.0) * sin(e * 3.14159) * 0.30 * inten;\n      } else if (st == 4) {\n        // 4. Depth Dolly Recede\n        float zoom = mix(1.0, 0.65, e * inten * 0.75);\n        uvWork = (uvWork - 0.5) / max(zoom, 0.35) + 0.5;\n        exitVis = (1.0 - e) * smoothstep(maxDist * mix(1.4, 0.2, e), 0.0, dist);\n      } else if (st == 5) {\n        // 5. Liquid Silk Vaporize\n        float n = _sg_fbm(v_uv * vec2(aspect * 3.2, 3.2) + vec2(0.0, e * 0.9));\n        float thr = mix(-0.12, 1.14, e);\n        exitVis = 1.0 - smoothstep(n - 0.10, n + 0.10, thr);\n        uvWork += (n - 0.5) * e * 0.07 * inten;\n        rimGlow += exp(-abs(n - thr) * 16.0) * sin(e * 3.14159) * 0.35 * inten;\n      } else if (st == 6) {\n        // 6. Chromatic Prism Drift\n        float sep = e * 0.065 * inten;\n        chromaShift += vec2(sep, -sep * 0.4);\n        exitVis = 1.0 - smoothstep(0.15, 1.0, e);\n      } else if (st == 7) {\n        // 7. Laser Slit Extinguish\n        float diag = abs((v_uv.x - 0.5) * 0.72 - (v_uv.y - 0.5) * 0.69);\n        float slitW = mix(0.95, 0.0, pow(e, 0.75));\n        exitVis = smoothstep(slitW + 0.06, slitW - 0.02, diag) * (1.0 - smoothstep(0.86, 1.0, e));\n        chromaShift += vec2(e * 0.035 * inten, 0.0);\n        rimGlow += exp(-abs(diag - slitW) * 30.0) * sin(e * 3.14159) * 0.80 * inten;\n      } else if (st == 8) {\n        // 8. Accordion Pleat Fold\n        float ribs = 10.0;\n        float cell = fract(v_uv.x * ribs);\n        float idx = floor(v_uv.x * ribs) / ribs;\n        float localE = clamp(e * 1.4 - idx * 0.4, 0.0, 1.0);\n        exitVis = smoothstep(1.0 - localE + 0.06, 1.0 - localE - 0.04, abs(cell - 0.5) * 2.0);\n        uvWork.x += (cell - 0.5) * localE * 0.08 * inten;\n      } else if (st == 9) {\n        // 9. Glass Louver Shut\n        float flutes = 16.0;\n        float slat = fract(v_uv.x * flutes);\n        float idx = floor(v_uv.x * flutes) / flutes;\n        float localE = clamp(e * 1.38 - idx * 0.38, 0.0, 1.0);\n        uvWork.x += (slat - 0.5) * localE * 0.13 * inten;\n        exitVis = smoothstep(localE - 0.03, localE + 0.06, slat);\n        rimGlow += exp(-abs(slat - localE) * 24.0) * sin(localE * 3.14159) * 0.42 * inten;\n      } else if (st == 10) {\n        // 10. Fresnel Ring Collapse\n        float r = mix(maxDist * 1.3, -0.08, e);\n        float ringF = fract(dist * 7.0 + e * 2.0);\n        exitVis = smoothstep(r + 0.14, r - 0.04, dist) * (1.0 - e * 0.35 * ringF);\n        rimGlow += exp(-abs(dist - r) * 18.0) * sin(e * 3.14159) * 0.58 * inten;\n      } else if (st == 11) {\n        // 11. Mercury Specular Ebb\n        float wave = sin(v_uv.y * 6.5 - e * 4.5) * 0.055 * inten;\n        float edge = mix(-0.15, 1.20, e);\n        exitVis = smoothstep(edge - 0.04, edge + 0.10, dirC + wave);\n        rimGlow += exp(-abs((dirC + wave) - edge) * 24.0) * sin(e * 3.14159) * 0.65 * inten;\n      } else if (st == 12) {\n        // 12. LED Matrix Power-Down\n        vec2 grid = floor(v_uv * vec2(28.0 * aspect, 28.0));\n        vec2 cellUv = fract(v_uv * vec2(28.0 * aspect, 28.0)) - 0.5;\n        float rowScan = (1.0 - v_uv.y) * 0.72 + _sg_hash21(grid) * 0.28;\n        float cellAlive = 1.0 - smoothstep(rowScan - 0.06, rowScan + 0.08, e * 1.12);\n        float sq = smoothstep(0.49, 0.35, max(abs(cellUv.x), abs(cellUv.y)));\n        exitVis = mix(cellAlive, cellAlive * sq, smoothstep(0.0, 0.35, e));\n        rimGlow += exp(-abs(rowScan - e * 1.05) * 20.0) * sq * sin(e * 3.14159) * 0.45 * inten;\n      } else if (st == 13) {\n        // 13. Eclipse Horizon Dim\n        float shadowR = mix(-0.08, maxDist * 1.35, e);\n        float dShadow = length((v_uv - vec2(0.5, 0.48)) * vec2(aspect, 1.0));\n        exitVis = smoothstep(shadowR - 0.04, shadowR + 0.14, dShadow);\n        rimGlow += exp(-abs(dShadow - shadowR) * 16.0) * sin(e * 3.14159) * 0.75 * inten;\n      } else if (st == 14) {\n        // 14. Caustic Tide Recede\n        float rip = sin(v_uv.x * 15.0 - e * 6.0) * 0.035;\n        float tide = mix(1.16, -0.14, e);\n        uvWork.y += e * 0.08 * inten;\n        exitVis = smoothstep(tide + 0.10, tide - 0.04, v_uv.y + rip);\n        rimGlow += exp(-abs((v_uv.y + rip) - tide) * 20.0) * sin(e * 3.14159) * 0.50 * inten;\n      } else if (st == 15) {\n        // 15. Print Plate Lift\n        float grain = _sg_vnoise(v_uv * vec2(aspect * 36.0, 36.0));\n        float field = (1.0 - dirC) * 0.45 + grain * 0.55;\n        exitVis = 1.0 - smoothstep(field - 0.08, field + 0.08, e * 1.14);\n      } else {\n        // 16. Harmonic Wave Dampen\n        float nodal = abs(cos(pAsp.x * 12.56) * cos(pAsp.y * 12.56));\n        uvWork += sin(pAsp * 10.0) * e * 0.03 * inten;\n        exitVis = 1.0 - smoothstep(nodal - 0.15, nodal + 0.15, e * 1.25);\n      }\n    } else {\n      // --- TYPE 2: SCROLL-TO-NEXT-SECTION HANDOFF (12 dedicated scroll styles) ---\n      if (st <= 1) {\n        // 1. Parallax Veil Lift — shader glides upward with momentum as next section rises from bottom\n        float lift = e * 1.15;\n        uvWork.y = v_uv.y - e * 0.24 * inten;\n        exitVis = smoothstep(lift - 0.14, lift + 0.06, v_uv.y);\n        rimGlow += exp(-abs(v_uv.y - lift) * 18.0) * sin(e * 3.14159) * 0.32 * inten;\n      } else if (st == 2) {\n        // 2. Depth Portal Zoom — camera dives into center opening portal into the next section\n        float zoom = mix(1.0, 1.48 * inten, e);\n        uvWork = (v_uv - 0.5) / max(zoom, 0.5) + 0.5;\n        float portalR = mix(-0.04, maxDist * 1.08, pow(e, 1.15));\n        exitVis = smoothstep(portalR - 0.05, portalR + 0.10, dist);\n        rimGlow += exp(-abs(dist - portalR) * 20.0) * sin(e * 3.14159) * 0.65 * inten;\n      } else if (st == 3) {\n        // 3. 3D Horizon Fold — compresses upward into a perspective horizon band\n        float foldLine = mix(-0.04, 1.08, e);\n        float persp = 1.0 + e * 0.45 * inten * (1.0 - v_uv.y);\n        uvWork = vec2((v_uv.x - 0.5) * persp + 0.5, (v_uv.y - foldLine) / max(1.0 - e * 0.65, 0.2));\n        exitVis = smoothstep(foldLine - 0.05, foldLine + 0.09, v_uv.y) * (1.0 - smoothstep(0.88, 1.0, e));\n        rimGlow += exp(-abs(v_uv.y - foldLine) * 26.0) * sin(e * 3.14159) * 0.55 * inten;\n      } else if (st == 4) {\n        // 4. Atmospheric Cross-Dissolve\n        uvWork = (v_uv - 0.5) * mix(1.0, 1.08, e) + 0.5;\n        exitVis = 1.0 - smoothstep(0.0, 1.0, e);\n      } else if (st == 5) {\n        // 5. Chromatic Split Curtain — parts left & right from center seam\n        float halfDist = abs(v_uv.x - 0.5) * 2.0;\n        float gap = mix(-0.06, 1.12, e);\n        float side = sign(v_uv.x - 0.5);\n        uvWork.x = v_uv.x - side * e * 0.18 * inten;\n        chromaShift += vec2(side * e * 0.032 * inten, 0.0);\n        exitVis = smoothstep(gap - 0.05, gap + 0.09, halfDist);\n        rimGlow += exp(-abs(halfDist - gap) * 24.0) * sin(e * 3.14159) * 0.55 * inten;\n      } else if (st == 6) {\n        // 6. Liquid Melt Handoff — organic wave-curved melt rises from bottom\n        float meltWave = _sg_fbm(vec2(v_uv.x * aspect * 2.6, v_uv.y * 2.2 - e * 1.4)) * 0.24 * inten;\n        float edge = mix(-0.18, 1.24, e);\n        uvWork.y = v_uv.y - e * 0.14 * inten;\n        exitVis = smoothstep(edge - 0.08, edge + 0.08, v_uv.y + meltWave);\n        rimGlow += exp(-abs((v_uv.y + meltWave) - edge) * 20.0) * sin(e * 3.14159) * 0.48 * inten;\n      } else if (st == 7) {\n        // 7. Fluted Glass Louver Wipe — architectural glass slats open with scroll\n        float flutes = 14.0;\n        float slat = fract(v_uv.x * flutes);\n        float idx = floor(v_uv.x * flutes) / flutes;\n        float localE = clamp(e * 1.35 - idx * 0.35, 0.0, 1.0);\n        uvWork.x += (slat - 0.5) * localE * 0.14 * inten;\n        exitVis = smoothstep(localE - 0.03, localE + 0.06, slat);\n        rimGlow += exp(-abs(slat - localE) * 24.0) * sin(localE * 3.14159) * 0.48 * inten;\n      } else if (st == 8) {\n        // 8. Optical Iris Peel — concentric Fresnel aperture peels open on scroll\n        float peelR = mix(-0.04, maxDist * 1.08, pow(e, 1.08));\n        float ring = sin(dist * 24.0 - e * 8.0) * 0.015 * inten;\n        uvWork = v_uv + normalize(pAsp + 1e-4) * ring * e;\n        exitVis = smoothstep(peelR - 0.04, peelR + 0.10, dist);\n        rimGlow += exp(-abs(dist - peelR) * 22.0) * sin(e * 3.14159) * 0.62 * inten;\n      } else if (st == 9) {\n        // 9. LED Matrix Scanline Sweep — square LED tiles sweep away bottom-to-top\n        vec2 grid = floor(v_uv * vec2(26.0 * aspect, 26.0));\n        vec2 cellUv = fract(v_uv * vec2(26.0 * aspect, 26.0)) - 0.5;\n        float scan = v_uv.y * 0.76 + _sg_hash21(grid) * 0.24;\n        float alive = smoothstep(e * 1.14 - 0.08, e * 1.14 + 0.06, scan);\n        float sq = smoothstep(0.49, 0.35, max(abs(cellUv.x), abs(cellUv.y)));\n        exitVis = mix(alive, alive * sq, smoothstep(0.0, 0.25, e));\n        rimGlow += exp(-abs(scan - e * 1.08) * 22.0) * sq * sin(e * 3.14159) * 0.55 * inten;\n      } else if (st == 10) {\n        // 10. Accordion Pleat Retract — architectural pleats gather upward on scroll\n        float bands = 8.0;\n        float bandFrac = fract(v_uv.y * bands);\n        float bandIdx = floor(v_uv.y * bands) / bands;\n        float localE = clamp(e * 1.42 - bandIdx * 0.42, 0.0, 1.0);\n        uvWork.y -= localE * 0.16 * inten;\n        exitVis = smoothstep(localE - 0.04, localE + 0.07, bandFrac);\n        rimGlow += exp(-abs(bandFrac - localE) * 20.0) * sin(localE * 3.14159) * 0.40 * inten;\n      } else if (st == 11) {\n        // 11. Diagonal Prism Beam Wipe — angled spectral beam sweeps across viewport\n        float diag = (v_uv.x * 0.62 + v_uv.y * 0.78);\n        float edge = mix(-0.15, 1.55, e);\n        chromaShift += vec2(e * 0.03 * inten, -e * 0.02 * inten);\n        exitVis = smoothstep(edge - 0.06, edge + 0.10, diag);\n        rimGlow += exp(-abs(diag - edge) * 24.0) * sin(e * 3.14159) * 0.78 * inten;\n      } else {\n        // 12. Caustic Ripple Submerge — harmonic wave front washes upward into next section\n        float wave = sin(v_uv.x * 14.0 + e * 7.0) * 0.045 * inten + cos(v_uv.x * 7.0 - e * 4.0) * 0.025;\n        float edge = mix(-0.16, 1.22, e);\n        uvWork.y = v_uv.y - e * 0.18 * inten + wave * 0.35;\n        exitVis = smoothstep(edge - 0.07, edge + 0.09, v_uv.y + wave);\n        rimGlow += exp(-abs((v_uv.y + wave) - edge) * 20.0) * sin(e * 3.14159) * 0.58 * inten;\n      }\n    }\n\n    vis *= exitVis;\n  }\n  }\n\n  // Single invocation of _sg_shaderMain() keeps GLSL compilation 4x faster across all 212 templates\n  _sg_uv = isTransitionActive ? clamp(uvWork, vec2(0.001), vec2(0.999)) : v_uv;\n  _sg_shaderMain();\n  if (!isTransitionActive) {\n    return;\n  }\n\n  vec3 col = fragColor.rgb;\n\n  // Single-pass GPU spectral dispersion via WebGL2 screen-space hardware derivatives\n  if (length(chromaShift) > 0.0005) {\n    vec2 pxShift = chromaShift * u_resolution * 0.42;\n    vec3 dx = dFdx(col);\n    vec3 dy = dFdy(col);\n    vec3 delta = clamp(dx * pxShift.x + dy * pxShift.y, vec3(-0.42), vec3(0.42));\n    col = clamp(vec3(col.r + delta.r * 1.45, col.g, col.b - delta.b * 1.45), 0.0, 1.0);\n  }\n\n  vec3 backdrop = u_transBgColor.a > 0.01 ? u_transBgColor.rgb : vec3(0.024, 0.024, 0.035);\n  vec3 rimTint = mix(vec3(0.86, 0.90, 1.0), col + vec3(0.35), 0.55);\n  vec3 finalCol = mix(backdrop, col, clamp(vis, 0.0, 1.0)) + rimTint * clamp(rimGlow, 0.0, 1.1) * (0.25 + 0.75 * clamp(vis, 0.0, 1.0));\n  fragColor = vec4(finalCol, 1.0);\n}\n";

const DEFAULT_SCALAR_UNIFORMS: Record<string, number> = {
  "u_colorCount": 5,
  "u_grainEnabled": 1,
  "u_grainAmount": 0.28,
  "u_density": 1.6,
  "u_angle1": 0,
  "u_angle2": 0,
  "u_length": 1.1,
  "u_edges": 0,
  "u_blur": 0,
  "u_fadeIn": 1,
  "u_fadeOut": 0.3,
  "u_gradient": 0,
  "u_rotation": 0,
  "u_offsetX": 0,
  "u_offsetY": 0,
  "u_loop": 17,
  "u_seed": 2414,
  "u_speed": 0.78,
  "u_scale": 0.92,
  "u_waveAngle": -38,
  "u_distBias": 0,
  "u_centerBiasX": 0,
  "u_aspectStretch": 1,
  "u_fluteCurve": 1,
  "u_waveFreq": 2.4,
  "u_waveFreqX": 1,
  "u_waveFreqY": 1,
  "u_waveAmplitude": 1,
  "u_pleatHarmonics": 1,
  "u_ridgeSharpness": 1,
  "u_turbAmp": 0.62,
  "u_turbFreq": 1,
  "u_turbIter": 4,
  "u_warp": 0.5,
  "u_valleyDepth": 0.25,
  "u_silkSheen": 0.62,
  "u_causticRim": 0.65,
  "u_bevelWidth": 1,
  "u_dispersion": 0,
  "u_innerGlow": 0.35,
  "u_mousePush": 0.75,
  "u_mouseRadius": 0.65,
  "u_contrast": 1.08,
  "u_saturation": 1.12,
  "u_exposure": 1.05,
  "u_juasEnabled": 0,
  "u_juasTimeSpeed": 1,
  "u_juasTimeOffset": 0,
  "u_juasZoom": 1,
  "u_juasRotate": 0,
  "u_juasPanX": 0,
  "u_juasPanY": 0,
  "u_juasKaleido": 0,
  "u_juasPolarWrap": 0,
  "u_juasRippleAmp": 0,
  "u_juasRippleFreq": 6,
  "u_juasPixelate": 0,
  "u_juasGlitch": 0,
  "u_juasChromaSplit": 0.22,
  "u_juasHalftone": 0,
  "u_juasHalftonePitch": 3.5,
  "u_juasScanlines": 0,
  "u_juasGrain": 0.14,
  "u_juasVignette": 0.28,
  "u_juasBloom": 0.25,
  "u_juasHueShift": 0,
  "u_juasVibrance": 1.12,
  "u_juasGamma": 1,
  "u_juasPosterize": 0
};

const DEFAULT_COLOR_UNIFORMS: Record<string, string> = {
  "u_colorBack": "#080c14"
};

const DEFAULT_PALETTE_HEX: string[] = [
  "#080c14",
  "#1a4076",
  "#3a76bc",
  "#84b2e0",
  "#e4eef8"
];

export const DEFAULT_PROPS: Record<string, unknown> = {
  "colors": [
    "#080c14",
    "#1a4076",
    "#3a76bc",
    "#84b2e0",
    "#e4eef8"
  ],
  "u_colors": [
    "#080c14",
    "#1a4076",
    "#3a76bc",
    "#84b2e0",
    "#e4eef8"
  ],
  "colorCount": 5,
  "u_colorCount": 5,
  "colorBack": "#080c14",
  "u_colorBack": "#080c14",
  "grainEnabled": true,
  "u_grainEnabled": true,
  "grainAmount": 0.28,
  "u_grainAmount": 0.28,
  "density": 1.6,
  "u_density": 1.6,
  "angle1": 0,
  "u_angle1": 0,
  "angle2": 0,
  "u_angle2": 0,
  "length": 1.1,
  "u_length": 1.1,
  "edges": false,
  "u_edges": false,
  "blur": 0,
  "u_blur": 0,
  "fadeIn": 1,
  "u_fadeIn": 1,
  "fadeOut": 0.3,
  "u_fadeOut": 0.3,
  "gradient": 0,
  "u_gradient": 0,
  "rotation": 0,
  "u_rotation": 0,
  "offsetX": 0,
  "u_offsetX": 0,
  "offsetY": 0,
  "u_offsetY": 0,
  "loop": 17,
  "u_loop": 17,
  "seed": 2414,
  "u_seed": 2414,
  "speed": 0.78,
  "u_speed": 0.78,
  "scale": 0.92,
  "u_scale": 0.92,
  "waveAngle": -38,
  "u_waveAngle": -38,
  "distBias": 0,
  "u_distBias": 0,
  "centerBiasX": 0,
  "u_centerBiasX": 0,
  "aspectStretch": 1,
  "u_aspectStretch": 1,
  "fluteCurve": 1,
  "u_fluteCurve": 1,
  "waveFreq": 2.4,
  "u_waveFreq": 2.4,
  "waveFreqX": 1,
  "u_waveFreqX": 1,
  "waveFreqY": 1,
  "u_waveFreqY": 1,
  "waveAmplitude": 1,
  "u_waveAmplitude": 1,
  "pleatHarmonics": 1,
  "u_pleatHarmonics": 1,
  "ridgeSharpness": 1,
  "u_ridgeSharpness": 1,
  "turbAmp": 0.62,
  "u_turbAmp": 0.62,
  "turbFreq": 1,
  "u_turbFreq": 1,
  "turbIter": 4,
  "u_turbIter": 4,
  "warp": 0.5,
  "u_warp": 0.5,
  "valleyDepth": 0.25,
  "u_valleyDepth": 0.25,
  "silkSheen": 0.62,
  "u_silkSheen": 0.62,
  "causticRim": 0.65,
  "u_causticRim": 0.65,
  "bevelWidth": 1,
  "u_bevelWidth": 1,
  "dispersion": 0,
  "u_dispersion": 0,
  "innerGlow": 0.35,
  "u_innerGlow": 0.35,
  "mousePush": 0.75,
  "u_mousePush": 0.75,
  "mouseRadius": 0.65,
  "u_mouseRadius": 0.65,
  "contrast": 1.08,
  "u_contrast": 1.08,
  "saturation": 1.12,
  "u_saturation": 1.12,
  "exposure": 1.05,
  "u_exposure": 1.05,
  "juasEnabled": false,
  "u_juasEnabled": false,
  "juasTimeSpeed": 1,
  "u_juasTimeSpeed": 1,
  "juasTimeOffset": 0,
  "u_juasTimeOffset": 0,
  "juasZoom": 1,
  "u_juasZoom": 1,
  "juasRotate": 0,
  "u_juasRotate": 0,
  "juasPanX": 0,
  "u_juasPanX": 0,
  "juasPanY": 0,
  "u_juasPanY": 0,
  "juasKaleido": 0,
  "u_juasKaleido": 0,
  "juasPolarWrap": 0,
  "u_juasPolarWrap": 0,
  "juasRippleAmp": 0,
  "u_juasRippleAmp": 0,
  "juasRippleFreq": 6,
  "u_juasRippleFreq": 6,
  "juasPixelate": 0,
  "u_juasPixelate": 0,
  "juasGlitch": 0,
  "u_juasGlitch": 0,
  "juasChromaSplit": 0.22,
  "u_juasChromaSplit": 0.22,
  "juasHalftone": 0,
  "u_juasHalftone": 0,
  "juasHalftonePitch": 3.5,
  "u_juasHalftonePitch": 3.5,
  "juasScanlines": 0,
  "u_juasScanlines": 0,
  "juasGrain": 0.14,
  "u_juasGrain": 0.14,
  "juasVignette": 0.28,
  "u_juasVignette": 0.28,
  "juasBloom": 0.25,
  "u_juasBloom": 0.25,
  "juasHueShift": 0,
  "u_juasHueShift": 0,
  "juasVibrance": 1.12,
  "u_juasVibrance": 1.12,
  "juasGamma": 1,
  "u_juasGamma": 1,
  "juasPosterize": 0,
  "u_juasPosterize": 0,
  "color1": "#080c14",
  "color2": "#1a4076",
  "color3": "#3a76bc",
  "color4": "#84b2e0",
  "color5": "#e4eef8"
};

export const COMPONENT_PRESETS: Record<string, Record<string, unknown>> = {
  "preset1": {
    "u_colors": [
      "#080c14",
      "#1a4076",
      "#3a76bc",
      "#84b2e0",
      "#e4eef8"
    ],
    "color1": "#080c14",
    "color2": "#1a4076",
    "color3": "#3a76bc",
    "color4": "#84b2e0",
    "color5": "#e4eef8",
    "colorCount": 5,
    "u_colorCount": 5,
    "colorBack": "#080c14",
    "u_colorBack": "#080c14",
    "grainEnabled": true,
    "u_grainEnabled": true,
    "grainAmount": 0.28,
    "u_grainAmount": 0.28,
    "density": 1.6,
    "u_density": 1.6,
    "angle1": 0,
    "u_angle1": 0,
    "angle2": 0,
    "u_angle2": 0,
    "length": 1.1,
    "u_length": 1.1,
    "edges": false,
    "u_edges": false,
    "blur": 0,
    "u_blur": 0,
    "fadeIn": 1,
    "u_fadeIn": 1,
    "fadeOut": 0.3,
    "u_fadeOut": 0.3,
    "gradient": 0,
    "u_gradient": 0,
    "rotation": 0,
    "u_rotation": 0,
    "offsetX": 0,
    "u_offsetX": 0,
    "offsetY": 0,
    "u_offsetY": 0,
    "loop": 17,
    "u_loop": 17,
    "seed": 2414,
    "u_seed": 2414,
    "speed": 0.78,
    "u_speed": 0.78,
    "scale": 0.92,
    "u_scale": 0.92,
    "waveAngle": -38,
    "u_waveAngle": -38,
    "distBias": 0,
    "u_distBias": 0,
    "centerBiasX": 0,
    "u_centerBiasX": 0,
    "aspectStretch": 1,
    "u_aspectStretch": 1,
    "fluteCurve": 1,
    "u_fluteCurve": 1,
    "waveFreq": 2.4,
    "u_waveFreq": 2.4,
    "waveFreqX": 1,
    "u_waveFreqX": 1,
    "waveFreqY": 1,
    "u_waveFreqY": 1,
    "waveAmplitude": 1,
    "u_waveAmplitude": 1,
    "pleatHarmonics": 1,
    "u_pleatHarmonics": 1,
    "ridgeSharpness": 1,
    "u_ridgeSharpness": 1,
    "turbAmp": 0.62,
    "u_turbAmp": 0.62,
    "turbFreq": 1,
    "u_turbFreq": 1,
    "turbIter": 4,
    "u_turbIter": 4,
    "warp": 0.5,
    "u_warp": 0.5,
    "valleyDepth": 0.25,
    "u_valleyDepth": 0.25,
    "silkSheen": 0.62,
    "u_silkSheen": 0.62,
    "causticRim": 0.65,
    "u_causticRim": 0.65,
    "bevelWidth": 1,
    "u_bevelWidth": 1,
    "dispersion": 0,
    "u_dispersion": 0,
    "innerGlow": 0.35,
    "u_innerGlow": 0.35,
    "mousePush": 0.75,
    "u_mousePush": 0.75,
    "mouseRadius": 0.65,
    "u_mouseRadius": 0.65,
    "contrast": 1.08,
    "u_contrast": 1.08,
    "saturation": 1.12,
    "u_saturation": 1.12,
    "exposure": 1.05,
    "u_exposure": 1.05,
    "juasEnabled": false,
    "u_juasEnabled": false,
    "juasTimeSpeed": 1,
    "u_juasTimeSpeed": 1,
    "juasTimeOffset": 0,
    "u_juasTimeOffset": 0,
    "juasZoom": 1,
    "u_juasZoom": 1,
    "juasRotate": 0,
    "u_juasRotate": 0,
    "juasPanX": 0,
    "u_juasPanX": 0,
    "juasPanY": 0,
    "u_juasPanY": 0,
    "juasKaleido": 0,
    "u_juasKaleido": 0,
    "juasPolarWrap": 0,
    "u_juasPolarWrap": 0,
    "juasRippleAmp": 0,
    "u_juasRippleAmp": 0,
    "juasRippleFreq": 6,
    "u_juasRippleFreq": 6,
    "juasPixelate": 0,
    "u_juasPixelate": 0,
    "juasGlitch": 0,
    "u_juasGlitch": 0,
    "juasChromaSplit": 0.22,
    "u_juasChromaSplit": 0.22,
    "juasHalftone": 0,
    "u_juasHalftone": 0,
    "juasHalftonePitch": 3.5,
    "u_juasHalftonePitch": 3.5,
    "juasScanlines": 0,
    "u_juasScanlines": 0,
    "juasGrain": 0.14,
    "u_juasGrain": 0.14,
    "juasVignette": 0.28,
    "u_juasVignette": 0.28,
    "juasBloom": 0.25,
    "u_juasBloom": 0.25,
    "juasHueShift": 0,
    "u_juasHueShift": 0,
    "juasVibrance": 1.12,
    "u_juasVibrance": 1.12,
    "juasGamma": 1,
    "u_juasGamma": 1,
    "juasPosterize": 0,
    "u_juasPosterize": 0
  },
  "preset2": {
    "u_colors": [
      "#080c14",
      "#1a4076",
      "#3a76bc",
      "#84b2e0",
      "#e4eef8"
    ],
    "color1": "#080c14",
    "color2": "#1a4076",
    "color3": "#3a76bc",
    "color4": "#84b2e0",
    "color5": "#e4eef8",
    "colorCount": 5,
    "u_colorCount": 5,
    "colorBack": "#080c14",
    "u_colorBack": "#080c14",
    "grainEnabled": true,
    "u_grainEnabled": true,
    "grainAmount": 0.28,
    "u_grainAmount": 0.28,
    "density": 1.6,
    "u_density": 1.6,
    "angle1": 0,
    "u_angle1": 0,
    "angle2": 0,
    "u_angle2": 0,
    "length": 1.1,
    "u_length": 1.1,
    "edges": false,
    "u_edges": false,
    "blur": 0,
    "u_blur": 0,
    "fadeIn": 1,
    "u_fadeIn": 1,
    "fadeOut": 0.3,
    "u_fadeOut": 0.3,
    "gradient": 0,
    "u_gradient": 0,
    "rotation": 0,
    "u_rotation": 0,
    "offsetX": 0,
    "u_offsetX": 0,
    "offsetY": 0,
    "u_offsetY": 0,
    "loop": 17,
    "u_loop": 17,
    "seed": 2414,
    "u_seed": 2414,
    "speed": 0.78,
    "u_speed": 0.78,
    "scale": 0.92,
    "u_scale": 0.92,
    "waveAngle": -38,
    "u_waveAngle": -38,
    "distBias": 0,
    "u_distBias": 0,
    "centerBiasX": 0,
    "u_centerBiasX": 0,
    "aspectStretch": 1,
    "u_aspectStretch": 1,
    "fluteCurve": 1,
    "u_fluteCurve": 1,
    "waveFreq": 3.85,
    "u_waveFreq": 3.85,
    "waveFreqX": 1,
    "u_waveFreqX": 1,
    "waveFreqY": 1,
    "u_waveFreqY": 1,
    "waveAmplitude": 1,
    "u_waveAmplitude": 1,
    "pleatHarmonics": 1.95,
    "u_pleatHarmonics": 1.95,
    "ridgeSharpness": 1.85,
    "u_ridgeSharpness": 1.85,
    "turbAmp": 0.62,
    "u_turbAmp": 0.62,
    "turbFreq": 1,
    "u_turbFreq": 1,
    "turbIter": 4,
    "u_turbIter": 4,
    "warp": 0.5,
    "u_warp": 0.5,
    "valleyDepth": 0.25,
    "u_valleyDepth": 0.25,
    "silkSheen": 1.4,
    "u_silkSheen": 1.4,
    "causticRim": 0.65,
    "u_causticRim": 0.65,
    "bevelWidth": 1,
    "u_bevelWidth": 1,
    "dispersion": 0,
    "u_dispersion": 0,
    "innerGlow": 0.35,
    "u_innerGlow": 0.35,
    "mousePush": 0.75,
    "u_mousePush": 0.75,
    "mouseRadius": 0.65,
    "u_mouseRadius": 0.65,
    "contrast": 1.08,
    "u_contrast": 1.08,
    "saturation": 1.12,
    "u_saturation": 1.12,
    "exposure": 1.05,
    "u_exposure": 1.05,
    "juasEnabled": false,
    "u_juasEnabled": false
  },
  "preset3": {
    "u_colors": [
      "#080c14",
      "#1a4076",
      "#3a76bc",
      "#84b2e0",
      "#e4eef8"
    ],
    "color1": "#080c14",
    "color2": "#1a4076",
    "color3": "#3a76bc",
    "color4": "#84b2e0",
    "color5": "#e4eef8",
    "colorCount": 5,
    "u_colorCount": 5,
    "colorBack": "#080c14",
    "u_colorBack": "#080c14",
    "grainEnabled": true,
    "u_grainEnabled": true,
    "grainAmount": 0.28,
    "u_grainAmount": 0.28,
    "density": 1.6,
    "u_density": 1.6,
    "angle1": 0,
    "u_angle1": 0,
    "angle2": 0,
    "u_angle2": 0,
    "length": 1.1,
    "u_length": 1.1,
    "edges": false,
    "u_edges": false,
    "blur": 0,
    "u_blur": 0,
    "fadeIn": 1,
    "u_fadeIn": 1,
    "fadeOut": 0.3,
    "u_fadeOut": 0.3,
    "gradient": 0,
    "u_gradient": 0,
    "rotation": 0,
    "u_rotation": 0,
    "offsetX": 0,
    "u_offsetX": 0,
    "offsetY": 0,
    "u_offsetY": 0,
    "loop": 17,
    "u_loop": 17,
    "seed": 2414,
    "u_seed": 2414,
    "speed": 0.78,
    "u_speed": 0.78,
    "scale": 0.92,
    "u_scale": 0.92,
    "waveAngle": -38,
    "u_waveAngle": -38,
    "distBias": 0,
    "u_distBias": 0,
    "centerBiasX": 0,
    "u_centerBiasX": 0,
    "aspectStretch": 1,
    "u_aspectStretch": 1,
    "fluteCurve": 1,
    "u_fluteCurve": 1,
    "waveFreq": 2.4,
    "u_waveFreq": 2.4,
    "waveFreqX": 1,
    "u_waveFreqX": 1,
    "waveFreqY": 1,
    "u_waveFreqY": 1,
    "waveAmplitude": 1,
    "u_waveAmplitude": 1,
    "pleatHarmonics": 1,
    "u_pleatHarmonics": 1,
    "ridgeSharpness": 2.1,
    "u_ridgeSharpness": 2.1,
    "turbAmp": 0.62,
    "u_turbAmp": 0.62,
    "turbFreq": 1,
    "u_turbFreq": 1,
    "turbIter": 4,
    "u_turbIter": 4,
    "warp": 0.5,
    "u_warp": 0.5,
    "valleyDepth": 0.95,
    "u_valleyDepth": 0.95,
    "silkSheen": 1.6,
    "u_silkSheen": 1.6,
    "causticRim": 0.65,
    "u_causticRim": 0.65,
    "bevelWidth": 1,
    "u_bevelWidth": 1,
    "dispersion": 0,
    "u_dispersion": 0,
    "innerGlow": 0.35,
    "u_innerGlow": 0.35,
    "mousePush": 0.75,
    "u_mousePush": 0.75,
    "mouseRadius": 0.65,
    "u_mouseRadius": 0.65,
    "contrast": 1.42,
    "u_contrast": 1.42,
    "saturation": 1.38,
    "u_saturation": 1.38,
    "exposure": 1.05,
    "u_exposure": 1.05,
    "juasEnabled": false,
    "u_juasEnabled": false
  },
  "preset4": {
    "u_colors": [
      "#080c14",
      "#84b2e0",
      "#e4eef8",
      "#1a4076",
      "#3a76bc"
    ],
    "color1": "#080c14",
    "color2": "#84b2e0",
    "color3": "#e4eef8",
    "color4": "#1a4076",
    "color5": "#3a76bc",
    "colorCount": 5,
    "u_colorCount": 5,
    "colorBack": "#080c14",
    "u_colorBack": "#080c14",
    "grainEnabled": true,
    "u_grainEnabled": true,
    "grainAmount": 0.28,
    "u_grainAmount": 0.28,
    "density": 1.6,
    "u_density": 1.6,
    "angle1": 0,
    "u_angle1": 0,
    "angle2": 0,
    "u_angle2": 0,
    "length": 1.1,
    "u_length": 1.1,
    "edges": false,
    "u_edges": false,
    "blur": 0,
    "u_blur": 0,
    "fadeIn": 1,
    "u_fadeIn": 1,
    "fadeOut": 0.3,
    "u_fadeOut": 0.3,
    "gradient": 0,
    "u_gradient": 0,
    "rotation": 0,
    "u_rotation": 0,
    "offsetX": 0,
    "u_offsetX": 0,
    "offsetY": 0,
    "u_offsetY": 0,
    "loop": 17,
    "u_loop": 17,
    "seed": 2414,
    "u_seed": 2414,
    "speed": 0.78,
    "u_speed": 0.78,
    "scale": 1.1500000000000001,
    "u_scale": 1.1500000000000001,
    "waveAngle": -38,
    "u_waveAngle": -38,
    "distBias": 0,
    "u_distBias": 0,
    "centerBiasX": 0,
    "u_centerBiasX": 0,
    "aspectStretch": 1,
    "u_aspectStretch": 1,
    "fluteCurve": 1,
    "u_fluteCurve": 1,
    "waveFreq": 2.4,
    "u_waveFreq": 2.4,
    "waveFreqX": 1,
    "u_waveFreqX": 1,
    "waveFreqY": 1,
    "u_waveFreqY": 1,
    "waveAmplitude": 1,
    "u_waveAmplitude": 1,
    "pleatHarmonics": 1,
    "u_pleatHarmonics": 1,
    "ridgeSharpness": 1,
    "u_ridgeSharpness": 1,
    "turbAmp": 1.25,
    "u_turbAmp": 1.25,
    "turbFreq": 1,
    "u_turbFreq": 1,
    "turbIter": 4,
    "u_turbIter": 4,
    "warp": 2.25,
    "u_warp": 2.25,
    "valleyDepth": 0.25,
    "u_valleyDepth": 0.25,
    "silkSheen": 0.62,
    "u_silkSheen": 0.62,
    "causticRim": 0.65,
    "u_causticRim": 0.65,
    "bevelWidth": 1,
    "u_bevelWidth": 1,
    "dispersion": 0.88,
    "u_dispersion": 0.88,
    "innerGlow": 0.35,
    "u_innerGlow": 0.35,
    "mousePush": 0.75,
    "u_mousePush": 0.75,
    "mouseRadius": 0.65,
    "u_mouseRadius": 0.65,
    "contrast": 1.08,
    "u_contrast": 1.08,
    "saturation": 1.12,
    "u_saturation": 1.12,
    "exposure": 1.05,
    "u_exposure": 1.05,
    "juasEnabled": false,
    "u_juasEnabled": false
  }
};

function parseColorToVec4(input: string): [number, number, number, number] {
  const s = (input || "").trim();
  if (s.startsWith("#")) {
    let hex = s.slice(1);
    if (hex.length === 3) {
      hex = hex.replace(/(.)/g, "$1$1");
    }
    if (hex.length === 6) {
      return [
        parseInt(hex.slice(0, 2), 16) / 255,
        parseInt(hex.slice(2, 4), 16) / 255,
        parseInt(hex.slice(4, 6), 16) / 255,
        1,
      ];
    }
  }
  const m = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (m) {
    return [
      Math.min(1, Math.max(0, parseFloat(m[1]!) / 255)),
      Math.min(1, Math.max(0, parseFloat(m[2]!) / 255)),
      Math.min(1, Math.max(0, parseFloat(m[3]!) / 255)),
      m[4] !== undefined ? parseFloat(m[4]) : 1,
    ];
  }
  return [0.1, 0.4, 0.9, 1];
}

function hasActiveJuasPostFx(overrides: Record<string, unknown>): boolean {
  if (
    overrides.juasEnabled === true ||
    overrides.u_juasEnabled === true ||
    overrides.u_juasEnabled === 1
  ) {
    return true;
  }
  const zeroKeys = [
    "juasBloom",
    "juasChroma",
    "juasGrain",
    "juasVignette",
    "juasScanlines",
    "juasHalftone",
    "juasFrost",
    "juasSepia",
    "juasInvert",
    "juasPixelate",
    "juasKaleido",
    "juasRipple",
    "juasEdgeGlow",
    "juasPosterize",
    "juasSolarize",
    "juasDuotone",
    "juasThermal",
    "juasPrism",
    "juasExposure",
    "juasHueShift",
  ];
  for (const k of zeroKeys) {
    const v = overrides[k] ?? overrides["u_" + k];
    if (typeof v === "number" && Math.abs(v) > 0.005) return true;
  }
  const unitKeys = ["juasVibrance", "juasGamma"];
  for (const k of unitKeys) {
    const v = overrides[k] ?? overrides["u_" + k];
    if (typeof v === "number" && Math.abs(v - 1) > 0.005) return true;
  }
  return false;
}

export const ShaderGradientWebGL: React.FC<ShaderGradientWebGLProps> = ({
  preset = "preset1",
  paused = false,
  color1 = "#080c14",
  color2 = "#1a4076",
  color3 = "#3a76bc",
  color4 = "#84b2e0",
  color5 = "#e4eef8",
  colorCount = 5,
  colorBack = "#080c14",
  waveFreq = 2.4,
  waveAmplitude = 1,
  pleatHarmonics = 1,
  ridgeSharpness = 1,
  turbAmp = 0.62,
  warp = 0.5,
  bevelWidth = 1,
  silkSheen = 0.62,
  causticRim = 0.65,
  dispersion = 0,
  edges = false,
  grainEnabled = true,
  grainAmount = 0.28,
  speed = 0.78,
  seed = 2414,
  scale = 0.92,
  rotation = 0,
  waveAngle = -38,
  offsetX = 0,
  offsetY = 0,
  distBias = 0,
  centerBiasX = 0,
  aspectStretch = 1,
  density = 1.6,
  waveFreqX = 1,
  waveFreqY = 1,
  fluteCurve = 1,
  angle1 = 0,
  angle2 = 0,
  length = 1.1,
  blur = 0,
  fadeIn = 1,
  fadeOut = 0.3,
  gradient = 0,
  turbFreq = 1,
  turbIter = 4,
  valleyDepth = 0.25,
  innerGlow = 0.35,
  loop = 17,
  mousePush = 0.75,
  mouseRadius = 0.65,
  contrast = 1.08,
  saturation = 1.12,
  exposure = 1.05,
  juasEnabled = false,
  juasTimeSpeed = 1,
  juasTimeOffset = 0,
  juasZoom = 1,
  juasRotate = 0,
  juasPanX = 0,
  juasPanY = 0,
  juasKaleido = 0,
  juasPolarWrap = 0,
  juasRippleAmp = 0,
  juasRippleFreq = 6,
  juasPixelate = 0,
  juasGlitch = 0,
  juasChromaSplit = 0.22,
  juasHalftone = 0,
  juasHalftonePitch = 3.5,
  juasScanlines = 0,
  juasGrain = 0.14,
  juasVignette = 0.28,
  juasBloom = 0.25,
  juasHueShift = 0,
  juasVibrance = 1.12,
  juasGamma = 1,
  juasPosterize = 0,
  className = "",
  style,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef<boolean>(paused);
  const wakeLoopRef = useRef<(() => void) | null>(null);
  const prevPresetRef = useRef<string>(preset);
  const prevPropsRef = useRef<Record<string, unknown> | null>(null);

  const uniformValuesRef = useRef<Record<string, unknown>>({
    ...DEFAULT_PROPS,
  });

  // Effect 1: Initialize WebGL2 pipeline once and read live values from uniformValuesRef
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const mark = (stage: string) => { canvas.dataset.shaderStage = stage; };
    mark("creating-context");
    let context: WebGL2RenderingContext | null;
    try {
      context = canvas.getContext("webgl2", {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: true,
        powerPreference: "low-power",
      });
    } catch {
      mark("context-unavailable");
      return;
    }
    const gl = context;
    if (!gl || gl.isContextLost()) {
      mark(gl ? "context-lost" : "context-unavailable");
      return;
    }

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    mark("compiling-vertex");
    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    if (!vs) {
      mark("vertex-compile-failed");
      return;
    }
    mark("compiling-fragment");
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!fs) {
      gl.deleteShader(vs);
      mark("fragment-compile-failed");
      return;
    }

    mark("linking-program");
    const prog = gl.createProgram();
    if (prog) {
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
    }
    if (!prog || !gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      if (prog) gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      mark("program-link-failed");
      return;
    }

    const vao = gl.createVertexArray();
    const buf = gl.createBuffer();
    const dummyTex = gl.createTexture();
    if (!vao || !buf || !dummyTex) {
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(buf);
      gl.deleteTexture(dummyTex);
      mark("resource-allocation-failed");
      return;
    }
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    gl.bindTexture(gl.TEXTURE_2D, dummyTex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 255])
    );
    mark("awaiting-first-draw");

    const locCache = new Map<string, WebGLUniformLocation | null>();
    const getLoc = (name: string) => {
      if (locCache.has(name)) return locCache.get(name)!;
      const loc = gl.getUniformLocation(prog, name);
      locCache.set(name, loc);
      return loc;
    };

    let dpr = 1;
    const fitCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const deviceRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      const MAX_PIXELS = 320_000;
      const width = Math.max(1, rect.width || window.innerWidth || 960);
      const height = Math.max(1, rect.height || window.innerHeight || 540);
      const scale = Math.min(deviceRatio, Math.sqrt(MAX_PIXELS / (width * height)));
      const w = Math.max(1, Math.floor(width * scale));
      const h = Math.max(1, Math.floor(height * scale));
      dpr = scale;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    fitCanvas();

    let rafId = 0;
    let simTime = 1.6;
    let lastTs = performance.now();
    let onScreen = true;
    const mayDraw = () => onScreen && !document.hidden && !gl.isContextLost();

    const drawCurrentFrame = (dt: number) => {
      const overrides = uniformValuesRef.current || {};
      const autoJuasOn = hasActiveJuasPostFx(overrides);

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);

      for (const [uKey, defaultVal] of Object.entries(DEFAULT_SCALAR_UNIFORMS)) {
        const shortKey = uKey.startsWith("u_") ? uKey.slice(2) : uKey;
        const raw =
          overrides[shortKey] !== undefined ? overrides[shortKey] : overrides[uKey];
        let numVal = defaultVal;
        if (uKey === "u_juasEnabled" && autoJuasOn) {
          numVal = 1;
        } else if (typeof raw === "number" && Number.isFinite(raw)) {
          numVal = raw;
        } else if (typeof raw === "boolean") {
          numVal = raw ? 1 : 0;
        }
        const loc = getLoc(uKey);
        if (loc !== null) gl.uniform1f(loc, numVal);
      }

      for (const [uKey, defaultCss] of Object.entries(DEFAULT_COLOR_UNIFORMS)) {
        const shortKey = uKey.startsWith("u_") ? uKey.slice(2) : uKey;
        const raw =
          overrides[shortKey] !== undefined ? overrides[shortKey] : overrides[uKey];
        const [r, g, b, a] = parseColorToVec4(
          typeof raw === "string" ? raw : defaultCss
        );
        const loc = getLoc(uKey);
        if (loc !== null) gl.uniform4f(loc, r, g, b, a);
      }

      const paletteRaw = [
        typeof overrides.color1 === "string" ? overrides.color1 : DEFAULT_PALETTE_HEX[0],
        typeof overrides.color2 === "string" ? overrides.color2 : DEFAULT_PALETTE_HEX[1],
        typeof overrides.color3 === "string" ? overrides.color3 : DEFAULT_PALETTE_HEX[2],
        typeof overrides.color4 === "string" ? overrides.color4 : DEFAULT_PALETTE_HEX[3],
        typeof overrides.color5 === "string" ? overrides.color5 : DEFAULT_PALETTE_HEX[4],
      ];
      const lenLoc = getLoc("u_colors_length");
      if (lenLoc !== null) gl.uniform1i(lenLoc, paletteRaw.length);
      for (let i = 0; i < 8; i++) {
        const css = i < paletteRaw.length ? String(paletteRaw[i]) : "#000000";
        const [r, g, b, a] = parseColorToVec4(css);
        const itemLoc = getLoc(`u_colors[${i}]`);
        if (itemLoc !== null) gl.uniform4f(itemLoc, r, g, b, a);
      }

      const resLoc = getLoc("u_resolution");
      if (resLoc !== null) gl.uniform2f(resLoc, canvas.width, canvas.height);
      const timeLoc = getLoc("u_time");
      if (timeLoc !== null) gl.uniform1f(timeLoc, simTime);
      const dtLoc = getLoc("u_deltaTime");
      if (dtLoc !== null) gl.uniform1f(dtLoc, dt);
      const prLoc = getLoc("u_pixelRatio");
      if (prLoc !== null) gl.uniform1f(prLoc, dpr);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, dummyTex);
      const pushLoc = getLoc("u_push_buffer");
      if (pushLoc !== null) gl.uniform1i(pushLoc, 0);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!canvas.dataset.shaderReady) {
        if (gl.getError() !== gl.NO_ERROR) {
          mark(gl.isContextLost() ? "context-lost" : "draw-failed");
          return false;
        }
        canvas.dataset.shaderReady = "true";
        mark("ready");
      }
      return true;
    };

    const renderLoop = (now: number) => {
      rafId = 0;
      if (pausedRef.current || !mayDraw()) return;
      if (now - lastTs >= 1000 / 30) {
        const dt = Math.min(Math.max((now - lastTs) * 0.001, 0.001), 0.08);
        lastTs = now;
        simTime += dt;
        if (!drawCurrentFrame(dt)) return;
      }
      rafId = requestAnimationFrame(renderLoop);
    };

    const stop = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    };
    const wake = () => {
      if (!mayDraw()) { stop(); return; }
      if (!drawCurrentFrame(0.016)) { stop(); return; }
      if (pausedRef.current) stop();
      else if (!rafId) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(renderLoop);
      }
    };
    const lost = () => {
      delete canvas.dataset.shaderReady;
      mark("context-lost");
      stop();
    };
    canvas.addEventListener("webglcontextlost", lost);
    wakeLoopRef.current = wake;
    const ro = new ResizeObserver(() => { fitCanvas(); wake(); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => { onScreen = entry?.isIntersecting ?? false; wake(); });
    io.observe(canvas);
    document.addEventListener("visibilitychange", wake);

    return () => {
      wakeLoopRef.current = null;
      stop();
      delete canvas.dataset.shaderReady;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", wake);
      canvas.removeEventListener("webglcontextlost", lost);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
      gl.deleteTexture(dummyTex);
      // Strict Mode and Fast Refresh can replay this effect on the same DOM
      // canvas. Free our resources, but do not invalidate its reusable context.
    };
  }, []);

  // Effect 2: Sync incoming Juas.dev COMPONENT PROPS changes in place and wake the GPU frame immediately
  useEffect(() => {
    pausedRef.current = Boolean(paused);

    if (preset && preset !== prevPresetRef.current && COMPONENT_PRESETS[preset]) {
      prevPresetRef.current = preset;
      const p = COMPONENT_PRESETS[preset];
      for (const [k, v] of Object.entries(p)) {
        uniformValuesRef.current[k] = v;
      }
    }

    const currentProps: Record<string, unknown> = {
      color1,
      color2,
      color3,
      color4,
      color5,
      colorCount,
      colorBack,
      waveFreq,
      waveAmplitude,
      pleatHarmonics,
      ridgeSharpness,
      turbAmp,
      warp,
      bevelWidth,
      silkSheen,
      causticRim,
      dispersion,
      edges,
      grainEnabled,
      grainAmount,
      speed,
      seed,
      scale,
      rotation,
      waveAngle,
      offsetX,
      offsetY,
      distBias,
      centerBiasX,
      aspectStretch,
      density,
      waveFreqX,
      waveFreqY,
      fluteCurve,
      angle1,
      angle2,
      length,
      blur,
      fadeIn,
      fadeOut,
      gradient,
      turbFreq,
      turbIter,
      valleyDepth,
      innerGlow,
      loop,
      mousePush,
      mouseRadius,
      contrast,
      saturation,
      exposure,
      juasEnabled,
      juasTimeSpeed,
      juasTimeOffset,
      juasZoom,
      juasRotate,
      juasPanX,
      juasPanY,
      juasKaleido,
      juasPolarWrap,
      juasRippleAmp,
      juasRippleFreq,
      juasPixelate,
      juasGlitch,
      juasChromaSplit,
      juasHalftone,
      juasHalftonePitch,
      juasScanlines,
      juasGrain,
      juasVignette,
      juasBloom,
      juasHueShift,
      juasVibrance,
      juasGamma,
      juasPosterize,
    };

    const prev = prevPropsRef.current;
    for (const [k, v] of Object.entries(currentProps)) {
      if (v === undefined) continue;
      if (!prev || prev[k] !== v) {
        uniformValuesRef.current[k] = v;
        uniformValuesRef.current["u_" + k] = v;
        if (prev && k.startsWith("juas") && k !== "juasEnabled") {
          uniformValuesRef.current.juasEnabled = true;
          uniformValuesRef.current.u_juasEnabled = 1;
        }
      }
    }
    prevPropsRef.current = currentProps;
    wakeLoopRef.current?.();
  }, [
    preset,
    paused,
    color1,
    color2,
    color3,
    color4,
    color5,
    colorCount,
    colorBack,
    waveFreq,
    waveAmplitude,
    pleatHarmonics,
    ridgeSharpness,
    turbAmp,
    warp,
    bevelWidth,
    silkSheen,
    causticRim,
    dispersion,
    edges,
    grainEnabled,
    grainAmount,
    speed,
    seed,
    scale,
    rotation,
    waveAngle,
    offsetX,
    offsetY,
    distBias,
    centerBiasX,
    aspectStretch,
    density,
    waveFreqX,
    waveFreqY,
    fluteCurve,
    angle1,
    angle2,
    length,
    blur,
    fadeIn,
    fadeOut,
    gradient,
    turbFreq,
    turbIter,
    valleyDepth,
    innerGlow,
    loop,
    mousePush,
    mouseRadius,
    contrast,
    saturation,
    exposure,
    juasEnabled,
    juasTimeSpeed,
    juasTimeOffset,
    juasZoom,
    juasRotate,
    juasPanX,
    juasPanY,
    juasKaleido,
    juasPolarWrap,
    juasRippleAmp,
    juasRippleFreq,
    juasPixelate,
    juasGlitch,
    juasChromaSplit,
    juasHalftone,
    juasHalftonePitch,
    juasScanlines,
    juasGrain,
    juasVignette,
    juasBloom,
    juasHueShift,
    juasVibrance,
    juasGamma,
    juasPosterize,
  ]);

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{ width: "100%", height: "100%", ...style }}
    >
      <canvas ref={canvasRef} className="w-full h-full block" data-shader-stage="mounted" />
    </div>
  );
};

export default ShaderGradientWebGL;
