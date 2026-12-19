import type { LandscapeDetail } from './ArtPresentation.ts'

export const PAINT_NOISE = /* glsl */ `
float kHash( vec2 p ) {
  vec3 h = fract( p.xyx * vec3( .1031, .11369, .13787 ) );
  h += dot( h, h.yzx + 19.19 );
  return fract( ( h.x + h.y ) * h.z );
}

float kNoise( vec2 p ) {
  vec2 cell = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( kHash( cell ), kHash( cell + vec2( 1, 0 ) ), f.x ),
              mix( kHash( cell + vec2( 0, 1 ) ), kHash( cell + 1.0 ), f.x ), f.y );
}
`

/** The same moving breaks in the light cross the road, the party and the tree crowns. */
export const PAINT_LIGHT = /* glsl */ `
{
  vec3 sun = vec3( 0, 1, 0 );
  #if NUM_DIR_LIGHTS > 0
    sun = transformDirectionByInverseViewMatrix( directionalLights[0].direction, viewMatrix );
  #endif
  vec2 p = ( vStylizedWorld.xz - vStylizedWorld.y * sun.xz / max( .25, sun.y ) ) * .084;
  p -= uArtWind.xy * uArtTime * (.014 + .018 * uArtWind.z);
  float opening = smoothstep( .28, .64, kNoise( p ) * .77 + kNoise( p * 3.1 ) * .23 );
  float day = smoothstep( .94, 2.6, uBandReference );
  reflectedLight.directDiffuse *= mix( vec3( .48, .58, .77 ), vec3( 1.13, 1.06, .99 ), opening );
  reflectedLight.directSpecular *= .55 + .45 * opening;

  // Sky bounce on the shadow side and a narrow, coloured glint on polished edges.
  vec3 eye = normalize( vViewPosition );
  float edge = 1.0 - clamp( dot( eye, normal ), 0.0, 1.0 );
  float rim = edge * edge * ( .24 + .76 * edge );
  vec3 bounce = mix( vec3( .19, .33, .64 ), vec3( .75, .88, 1.0 ), day );
  reflectedLight.indirectDiffuse += bounce * ( .065 + .14 * rim ) * diffuseColor.rgb;
  reflectedLight.indirectSpecular += bounce * ( .009 + .032 * rim ) * ( .42 + .58 * day );
  vec3 refl = transformDirectionByInverseViewMatrix( reflect( -eye, normal ), viewMatrix );
  float stripe = smoothstep( -.13, .03, refl.y ) - smoothstep( .08, .45, refl.y );
  reflectedLight.indirectSpecular += material.metalness * ( .32 + .68 * day ) *
    ( bounce * ( .045 + .25 * rim + .13 * max( refl.y, 0.0 ) ) + vec3( 1.0, .77, .45 ) * .42 * stripe );

  vec3 ray = normalize( vStylizedWorld - cameraPosition );
  float facing = max( 0.0, dot( ray, sun ) );
  float haze = smoothstep( 9.0, 51.0, length( vViewPosition ) ) * pow( facing, 5.0 );
  float shafts = kNoise( vec2( dot( p, vec2( -sun.z, sun.x ) ) * 3.8, .34 ) );
  reflectedLight.indirectSpecular += vec3( 1.0, .64, .24 ) * haze * day * (.013 + .072 * shafts);
  reflectedLight.indirectSpecular += vec3( 1.0, .74, .4 ) * day * facing * rim * .13;
}
`

/** Grass and flowers use eight generated swatches, two crossing planes per tuft. */
export const MEADOW_VERTEX = /* glsl */ `
#if defined( USE_INSTANCING ) && defined( USE_MAP )
  vec2 root = instanceMatrix[3].xz;
  float fade = 1.0 - smoothstep( 28.0, 46.0, distance( root, cameraPosition.xz ) );
  transformed *= fade;
  float gust = sin( dot( root, vec2( .71, .35 ) ) - uArtTime * 2.35 );
  transformed.xz += kArtWindShear().xz * max( transformed.y, 0.0 ) * ( 3.8 + 1.9 * gust );
  float pick = mod( float( gl_InstanceID ), 23.0 );
  float wild = sin( root.x * .65 + root.y * .41 ) + sin( root.y * .81 - root.x * .28 );
  float swatch = pick < 5.0 && wild > -.42 ? 4.0 + mod( pick, 4.0 ) : mod( pick, 4.0 );
  vMapUv = ( vec2( mod( swatch, 4.0 ), floor( swatch * .25 ) ) + .025 + .95 * uv ) * vec2( .25, .5 );
#endif
`

