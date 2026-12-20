import * as THREE from 'three'

/** Critically damped: starting, stopping and changing direction preserve velocity. */
export class MotionBlend {
  value = 0
  private velocity = 0

  advance(target: number, delta: number): number {
    const rate = 24
    const decay = Math.exp(-rate * delta)
    const error = this.value - target
    const drift = (this.velocity + rate * error) * delta
    this.value = target + (error + drift) * decay
    this.velocity = (this.velocity - rate * drift) * decay
    if (Math.abs(this.value - target) < .0001 && Math.abs(this.velocity) < .002) {
      this.value = target
      this.velocity = 0
    }
    return this.value
  }
}

/** The visual child turns through the short arc. The gameplay root already has its new heading. */
export class TurnFollow {
  private yaw: number | undefined
  private ramp = 0

  follow(pivot: THREE.Object3D, yaw: number, delta: number, rate: number, locked = false): void {
    const previous = this.yaw
    if (previous === undefined || locked) {
      this.yaw = yaw
      this.ramp = 0
      pivot.rotation.y = 0
      return
    }
    const distance = Math.atan2(Math.sin(yaw - previous), Math.cos(yaw - previous))
    // Brake over the final third of a radian. Integrate the ramp so a turn
    // takes the same time at low and high refresh rates and ends exactly.
    const arc = Math.abs(distance)
    const brake = .34
    const sign = Math.sign(distance)
    const start = arc > brake ? Math.max(0, this.ramp * sign) : 1
    const end = Math.min(1, start + rate * delta / (2 * brake))
    const travel = rate * delta - brake * ((1 - start) ** 2 - (1 - end) ** 2)
    const remaining = (arc > brake ? arc + brake : 2 * Math.sqrt(brake * arc)) - travel
    const offset = remaining <= 0 ? 0 : -sign * (remaining > 2 * brake
      ? remaining - brake : remaining ** 2 / (4 * brake))
    this.ramp = remaining <= 0 ? 0 : sign * end
    this.yaw = yaw + offset
    pivot.rotation.y = offset
  }
}

/** A phase in radians describes a full left/right cycle. Zero is mid-stance. */
export class FootStep {
  readonly target = new THREE.Vector3()
  private readonly direction = new THREE.Vector3()
  private readonly rest = new THREE.Vector3()
  private grip = 0
  private planted = false
  forward = 0
  lift = 0

  sample(phase: number, motion: number, reach: number, clearance: number, run: number): void {
    const support = Math.cos(phase)
    // A run spends less of the cycle on the ground and sweeps backwards
    // faster through mid-stance. At rest both terms go to zero together.
    this.forward = -Math.sin(phase) * (1 + .63 * run * support) * reach * motion
    this.lift = THREE.MathUtils.smoothstep(-support, -.36 - .54 * run, 1) * clearance * motion
    this.grip = THREE.MathUtils.smoothstep(support, .32 + .34 * run, .72 + .09 * run)
      * THREE.MathUtils.smoothstep(motion, .48, .92)
  }

  /** A fresh endpoint each tick: yesterday's IK bends never feed the next step. */
  project(
    pivot: THREE.Object3D, length: number, sampleHeight: (x: number, z: number) => number,
    stance: number, lateral = 0, longitudinal = 1,
  ): number {
    const parent = pivot.parent!
    const reach = length * pivot.scale.y
    const across = stance + this.forward * lateral
    const along = this.forward * longitudinal
    const lastX = this.target.x, lastZ = this.target.z
    this.target.copy(pivot.position)
    this.target.y -= Math.sqrt(Math.max(0, reach * reach - along ** 2 - across ** 2))
    this.target.x += across
    this.target.z += along
    this.target.applyMatrix4(parent.matrixWorld)
    if (this.planted && this.grip > 0) {
      // Hold the world-space contact through mid-stance, releasing on a
      // sharp turn or teleport instead of stretching the leg to reach it.
      const dx = lastX - this.target.x, dz = lastZ - this.target.z
      const hold = this.grip * (1 - THREE.MathUtils.smoothstep(dx * dx + dz * dz, .008, .05))
      this.target.x += dx * hold
      this.target.z += dz * hold
    }
    this.planted = this.grip > 0
    const ground = sampleHeight(this.target.x, this.target.z)
    if (!Number.isFinite(ground)) throw new Error('Foot terrain sample is non-finite')
    const correction = ground + .006 + this.lift - this.target.y
    this.target.y += THREE.MathUtils.clamp(correction, -.32, .42)
    return correction
  }

  fit(
    hip: THREE.Object3D, knee: THREE.Object3D, upper: number, lower: number,
    inverse: THREE.Matrix4, bendDirection = 1,
  ): void {
    const goal = this.direction.copy(this.target).applyMatrix4(inverse).sub(hip.position)
    const s = hip.scale.y
    // Squared reach is quadratic in cos(knee) under the actor's non-uniform
    // limb scale. This root stays well conditioned even when s is exactly one.
    const a = lower * lower * (s * s - 1)
    const b = 2 * upper * lower * s * s
    const c = (upper * s) ** 2 + lower * lower - goal.lengthSq()
    const raw = -2 * c / (b + Math.sqrt(Math.max(0, b * b - 4 * a * c)))
    // Soften the limit before full extension, where acos has an infinite slope.
    const cosine = raw > .92 ? .982 - .062 * Math.exp((.92 - raw) / .062) : Math.max(-.8, raw)
    const sine = Math.sqrt(1 - cosine * cosine) * bendDirection
    this.rest.set(0, -(upper + lower * cosine) * s, -lower * sine).normalize()
    hip.quaternion.setFromUnitVectors(this.rest, goal.normalize())
    knee.rotation.set(Math.acos(cosine) * bendDirection, 0, 0, 'XYZ')
  }
}
