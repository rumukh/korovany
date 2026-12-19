import * as THREE from 'three'
import { PAINT_NOISE } from './landscapeShader.ts'

/** A single opaque sky draw, behind the streamed terrain and the existing celestial bodies. */
export class PaintedSky extends THREE.ShaderMaterial {
  readonly color = new THREE.Color()

  constructor() {
    super({
      name: 'painted-sky',
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        skyTint: { value: null },
        horizon: { value: new THREE.Color() },
        sunRay: { value: new THREE.Vector3() },
        cloud: { value: 0 },
        time: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vRay;
        void main() {
          vRay = position;
          gl_Position = projectionMatrix * viewMatrix * vec4( position, 0.0 );
          gl_Position.z = gl_Position.w;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 skyTint, horizon, sunRay;
        uniform float cloud, time;
        varying vec3 vRay;
        ${PAINT_NOISE}

        // Sampling on the unit circle keeps both ends of the panorama continuous.
        float ridge( vec2 d, float phase, float frequency ) {
          float a = kNoise( d * frequency + phase );
          float b = kNoise( d * frequency * 2.7 - phase );
          return 1.0 - abs( 2.0 * ( .72 * a + .28 * b ) - 1.0 );
        }

        void main() {
          vec3 ray = normalize( vRay );
          float h = ray.y;
          float daylight = smoothstep( -.14, .18, sunRay.y );
          float evening = 1.0 - smoothstep( .04, .42, abs( sunRay.y ) );
          float facing = max( 0.0, dot( ray, sunRay ) );
          float halo = pow( facing, 6.0 );
          vec3 glow = mix( vec3( 1.0, .75, .43 ), vec3( 1.0, .42, .18 ), evening );
          vec3 high = mix( vec3( .019, .22, .55 ), vec3( .105, .24, .38 ), cloud );
          vec3 middle = mix( vec3( .16, .51, .86 ), vec3( .26, .42, .58 ), cloud );
          vec3 sky = mix( middle, high, smoothstep( .1, .82, h ) ) * skyTint;
          sky += vec3( .016, .033, .095 ) * ( 1.0 - daylight );
          sky = mix( horizon, sky, smoothstep( -.04, .34, h ) );
          sky += glow * ( .15 + .22 * halo ) * ( .51 * daylight + evening ) *
            ( 1.0 - .58 * cloud ) * ( 1.0 - smoothstep( .02, .36, h ) );

          // Broad cloud banks, a broken sunward lip and a thin, higher wind layer.
          vec2 q = ray.xz / ( max( h, 0.0 ) + .15 );
          vec2 p = q * vec2( 1.21, 1.63 ) + time * vec2( .019, -.007 );
          float broad = kNoise( p );
          float mist = kNoise( p * 2.04 + broad );
          float wisp = kNoise( p * 5.32 + mist );
          float billow = .52 * broad + .26 * mist + .15 * wisp + .07 * kNoise( p * 12.3 );
          float density = billow + cloud * .24;
          float body = smoothstep( .465, .586, density ) * smoothstep( .015, .13, h );
          float edge = 1.0 - smoothstep( .485, .565, density );
          vec3 shade = mix( vec3( .38, .51, .75 ), vec3( .16, .24, .38 ), cloud );
          vec3 cloudColor = mix( shade, vec3( .9, .85, .75 ), smoothstep( .29, .76, mist ) * ( 1.0 - cloud * .46 ) );
          cloudColor = cloudColor * skyTint + glow * ( .22 + .61 * halo ) * ( edge + evening * .4 ) * daylight;
          sky = mix( sky, cloudColor, body * .93 );
          sky += glow * ( .14 * halo + .52 * pow( facing, 48.0 ) + 1.35 * pow( facing, 490.0 ) ) *
            ( 1.0 - cloud * .51 ) * ( 1.0 - .58 * body );
          sky += vec3( .13, .24, .52 ) * pow( max( 0.0, dot( ray, -sunRay ) ), 72.0 ) * ( 1.0 - daylight );

          if ( sunRay.y < .0 ) {
            float night = smoothstep( .0, .32, -sunRay.y );
            vec2 arc = ray.xz * 4.1;
            float line = .17 + .14 * kNoise( arc + time * .037 ) + .05 * sin( ray.x * 11.0 + ray.z * 4.3 );
            float streaks = kNoise( ray.xz * 81.0 + vec2( time * .45, 0.0 ) );
            float ribbon = smoothstep( -.02, .015, h - line ) * exp( -9.0 * abs( h - line ) );
            vec3 aurora = mix( vec3( .056, .49, .36 ), vec3( .22, .14, .61 ), smoothstep( .0, .18, h - line ) );
            sky += night * ( 1.0 - .72 * cloud ) * ribbon * ( .15 + .85 * streaks ) * aurora;
          }

          if ( h < .31 ) {
            vec2 d = normalize( ray.xz + vec2( .00001, 0.0 ) );
            float azimuth = atan( d.x, d.y ) * .159154943;
            float tooth = 1.0 - abs( 2.0 * fract( azimuth * 21.0 + .27 ) - 1.0 );
            float chips = kNoise( d * 104.0 ) * .014 + kNoise( d * 361.0 ) * .005;
            float peak = .028 + .102 * ridge( d, 18.0, 4.15 ) + .086 * tooth +
              .038 * ridge( d, 9.0, 19.0 ) + chips;
            float range = .014 + .088 * kNoise( d * 7.0 ) + .04 * ridge( d, 3.0, 13.0 ) + chips;
            float hills = -.016 + .074 * kNoise( d * 9.0 + 5.0 ) + .024 * kNoise( d * 27.0 );
            float trees = azimuth * 749.0 + 2.0 * kNoise( d * 46.0 );
            float spruces = .017 * ( 1.0 - abs( 2.0 * fract( trees ) - 1.0 ) ) *
              ( .23 + kHash( vec2( mod( floor( trees ), 749.0 ), 1.0 ) ) );

            float facet = kNoise( d * 49.0 + vec2( h * 32.0, h * 12.0 ) );
            float crags = kNoise( d * 154.0 + h * 73.0 );
            float sunward = smoothstep( .31, .68, facet * .8 + .2 * crags );
            float snow = smoothstep( .009, .016, h - peak * .72 + ( crags - .5 ) * .036 +
              ( facet - .5 ) * .065 ) * smoothstep( .092, .16, h );
            vec3 cold = mix( vec3( .032, .056, .14 ), vec3( .115, .25, .44 ), daylight );
            vec3 lit = mix( vec3( .33, .47, .64 ), vec3( .76, .49, .38 ), evening );
            vec3 rock = mix( cold, lit * skyTint, sunward );
            vec3 ice = mix( vec3( .42, .66, .89 ), vec3( .94, .83, .71 ), sunward ) * skyTint;
            vec3 mountain = mix( rock, ice + glow * .22 * halo, snow );
            mountain = mix( mountain, horizon, .21 + .65 * ( 1.0 - smoothstep( .025, peak, h ) ) );
            sky = mix( sky, mountain, 1.0 - smoothstep( peak - .0011, peak + .0011, h ) );
            vec3 ridgeColor = mix( horizon, cold * vec3( .8, 1.12, 1.08 ), .69 * smoothstep( -.03, range, h ) );
            sky = mix( sky, ridgeColor, 1.0 - smoothstep( range - .0012, range + .0012, h ) );
            vec3 line = mix( horizon, cold * vec3( .37, .73, .67 ), .62 * smoothstep( -.08, .06, h ) );
            sky = mix( sky, line, 1.0 - smoothstep( hills - .001, hills + .001, h - spruces ) );
            sky = mix( horizon, sky, smoothstep( -.095, .02, h ) );
            sky += vec3( 1.0, .46, .17 ) * daylight * evening * pow( facing, 13.0 ) *
              ( .055 + .23 * smoothstep( .0, .29, h ) ) * ( 1.0 - .44 * cloud ) *
              ( 1.0 - smoothstep( .22, .31, h ) );
          }
          gl_FragColor = vec4( sky, 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
    this.uniforms.skyTint.value = this.color
  }

  update(horizon: THREE.Color, sun: THREE.Vector3, cloud: number, time: number): void {
    this.uniforms.horizon.value.copy(horizon)
    this.uniforms.sunRay.value.copy(sun).normalize()
    this.uniforms.cloud.value = THREE.MathUtils.smoothstep(cloud, 0.3, 1)
    this.uniforms.time.value = time
  }
}