const PAINT: Record<LandscapeDetail, string> = {
  grassland: /* glsl */ `
    vec2 p = vStylizedWorld.xz;
    float wash = kNoise( p * .31 + .6 * kNoise( p * .87 ) );
    vec2 stroke = vec2( p.x + p.y * .73, p.y - p.x * .33 ) * vec2( 3.5, 10.0 );
    float dab = mix( kNoise( stroke ), .5, smoothstep( .5, 1.8, length( fwidth( stroke ) ) ) );
    float moss = smoothstep( .24, .68, wash * .75 + dab * .25 );
    diffuseColor.rgb *= mix( vec3( .53, .72, 1.05 ), vec3( 1.31, 1.09, .84 ), moss );
    diffuseColor.rgb *= .8 + .42 * dab;
    float drift = smoothstep( .21, .56, wash * .83 + dab * .17 );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .63, .73, .87 ) * ( .89 + .11 * dab ),
      uArtWeather.y * ( .38 + .58 * drift ) );
  `,
  track: /* glsl */ `
    vec2 p = vStylizedWorld.xz;
    float sand = kNoise( p * 3.2 ) * .72 + .28 * kNoise( p * 15.0 );
    float across = abs( vMapUv.x - .5 );
    float edge = .418 + .072 * ( sand - .5 ) + .1 * ( kNoise( p * 1.7 ) - .35 );
    if ( across > edge ) discard;
    float track = abs( across - .226 - .019 * ( kNoise( p * .6 ) - .5 ) );
    float rut = 1.0 - smoothstep( .012, .047, track + .036 * ( sand - .5 ) );
    float wear = smoothstep( .04, .34, vMapUv.y ) * ( .55 + .45 * kNoise( p * .68 ) );
    diffuseColor.rgb *= ( .73 + .5 * sand ) * ( 1.0 - .46 * rut * wear );
    diffuseColor.rgb *= 1.0 - .34 * smoothstep( edge - .09, edge, across );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .67, .75, .86 ),
      uArtWeather.y * ( 1.0 - rut ) * smoothstep( .3, .85, sand ) );
    roughnessFactor -= .34 * uArtWeather.z * rut;
  `,
  cobbles: /* glsl */ `
    vec2 p = vStylizedWorld.xz;
    vec2 uv = p * vec2( 1.3333333, 2.0 );
    uv.x += mod( floor( uv.y ), 2.0 ) * .5;
    vec2 cell = fract( uv );
    float block = kHash( floor( uv ) );
    float chip = kNoise( p * 12.0 );
    vec2 gap = min( cell, 1.0 - cell ) * vec2( 1.5, 1.0 );
    float cut = min( gap.x, gap.y ) - .04 * chip;
    float close = 1.0 - smoothstep( .05, .23, max( fwidth( uv.x ), fwidth( uv.y ) ) );
    float joint = 1.0 - smoothstep( .0, .035, cut );
    float bevel = max( 0.0, 1.0 - abs( cut - .05 ) * 28.0 );
    diffuseColor.rgb *= mix( vec3( .71, .76, .86 ), vec3( 1.13, 1.06, .96 ), block );
    diffuseColor.rgb *= 1.0 + close * ( .18 * bevel - .45 * joint + .13 * ( chip - .5 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .7, .8, .91 ), uArtWeather.y * .48 );
  `,
  rock: /* glsl */ `
    vec2 p = vec2( vStylizedWorld.x + vStylizedWorld.z, vStylizedWorld.y );
    float strata = kNoise( p * vec2( 1.5, 5.0 ) + kNoise( p * 3.0 ) );
    diffuseColor.rgb *= .72 + .53 * strata;
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .75, .85, .96 ),
      uArtWeather.y * smoothstep( .36, .78, kUp + .19 * ( strata - .5 ) ) );
  `,
  timber: /* glsl */ `
    vec2 p = vec2( vStylizedWorld.x + vStylizedWorld.z, vStylizedWorld.y );
    float grain = kNoise( p * vec2( 1.8, 14.0 ) );
    float course = fract( p.y * 2.7 + .045 * grain );
    float seam = ( 1.0 - smoothstep( .0, .067, course ) ) * ( 1.0 - smoothstep( .04, .17, fwidth( p.y ) ) );
    diffuseColor.rgb *= .89 + .23 * grain - .21 * seam;
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .79, .88, 1.0 ),
      uArtWeather.y * smoothstep( .4, .81, kUp + .21 * ( grain - .5 ) ) * .84 );
  `,
  canopy: /* glsl */ `
    vec2 p = vStylizedWorld.xz + vStylizedWorld.y * vec2( .53, .81 );
    float clusters = kNoise( p * 2.6 );
    float tips = kNoise( p * 11.0 + clusters );
    float leaves = smoothstep( .32, .59, .6 * clusters + .4 * tips );
    diffuseColor.rgb *= mix( vec3( .56, .73, .87 ), vec3( 1.52, 1.19, .9 ), leaves );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .74, .87, 1.0 ),
      uArtWeather.y * smoothstep( .35, .84, kUp + .43 * ( leaves - .5 ) ) );
  `,
  meadow: /* glsl */ `
    if ( kUp < 0.0 ) normal = -normal;
    float frost = smoothstep( .04, .39, mod( vMapUv.y, .5 ) );
    if ( vMapUv.y > .69 ) diffuseColor.rgb *= vec3( 1.46, 1.24, 1.34 );
    diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( .25, .28, .36 ), vec3( .69, .8, .96 ), frost ),
      uArtWeather.y * .93 );
  `,
  lantern: /* glsl */ `
    float lamplight = 1.0 - smoothstep( 1.05, 3.5, uBandReference );
    float flicker = sin( uArtTime * 6.0 + floor( vStylizedWorld.x ) ) * sin( uArtTime * 4.3 );
    totalEmissiveRadiance *= vec3( 1.0, .73, .38 ) * ( .48 + lamplight * ( 4.8 + .34 * flicker ) );
  `,
}

export function landscapePaint(detail: LandscapeDetail): string {
  return /* glsl */ `{
    float kUp = transformDirectionByInverseViewMatrix( normal, viewMatrix ).y;
    ${PAINT[detail]}
  }`
}

export const WATER_HEADER = /* glsl */ `
varying vec4 vArtWater;
vec3 kRippleLayer( vec2 current ) {
  float bend = kNoise( current * .78 );
  vec2 ripples = vec2( current.x - .47 * current.y, current.y + current.x * .42 ) * vec2( 1.7, 7.4 );
  float crest = kNoise( ripples + 2.0 * bend );
  float chop = kNoise( current * vec2( 5.3, 1.6 ) + crest );
  return vec3( bend, crest, chop );
}
`

export const WATER_COLOUR = /* glsl */ `
{
  // Bounded, overlapping phases keep the interpolated flow at bends from
  // stretching the ripples farther apart for every second the run lasts.
  vec2 p = vStylizedWorld.xz;
  float phase = fract( uArtTime / 4.0 );
  vec2 shift = vArtWater.xy * 2.68;
  vec3 waves = mix( kRippleLayer( p - shift * phase ),
    kRippleLayer( p - shift * fract( phase + .5 ) ), smoothstep( .0, 1.0, abs( phase * 2.0 - 1.0 ) ) );
  float bend = waves.x;
  float crest = waves.y;
  float chop = waves.z;
  float sparkleVisibility = 1.0 - smoothstep( .06, .28, length( fwidth( p ) ) );
  float bank = clamp( vArtWater.z, 0.0, 1.0 );
  float depth = smoothstep( 0.0, 2.8, vArtWater.w );
  vec3 eye = normalize( vViewPosition );
  float fresnel = pow( 1.0 - clamp( dot( eye, normal ), 0.0, 1.0 ), 2.3 );
  vec3 sky = mix( uArtHorizon, uArtSky, clamp( .22 + .56 * bend + .25 * ( chop - .5 ), 0.0, 1.0 ) );
  float sun = smoothstep( .27, 2.35, uBandReference );
  vec3 water = totalDiffuse * ( 1.18 - .28 * depth + .19 * ( bend - .5 ) );
  water = mix( water, sky * vec3( .66, .93, 1.12 ), .15 + .57 * fresnel );
  #ifdef USE_MAP
    float edge = abs( vMapUv.x - .5 ) * 2.0;
    float shore = edge + .043 * ( kNoise( p * 2.2 ) - .81 ) + .016 * ( chop - .67 );
    if ( shore > .986 ) discard;
    bank = smoothstep( .86, .99, shore );
  #endif
  float foam = smoothstep( .86, 1.01, bank + .35 * ( crest - .48 ) );
  float light = sparkleVisibility * smoothstep( .68, .85, .68 * crest + .32 * chop );
  float glitter = light * ( .19 + 1.45 * smoothstep( .63, .86, bend ) );
  outgoingLight = water + ( .13 + .87 * sun ) * (
    vec3( .62, .96, 1.0 ) * foam * ( .16 + .38 * chop ) + vec3( 1.0, .95, .74 ) * glitter );
  outgoingLight += min( totalSpecular, vec3( 1.3 ) ) * ( .055 + .75 * light + .14 * chop );
}
`
