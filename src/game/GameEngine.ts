import * as THREE from 'three'
import { AudioDirector, type SoundCue, type SoundRequest } from './AudioDirector'
import { musicIntensityRank, type MusicIntensity, type MusicOutcome } from './MusicScore.ts'
import { BloomPostProcessor } from './BloomPostProcessor'
import { resolveVisualPolicy, resolveVisualViewport, type VisualQualityPolicy } from './visualPolicy.ts'
import { CameraRecoveryError, CameraVisibility } from './cameraVisibility.ts'
import { BowAim, type BowAimSource } from './input/BowAim.ts'
import { RAIN_CAPACITY, SNOW_CAPACITY, precipitationCount, updatePrecipitationBuffer } from './PrecipitationPresentation.ts'
import { SecondaryEffectPool } from './SecondaryEffectPool.ts'
import { ContactPresentation, contactResponse, copyPresentationContact, type ContactSurface, type PresentationContact } from './ContactPresentation.ts'
import { TransientEffectBudget, transientAllocationReceipts, type TransientSource } from './TransientEffectBudget.ts'
import { sumVisualAllocationReceipts } from './diagnostics/VisualBudgetAccounting.ts'
import type { GraphicsSourceRoot } from './diagnostics/GraphicsSubsystemSubmissions.ts'
import type { GraphicsSubsystemInputs } from './diagnostics/GraphicsSubsystemInventory.ts'
import { stabilizeKeyLight } from './world/WorldPresentationRegistry.ts'
import type { FoliageQuality, VisualSettings } from './visualSettings.ts'
import { GraphicsClock, graphicsClockOptions } from './diagnostics/GraphicsClock.ts'
import {
  GraphicsDiagnostics,
  createInstrumentedGraphicsRenderer,
  graphicsVisualSettings,
  validateGraphicsStage,
  type GraphicsFixtureStage,
} from './diagnostics/GraphicsDiagnostics.ts'
import { graphicsSceneEvidence } from './diagnostics/GraphicsSceneEvidence.ts'
import { GraphicsFoundationFixture } from './diagnostics/GraphicsFoundationFixture.ts'
import {
  GraphicsCharacterPortrait, type GraphicsCharacterPortraitRequest, type PortraitPose, type PortraitSubject,
} from './diagnostics/GraphicsCharacterPortrait.ts'
import {
  GUARD_ARM_PITCH,
  GUARD_ARM_ROLL,
  GUARD_ARM_YAW,
  GUARD_ELBOW_FLEX,
} from './art/AbilityPresentation.ts'
import {
  createMeleePresentation,
  sampleMeleePresentation,
  sampleWindup,
  type MeleePresentation,
} from './art/MeleePresentation.ts'
import {
  AchievementTracker,
  type AchievementSummary,
  type AchievementView,
} from './achievements'
import {
  BEAST_RIG,
  CHARACTER_DETAIL_DISTANCE,
  CHARACTER_VARIANTS,
  GeometryCache,
  hasStylizedShader,
  MeadowLights,
  PaintedSky,
  StylizedArtLibrary,
  WAGON_RIG,
  artVariation,
  ATMOSPHERE_REVISION,
  createAtmospherePresentation,
  writeAtmospherePresentation,
  buildBeastBody,
  buildBeastHead,
  buildBeastLimb,
  buildBeastSkeleton,
  buildBeastTail,
  applyChestPose,
  applyHeadPose,
  applyLimbPose,
  beastLookYaw,
  buildBirdBody,
  buildBirdFoot,
  buildBirdWing,
  animalBody,
  animalHead,
  flightFeathers,
  songbird,
  wolfBrush,
  buildCharacterSkeleton,
  buildCloak,
  chestGaitYaw,
  poseBeast,
  decayStrideOnStagger,
  buildDeerBody,
  buildDeerCrown,
  buildDeerLeg,
  buildFace,
  buildForearm,
  buildHair,
  buildHand,
  buildHarness,
  buildHead,
  buildHeadgear,
  buildOffhand,
  buildOxBody,
  buildOxHead,
  buildShin,
  buildThigh,
  buildTorso,
  buildTorsoTrim,
  buildUpperArm,
  buildWagonAxle,
  buildWagonBed,
  buildWagonCargo,
  buildWagonFrame,
  buildWagonTilt,
  buildWagonWheel,
  buildWeaponGrip,
  buildWeaponHead,
  buildIllustratedNockedArrow,
  LegacyBowPresentation,
  buildWristRope,
  characterPartKeys,
  illustratedCharacterPlan,
  createCharacterPresenter,
  characterPresenter,
  type CharacterPresenter,
  type CharacterLimb,
  CreaturePresenter,
  creaturePresenter,
  createCreatureLeg,
  type CreatureLeg,
  WagonPresenter,
  wagonPresenter,
  buildDraftYoke,
  taperedBox,
  resolveCharacterPlan,
  setCharacterShoulderWidth,
  elbowRotation,
  solveHandOffset,
  solveHeadYaw,
  type BeastKind,
  type BeastPosture,
  type CharacterPlan,
  type ArtRenderSourceBinding,
  type OutlineBinding,
  type OutlineKind,
} from './art/index.ts'
import {
  CHARACTER_INK_COLORS,
  CHARACTER_SHARED_COLORS,
  characterFactionInkColor,
  characterHairColor,
  characterSkinColor,
  resolveCharacterMaterialPalette,
} from './art/CharacterPalette.ts'
import {
  CAMERA_BASE_FOV,
  CAMERA_DEFAULT_PITCH,
  CAMERA_PIVOT_HEIGHT,
  CAMERA_FOLLOW_DAMPING,
  CAMERA_FOV_DAMPING,
  KILL_ACCENT_RANGE,
  SPRINT_BLEND_DAMPING,
  advanceAirborneState,
  advanceCameraAccents,
  advanceJumpAccentLatch,
  composeCameraFov,
  cameraOrbitDistance,
  dampValue,
  dampingAlpha,
  queueCameraAccent as enqueueCameraAccent,
  type CameraAccent,
  type CameraAccentKind,
} from './cameraAccents'
import {
  ABILITY_INFO,
  MAX_HEALTH_PER_LEVEL,
  MAX_STAMINA_PER_LEVEL,
  MAX_THREAT_TIER,
  type ActorRole,
  type Allegiance,
  type BeastRole,
  type BodyPart,
  type BodyState,
  type ChronicleEntryView,
  type ChoicePayoutView,
  type ChronicleRumourView,
  type Faction,
  type FinaleProfileId,
  type GameCallbacks,
  type LootRarity,
  type LootReward,
  type LootRewardKind,
  type LootToastView,
  type HatchMotif,
  type NoticeTone,
  type Objective,
  type ShopItem,
  type UpgradeLevels,
  type ChronicleWorldEventKind,
  type RandomWorldEventKind,
  type WorldEventKind,
  type ZoneId,
  RANDOM_WORLD_EVENT_KINDS,
  allegianceRelation,
  areAllegiancesHostile,
  createHealthyBody,
  getMaxHealth,
  getMaxStamina,
  getShopItemPrice,
  getEnemyScalingTier,
  getThreatTier,
  actorGaitCadence,
  actorSpeedForRole,
  isBeastRole,
  isFactionAllegiance,
  isRandomWorldEventKind,
  normalizeUpgradeLevels,
} from './types'
import {
  createGeneratedEncounterPlans,
  createGeneratedEncounterPlan,
  getFactionStartHeading,
  type GeneratedEncounterPlan,
} from './content/registry'
import {
  ABILITY_BLOCKED_NO_ARMS_NOTICE,
  ABILITY_BLOCKED_NO_STAMINA_NOTICE,
  COMBAT_MASTERY_SAVE_WARNING,
  describeEvadeRefused,
  describePointerLockFailure,
  CARAVAN_AMBUSH_NOTICE,
  CARAVAN_CLAIM_NOTICE,
  CARAVAN_DEFENSE_COOLDOWN_NOTICE,
  CARAVAN_DEFENSE_NOT_EARNED_NOTICE,
  CARAVAN_DEFENDED_BY_PLAYER_NOTICE,
  CARAVAN_STILL_GUARDED_NOTICE,
  BRIDGE_AMBUSH_UNAVAILABLE_NOTICE,
  CARAVAN_AMBUSH_CONFISCATED_OUTCOME,
  CARAVAN_AMBUSH_DEFENCE_PROMPT,
  CARAVAN_BEAT_CAPACITY_NOTICE,
  CARAVAN_BEAT_CHOICE_FOCUS_NOTICE,
  CARAVAN_BEAT_NO_ROOM_NOTICE,
  CARAVAN_BEAT_PROMPTS,
  CARAVAN_BEAT_REOPENED_NOTICE,
  CARAVAN_BEAT_SQUAD_FULL_NOTICE,
  CARAVAN_BEATS_SAVE_WARNING,
  CARAVAN_SPINE_GATE_OPEN_NOTICE,
  RICH_CARAVAN_CONFISCATE_DESCRIPTION,
  CARAVAN_CONFISCATE_PROMPT,
  RICH_CARAVAN_CONFISCATED_NOTICE,
  chronicleEventTone,
  describeBeastProwler,
  describeCaravanAmbushDefence,
  describeCaravanAmbushDefenceStart,
  describeCaravanAmbushDefended,
  describeCaravanBeatDeliveryStarted,
  describeCaravanBeatEscaped,
  describeCaravanBeatLost,
  describeCaravanBeatNoGround,
  describeCaravanBeatOutcome,
  describeCaravanBeatSecuredNotice,
  describeCaravanBeatStagingGaveUp,
  describeCaravanBeatTitle,
  describeCaravanOfferChosen,
  describeCaravanOffersDeclined,
  describeCaravanPlundered,
  describeCaravanAlreadyRobbed,
  describeCaravanDefenseAid,
  describeCaravanEmptyPrompt,
  describeCaravanLootInterrupted,
  describeCaravanRobbed,
  describeChampionDefeated,
  describeChronicleEvent,
  describeCivilianDeath,
  describeDoctrineDraftOpened,
  describeDoctrineTaken,
  describeEnemiesStronger,
  describeEventHandback,
  describeEventStarted,
  describeExpeditionNotice,
  EXPEDITION_TARGET_UNAVAILABLE_NOTICE,
  EXPEDITION_PREFERENCE_INVALID_NOTICE,
  GENERATED_ACTION_UNAVAILABLE_NOTICE,
  FINISHER_BLOCKED_NO_STAMINA_NOTICE,
  describeKillReward,
  describeLimbLost,
  describeLocatedEvent,
  describeLocatedEventOutcome,
  describeLocatedEventStart,
  describeObjectiveCompleted,
  describeObjectiveDropped,
  describeObjectivePinned,
  describeObjectiveSkipped,
  describeContractAbandoned,
  describeContractFailed,
  describeContractKept,
  describeContractQueued,
  describeContractStarted,
  describeContractTitle,
  describeContractWaitsForEvent,
  describeEventHandbackForContract,
  describeRandomEventStoodDown,
  describeRandomEventStoodDownForCaravan,
  describeRandomEventSuccess,
  describeReducedPersonalGold,
  describeRichCaravanConfiscated,
  describeRationEaten,
  describeRazedSite,
  describeRout,
  describeRumourDropped,
  describeRumourPinned,
  describeRumourVerdict,
  describeRumourVerdictPaid,
  describeSabotagePrompt,
  describeSiteInspected,
  describeSquadOrder,
  SQUAD_COMMAND_COPY,
  SQUAD_RESOURCE_SAVE_WARNING,
  COMPANION_TREATMENT_FULL_NOTICE,
  COMPANION_TREATMENT_NO_RATIONS_NOTICE,
  COMPANION_TREATMENT_TOO_FAR_NOTICE,
  COMPANION_TREATMENT_UNAVAILABLE_NOTICE,
  describeCompanionMedicine,
  describeCompanionRation,
  describeRecoveryPrompt,
  describeRecoveryTreated,
  describeSquadReinforcementFull,
  describeSquadReinforcementJoined,
  describeSquadReinforcementWaiting,
  describeVillainMusterPrompt,
  RECOVERY_EXHAUSTED_NOTICE,
  RECOVERY_NOBODY_HURT_NOTICE,
  describeThreatTier,
  describeThreatWave,
  describeTreasureFound,
  describeVillageLife,
  describeWound,
  describeZoneDiscovered,
  formatRegionGridLabel,
  generatedSiteLabel,
  NIGHT_FALL_NOTICE,
  RALLY_NOTICE,
  RATION_ON_BLEED_NOTICE,
  REINFORCEMENTS_ORDERED_NOTICE,
  RICH_CARAVAN_LOOT_TAKEN_NOTICE,
  SABOTAGE_DONE_NOTICE,
  SHIELD_DROPPED_NOTICE,
  TREASURE_ALREADY_LOOTED_NOTICE,
  WORLD_EVENT_FAILURE_MESSAGES,
  FINALE_COPY,
  describeFinaleDefeat,
  FINALE_RESTORE_WARNING,
  ENCOUNTER_COMPOSITIONS_CAP_WARNING,
  ENCOUNTER_COMPOSITIONS_SAVE_WARNING,
  ENCOUNTER_REMNANTS_SAVE_WARNING,
  type LocatedEventCopyContext,
  type ContractCopyContext,
  type ContractStartBlock,
  type RumourCopyContext,
} from './content/gameCopy'
import { HintDirector } from './content/hints'
import {
  beginLookGesture,
  blocksGameplayKey,
  cameraRelativeMovement,
  finishLookGesture,
  isEditableGameplayTarget,
  moveLookGesture,
  type LookGesture,
} from './input/CombatInput.ts'
import { createGeneratedRngStreams, type GeneratedRngStreams } from './random/GeneratedRngStreams.ts'
import { deriveSeed, parseSeed } from './random/seed'
import { getStartingBoonEffects } from './run/profile'
import {
  DEFAULT_DOCTRINE_IDS,
  DOCTRINE_DRAFT_TIERS,
  advanceDoctrineAnchors,
  createDoctrineRunState,
  equipDoctrine,
  getDoctrineDefinition,
  getDoctrineOffer,
  isDoctrineAnchorDue,
  mayOpenDoctrineDraft,
  normalizeDoctrineRunState,
  pendingDoctrineDraftIndex,
  resolveDoctrineEffects,
  serializeDoctrineRunState,
  type DoctrineEffects,
  type DoctrineRunState,
} from './run/doctrine'
import { computeRunRulesetFingerprint } from './run/ruleset'
import {
  STARTING_SQUAD_VERSION,
  findSquadNavigationPath,
  getSquadFollowSpeed,
  getStartingSquad,
  shouldInitializeStartingSquad,
  startingSquadIdentity,
} from './squadMovement'
import {
  SQUAD_ARRIVAL_DISTANCE,
  SQUAD_BLOCKED_SECONDS,
  SQUAD_HOLD_RADIUS,
  advanceSquadBlockedTime,
  allocateSquadSlot,
  buildSquadCommandView,
  createSquadCommandState,
  findSquadWalkablePosition,
  finishSquadFocus,
  isSquadCommandMode,
  isSquadFocusTarget,
  isSquadHoldStepAllowed,
  isSquadMember,
  isSquadSlot,
  issueSquadCommand,
  restoreSquadCommandState,
  selectSquadIntent,
  serializeSquadCommandState,
  squadDistance,
  squadMemberStatus,
  type SquadCommandMode,
  type SquadCommandState,
  type SquadCommandView,
  type SquadFocusView,
  type SquadIntent,
  type SquadPoint,
} from './world/SquadCommand'
import {
  COMPANION_TREATMENT_RANGE,
  MEDICINE_COMPANION_HEAL,
  RATION_COMPANION_HEAL,
  RECOVERY_COMPANION_HEAL,
  RECOVERY_TREATMENTS_PER_SITE,
  SQUAD_RESOURCE_CAP,
  VILLAIN_MUSTER_LIMIT,
  availableSquadCapacity,
  buildSquadResourceView,
  canVillainMuster,
  canTreatCompanion,
  clearFightContribution,
  consumeRecoveryTreatment,
  createSquadResourceState,
  hasFightContribution,
  healCompanionHealth,
  markFightContribution,
  queueSquadReinforcement,
  recoveryTreatmentsRemaining,
  recordImmediateSquadReinforcement,
  recordSquadCasualty,
  removePendingSquadReinforcement,
  restoreSquadResourceState,
  serializeSquadResourceState,
  squadRewardCredit,
  type SquadRewardCredit,
  type SquadResourceState,
  type SquadResourceView,
} from './world/SquadResource'
import {
  ACTIVE_RUN_SAVE_VERSION,
  type ActiveRunSaveV3,
  type RunCompanionState,
  type RunConfig,
  type RunEndingState,
  type RunStatus,
  type SerializableState,
} from './run/runTypes'
import { normalizeActiveRunSaveV3 } from './run/storage'
import {
  GeneratedWorldRuntime,
  type GeneratedWorldRuntimeDebugSnapshot,
} from './world/GeneratedWorldRuntime'
import { generateWorld } from './world/WorldGenerator'
import {
  ACTOR_BUDGET_PRIORITY,
  ActorBudget,
  MAX_ACTORS,
  createActorBudgetUsage,
  type ActorBudgetCategory,
  type ActorBudgetUsage,
} from './world/ActorBudget'
import {
  STAGING_PARK_HOLD_SECONDS,
  canReturnPack,
  choosePacksToPark,
  gatherStagingPacks,
  horizontalHalfFov,
  isAtPost,
  parkableBodies,
  stagingCapacity,
  type StagingBody,
  type StagingPack,
  type StagingPoint,
  type StagingViewer,
} from './world/StagingRoom'
import {
  cloneChronicleState,
  cloneRegionChronicleState,
  createChronicleRegions,
  createChronicleState,
  createRegionChronicleState,
  getChronicleProtectedRegionIds,
  getContestedRegionIds,
  getSupplyPriceMultiplier,
  isProtectedSite,
  isRegionRazed,
  isSettlementSite,
  resolveMaterializedBeastRaid,
  resolveMaterializedCaravan,
  resolveMaterializedRaid,
  resolveMaterializedWarband,
  resolveRegionalCaravanDelivery,
  resolveRegionalCaravanLoss,
  CARAVAN_BEAT_CHRONICLE_PREFIX,
  SUPPLY_BASELINE,
  tickChronicle,
  type ChronicleEvent,
  type ChronicleState,
  type RegionChronicleState,
} from './world/Chronicle'
import {
  findPendingMaterializations,
  type PendingMaterialization,
} from './world/Materialization'
import {
  AMBIENT_BEAST_LIMIT,  AMBIENT_BEAST_PRESSURE,
  BEAST_LEASH_RANGE,
  BEAST_PROFILES,
  BEAST_ROUT_SECONDS,
  BEAST_SENSE_RANGE,
  BOAR_CHARGE_COOLDOWN,
  BOAR_CHARGE_DAMAGE,
  BOAR_CHARGE_DURATION,
  BOAR_CHARGE_RANGE,
  BOAR_CHARGE_SPEED,
  BOAR_CHARGE_WINDUP,
  WOLF_PACK_RADIUS,
  planAmbientBeast,
  planBeastPack,
} from './world/Fauna'
import {
  THREAT_PLAYER,
  acceptsAlert,
  beastPackShare,
  engagementRank,
  evaluateMorale,
  evaluatePlayerPursuit,
  findCivilianAlarm,
  flankApproachAngle,
  flankBlend,
  isCommanderGroupEngaged,
  isPacifistRole,
  localGroupShare,
  playerEngagementRank,
  selectThreat,
  type AiAlert,
  type AiPoint,
  type CivilianAlarm,
  type MoraleBreak,
  type PlayerThreat,
} from './world/ActorAi'
import {
  FLINCH_TIME,
  KNOCKBACK_MAX_SPEED,
  actionCooldown,
  actionRecovery,
  actionWindup,
  actorTelegraphSpec,
  actorBaseHealth,
  actorMaxPoise,
  actorStaggerDuration,
  advancePlayerMelee,
  advanceReaction,
  applyDamageReaction,
  bufferPlayerMelee,
  canStartAction,
  cancelPlayerMelee,
  createPlayerMeleeState,
  isLargeBody,
  isPlayerMeleeCommitted,
  isWithinContact,
  isWithinLockedMeleeShape,
  killReward,
  knockbackMagnitude,
  playerArmor,
  playerBeatSpec,
  resolveActorDamage,
  rollMeleeDamage,
  rollPropBite,
  selectDeathStyle,
  selectMeleeTarget,
  shouldInjurePlayer,
  type CombatAttackKind,
  type CombatHitWeight,
  type CombatOutcome,
  type ActorTelegraphKind,
  type MeleeArcCandidate,
  type PlayerBeatSpec,
} from './world/CombatResolver'
import {
  EVADE_DURATION,
  advanceCombatMastery,
  applyPerfectGuardOpening,
  beginEvade,
  createCombatMasteryState,
  delayStaminaRegeneration,
  missingPlayerLegs,
  normalizeCombatMastery,
  PLAYER_WALK_SPEED,
  playerLegMobility,
  raisePerfectGuard,
  resolveCombatMasteryContact,
  serializeCombatMastery,
  settleCombatMastery,
} from './world/CombatMastery.ts'
import {
  advanceCaravanClaim,
  buildCaravanLootView,
  cancelCaravanLoot,
  caravanLootProgress,
  createCaravanClaimState,
  interruptCaravanLoot,
  noteCaravanEscortHit,
  CARAVAN_LOOT_CUE_RANGE,
  type CaravanClaimState,
  type CaravanClaimStep,
  type CaravanLooterKind,
  type CaravanLooterSample,
  type CaravanLootView,
  type CaravanRobber,
} from './world/CaravanClaim.ts'
import {
  CARAVAN_AMBUSH_DEFENDED_REWARD,
  CHAMPION_DAMAGE_CAP,
  EVENT_RETRY,
  WORLD_EVENT_REWARDS,
  advanceContract,
  advanceEventTimer,
  advanceRumourProgress,
  beginContract,
  buildChronicleFeedSignature,
  campaignObjectivesComplete,
  commitChronicleTicks,
  completeObjectiveEntry,
  countProgressSteps,
  createCampaignContractState,
  createChronicleCommitmentState,
  createGeneratedObjectives,
  enemyDamageMultiplier,
  enemyHealthMultiplier,
  ensureContractProgress,
  eventCooldownRange,
  eventDamageGain,
  findContractTemplate,
  findEscortMeeting,
  getContractNodes,
  getContractProgress,
  getContractStatus,
  getPinnedRumour,
  getReadyObjectiveNodes,
  getRumourEscort,
  getRumourReservedRegionIds,
  isContractLive,
  isContractNodeCompletableByArrival,
  isWithinObjectiveArrival,
  markRumourActioned,
  normalizeCampaignContractState,
  normalizeChronicleCommitmentState,
  objectivePrerequisitesDone,
  offerRumours,
  pinObjective,
  pinRumour,
  playerObjectiveRatio,
  resolveActiveObjectiveNode,
  resolveContract,
  restoreThreatTier,
  rollEventCooldown,
  rumourKeptReward,
  selectChronicleAnnouncements,
  selectChronicleFeedEvents,
  selectWeightedEventKind,
  serializeCampaignContractState,
  serializeChronicleCommitmentState,
  settleDueRumours,
  shouldHandBackForStreaming,
  skipExclusiveAlternatives,
  threatWaveInterval,
  type CampaignContractState,
  type CampaignGate,
  type ChronicleCommitmentState,
  type ChronicleRumour,
  type FactionContractTemplate,
  type RumourVerdict,
  type RumourWorldContext,
} from './world/CampaignDirector'
import {
  buildCampaignContractViews,
  buildChronicleRumourViews,
  buildDoctrineView,
  buildGameView,
  buildFinaleView,
} from './world/CampaignView'
import {
  ExpeditionPlanner,
  estimateWalkSeconds,
  type ExpeditionInput,
  type ExpeditionPreference,
  type ExpeditionTargetIdentity,
  type ExpeditionView,
} from './world/ExpeditionPlanner'
import {
  CARAVAN_BEAT_ACTIVATION_RADIUS,
  CARAVAN_BEAT_CHOICE_RADIUS,
  CARAVAN_BEAT_DELIVERY_ESCORT_RADIUS,
  CARAVAN_BEAT_DELIVERY_SPEED,
  CARAVAN_BEAT_DELIVERY_STALL_SECONDS,
  CARAVAN_BEAT_SQUAD_CAP,
  CARAVAN_BEAT_STAGING_GIVE_UP_SECONDS,
  advanceCaravanBeatAbandon,
  buildCaravanBeatsView,
  caravanBeatCanChoose,
  caravanBeatChoices,
  caravanBeatCountsAsRobbery,
  caravanBeatDeliveryProgress,
  caravanBeatExpeditionTargets,
  caravanBeatMarketChange,
  caravanBeatMarketWrite,
  caravanBeatRemainingEnemies,
  caravanBeatReservesStagingPoint,
  caravanBeatReward,
  caravanBeatThinsGarrison,
  caravanSpineGate,
  caravanSpineHoldsCamp,
  caravanSpineLeads,
  caravanSpineProgressBeats,
  chooseCaravanOffer as recordCaravanOfferChoice,
  declineOtherCaravanOffers,
  isCaravanBeatDormant,
  isCaravanBeatEngaged,
  isCaravanBeatLaneOutcome,
  serializeCaravanBeatsState,
  type CaravanBeatAbandonEnding,
  type CaravanBeatCombatantState,
  type CaravanBeatEnding,
  type CaravanBeatOutcome,
  type CaravanBeatPlan,
  type CaravanBeatState,
  type CaravanBeatsState,
  type CaravanBeatsView,
} from './world/CaravanBeats'
import { createCaravanSpine, restoreCaravanSpine } from './world/CaravanSpine'
import {
  applyStoredEncounterComposition,
  cappedEncounterHealthScale,
  createEncounterCompositions,
  forgetEncounterComposition,
  normalizeEncounterCompositions,
  recoverEncounterCompositionFromRemnant,
  serializeEncounterCompositions,
  stageEncounterComposition,
  type EncounterCompositions,
} from './world/EncounterComposition'
import {
  createEncounterRemnants,
  forgetRemnant,
  isRemnantFallen,
  normalizeEncounterRemnants,
  noteRemnantDeparture,
  noteRemnantFall,
  reconcileEncounterRemnants,
  remnantEncounterIds,
  savedRemnantSignature,
  serializeEncounterRemnants,
  takeRemnantWound,
  type EncounterRemnants,
  type EncounterRemnantsSave,
  type LiveRemnantBody,
} from './world/EncounterRemnants'
import {
  CombatLineOfSight,
  type CombatLosFrameStats,
} from './world/CombatLineOfSight'
import { chooseGeneratedInteraction } from './world/GeneratedInteraction'
import {
  FINALE_ATTACKS,
  FINALE_ARENA_RADIUS,
  FINALE_ENGAGE_RADIUS,
  FINALE_PROFILES,
  FINALE_PROJECTILE_RADIUS,
  advanceFinale,
  captureFinaleBody,
  createFinaleIdentity,
  finaleCanSpawn,
  finaleEscortPost,
  finaleOwnsActor,
  finaleProgress,
  finaleSavedBody,
  firstFinaleCoverHit,
  interruptFinale,
  isFinaleDefeated,
  normalizeFinaleState,
  prepareFinaleResume,
  reconcileFinale,
  recordFinaleDeath,
  resolveFinaleContactTargets,
  serializeFinaleState,
  suspendFinale,
  finaleGarrisonThinTarget,
  thinFinaleGarrison,
  type FinaleAction,
  type FinaleAuthority,
  type FinalePoint,
  type FinaleState,
} from './world/FinaleDirector'
import {
  AMBIENT_CIVILIAN_LIMIT,
  BIRD_CLIMB_SPEED,
  BIRD_CRUISE_SPEED,
  BIRD_FLIGHT_SECONDS,
  BIRD_SPRINT_STARTLE_BONUS,
  BIRD_STARTLE_RADIUS,
  CAMPFIRE_GATHER_RADIUS,
  CAMPFIRE_LIMIT,
  CAMPFIRE_NIGHT_THRESHOLD,
  CAMPFIRE_SEARCH_INTERVAL,
  CAMPFIRE_SMOKE_INTERVAL,
  CIVILIAN_ALARM_RADIUS,
  CIVILIAN_HOME_RADIUS,
  CIVILIAN_INTERVAL,
  CIVILIAN_MENACE_SECONDS,
  CIVILIAN_PANIC_RECOVERY,
  CIVILIAN_PANIC_SECONDS,
  CIVILIAN_PANIC_SPEED_MULTIPLIER,
  CIVILIAN_SPAWN_RADIUS,
  CROW_CORPSE_DELAY,
  CROW_CORPSE_RADIUS,
  DEER_BOLT_SECONDS,
  DEER_BOLT_SPEED,
  DEER_GRAZE_SPEED,
  DEER_SPRINT_STARTLE_BONUS,
  DEER_STARTLE_RADIUS,
  WILDLIFE_BIRD_LIMIT,
  WILDLIFE_DEER_LIMIT,
  WILDLIFE_DESPAWN_RADIUS,
  WILDLIFE_INTERVAL,
  WILDLIFE_SPAWN_MAX_RADIUS,
  WILDLIFE_SPAWN_MIN_RADIUS,
  civilianRoutine,
  fleeDirection,
  planCivilianCount,
  planWildlife,
  shouldStartle,
  weatherHunch,
  weatherPaceMultiplier,
  type WildlifeKind,
} from './world/AmbientLife'
import {
  REGION_DELTA_VERSION,
  type RegionDelta,
} from './world/RegionRuntime'
import {
  WORLD_GENERATOR_VERSION,
  type FactionObjectiveNode,
  type Territory,
  type WorldBlueprint,
} from './world/worldTypes'
import {
  WEATHER_BY_ZONE,
  WEATHER_KINDS,
  advanceWeatherMix,
  computeNightFactor,
  computeStormFactor,
  computeSunAngle,
  createChronicleEnvironment,
  createWeatherMix,
  nightFellBetween,
  smoothstep,
  snapWeatherMix,
  type WeatherKind,
  type WeatherMix,
} from './world/WorldEnvironment'
import {
  ZONE_ART_IDS,
  type ZoneVisualWeights,
} from './zoneArt'

export type { FoliageQuality } from './visualSettings.ts'

export interface GeneratedRunLaunch {
  runId: string
  config: RunConfig
  startedAt: string
  restored?: ActiveRunSaveV3
}

export interface GameEngineSettings extends VisualSettings {
  musicMuted: boolean
  sfxVolume: number
  achievementRunId: string
  generatedRun: GeneratedRunLaunch
  /**
   * A world the caller has already generated for this seed.
   *
   * `generateWorld` is deterministic, so this is purely a way to stop the same world being
   * built twice per launch — the menu preview needs one before the engine exists. It is
   * accepted only when its seed and generator version match the launch config; anything
   * else is regenerated, so a stale or wrong blueprint cannot be smuggled in.
   */
  blueprint: WorldBlueprint
  /**
   * Diegetic first-time lines this player has already seen, from the profile. The engine
   * keeps no profile of its own; it reports back through `onHintSeen`.
   */
  seenHints: readonly string[]
  /**
   * Roadmap 1.6 — the doctrine ids this profile has unlocked, from `unlockedContentIds`.
   *
   * Passed in for the same reason `seenHints` is: the engine has no profile. Snapshotted
   * into the run's ledger at launch, so unlocking a card at the menu between a checkpoint
   * and a continue cannot rewrite an offer the player is already looking at.
   */
  unlockedDoctrineIds: readonly string[]
  /**
   * Roadmap 1.1's prototype flag: the buffered, aimed three-beat sequence.
   *
   * Off, `attack()` is the pre-1.1 swing — a 0.52 s cooldown, a 3.6 m nearest-hostile scan
   * and a facing snap, which cannot miss and cannot be aimed. The old path is kept rather
   * than deleted because "measure before committing" needs something to measure *against*,
   * and the headless harness's `meleeModel` arms are the same two models.
   */
  honestMelee: boolean
}

export type GameEngineOptions = Partial<Omit<GameEngineSettings, 'generatedRun'>> &
  Pick<GameEngineSettings, 'generatedRun'>


type ActorAiMode = 'normal' | 'captive' | 'attackEventProp'
type ActorActionKind = 'meleePlayer' | 'meleeActor' | 'eventProp' | 'arrow'
type ActorActionPhase = 'windup' | 'recovery'
type HitReactionKind = 'none' | 'flinch' | 'stagger'
type DeathStyle = 'sideFall' | 'backFall' | 'spinFall' | 'launchFall'

/**
 * Layer 4 — what a commander tells the people around him to do. `hold` keeps a garrison
 * on its site instead of drifting off after wander targets, `assault` walks a raid onto
 * the thing it came for, and `escort` sticks to a moving caravan.
 */
type SquadOrderKind = 'hold' | 'assault' | 'escort'

interface SquadOrder {
  kind: SquadOrderKind
  /** Where the order points. A live object for `escort`, a fixed point otherwise. */
  position: THREE.Vector3
  /** Seconds left before an unrefreshed order lapses. */
  timer: number
}

interface EventPropTarget {
  id: string
  ownerId: string
  object: THREE.Object3D
  hp: number
  maxHp: number
  position: THREE.Vector3
  attackRange: number
  presentationSurface?: ContactSurface
}

interface ActorAction {
  kind: ActorActionKind
  phase: ActorActionPhase
  elapsed: number
  duration: number
  target:
    | { kind: 'player' }
    | { kind: 'actor'; id: string }
    | { kind: 'eventProp'; id: string }
  targetPosition: THREE.Vector3
  headingX: number
  headingZ: number
  headingLocked: boolean
  contactRange: number
}

interface CharacterPose {
  stride: number
  attack: number
  anticipation: number
  recovery: number
  flinch: number
  stagger: number
}

interface TelegraphEntry {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  ownerId: string | null
  kind: ActorTelegraphKind
}

interface Actor {
  id: string
  /**
   * §5.3 — the side this actor is on, which is not always a faction. Every hostility
   * decision reads this, never a faction comparison.
   */
  allegiance: Allegiance
  role: ActorRole
  mesh: THREE.Group
  hp: number
  maxHp: number
  speed: number
  alive: boolean
  attackCooldown: number
  home: THREE.Vector3
  wanderTarget: THREE.Vector3
  wanderTimer: number
  targetId: string | null
  stride: number
  phase: number
  velocity: THREE.Vector3
  gaitPhase: number
  visualSpeed: number
  motionBlend: number
  turnLean: number
  /**
   * The head's tracking angle, in *body* space, damped.
   *
   * Kept on the actor rather than read back off `head-pivot` because the pivot now
   * holds a *chest*-space angle, and the map from one to the other is a solve
   * rather than a subtraction — see `animateActorCharacter`. Damping belongs on
   * the body-space value, which is where `lookYaw` is authored; the conversion is
   * a change of frame and happens instantaneously.
   */
  headYaw: number
  idleTimer: number
  wanderPace: number
  retreatTimer: number
  reinforcementTimer: number
  reinforcementsCalled: number
  objectiveEligible: boolean
  squadEligible: boolean
  squadSlot: number | null
  aiMode: ActorAiMode
  eventOwnerId: string | null
  eventPropTargetId: string | null
  ignoredTargetId: string | null
  playerAggro: boolean
  aggroMemory: number
  lastKnownTargetPos: THREE.Vector3 | null
  rageTimer: number
  alertCooldown: number
  retaliationTimer: number
  healthBar: THREE.Sprite
  healthBarCanvas: HTMLCanvasElement
  healthBarTexture: THREE.CanvasTexture
  healthBarVisibleUntil: number
  outlineBinding: OutlineBinding
  outlineUntil: number
  action: ActorAction | null
  reaction: HitReactionKind
  reactionRemaining: number
  poise: number
  maxPoise: number
  poiseRecoveryDelay: number
  staggerImmunity: number
  knockbackVelocity: THREE.Vector3
  lastHitDirection: THREE.Vector3
  deathStyle: DeathStyle | null
  deathAge: number
  deathStartPosition: THREE.Vector3
  deathStartRotation: THREE.Euler
  deathTravelled: number
  deathAt: number | null
  generatedRegionId: string | null
  generatedEncounterId: string | null
  generatedSpawnId: string | null
  generatedObjectiveId: string | null
  generatedUnique: boolean
  hostileToPlayer: boolean
  budgetCategory: ActorBudgetCategory
  /** Layer 3 — set on beasts that belong to one pack, so they can break together. */
  packId: string | null
  /** Original pack size, so `shouldBeastRout` measures against what set out. */
  packKinSize: number
  /** Seconds of running left before a routed beast is willing to look back. */
  routTimer: number
  /** Layer 4 — why it broke, so a rout reads differently from a rally. */
  routReason: MoraleBreak
  /** Layer 4 — morale immunity after a commander steadies it, or after it recovers. */
  rallyTimer: number
  /** Layer 4 — seconds left of the shock of watching its commander fall. */
  commanderLostTimer: number
  /** Layer 4 — staggered so morale is not recomputed for 25 actors every frame. */
  moraleTimer: number
  /** Layer 4 — the standing order from a nearby commander, if any. */
  order: SquadOrder | null
  /**
   * Layer 4 — where an ally said it saw something, and how long that is worth walking to.
   *
   * Deliberately **not** `lastKnownTargetPos`. That field is the player's breadcrumb and
   * is wiped every frame an actor is not pursuing the player, which is exactly the state
   * an alerted bystander is in — writing an alert there made the whole mechanism inert,
   * and in the one case it survived it corrupted a pursuer's memory of the player.
   */
  alertPos: THREE.Vector3 | null
  alertTimer: number
  /**
   * Layer 5 — where the thing a bystander is running from was standing.
   *
   * Separate from `alertPos` for the same reason `alertPos` is separate from
   * `lastKnownTargetPos`: an alert is a place worth *walking to*, and this is a place
   * worth putting your back to. Sharing one field would have the villager investigate
   * the wolf.
   */
  alarmPos: THREE.Vector3 | null
  /** Boar charge state machine: wind-up, then a committed straight line. */
  chargeWindup: number
  chargeTimer: number
  chargeCooldown: number
  chargeDirection: THREE.Vector3
}

/**
 * Layer 5 — a deer or a bird. **Deliberately not an `Actor`.**
 *
 * The design list called this "non-combat wildlife", and a thing that cannot be fought
 * does not need hit points, an allegiance, a health bar, a morale check, a threat score
 * or — the expensive one — a slot out of `MAX_ACTORS`. It needs a mesh and a reason to
 * run away. Keeping it off the actor list is what lets Layer 5 add visible life to every
 * square without ever taking a slot a raid might have wanted.
 */
interface WildlifeProp {
  kind: WildlifeKind
  mesh: THREE.Group
  velocity: THREE.Vector3
  /** Seconds of bolting or flying left. Zero means grazing or perched. */
  panicTimer: number
  wanderTimer: number
  /** Deterministic per-prop offset for gait and flap, seeded at spawn. */
  phase: number
  regionId: string | null
  /** A crow that came for this body, so it leaves when the body does. */
  perchActorId: string | null
  /** Set when the prop has taken itself out of play — a bird that flew off. */
  strayed: boolean
  home: THREE.Vector3
}

/** Layer 5 — a lit fire and the light it throws. A prop: no actor, no budget. */
interface Campfire {
  group: THREE.Group
  light: THREE.PointLight
  flame: THREE.Mesh<THREE.ConeGeometry, THREE.MeshStandardMaterial>
  position: THREE.Vector3
  siteId: string
  smokeTimer: number
}

interface ActorSpawnOptions {
  /** §5.1 — which reserved slice of `MAX_ACTORS` this actor is charged against. */
  budget: ActorBudgetCategory
  objectiveEligible?: boolean
  squadEligible?: boolean
  aiMode?: ActorAiMode
  eventOwnerId?: string | null
  eventPropTargetId?: string | null
  ignoredTargetId?: string | null
  generatedRegionId?: string | null
  generatedEncounterId?: string | null
  generatedSpawnId?: string | null
  /**
   * A stable identity for appearance, when the caller has one.
   *
   * `index` is a monotonic spawn counter, so deriving a look from it means the same
   * person comes back as someone else after a region reload or a save. Callers that
   * own a durable id — a generated spawn slot, a persisted companion — pass it here
   * and get the same body, kit and colours every time.
   */
  appearanceId?: string | null
  generatedObjectiveId?: string | null
  generatedUnique?: boolean
  hostileToPlayer?: boolean
  healthScale?: number
  finaleProfile?: FinaleProfileId
  packId?: string | null
  packKinSize?: number
}

interface GeneratedNavigationCacheEntry {
  expiresAt: number
  waypoints: ReadonlyArray<readonly [number, number]> | null
}

interface SquadNavigationEntry {
  requested: SquadPoint
  destination: SquadPoint | null
  path: readonly SquadPoint[] | null
  waypoint: number
  direct: boolean
  revision: string
  nextPlanAt: number
}

interface ActorKillContext {
  killerAllegiance: Allegiance
  directPlayerKill: boolean
}

/**
 * W1-2 — one cart that NPCs can take, as the claim rules see it: the road cart, or a
 * chronicle ambush's cart. Owned by whoever owns the cart, never saved.
 */
interface CaravanLootSite {
  readonly claim: CaravanClaimState
  readonly cart: THREE.Object3D
  /** The player's side protects this cart, so it gets no claim and its cue says defend. */
  readonly defend: boolean
  isEscort(actorId: string): boolean
  /** Seconds until the next handful of coins leaves the cart while it is being loaded. */
  sparkle: number
}

/** W2-2 — what a caravan beat has in the scene. Rebuilt from the saved state, never saved. */
interface CaravanBeatRuntime {
  cart: THREE.Group
  spawnRetryAt: number
  capacityNoticeShown: boolean
  /**
   * PR B — the last staging attempt was refused for room, so the cart's saved stall clock runs
   * while the player waits by it. Never saved: a continue re-asks within one retry.
   */
  stagingRefused?: boolean
  /** W1-2 — a secured cart left standing can be loaded by passers-by, over a channel. */
  lootSite: CaravanLootSite
  /** Seconds a walked cart has not moved although the player was beside it. */
  stalled: number
}

interface CaravanBeatEntry {
  plan: CaravanBeatPlan
  state: CaravanBeatState
  runtime: CaravanBeatRuntime | null
}

interface InteractableOutlineBinding {
  binding: OutlineBinding
  positionRoot: THREE.Object3D
}

interface WorldEvent {
  id: string
  kind: WorldEventKind
  /**
   * §5.2 — `player` events sit in a ring around the player, `located` ones belong to a
   * site or region and are handed back to the chronicle when that region streams out.
   */
  anchor: 'player' | 'located'
  regionId: string | null
  /** Pending-materialization id, so one chronicle situation runs one event. */
  situationId: string | null
  /**
   * Roadmap 1.4 — the campaign node this event is the contract for, when it is one.
   *
   * Null on every ordinary event, which is what keeps a contract's resolution from being
   * confused with a random encounter's: the same builder produces both, and only this
   * says which one the player is looking at.
   */
  contractNodeId?: string | null
  /** Chronicle actor slots this event holds. */
  slots: number
  state: 'active' | 'succeeded' | 'failed'
  title: string
  description: string
  tone: NoticeTone
  timer: number | null
  progress: number
  target: number
  markerId: string
  markerPos: THREE.Vector3
  ownedActorIds: string[]
  ownedProps: THREE.Object3D[]
  /** W1-2 — set on events whose cart NPCs can take, so the claim rules can see it. */
  lootSite?: CaravanLootSite
  update?(delta: number): void
  onKill?(actor: Actor, context: ActorKillContext): void
  onInteract?(): boolean
  getPrompt?(): string | null
  /** Folds the live fight back into chronicle state instead of cancelling it. */
  handBack?(): ChronicleEvent[]
  /**
   * W1-1 — the last time the player traded blows with one of its owned actors, in
   * `elapsed` seconds. A contract waits for an event the player is in the middle of.
   */
  playerExchangeAt?: number
  /** W1-1 — the player has acted on it: robbed its cart, cut its captive loose. */
  playerInteracted?: boolean
  /** W3-1 — a real hit, blocked contact, or interaction happened in this fight. */
  playerContributed?: boolean
  /** W3-1 — a rescue actually had room to add its elf captive to the squad. */
  companionJoined?: boolean
  cleanup(): void
}

type WorldEventConfig = Omit<
  WorldEvent,
  'cleanup' | 'anchor' | 'regionId' | 'situationId' | 'slots'
> &
  Partial<Pick<WorldEvent, 'anchor' | 'regionId' | 'situationId' | 'slots'>>

/**
 * W1-1 — what one attempt to start a contract on arrival came to. Only a
 * `ContractStartBlock` spends start grace. `queued` waits behind the contract already on
 * the ground, `engaged` behind a random event the player is in the middle of, `settling`
 * one frame for an event that has just resolved; all three pause the grace.
 */
type ContractStartOutcome = 'started' | 'queued' | 'engaged' | 'settling' | ContractStartBlock
type ContractWaitReason = 'queued' | 'engaged'

interface Palette {
  bg: THREE.Color
  elevated: THREE.Color
  surface: THREE.Color
  soft: THREE.Color
  border: THREE.Color
  borderStrong: THREE.Color
  text: THREE.Color
  muted: THREE.Color
  accent: THREE.Color
  success: THREE.Color
  danger: THREE.Color
  warning: THREE.Color
  link: THREE.Color
  accentFg: THREE.Color
  worldSky: THREE.Color
  worldHorizon: THREE.Color
  worldFog: THREE.Color
  worldAmbientGround: THREE.Color
  worldSun: THREE.Color
  worldNeutralGround: THREE.Color
  worldPalaceGround: THREE.Color
  worldForestGround: THREE.Color
  worldFortGround: THREE.Color
}

interface DayNightKeyframe {
  sun: THREE.Color
  sky: THREE.Color
  fog: THREE.Color
  hemisphereSky: THREE.Color
  hemisphereGround: THREE.Color
  skyTint: THREE.Color
  sunIntensity: number
  hemisphereIntensity: number
}

interface DayNightKeyframes {
  night: DayNightKeyframe
  twilight: DayNightKeyframe
  day: DayNightKeyframe
}

interface WeatherProfile {
  fogNear: number
  fogFar: number
  sunScale: number
  hemisphereScale: number
  cloudOpacity: number
  skyBrightness: number
  desaturation: number
  windStrength: number
  celestialScale: number
}

interface GroundSurface {
  material: THREE.MeshStandardMaterial
  baseColor: THREE.Color
  baseRoughness: number
}

interface ZoneArtProfile {
  id: ZoneId
  primary: THREE.Color
  secondary: THREE.Color
  accent: THREE.Color
  ink: THREE.Color
  hatch: {
    motif: HatchMotif
    density: number
    angle: number
    opacity: number
  }
  fogTint: THREE.Color
  fogWeight: number
}

interface ZoneDecorationSet {
  mesh: THREE.InstancedMesh
  zone: ZoneId
  collidable: false
}

interface BuildingWindowGlow {
  material: THREE.MeshStandardMaterial
  legacyIntensity: number
}

interface FoliageOccluder {
  root: THREE.LOD
  material: THREE.MeshStandardMaterial
  radius: number
  centerY: number
}

interface Particle {
  mesh: THREE.Mesh
  velocity: THREE.Vector3
  life: number
  initialLife?: number
  baseScale?: THREE.Vector3
  splatScale?: number
  pooled?: boolean
  eventId?: string
  mode?: 'smoke' | 'spark' | 'blood' | 'gib'
}

type LootPickupState = 'burst' | 'idle' | 'magnet'
type LootCollectionReason = 'magnet' | 'save' | 'victory' | 'pool'

interface LootRarityMaterials {
  token: THREE.MeshBasicMaterial
  beam: THREE.MeshBasicMaterial
  ring: THREE.MeshBasicMaterial
  star: THREE.SpriteMaterial
}

interface LootPickup {
  root: THREE.Group
  display: THREE.Group
  tokenRoot: THREE.Group
  tokens: Record<LootRewardKind, THREE.Group>
  beams: [THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>]
  smoothRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
  segmentedRing: THREE.Group
  outerRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
  starburst: THREE.Sprite
  reward: LootReward
  state: LootPickupState
  velocity: THREE.Vector3
  age: number
  idleAge: number
  active: boolean
  serial: number
}

interface LootCollectionBurst {
  root: THREE.Group
  shards: THREE.Mesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial>[]
  directions: THREE.Vector3[]
  active: boolean
  age: number
  serial: number
}

type DecalKind = 'blood' | 'scorch'

interface Decal {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  age: number
  lifetime: number
  serial: number
  active: boolean
}

interface Projectile {
  mesh: THREE.Mesh
  velocity: THREE.Vector3
  life: number
  owner: 'player' | 'actor'
  allegiance: Allegiance
  damage: number
  sourceActorId: string | null
  travelled: number
  detachChance: number
  finale: boolean
  straight: boolean
}

interface ProjectileHit {
  fraction: number
  actor: Actor | null
  player: boolean
}

type ProjectileQuery = Pick<Projectile, 'owner' | 'allegiance' | 'sourceActorId' | 'finale'>

interface CombatLosRuntimeDiagnostics {
  frames: number
  npcBroadPhaseQueries: number
  playerBroadPhaseQueries: number
  cacheHits: number
  archerDeferrals: number
  npcMeleeFailClosed: number
  npcArrowFailClosed: number
  playerMeleeAttempts: number
  playerMeleeRejected: number
  npcMeleeAttempts: number
  npcMeleeRejected: number
  longestBlockedArcherHold: number
  resolverFrameMilliseconds: number[]
}

function createCombatLosRuntimeDiagnostics(): CombatLosRuntimeDiagnostics {
  return {
    frames: 0,
    npcBroadPhaseQueries: 0,
    playerBroadPhaseQueries: 0,
    cacheHits: 0,
    archerDeferrals: 0,
    npcMeleeFailClosed: 0,
    npcArrowFailClosed: 0,
    playerMeleeAttempts: 0,
    playerMeleeRejected: 0,
    npcMeleeAttempts: 0,
    npcMeleeRejected: 0,
    longestBlockedArcherHold: 0,
    resolverFrameMilliseconds: [],
  }
}

type AttackKind = CombatAttackKind
type HitWeight = CombatHitWeight
type ComicCallout = 'БАЦ!' | 'ХРЯСЬ!' | 'БУМ!' | 'БЛОК!'

/** `CombatResolver`'s outcome plus the two THREE vectors the presentation layer needs. */
interface DamageResult extends CombatOutcome {
  position: THREE.Vector3
  direction: THREE.Vector3
  presentationContact?: PresentationContact | null
}

interface CombatFeedbackEvent extends DamageResult {
  attackKind: AttackKind
  targetId: string | 'player'
  directPlayerAction: boolean
}

interface DamageActorOptions {
  attackKind: AttackKind
  detachChance?: number
  knockback?: number
  sourceActorId?: string
  deferFeedback?: boolean
  presentationPoint?: THREE.Vector3
  presentationNormal?: THREE.Vector3
}

interface DamagePlayerOptions {
  attackKind: AttackKind
  sourceActorId?: string
  presentationPoint?: THREE.Vector3
  presentationNormal?: THREE.Vector3
  /**
   * Whatever swung, when something did — the epilogue's only route to a cause of death.
   * The role is optional because a projectile can outlive its shooter.
   */
  source?: { role?: ActorRole; allegiance: Allegiance }
}

interface DamageNumberFx {
  sprite: THREE.Sprite
  canvas: HTMLCanvasElement
  texture: THREE.CanvasTexture
  material: THREE.SpriteMaterial
  targetId: string | 'player' | null
  attackKind: AttackKind | null
  value: number
  weight: HitWeight
  age: number
  mergeAge: number
  lifetime: number
  velocity: THREE.Vector3
  active: boolean
  priority: number
}

interface ComicCalloutFx {
  sprite: THREE.Sprite
  material: THREE.SpriteMaterial
  word: ComicCallout | null
  age: number
  lifetime: number
  velocity: THREE.Vector3
  active: boolean
  priority: number
}

interface ImpactRayFx {
  sprite: THREE.Sprite
  material: THREE.SpriteMaterial
  age: number
  lifetime: number
  active: boolean
  priority: number
  weight: HitWeight
  physical?: boolean
}

interface CombatFeedbackChannels {
  number?: boolean
  callout?: boolean
  ray?: boolean
  hitStop?: boolean
  camera?: boolean
  sound?: boolean
}

interface WindState {
  direction: THREE.Vector2
  strength: number
}

const PLAYER_COLLIDER_RADIUS = 0.64
const ACTOR_COLLIDER_RADIUS = 0.56
const LARGE_ACTOR_COLLIDER_RADIUS = 0.72
const COLLISION_MAX_STEP = 0.32
const NPC_STEERING_ANGLES = [0, 0.55, -0.55, 1.05, -1.05, 1.55, -1.55] as const
const NPC_ACCELERATION_DAMPING = 6.5
const NPC_BRAKING_DAMPING = 11
const NPC_BLOCKED_SPEED_RATIO = 0.22
const GENERATED_NAVIGATION_CELL_SIZE = 2
const GENERATED_NAVIGATION_CACHE_TTL = 0.45
const GENERATED_NAVIGATION_CACHE_LIMIT = 96
const GENERATED_CARAVAN_COLLIDER_RADIUS = 1.4
const GENERATED_CARAVAN_PATROL_NEAR = 6
const GENERATED_CARAVAN_PATROL_FAR = 28

const LOOT_DROP_CHANCE = 0.3
const LOOT_MAX_ACTIVE = 20
const LOOT_BURST_TIME = 0.45
const LOOT_FORCE_MAGNET_AGE = 15
const LOOT_MAGNET_RADIUS = 5.5
const LOOT_COLLECT_RADIUS = 0.8
const LOOT_MAGNET_ACCEL = 34
const LOOT_MAGNET_MAX_SPEED = 22
const LOOT_TOAST_TIME = 2.4
const LOOT_Y = 0.34
const LOOT_DAMAGE_CAP = 60
const LOOT_COLLECTION_BURST_COUNT = 8
const LOOT_COLLECTION_BURST_TIME = 0.42
const LOOT_RARITY_RANK: Record<LootRarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  legendary: 3,
}
const LOOT_BEAM_HEIGHT: Record<LootRarity, number> = {
  common: 1.6,
  uncommon: 2.6,
  rare: 4.2,
  legendary: 6.5,
}
const OUTLINE_ACTOR_DISTANCE_SQ = 38 * 38
const OUTLINE_INTERACTABLE_DISTANCE_SQ = 46 * 46
/** §08 — shadow and rim budget. See `docs/08-graphics-foundation-spec.md`. */
const SHADOW_MAP_SIZE = 2048
const SHADOW_FRUSTUM_HALF_EXTENT = 52
/**
 * Width of the shadow filter disk, in shadow-map texels.
 *
 * three.js 0.185 filters `PCFShadowMap` with a five-tap Vogel disk rotated per
 * pixel by interleaved gradient noise, scaled by exactly this value. It defaults
 * to 1 — a one-texel disk, which is a hard edge. At 104 world units across a 2048
 * map one texel is ~0.051 units, so 4 buys a ~0.2-unit penumbra: enough to read as
 * a soft contact shadow at character scale without dissolving the shape.
 *
 * Do not raise this much further. Five taps spread over a wide disk stipple rather
 * than blur; measured in-game, 14 visibly speckles character surfaces.
 */
const SHADOW_SOFTNESS_RADIUS = 4
const RIM_LIGHT_BASE = 0.92
const OUTLINE_CORPSE_SECONDS = 8
const OUTLINE_PLAYER_HIDE_DISTANCE_SQ = 2.4 * 2.4
const FIRST_EVENT_AT = 30
const THREAT_WAVE_FIRST_AT = 240
const CORPSE_LIFETIME = 12
const DEFEND_HOME_MAX_DISTANCE = 95
/**
 * Roadmap 1.4 — how close the player has to get before a signature contract goes live.
 *
 * Wider than `OBJECTIVE_ARRIVE_RADIUS` on purpose: the builders scatter their actors
 * seventeen to twenty-two metres out, and a contract that only started once the player was
 * standing on the site would spawn its escort on top of them.
 */
const CONTRACT_TRIGGER_RADIUS = 26
/**
 * W1-1 — how close to the un-started contract the player is heading for the event director
 * stops rolling new player-anchored events.
 *
 * 120 m covers the site's whole 80 m square wherever the site sits in it (the diagonal is
 * 113 m), and it is about fifteen seconds of walking at 8.2 m/s — shorter than any timed
 * random event lives, so an event rolled inside it would still be running on arrival.
 * Distance rather than square membership, so a site on a square's edge is not "near" from
 * one side and "far" from a step away on the other.
 */
const CONTRACT_QUIET_RADIUS = 120
/**
 * W1-1 — how long after the last blow traded with a random event's actors the player still
 * counts as in the middle of it, so an arriving contract waits instead of erasing the fight.
 *
 * A broken actor runs for `MORALE_ROUT_SECONDS` (7 s) before it turns to fight again, and
 * ten seconds is that rout plus about three to close back in: a fight is not over because
 * its mark is fleeing. It also outlasts `AGGRO_MEMORY_DURATION` (6 s), so by the time the
 * player counts as disengaged the event's own actors have stopped hunting them too.
 */
const EVENT_ENGAGEMENT_WINDOW = 10
/**
 * W1-1 — beyond this from an event's marker the player has walked away from it, whatever
 * happened last. Twice the bow's 30 m reach and past the 45 m `MORALE_NOTICE_RANGE` within
 * which the game treats a fight as one the player can see.
 */
const EVENT_ENGAGEMENT_RADIUS = 60
const BOW_DAMAGE = 18
const BOW_MIN_DAMAGE = 10
const BOW_RANGE = 30
const BOW_SPEED = 24
const CAMERA_PITCH_LIMIT = 1.2
const CAMERA_CLEARANCE = 0.4
const ACTOR_ARROW_DAMAGE = 7
const ACTOR_ARROW_SPEED = 16
const ARCHER_MIN_RANGE = 8
const ARCHER_MAX_RANGE = 12
const PROJECTILE_HIT_RADIUS = 0.9
const PROJECTILE_GRAVITY = 1.6
const SHIELD_STAMINA_DRAIN = 18
const SHIELD_SPEED_MULTIPLIER = 0.5
const CLEAVE_DAMAGE_MULTIPLIER = 1.1
const CLEAVE_RADIUS = 4.5
const CLEAVE_ARC_DOT = 0.5
const CLEAVE_DASH_DISTANCE = 3
const CLEAVE_KNOCKBACK_DISTANCE = 3
/**
 * Whether the buffered three-beat sequence is the shipped melee.
 *
 * `false` while roadmap 1.1 was being measured; `true` once the harness arms had numbers
 * for both models. The flag survives the default flip on purpose — a feel change wants a
 * way back for the next person who wants to compare, and the legacy branch is also what
 * the harness's `meleeModel: 'legacy'` arm keeps honest.
 */
const HONEST_MELEE_DEFAULT = true
const SCOUT_RETREAT_DURATION = 0.62
const AGGRO_MEMORY_DURATION = 6
const RAGE_DURATION = 5
const RAGE_SPEED_MULTIPLIER = 1.35
const RAGE_DAMAGE_BONUS = 3
const RAGE_COOLDOWN_MULTIPLIER = 0.7
const RAGE_RANGE_BONUS = 6
const ALERT_RADIUS = 14
const ALERT_COOLDOWN = 1.5
/** Yaw axis, shared so flanking does not allocate a vector per actor per frame. */
const WORLD_UP = new THREE.Vector3(0, 1, 0)
/**
 * Layer 4 — how far a sighting of *any* hostile carries. Wider than `ALERT_RADIUS`,
 * which only ever covered "the player just hit me": a fight starting on the far side of
 * a settlement should reach the garrison, and 20 m is about one square's courtyard.
 */
const ALERT_SIGHTING_RADIUS = 20
/** How long an actor will keep walking toward a place an ally shouted about. */
const ALERT_INVESTIGATE_SECONDS = 12
/** Close enough to see for itself; the alert has done its job and is dropped. */
const ALERT_ARRIVAL_DISTANCE = 3
const NPC_RETALIATION_DURATION = 4
const MUSIC_STATE_SAMPLE_INTERVAL = 0.2
const MUSIC_INTENSITY_HOLD: Readonly<Record<MusicIntensity, number>> = {
  explore: 0,
  alert: 3,
  combat: 5,
  boss: 8,
}
const COMMANDER_AURA_RANGE = 10
const COMMANDER_SPEED_MULTIPLIER = 1.15
const COMMANDER_DAMAGE_BONUS = 4
const COMMANDER_REINFORCEMENT_INTERVAL = 25
const COMMANDER_REINFORCEMENT_LIMIT = 4
/** Layer 4 — how far a commander's standing order and his rally reach. */
const COMMANDER_ORDER_RANGE = 18
/** How long an order survives without being renewed, so a dead commander stops giving them. */
const COMMANDER_ORDER_DURATION = 6
/** Close enough to the order post; beyond this the ally walks back to it. */
const COMMANDER_ORDER_TOLERANCE = 3.5
/** Seconds an ally is steadied for after being rallied or after recovering on its own. */
const MORALE_RALLY_SECONDS = 12
/** How long the shock of a commander going down lasts. */
const MORALE_COMMANDER_SHOCK_SECONDS = 10
/** Seconds a broken faction actor runs before it turns round and fights again. */
const MORALE_ROUT_SECONDS = 7
/** How far an actor looks for the friends and bodies that decide its morale. */
const MORALE_GROUP_RADIUS = 14
/** Morale is a decision, not an animation: 25 actors do not need it every frame. */
const MORALE_CHECK_INTERVAL = 0.35
/** How close a broken faction actor has to get to its rally point to feel safe again. */
const MORALE_RALLY_POINT_TOLERANCE = 3
/** With the rally point already overrun there is nowhere to fall back to: turn quickly. */
const MORALE_LAST_STAND_SECONDS = 2
/** Morale notices are for what the player can see; past this it is just bookkeeping. */
const MORALE_NOTICE_RANGE = 45
const MORALE_NOTICE_COOLDOWN = 9
/**
 * §5C.6 — the caravan belongs to the palace guard, which is why the guard faction cannot
 * rob it and everyone else can. Naming it once keeps the hostility question a matrix
 * lookup instead of three separate faction comparisons.
 */
const CARAVAN_ALLEGIANCE: Allegiance = 'guard'
/** Guards that walk with the cart. Two: enough to lose, few enough to be lost. */
const CARAVAN_ESCORT_COUNT = 2
/** How long a dead guard stays dead before the road office sends another. */
const CARAVAN_ESCORT_RESPAWN_DELAY = 25
/** Beyond this the escort is despawned — nobody is there to see it. */
const CARAVAN_ESCORT_RANGE = 90
/** How close something hostile has to get before the driver whips the horses. */
const CARAVAN_PANIC_RANGE = 16
const CARAVAN_PANIC_SECONDS = 4
const CARAVAN_PANIC_SPEED_MULTIPLIER = 1.7
/** A guard this close to the cart is still guarding it. */
const CARAVAN_GUARDED_RANGE = 7
/** A raider this close to an unguarded cart takes it. */
const CARAVAN_PLUNDER_RANGE = 3.4
/** How long a plundered cart stays empty. Longer than a player robbery: it was taken. */
const CARAVAN_PLUNDER_COOLDOWN = 55
const CARAVAN_DEFENSE_CREDIT_RANGE = 20
const CARAVAN_DEFENSE_AID_COOLDOWN = 30
/**
 * W1-2 — an idle raider walks at a point this far past the cart. Order posts stop an
 * actor 3.5 m short of where they point, which would park it just outside the 3.4 m
 * reach of the tailgate; aiming past the cart lets it arrive.
 */
const CARAVAN_LOOT_APPROACH_OVERSHOOT = 2.2
/** Seconds between two handfuls of coins leaving a cart that is being loaded. */
const CARAVAN_LOOT_SPARKLE_INTERVAL = 0.45
/** How much of the cargo is gone when a looter finishes, matching the robbed cart. */
const CARAVAN_LOOT_CARGO_SHARE = 0.65
/** How loud the positioned tell is when somebody starts loading a cart. */
const CARAVAN_LOOT_TELL_INTENSITY = 0.55
/** W2-2 — a beat waits this long before asking the actor budget again on a crowded road. */
const CARAVAN_BEAT_SPAWN_RETRY_SECONDS = 2

function caravanBeatOwnerId(beatId: string): string {
  return `caravan-beat:${beatId}`
}

function caravanBeatCargoTargetId(beatId: string): string {
  return `caravan-beat:${beatId}:cargo`
}

/** An escorted, escaped, released or declined cart has left the road; nothing is drawn there. */
function caravanBeatCartGone(state: CaravanBeatState): boolean {
  return state.phase === 'unavailable' || state.phase === 'escaped' || state.phase === 'declined' ||
    (state.phase === 'resolved' && state.outcome === 'release')
}
const KNOCKBACK_DAMPING = 11
const KNOCKBACK_STEER_THRESHOLD = 0.8
const TELEGRAPH_MAX = 8
const TELEGRAPH_Y = 0.055
const DEATH_POSE_TIME = 0.24
const REDUCED_MOTION_COMBAT_SCALE = 0.6
const SHAKE_POSITION = 0.22
const SHAKE_ROLL = 0.012
const SHAKE_DECAY = 2.1
const SHAKE_FREQUENCY = 24
const TRAUMA_CLEAVE = 0.42
const TRAUMA_BLOCK = 0.08
const TRAUMA_DEATH_MAX = 0.16
const TRAUMA_DEATH_RANGE = 12
const FLASH_MIN = 0.25
const FLASH_MAX = 0.85
const FLASH_BLOCK_MAX = 0.12
const FLASH_DECAY = 2.4
const SPARK_COUNT_BLOCK = 7
const SPARK_COUNT_CLEAVE = 5
const SPARK_LIFE = 0.24
const DAMAGE_NUMBER_MAX = 24
const DAMAGE_NUMBER_LIFE = 0.72
const DAMAGE_NUMBER_DISTANCE_SQ = 30 * 30
const NUMBER_MERGE_WINDOW = 0.09
const CALLOUT_MAX = 10
const CALLOUT_LIFE = 0.46
const CALLOUT_COOLDOWN = 0.12
const IMPACT_RAY_MAX = 16
const IMPACT_RAY_LIFE = 0.18
const HIT_STOP_NORMAL = 0.028
const HIT_STOP_HEAVY = 0.048
const HIT_STOP_LETHAL = 0.064
const HIT_STOP_CLEAVE = 0.058
const HIT_STOP_BLOCK = 0.024
const HIT_STOP_REDUCED_MAX = 0.02
const HIT_WEIGHT_PRIORITY: Record<HitWeight, number> = {
  normal: 0,
  heavy: 1,
  blocked: 2,
  lethal: 3,
}
const COMIC_CALLOUTS: Record<
  ComicCallout,
  { points: number; innerRadius: number; rotation: number }
> = {
  'БАЦ!': { points: 11, innerRadius: 0.55, rotation: 0 },
  'ХРЯСЬ!': { points: 15, innerRadius: 0.43, rotation: 0.08 },
  'БУМ!': { points: 9, innerRadius: 0.62, rotation: -0.1 },
  'БЛОК!': { points: 12, innerRadius: 0.7, rotation: Math.PI / 12 },
}
const GORE_HIT_MIN = 14
const GORE_HIT_MAX = 30
const GORE_PLAYER_HIT_MIN = 18
const GORE_PLAYER_HIT_MAX = 36
const GORE_DEATH_COUNT = 52
const GORE_LARGE_DEATH_COUNT = 72
const GORE_MAX_ACTIVE = 180
const GORE_GROUND_Y = 0.08
const GORE_COLORS = [0xff1744, 0xb00020, 0xff5f7a, 0x760014] as const
const DECAL_MAX = 72
const DECAL_Y = 0.025
const DECAL_FADE = 6
const BLOOD_DECAL_LIFE = 34
const SCORCH_DECAL_LIFE = 28
const BLEED_FX_INTERVAL = 1.25
const ZONE_TINT_DAMPING = 3.5
const SUN_ARC_RADIUS = 90
const SUN_ARC_HEIGHT = 70
const SUN_ARC_DEPTH = 40
const CELESTIAL_DISC_DISTANCE = 150
const MIN_SHADOW_LIGHT_HEIGHT = 8
const STAR_COUNT = 180
const TWO_PI = Math.PI * 2
const DEFAULT_WIND_STRENGTH = 0.25
const MAX_WIND_STRENGTH = 1.5
const WEATHER_PROFILES: Record<WeatherKind, WeatherProfile> = {
  clear: {
    fogNear: 48,
    fogFar: 132,
    sunScale: 1,
    hemisphereScale: 1,
    cloudOpacity: 0.3,
    skyBrightness: 1,
    desaturation: 0,
    windStrength: DEFAULT_WIND_STRENGTH,
    celestialScale: 1,
  },
  overcast: {
    fogNear: 32,
    fogFar: 96,
    sunScale: 0.48,
    hemisphereScale: 0.78,
    cloudOpacity: 0.76,
    skyBrightness: 0.82,
    desaturation: 0.42,
    windStrength: 0.58,
    celestialScale: 0.4,
  },
  rain: {
    fogNear: 18,
    fogFar: 72,
    sunScale: 0.22,
    hemisphereScale: 0.62,
    cloudOpacity: 0.94,
    skyBrightness: 0.7,
    desaturation: 0.62,
    windStrength: 1.15,
    celestialScale: 0.12,
  },
  snow: {
    fogNear: 24,
    fogFar: 82,
    sunScale: 0.42,
    hemisphereScale: 0.76,
    cloudOpacity: 0.86,
    skyBrightness: 0.88,
    desaturation: 0.5,
    windStrength: 0.78,
    celestialScale: 0.26,
  },
}
const BASE_CLOUD_OPACITY = 0.58
const RAIN_DROP_COUNT = RAIN_CAPACITY
const SNOW_FLAKE_COUNT = SNOW_CAPACITY
const PRECIPITATION_HALF_WIDTH = 24
const PRECIPITATION_HALF_DEPTH = 20
const PRECIPITATION_TOP = 25
const PRECIPITATION_GROUND = 0.08
const RAIN_FALL_SPEED = 34
const RAIN_STREAK_LENGTH = 2.2
const RAIN_WIND_SPEED = 2.4
const SNOW_FALL_SPEED = 5.4
const SNOW_WIND_SPEED = 1.2
const SNOW_DRIFT_SPEED = 0.65
const LIGHTNING_MIN_INTERVAL = 8
const LIGHTNING_MAX_INTERVAL = 22
const LIGHTNING_FLASH_DURATION = 0.18
const LIGHTNING_INTENSITY = 5.5
const THUNDER_MIN_DELAY = 0.35
const THUNDER_MAX_DELAY = 1.1
const GROUND_WET_DARKEN = 0.78
const GROUND_WET_ROUGHNESS = 0.48
const GROUND_FROST_BLEND = 0.24

const EVENT_WEIGHTS: Record<Faction, Record<RandomWorldEventKind, number>> = {
  elf: {
    richCaravan: 5,
    defendHome: 1,
    champion: 2,
    rescue: 3,
    bounty: 2,
  },
  guard: {
    richCaravan: 1,
    defendHome: 5,
    champion: 2,
    rescue: 3,
    bounty: 3,
  },
  villain: {
    richCaravan: 2,
    defendHome: 1,
    champion: 5,
    rescue: 2,
    bounty: 3,
  },
}

const EVENT_REQUIRED_SLOTS: Record<WorldEventKind, number> = {
  richCaravan: 3,
  defendHome: 4,
  champion: 1,
  rescue: 3,
  bounty: 1,
  factionRaid: 5,
  caravanAmbush: 4,
  warband: 3,
  aftermath: 2,
  beastRaid: 5,
}

/** How many located chronicle events may run alongside the player-anchored one. */
const MAX_LOCATED_EVENTS = 2
/** A located event stays put once placed; this is how far from the player it may start. */
const LOCATED_EVENT_MAX_DISTANCE = 150
const LOCATED_EVENT_MIN_DISTANCE = 26
const LOCATED_EVENT_SCATTER = 9
/** A stalled located fight is handed back to the chronicle rather than left standing. */
const LOCATED_EVENT_TIMEOUT = 150
const MATERIALIZE_INTERVAL = 6
/** A located fight this close to the player counts as "the player's problem". */
const THREAT_WAVE_EVENT_RADIUS = 45

/** Layer 3 — how many of a beast raid's slots go to the settlement's own garrison. */
const BEAST_RAID_DEFENDERS = 2
/** Ambient prowlers are only worth spawning within this radius of the player. */
const AMBIENT_BEAST_RADIUS = 62
/** Seconds between ambient-prowler considerations. Cheap, but not per frame. */
const AMBIENT_BEAST_INTERVAL = 11

function dampAngle(current: number, target: number, smoothing: number, delta: number): number {
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current))
  return current + difference * (1 - Math.exp(-smoothing * delta))
}

function readCssColor(token: string): THREE.Color {
  return new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(token).trim())
}

function createPalette(): Palette {
  return {
    bg: readCssColor('--cp-bg'),
    elevated: readCssColor('--cp-bg-elevated'),
    surface: readCssColor('--cp-surface'),
    soft: readCssColor('--cp-surface-soft'),
    border: readCssColor('--cp-border'),
    borderStrong: readCssColor('--cp-border-strong'),
    text: readCssColor('--cp-text'),
    muted: readCssColor('--cp-text-muted'),
    accent: readCssColor('--cp-accent'),
    success: readCssColor('--cp-success'),
    danger: readCssColor('--cp-danger'),
    warning: readCssColor('--cp-warning'),
    link: readCssColor('--cp-link'),
    accentFg: readCssColor('--cp-accent-fg'),
    worldSky: readCssColor('--game-sky'),
    worldHorizon: readCssColor('--game-horizon'),
    worldFog: readCssColor('--game-fog'),
    worldAmbientGround: readCssColor('--game-ambient-ground'),
    worldSun: readCssColor('--game-sun'),
    worldNeutralGround: readCssColor('--game-neutral-ground'),
    worldPalaceGround: readCssColor('--game-palace-ground'),
    worldForestGround: readCssColor('--game-forest-ground'),
    worldFortGround: readCssColor('--game-fort-ground'),
  }
}

function mix(a: THREE.Color, b: THREE.Color, amount: number): THREE.Color {
  return a.clone().lerp(b, amount)
}

function createZoneArtProfiles(palette: Palette): Record<ZoneId, ZoneArtProfile> {
  const ink = mix(palette.text, palette.bg, 0.2)
  return {
    neutral: {
      id: 'neutral',
      primary: palette.worldNeutralGround.clone(),
      secondary: mix(palette.warning, palette.success, 0.42),
      accent: mix(palette.warning, palette.surface, 0.18),
      ink: ink.clone(),
      hatch: { motif: 'scrape', density: 7, angle: -0.08, opacity: 0.13 },
      fogTint: mix(palette.worldFog, palette.warning, 0.35),
      fogWeight: 0.055,
    },
    palace: {
      id: 'palace',
      primary: palette.worldPalaceGround.clone(),
      secondary: mix(palette.link, palette.bg, 0.28),
      accent: mix(palette.warning, palette.surface, 0.12),
      ink: ink.clone(),
      hatch: { motif: 'chevron', density: 8, angle: 0, opacity: 0.12 },
      fogTint: mix(palette.worldFog, palette.link, 0.26),
      fogWeight: 0.045,
    },
    forest: {
      id: 'forest',
      primary: palette.worldForestGround.clone(),
      secondary: mix(palette.success, palette.warning, 0.18),
      accent: mix(palette.warning, palette.danger, 0.12),
      ink: ink.clone(),
      hatch: { motif: 'organic', density: 9, angle: 0.18, opacity: 0.14 },
      fogTint: mix(palette.worldFog, palette.success, 0.34),
      fogWeight: 0.075,
    },
    fort: {
      id: 'fort',
      primary: palette.worldFortGround.clone(),
      secondary: mix(palette.danger, palette.warning, 0.28),
      accent: mix(palette.accent, palette.danger, 0.44),
      ink: ink.clone(),
      hatch: { motif: 'slash', density: 10, angle: -0.62, opacity: 0.16 },
      fogTint: mix(palette.worldFog, palette.accent, 0.35),
      fogWeight: 0.09,
    },
  }
}

function createDayNightKeyframes(palette: Palette, enhanced: boolean): DayNightKeyframes {
  const white = new THREE.Color(1, 1, 1)
  if (enhanced) {
    return {
      night: {
        sun: new THREE.Color(0xa6c9ff), sky: new THREE.Color(0x172d57), fog: new THREE.Color(0x435f94),
        hemisphereSky: new THREE.Color(0x739ef0), hemisphereGround: new THREE.Color(0x83668b),
        skyTint: new THREE.Color(0x354477), sunIntensity: 0.76, hemisphereIntensity: 1.08,
      },
      twilight: {
        sun: new THREE.Color(0xff9257), sky: new THREE.Color(0xcb89ab), fog: new THREE.Color(0xf0b09d),
        hemisphereSky: new THREE.Color(0x9eaeec), hemisphereGround: new THREE.Color(0xe68c65),
        skyTint: new THREE.Color(0xffb6bc), sunIntensity: 3.15, hemisphereIntensity: 1.56,
      },
      day: {
        sun: new THREE.Color(0xffe0a5), sky: new THREE.Color(0x69bcf0), fog: new THREE.Color(0xbadbed),
        hemisphereSky: new THREE.Color(0xadceff), hemisphereGround: new THREE.Color(0xd3a584),
        skyTint: white, sunIntensity: 4.55, hemisphereIntensity: 1.86,
      },
    }
  }
  return {
    night: {
      sun: mix(palette.worldSun, palette.worldFog, 0.7),
      sky: mix(palette.worldSky, palette.worldFog, 0.45).multiplyScalar(0.22),
      fog: palette.worldFog.clone().multiplyScalar(0.35),
      hemisphereSky: mix(palette.worldSky, palette.worldFog, 0.65).multiplyScalar(0.68),
      hemisphereGround: palette.worldAmbientGround.clone().multiplyScalar(0.52),
      skyTint: mix(palette.worldSky, palette.worldFog, 0.45).multiplyScalar(0.28),
      sunIntensity: 0.15,
      hemisphereIntensity: 0.9,
    },
    twilight: {
      sun: mix(palette.worldSun, palette.danger, 0.35),
      sky: mix(palette.worldSky, palette.warning, 0.4),
      fog: mix(palette.worldFog, palette.warning, 0.3),
      hemisphereSky: mix(palette.worldSky, palette.warning, 0.2),
      hemisphereGround: mix(palette.worldAmbientGround, palette.warning, 0.22),
      skyTint: mix(white, palette.warning, 0.22),
      sunIntensity: 1.4,
      hemisphereIntensity: 1,
    },
    day: {
      sun: palette.worldSun.clone(),
      sky: palette.worldSky.clone(),
      fog: palette.worldFog.clone(),
      hemisphereSky: palette.worldSky.clone(),
      hemisphereGround: palette.worldAmbientGround.clone(),
      skyTint: white,
      sunIntensity: 2.65,
      hemisphereIntensity: 1.65,
    },
  }
}

function interpolateKeyframes(
  night: number,
  twilight: number,
  day: number,
  nightToTwilight: number,
  twilightToDay: number,
): number {
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(night, twilight, nightToTwilight),
    day,
    twilightToDay,
  )
}


/**
 * Everything the animation needs to pose a body, resolved once at construction.
 *
 * The rig used to be re-discovered every frame with `getObjectByName`, which walks
 * the whole subtree per limb per actor. With the new bodies that subtree is three
 * times bigger, so the pivots are cached here instead and the per-frame cost drops
 * to a property read. The names themselves stay load-bearing for dismemberment,
 * prosthetics, gore and the torch, and are still resolvable by name.
 */
interface CharacterRig {
  torsoPivot: THREE.Object3D
  leftArm: THREE.Object3D | null
  rightArm: THREE.Object3D | null
  leftElbow: THREE.Object3D | null
  rightElbow: THREE.Object3D | null
  leftLeg: THREE.Object3D | null
  rightLeg: THREE.Object3D | null
  leftKnee: THREE.Object3D | null
  rightKnee: THREE.Object3D | null
  weapon: THREE.Object3D | null
  cloak: THREE.Object3D | null
  /**
   * Height of `torso-pivot` — the waist — above the feet.
   *
   * Everything parented to the chest is measured from there, so anything writing a
   * chest-space position from outside `createCharacter` converts through this. The
   * shield's guard pose is the only such writer; a beast's chest is at its origin, so
   * a beast's is zero.
   */
  waistY: number
  /** Height of the shoulder joints in `torso-pivot` space — above the waist. */
  shoulderY: number
  upperArm: number
  forearm: number
  elbowRest: number
  armSplay: number
  legSplay: number
  /** `+1` when the weapon is in the right hand, `-1` when it is in the left. */
  mainHand: number
  beast: BeastKind | null
  /** A captive's arms are roped together and never swing. */
  boundArms: boolean
  /**
   * Resting spine pitch from the plan's proportions: a villain stoops, an officer
   * stands up straight. Added to the idle lean so posture is part of the silhouette
   * rather than a number the table resolves and nothing reads.
   */
  lean: number
}

/**
 * The shield's height above the *feet*, guard down and guard up.
 *
 * Two sites write it — `createCharacter`'s rest pose and `updateShieldPose` — and they
 * are in different frames from the number: both land on `torso-pivot`, which is the
 * waist, so both subtract the wearer's own `waistY`. Shared so a change to one height
 * cannot leave the other behind.
 */
const SHIELD_REST_Y = 1.85
const SHIELD_GUARD_Y = 1.78

/** A wheel rolls at its own radius, not at the average of the two the cart carries. */
function wheelRadiusOf(wheel: THREE.Object3D): number {
  const radius = wheel.userData.wheelRadius
  return typeof radius === 'number' && radius > 0 ? radius : WAGON_RIG.rearWheelRadius
}

function seededRandom(seed: number): () => number {  let value = seed
  return () => {
    value = (value * 16807) % 2147483647
    return (value - 1) / 2147483646
  }
}

/**
 * §5.3 — the one hostility question in the engine. `hostile(a, b) => a !== b` could not
 * express wildlife, civilians, or truces; the matrix can.
 */
function hostile(a: Allegiance, b: Allegiance): boolean {
  return areAllegiancesHostile(a, b)
}

/** §5D — how far the shared torch light reaches, and where on the bearer it sits. */
const TORCH_LIGHT_RANGE = 26
const TORCH_LIGHT_OFFSET = new THREE.Vector3(0, 1.7, 0)

/**
 * §5D — who is out at night with a light in their hand.
 *
 * The rank and file of the three sides, and nobody else: a commander has both hands on
 * his authority, a brute or a champion would look absurd holding a candle, a beast has
 * no hands, and a villager is standing at the fire rather than walking away from it.
 */
function carriesTorch(role: ActorRole, allegiance: Allegiance): boolean {
  if (!isFactionAllegiance(allegiance)) return false
  return role === 'soldier' || role === 'scout' || role === 'minion'
}

/** Where `world/ActorAi.ts` reads an actor's position from. `Vector3` is an `AiPoint`. */
function actorPosition(actor: Actor): AiPoint {
  return actor.mesh.position
}

/** A bounded list of ids out of the save's free-form director bag. */
function readSerializableStringArray(
  state: SerializableState | undefined,
  key: string,
): string[] {
  const value = state?.[key]
  if (!Array.isArray(value)) return []
  return value.filter((entry): entry is string => typeof entry === 'string').slice(0, 64)
}

function generatedMaximumBonus(
  savedMaximum: number | undefined,
  baseMaximum: number,
  configuredBonus: number,
): number {
  const maximum = savedMaximum ?? baseMaximum + configuredBonus
  return Math.max(0, maximum - baseMaximum)
}

export class GameEngine {
  private readonly container: HTMLElement
  private readonly callbacks: GameCallbacks
  private readonly faction: Faction
  private readonly generatedRun: GeneratedRunLaunch
  private readonly generatedWorld: GeneratedWorldRuntime
  private readonly generatedBlueprint: WorldBlueprint
  private readonly expeditionPlanner: ExpeditionPlanner
  /** W2-2 — the run's caravan beats: plans from the seed, state from the save. */
  private caravanBeatPlans: CaravanBeatPlan[] = []
  /** Null for a run saved before any beat existed, which keeps its original campaign. */
  private caravanBeats: CaravanBeatsState | null = null
  /**
   * PR B — whether the finale's gate was open on the last frame, so its opening is said once.
   * Null until the first frame reads it; never saved, so a continue says nothing.
   */
  private caravanGateWasOpen: boolean | null = null
  private readonly caravanBeatRuntime = new Map<string, CaravanBeatRuntime>()
  private readonly generatedEncounterPlans = new Map<string, GeneratedEncounterPlan[]>()
  /** W3-3 — base plans stay immutable; staged roles live here and in director state. */
  private stagedEncounterPlans = new Map<string, GeneratedEncounterPlan>()
  private encounterCompositions: EncounterCompositions = createEncounterCompositions()
  private encounterCompositionOverflowNoticed = false
  private readonly generatedActivationSpawns = new Map<string, Set<string>>()
  /**
   * W1-6 — spawns of the player's own packs that stepped back into their squares to make room
   * for a staged set piece, by square. They stay in `generatedActivationSpawns`, so the spawner
   * leaves them alone. Residency state like it, never saved: a continue rebuilds every square,
   * and the pack with it.
   */
  private readonly parkedGeneratedSpawns = new Map<string, Set<string>>()
  /**
   * W1-6 — the packs that stepped back whose empty post the player has walked up to, by square:
   * from then on only sight keeps them away. Residency state, cleared with the pack.
   */
  private readonly parkedPacksCalledHome = new Map<string, Set<string>>()
  /** W1-6 — no pack that stepped back comes back before this, while a staging still asks. */
  private parkHoldUntil = 0
  /**
   * W3-4 — «Недобитые»: who fell and who is hurt in every pack the player met and has not beaten.
   * A square that streams back in, or a continue, fields what is left of a pack rather than the
   * whole pack again. Saved as `directorState.encounterRemnants`.
   */
  private encounterRemnants: EncounterRemnants = createEncounterRemnants()
  private readonly simulatedGeneratedRegions = new Set<string>()
  /** §5.1 — the single gate every actor spawn passes through. */
  private readonly actorBudget = new ActorBudget((category, count) =>
    this.yieldActorSlots(category, count),
  )
  private readonly generatedCaravanTravelDirection = new THREE.Vector2(1, 0)
  private readonly generatedCaravanPatrolStart = new THREE.Vector3()
  private readonly generatedCaravanPatrolEnd = new THREE.Vector3()
  private readonly generatedNavigationCache = new Map<
    string,
    GeneratedNavigationCacheEntry
  >()
  private readonly chronicleRegions: Map<string, RegionChronicleState>
  private readonly chronicleProtectedRegionIds: ReadonlySet<string>
  private readonly chronicleEncounterPlanControl = new Map<string, Territory>()
  private readonly chronicleRazedSiteIds = new Set<string>()
  private chronicleContestedRegionIds: ReadonlySet<string> = new Set<string>()
  private readonly scorchedMaterial = new THREE.MeshStandardMaterial({
    color: 0x2a2320,
    roughness: 0.95,
    metalness: 0,
  })
  private scorchedMaterialAdopted = false
  private chronicleState: ChronicleState
  private chronicleAccumulator = 0
  /**
   * W2-3 — where the taken escort's cart is to be met, worked out once a chronicle tick (and
   * again if another escort is taken), so the compass re-plans when that square changes and
   * not on every frame the player moves. Derived, never saved: a continue works it out anew.
   */
  private escortMeeting: { rumourId: string; tick: number; regionId: string | null } | null = null
  private chronicleFeedSignature = ''
  private chronicleFeed: ChronicleEntryView[] = []
  /**
   * Roadmap 1.3 — the one piece of strategic state the player owns.
   *
   * Explicitly a field rather than something derived from the chronicle, because a pin is a
   * decision and the chronicle records outcomes. It is written to `directorState` on every
   * save and read back on restore; nothing else in the run can reconstruct it.
   */
  private chronicleCommitments: ChronicleCommitmentState
  /** Squares a rumour may never put at stake: anchors, plus the player's objective squares. */
  private readonly chronicleRumourReserved: ReadonlySet<string>
  /**
   * Roadmap 1.4 — which arm of the fork the player took on, and how far each contract got.
   *
   * A field for the same reason the pin above is one: the objective list persists whether a
   * node is *done*, and nothing in it records which of two ready nodes the player decided
   * to do first, or that a contract has already fallen through and the node is now an
   * arrival. Written to `directorState` on every save and read back on restore.
   */
  private campaignContracts: CampaignContractState
  private readonly finale: FinaleState
  private readonly finaleTelegraphs: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = []
  private finaleTelegraphAction: FinaleAction | null = null
  /** The contract event currently on the ground, by objective node id. */
  private activeContractNodeId: string | null = null
  /**
   * W1-1 — the waits already explained on this visit to a contract's site. Runtime only:
   * it gates notices, not a timer or a reward.
   */
  private contractWaitExplained: { nodeId: string; reasons: Set<ContractWaitReason> } | null = null
  /**
   * Roadmap 1.6 — the doctrine ledger: the pool this run may draft from, what it has taken,
   * and how many draft anchors the threat tier has crossed.
   *
   * A field in `directorState` and **not** in `RunConfig.modifiers`, deliberately.
   * `RunConfig` is immutable launch configuration — seed, generator version, faction, boon
   * — and a rule drafted at minute three is not launch configuration; that field stays
   * reserved for launch-time challenge rules, which is what its name and position imply.
   * The ledger sits beside `threatTier`, the anchor it is paced by, which is where 0.4's
   * hint queue, 1.3's commitments and 1.4's contracts already live.
   */
  private doctrines: DoctrineRunState
  /**
   * The rules those doctrines add up to, refreshed whenever the ledger changes.
   *
   * Cached rather than resolved per read because it is consulted in the movement loop, the
   * morale check and the spawner. The cache is written in exactly two places — the
   * constructor and `chooseDoctrine` — so it cannot drift from the ledger.
   */
  private doctrineEffects: DoctrineEffects
  /** The square «Устав следопыта» last opened a horizon around, so it runs on entry only. */
  private doctrineHorizonRegionId: string | null = null
  private activeShopPriceMultiplier = 1
  private generatedCameraRegionSignature = ''
  private generatedNavigationRegionSignature = ''
  private generatedCaravanPatrolReady = false
  private generatedRunStatus: RunStatus = 'active'
  /**
   * What landed the last blow on the player, and whether a bleed finished the job.
   *
   * Kept so the run epilogue can name a cause instead of reporting a health bar that
   * reached zero. Both are plain observations of combat that already happened — nothing
   * here draws from a random stream or reads a clock.
   */
  private lastPlayerDamageRole: ActorRole | null = null
  private lastPlayerDamageAllegiance: Allegiance | null = null
  private bledOut = false
  private runEnding: RunEndingState | null = null
  private generatedSupplyCount = 0
  private generatedHealthBonus = 0
  private generatedStaminaBonus = 0
  private readonly achievements: AchievementTracker
  /**
   * Diegetic first-time lines. Reads the emitted view and speaks through `onNotice`, so it
   * needs no hook of its own in any system and cannot touch a random stream.
   */
  private readonly hints: HintDirector
  private readonly palette: Palette
  private readonly zoneArtProfiles: Record<ZoneId, ZoneArtProfile>
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(CAMERA_BASE_FOV, 1, 0.1, 240)
  private readonly renderer: THREE.WebGLRenderer
  private readonly postProcessor: BloomPostProcessor
  private visualPolicy: VisualQualityPolicy
  private readonly graphicsClock: GraphicsClock | null
  private graphicsDiagnostics: GraphicsDiagnostics | null = null
  private graphicsFoundation: GraphicsFoundationFixture | null = null
  private graphicsCombatCover: {
    colliderId: string
    actorId: string
    wall: THREE.Mesh
  } | null = null
  private graphicsCharacterPortrait: GraphicsCharacterPortrait | null = null
  private readonly artLibrary: StylizedArtLibrary
  /** Shape cache shared by every actor: one buffer per shape, not one per actor. */
  private readonly artGeometry = new GeometryCache()
  private readonly characterPresenters = new Set<CharacterPresenter>()
  private readonly creaturePresenters = new Set<CreaturePresenter>()
  private readonly wagonPresenters = new Set<WagonPresenter>()
  private readonly characterHeightSample = (x: number, z: number): number => this.groundHeightAt(x, z)
  private readonly markerGround = (x: number, z: number, normal: THREE.Vector3) =>
    this.generatedWorld.projectGroundMarker(x, z, normal)
  /** Scratch vector for the arm-chain solve. Reused so the pose never allocates. */
  private readonly handOffset = new THREE.Vector3()
  /**
   * Scratch pose buffers. One for the actor sampler, one for the player.
   *
   * Both are filled and consumed inside a single synchronous call, so a buffer each
   * is enough — and it keeps the promise spec 09 makes about this path, which a
   * fresh object literal per actor per frame was quietly breaking.
   */
  private readonly scratchPose: CharacterPose = {
    stride: 0,
    attack: 0,
    anticipation: 0,
    recovery: 0,
    flinch: 0,
    stagger: 0,
  }
  /**
   * The beast pose pass's inputs, reused for the same reason `scratchPose` is.
   *
   * `poseBeast` takes a struct rather than nine arguments, and `docs/09` §4 forbids
   * allocating in the animation path — so the struct is filled in place once per living
   * beast per frame rather than built.
   */
  private readonly beastPosture: BeastPosture = {
    upright: false,
    anticipation: 0,
    attack: 0,
    stagger: 0,
    flinch: 0,
    stride: 0,
    turnLean: 0,
    breathing: 0,
    headYaw: 0,
  }
  private readonly playerPose: CharacterPose & MeleePresentation = {
    ...createMeleePresentation(),
    stride: 0,
    flinch: 0,
    stagger: 0,
  }
  private readonly clock = new THREE.Clock()
  private readonly keys = new Set<string>()
  private readonly actors: Actor[] = []
  private readonly particles: Particle[] = []
  private readonly decals: Decal[] = []
  private readonly projectiles: Projectile[] = []
  private readonly eventPropTargets = new Map<string, EventPropTarget>()
  private readonly telegraphPool: TelegraphEntry[] = []
  private readonly telegraphGeometries = new Map<ActorTelegraphKind, THREE.BufferGeometry>()
  private readonly damageNumberFx: DamageNumberFx[] = []
  private readonly comicCalloutFx: ComicCalloutFx[] = []
  private readonly impactRayFx: ImpactRayFx[] = []
  private readonly projectileSourcesToClear = new Set<string>()
  private updatingProjectiles = false
  private readonly generatedTextures = new Map<string, THREE.CanvasTexture>()
  private readonly outlineBindings: OutlineBinding[] = []
  private readonly interactableOutlineBindings: InteractableOutlineBinding[] = []
  private readonly clouds: Array<{ group: THREE.Group; speed: number }> = []
  private readonly flames: THREE.Mesh[] = []
  private readonly torchLights: THREE.PointLight[] = []
  private readonly buildingWindowGlows: BuildingWindowGlow[] = []
  private readonly backgroundColor = new THREE.Color()
  private readonly zoneVisualWeights: ZoneVisualWeights = {
    neutral: 1,
    palace: 0,
    forest: 0,
    fort: 0,
  }
  private readonly zoneTintTarget = new THREE.Color()
  private readonly zoneTintColor = new THREE.Color()
  private zoneTintWeight = 0
  private readonly zoneDecorationSets: ZoneDecorationSet[] = []
  private readonly zoneArtMaterials = new Map<ZoneId, THREE.MeshStandardMaterial>()
  private readonly fog: THREE.Fog
  private readonly dayNightKeyframes: DayNightKeyframes
  private sun!: THREE.DirectionalLight
  /** Non-shadowing back-rim. Follows the sun's opposite; see `setupLights`. */
  private rimLight!: THREE.DirectionalLight
  private hemisphere!: THREE.HemisphereLight
  private atmosphereRoot!: THREE.Group
  private skyMaterial!: THREE.MeshBasicMaterial | PaintedSky
  private sunDisc!: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>
  private moonDisc!: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>
  private stars!: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>
  private meadowLights?: MeadowLights
  private cloudMaterial?: THREE.MeshBasicMaterial
  private readonly cloudBaseColor = new THREE.Color()
  private readonly groundSurfaces = new Map<ZoneId, GroundSurface>()
  private readonly weatherGray = new THREE.Color()
  private readonly weatherFrostColor = new THREE.Color()
  private rain!: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>
  private snow!: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>
  private lightningLight!: THREE.HemisphereLight
  private readonly rainPositions = new Float32Array(RAIN_DROP_COUNT * 6)
  private readonly snowPositions = new Float32Array(SNOW_FLAKE_COUNT * 3)
  private readonly snowDriftPhases = new Float32Array(SNOW_FLAKE_COUNT)
  private readonly precipitationHeight = (x: number, z: number) => this.groundHeightAt(x, z)
  private readonly precipitationFrame = {
    delta: 0, time: 0, cameraX: 0, cameraY: 0, cameraZ: 0,
    windX: 0, windZ: 0, windStrength: 0, reducedMotion: false,
  }
  private readonly cameraRaycaster = new THREE.Raycaster()
  private readonly cameraFollowPosition = new THREE.Vector3()
  private readonly cameraVisibility = new CameraVisibility()
  private readonly enhancedTarget = new THREE.Vector3()
  private readonly enhancedDesired = new THREE.Vector3()
  private readonly enhancedPosition = new THREE.Vector3()
  private readonly enhancedShaken = new THREE.Vector3()
  private cameraPosePresented = false
  private cameraRecoveryFailing = false
  private readonly drawingBufferSize = new THREE.Vector2()
  private readonly nearSubjects: THREE.Vector3[] = []
  private readonly nearSubjectPool = Array.from({ length: 8 }, () => new THREE.Vector3())
  private readonly playerRenderBindings: ArtRenderSourceBinding[] = []
  private readonly cameraTerrain = (x: number, z: number): number => this.groundHeightAt(x, z)
  private rendererDevicePixelRatio = 1
  private readonly cameraObstacles: THREE.Object3D[] = []
  private readonly foliageOccluders: FoliageOccluder[] = []
  private readonly wind: WindState = {
    direction: new THREE.Vector2(1, 0.2).normalize(),
    strength: DEFAULT_WIND_STRENGTH,
  }
  private readonly collisionProbe = new THREE.Vector3()
  private readonly navigationWaypoint = new THREE.Vector3()
  private readonly generatedRngStreams: GeneratedRngStreams
  private readonly eventRng: () => number
  private readonly directorRng: () => number
  private readonly combatRng: () => number
  private readonly weatherRng = seededRandom(((Date.now() + 7919) % 2147483646) + 1)
  private readonly lootRng: () => number
  private readonly lootMaterials: Record<LootRarity, LootRarityMaterials>
  private readonly lootPickups: LootPickup[] = []
  private readonly lootCollectionBursts: LootCollectionBurst[] = []
  private readonly lootTarget = new THREE.Vector3()
  private readonly lootDirection = new THREE.Vector3()
  private readonly player: THREE.Group
  private readonly playerOutline: OutlineBinding
  private readonly weaponTrail: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
  private readonly caravan: THREE.Group
  private objectives: Objective[]
  private body: BodyState
  private health = 100
  private maxHealth = 100
  private stamina = 100
  private maxStamina = 100
  private gold = 55
  private kills = 0
  private damage = 26
  private upgrades: UpgradeLevels
  private elapsed = 0
  private campaignCompleted = false
  /** W2-1 — the pacing tier: the HUD's «Угроза», drafts, event cadence and waves. */
  private threatTier = 1
  /** W2-1 — the clock's tier last announced; derived from `elapsed`, never saved. */
  private announcedScalingTier = 1
  /**
   * W2-1 — the run time a crossed draft point began waiting for calm, or null while none
   * waits. Never saved, so a continue restarts the wait (`DOCTRINE_DRAFT_MAX_HOLD_SECONDS`).
   */
  private doctrineDraftHeldSince: number | null = null
  private nextThreatWaveAt = THREAT_WAVE_FIRST_AT
  private paused = false
  private ended = false
  private verticalVelocity = 0
  private onGround = true
  private airborneTime = 0
  private jumpAccentArmed = true
  private playerGaitPhase = 0
  private isSprinting = false
  private cameraYaw = 0
  private cameraPitch = CAMERA_DEFAULT_PITCH
  private readonly cameraAccents: CameraAccent[] = []
  private sprintFovBlend = 0
  private cameraAccentOffset = 0
  private currentFov = CAMERA_BASE_FOV
  private trauma = 0
  private shakeClock = 0
  private damageFlash = 0
  private bleedFxCooldown = 0
  private secondaryEffects: SecondaryEffectPool | null = null
  private contactPresentation: ContactPresentation | null = null
  private readonly transientBudget = new TransientEffectBudget()
  private readonly contactColor = new THREE.Color()
  private readonly contactNormal = new THREE.Vector3()
  private readonly secondaryContactPoint = new THREE.Vector3()
  private activeGore = 0
  private decalSequence = 0
  private attackCooldown = 0
  private attackAnimation = 0
  private activePlayerAttackKind: AttackKind = 'melee'
  /** Roadmap 1.1 — the buffered three-beat sequence. `honestMelee` off runs the old swing. */
  private readonly melee = createPlayerMeleeState()
  private readonly combatMastery = createCombatMasteryState()
  private readonly honestMelee: boolean
  private wasSprinting = false
  private abilityCooldown = 0
  private shieldActive = false
  private readonly bowAim = new BowAim()
  private legacyBowPresentation: LegacyBowPresentation | null = null
  private bowAiming = false
  private bowOverviewPitch = 0
  private readonly bowRaycaster = new THREE.Raycaster()
  private readonly bowRayDirection = new THREE.Vector3()
  private readonly bowIntersections: THREE.Intersection[] = []
  private readonly projectileCenter = new THREE.Vector3()
  private combatLineOfSight: CombatLineOfSight | null = null
  private combatLosRuntime = createCombatLosRuntimeDiagnostics()
  private blockedArcherHoldSeconds = new Map<string, number>()
  private readonly bowFirstHit = (start: THREE.Vector3, end: THREE.Vector3): number | null =>
    this.findProjectileHit({ owner: 'player', allegiance: this.faction, sourceActorId: null, finale: false },
      start, end)?.fraction ?? null
  private lastViewAt = 0
  private lastZone: ZoneId
  private weatherZone: ZoneId
  private weatherTarget: WeatherKind = 'clear'
  // Simulation state, not a render buffer: it keeps tracking the biome under the player
  // even while weather rendering is switched off, so the chronicle sees the same world
  // either way. Only the visuals are gated on `weatherEnabled`.
  private readonly weatherWeights: WeatherMix = createWeatherMix('clear')
  private lightningCooldown = LIGHTNING_MIN_INTERVAL
  private lightningFlash = 0
  private thunderDelay = -1
  private prompt = ''
  private squadCommand: SquadCommandState = createSquadCommandState({ x: 0, z: 0, heading: 0 })
  private squadResource: SquadResourceState = createSquadResourceState([])
  private readonly squadNavigation = new Map<string, SquadNavigationEntry>()
  private readonly squadBlockedSeconds = new Map<string, number>()
  private readonly squadIntents = new Map<string, SquadIntent<Actor>>()
  private readonly squadSightRaycaster = new THREE.Raycaster()
  private squadNavigationRevision = ''
  private caravanDirection = 1
  private caravanCooldown = 0
  private caravanRobbedFlash = 0
  /** §5C.6 — the guards walking with the cart, on the `ambient` reserve. */
  private caravanEscortIds: string[] = []
  /** Seconds of bolting left after something hostile came near the road. */
  private caravanPanicTimer = 0
  /** Elapsed time before which a killed escort is not replaced. */
  private caravanEscortRespawnAt = 0
  /**
   * W1-2 backlog — escorts killed (or taken by the budget) whose replacements have not
   * arrived. Saved with the remaining respawn time, so a continue brings back only the
   * guards who were still standing, and walking away and back does not refill the cart.
   */
  private caravanEscortsDown = 0
  private caravanDefenseCredit = false
  private caravanAidCooldown = 0
  /** W1-2 — who may load the road cart once its escort is down, and who is loading it. */
  private ordinaryCaravanLootSite: CaravanLootSite | null = null
  /** Who emptied the road cart, so an empty cart says so. Unknown again after a continue. */
  private caravanRobbedBy: CaravanRobber | null = null
  /** Rate limit for rout and rally notices, so a squad breaking is one line, not five. */
  private moraleNoticeCooldown = 0
  private readonly activeEvents: WorldEvent[] = []
  /** Copy context per located event, so its outcome line matches the one that opened it. */
  private readonly locatedEventCopy = new Map<string, LocatedEventCopyContext>()
  /** Chronicle situations already standing in 3D, so one never starts twice. */
  private readonly materializedSituationIds = new Set<string>()
  private readonly seenAftermathRegionIds = new Set<string>()
  private materializeCooldown = MATERIALIZE_INTERVAL
  /** Layer 3 — throttles the ambient prowler check and remembers where one was seen. */
  private ambientBeastCooldown = AMBIENT_BEAST_INTERVAL
  private readonly announcedProwlerRegionIds = new Set<string>()
  /** Layer 5 — throttles the civilian headcount and remembers where one was announced. */
  private ambientCivilianCooldown = CIVILIAN_INTERVAL
  private readonly announcedVillageRegionIds = new Set<string>()
  /** Layer 5 — throttles the wildlife headcount. Props, not actors: no budget involved. */
  private ambientWildlifeCooldown = WILDLIFE_INTERVAL
  private readonly wildlife: WildlifeProp[] = []
  private readonly campfires: Campfire[] = []
  /** Layer 5 — throttles the campfire site search. See `updateCampfires`. */
  private campfireCooldown = 0
  /**
   * Layer 5 — how long the player stays frightening after swinging at something. This is
   * the only channel through which the *player* alarms a village, so walking through one
   * is safe and drawing steel in the square is not.
   */
  private civilianMenaceUntil = 0
  /**
   * Layer 5 — this frame's storm response, read once per frame from the simulation's
   * weather mix and never from `weatherEnabled`. Cached because the actor loop would
   * otherwise recompute it twenty-five times a frame for one number.
   */
  private ambientStormPace = 1
  private ambientStormHunch = 0
  /** Layer 5 — the simulation's night, which is not the renderer's. See `updateDayNight`. */
  private ambientNightFactor = 0
  /** Layer 5 — the single shared torch light. See `updateTorches`. */
  private torchLight: THREE.PointLight | null = null
  /** Routed beasts that left the field this frame; removed after the actor loop. */
  private readonly fledBeastIds: string[] = []
  private eventCooldown = FIRST_EVENT_AT
  private championDamageBonus = 0
  private eventSequence = 0
  private actorSequence = 0
  private readonly audio: AudioDirector
  private readonly audioListenerRight = new THREE.Vector3()
  private musicIntensity: MusicIntensity = 'explore'
  private musicOutcome: MusicOutcome = 'none'
  private musicIntensityReleaseAt = 0
  private nextMusicStateSampleAt = 0
  private lootSequence = 0
  private lootBurstSequence = 0
  private lootToastSequence = 0
  private lootToast: LootToastView | null = null
  private lootToastExpiresAt = 0
  private dynamicDayNight: boolean
  private weatherEnabled: boolean
  private inkOutlinesEnabled: boolean
  private screenShakeEnabled: boolean
  private readonly reducedMotion: boolean
  private groundFoliageQuality: FoliageQuality
  private nightFactor = 0
  private readonly inactiveGoreParticles: Particle[] = []
  private hitStopRemaining = 0
  private pendingCleaveHitStop = 0
  private calloutCooldown = 0
  private damageNumberSequence = 0
  private readonly pageHideAudioOwner = (event: PageTransitionEvent) => {
    if (!event.persisted) this.audio.destroy()
  }
  private resizeObserver: ResizeObserver
  private boundKeyDown: (event: KeyboardEvent) => void
  private boundKeyUp: (event: KeyboardEvent) => void
  private boundMouseMove: (event: MouseEvent) => void
  private boundMouseDown: (event: MouseEvent) => void
  private boundMouseUp: (event: MouseEvent) => void
  private boundPointerDown: (event: PointerEvent) => void
  private boundPointerMove: (event: PointerEvent) => void
  private boundPointerUp: (event: PointerEvent) => void
  private boundPointerCancel: (event: PointerEvent) => void
  private boundLostPointerCapture: (event: PointerEvent) => void
  private boundContextMenu: (event: MouseEvent) => void
  private boundWindowBlur: () => void
  private boundPointerLock: () => void
  private boundPointerLockError: () => void
  private boundFocusIn: (event: FocusEvent) => void
  private boundVisibilityChange: () => void
  private lookGesture: LookGesture | null = null
  private lookGestureBowAiming = false
  private mousePointerId: number | null = null
  private pointerFallback = false
  private pointerLockPending = false
  private inputDisposed = false
  private frameHandle = 0

  constructor(
    container: HTMLElement,
    faction: Faction,
    callbacks: GameCallbacks,
    settings: GameEngineOptions,
  ) {
    this.container = container
    this.callbacks = callbacks
    this.faction = faction
    const diagnosticOptions = graphicsClockOptions(window.location.search)
    const diagnosticVisuals = graphicsVisualSettings(window.location.search)
    const diagnosticStarted = diagnosticOptions ? performance.now() : 0
    this.graphicsClock = diagnosticOptions ? new GraphicsClock(diagnosticOptions) : null
    const launch = settings.generatedRun
    let restoredRun: ActiveRunSaveV3 | null = null
    if (
      launch.runId.trim().length === 0 ||
      !Number.isFinite(Date.parse(launch.startedAt)) ||
      !Number.isInteger(launch.config.seed) ||
      launch.config.seed < 0 ||
      launch.config.seed > 0xffffffff ||
      launch.config.selectedBoonId.trim().length === 0
    ) {
      throw new Error('Generated run launch metadata is malformed')
    }
    if (launch.config.generatorVersion !== WORLD_GENERATOR_VERSION) {
      throw new Error(
        `Unsupported generated world version: ${launch.config.generatorVersion}`,
      )
    }
    if (launch.config.faction !== faction) {
      throw new Error('Generated run faction does not match the GameEngine faction')
    }
    const blueprint =
      settings.blueprint &&
      settings.blueprint.seed === parseSeed(launch.config.seed) &&
      settings.blueprint.generatorVersion === launch.config.generatorVersion
        ? settings.blueprint
        : generateWorld(launch.config.seed)
    if (launch.restored) {
      restoredRun = normalizeActiveRunSaveV3(launch.restored)
      if (!restoredRun) throw new Error('Generated run save is malformed')
      if (restoredRun.status !== 'active') {
        throw new Error('Only an active generated run can be restored')
      }
      const launchModifiers = launch.config.modifiers ?? []
      const restoredModifiers = restoredRun.config.modifiers ?? []
      const sameConfig =
        restoredRun.runId === launch.runId &&
        restoredRun.config.seed === launch.config.seed &&
        restoredRun.config.generatorVersion === launch.config.generatorVersion &&
        restoredRun.config.faction === launch.config.faction &&
        restoredRun.config.selectedBoonId === launch.config.selectedBoonId &&
        launchModifiers.length === restoredModifiers.length &&
        launchModifiers.every(
          (modifier, index) => modifier === restoredModifiers[index],
        )
      if (!sameConfig) throw new Error('Generated run save does not match its launch config')
      if (restoredRun.blueprintFingerprint !== blueprint.fingerprint) {
        throw new Error('Generated run save has an incompatible world fingerprint')
      }
    }
    this.generatedRun = {
      runId: launch.runId,
      config: {
        ...launch.config,
        ...(launch.config.modifiers
          ? { modifiers: [...launch.config.modifiers] }
          : {}),
      },
      startedAt: restoredRun?.startedAt ?? launch.startedAt,
      ...(restoredRun ? { restored: restoredRun } : {}),
    }
    this.generatedBlueprint = blueprint
    this.expeditionPlanner = new ExpeditionPlanner(blueprint, restoredRun?.directorState.expedition)
    if (restoredRun) {
      // PR B — the saved block says which caravans this run has: a spine's, or the crossing
      // alone for a run saved before it, which keeps the campaign it started with.
      const restoredBeats = restoreCaravanSpine(restoredRun.directorState, blueprint, faction)
      this.caravanBeatPlans = restoredBeats.plans
      this.caravanBeats = restoredBeats.state
      if (restoredBeats.rejected) this.callbacks.onNotice(CARAVAN_BEATS_SAVE_WARNING, 'warning')
      if (restoredBeats.reopened) this.callbacks.onNotice(CARAVAN_BEAT_REOPENED_NOTICE, 'info')
    } else {
      const spine = createCaravanSpine(blueprint, faction)
      this.caravanBeatPlans = spine.plans
      this.caravanBeats = spine.state
      if (this.caravanBeatPlans.length === 0) {
        this.callbacks.onNotice(BRIDGE_AMBUSH_UNAVAILABLE_NOTICE, 'warning')
      }
    }
    this.audio = new AudioDirector({
      musicMuted: settings.musicMuted ?? false,
      sfxVolume: settings.sfxVolume,
      musicSeed: deriveSeed(launch.config.seed, `music:${faction}`),
    })
    this.achievements = new AchievementTracker((achievement) => {
      this.callbacks.onAchievementUnlocked(achievement)
      this.playSound('achievement')
    })
    this.hints = new HintDirector({
      seen: settings.seenHints ?? [],
      // Rides in `directorState`, which is a free-form JSON bag the save already carries,
      // so a queued line survives a checkpoint and continue instead of dying with the
      // engine that queued it.
      pending: readSerializableStringArray(restoredRun?.directorState, 'pendingHints'),
      emit: (message, tone, origin) => {
        this.callbacks.onNotice(message, tone, origin)
      },
      onSeen: (hintId) => {
        this.callbacks.onHintSeen(hintId)
      },
    })
    if (
      restoredRun &&
      !this.achievements.restoreRun(restoredRun.achievementRunState)
    ) {
      throw new Error('Generated run achievement state is incompatible')
    }
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.visualPolicy = resolveVisualPolicy(
      { ...settings, ...diagnosticVisuals }, { reducedMotion: this.reducedMotion },
    )
    const visuals = this.visualPolicy.preferences
    this.dynamicDayNight = visuals.dynamicDayNight
    this.weatherEnabled = visuals.weatherEnabled
    this.inkOutlinesEnabled = visuals.inkOutlinesEnabled
    this.screenShakeEnabled = visuals.screenShakeEnabled
    this.honestMelee = settings.honestMelee ?? HONEST_MELEE_DEFAULT
    this.groundFoliageQuality = visuals.foliageQuality
    this.palette = createPalette()
    // The art library has to exist before the world does: the generated world draws
    // its surfaces from the same material family as everything else, and handing it
    // this instance is what keeps one screenshot looking like one drawing.
    this.artLibrary = new StylizedArtLibrary({
      enhanced: this.visualPolicy.mode === 'enhanced',
      ink: {
        player: characterFactionInkColor(faction),
        enemy: CHARACTER_INK_COLORS.enemy,
        interactable: CHARACTER_INK_COLORS.interactable,
        landmark: CHARACTER_INK_COLORS.landmark,
      },
      rimColor: this.palette.worldSky,
      shadowTint: mix(this.palette.worldAmbientGround, this.palette.worldSky, 0.55),
      keyIntensity: 2.65,
    })
    this.generatedWorld = new GeneratedWorldRuntime(this.scene, blueprint, {
      visualPolicy: this.visualPolicy,
      decorationDensity: this.visualPolicy.density.foliage,
      art: this.artLibrary,
      outlineDressing: this.inkOutlinesEnabled,
      // Buildings, props, vegetation and rock take their colour from the world
      // object palettes in `WorldPropLibrary`, baked into vertices per biome and
      // territory. Only the surfaces that are still textured — terrain, road and
      // water — read the UI palette, plus the secondary tint that keeps ground
      // cover sitting inside its biome. See `docs/10-world-objects-and-props-spec.md`.
      palette: {
        terrain: {
          neutral: this.palette.worldNeutralGround,
          palace: this.palette.worldPalaceGround,
          forest: this.palette.worldForestGround,
          fort: this.palette.worldFortGround,
        },
        secondary: {
          neutral: mix(this.palette.warning, this.palette.success, 0.42),
          palace: mix(this.palette.accent, this.palette.warning, 0.3),
          forest: mix(this.palette.success, this.palette.link, 0.25),
          fort: mix(this.palette.danger, this.palette.muted, 0.42),
        },
        road: mix(this.palette.worldNeutralGround, this.palette.text, 0.24),
        water: this.palette.link,
      },
    })
    this.combatLineOfSight = new CombatLineOfSight(
      this.generatedWorld.collision,
      this.graphicsClock ? () => performance.now() : null,
    )
    if (restoredRun) {
      try {
        const applied = this.generatedWorld.regions.applyState({
          version: 1,
          discoveredRegionIds: restoredRun.discoveredRegionIds,
          deltas: restoredRun.regionDeltas,
        })
        if (!applied) throw new Error('Generated region state is incompatible')
      } catch (error) {
        try {
          this.generatedWorld.dispose()
        } catch (cleanupError) {
          throw new AggregateError(
            [error, cleanupError],
            'Generated run preflight and cleanup failed',
          )
        }
        throw error
      }
    }
    const streams = createGeneratedRngStreams(blueprint.seed, restoredRun?.rngStates)
    this.generatedRngStreams = streams
    this.chronicleProtectedRegionIds = getChronicleProtectedRegionIds(blueprint)
    this.chronicleState = restoredRun
      ? cloneChronicleState(restoredRun.chronicleState)
      : createChronicleState()
    this.chronicleRegions = createChronicleRegions(blueprint)
    for (const region of blueprint.regions) {
      const regionId = String(region.id)
      const restoredChronicle =
        this.generatedWorld.regions.getRegionChronicle(regionId)
      if (restoredChronicle) this.chronicleRegions.set(regionId, restoredChronicle)
    }
    this.refreshChronicleRazedSites()
    this.chronicleContestedRegionIds = getContestedRegionIds(
      blueprint,
      this.chronicleRegions,
    )
    this.chronicleRumourReserved = getRumourReservedRegionIds(blueprint, faction)
    this.chronicleCommitments = restoredRun
      ? normalizeChronicleCommitmentState(
          restoredRun.directorState.chronicleCommitments,
        )
      : createChronicleCommitmentState()
    this.campaignContracts = restoredRun
      ? normalizeCampaignContractState(restoredRun.directorState.campaignContracts)
      : createCampaignContractState()
    // Roadmap 1.6 — the pool is snapshotted at launch rather than read live from the
    // profile, so unlocking a card at the menu between a checkpoint and a continue cannot
    // rewrite an offer the player is already looking at.
    this.doctrines = restoredRun
      ? normalizeDoctrineRunState(restoredRun.directorState.doctrines)
      : createDoctrineRunState(settings.unlockedDoctrineIds ?? DEFAULT_DOCTRINE_IDS)
    this.doctrineEffects = resolveDoctrineEffects(this.doctrines.equipped)
    this.eventRng = () => streams.event.next()
    this.directorRng = () => streams.director.next()
    this.combatRng = () => streams.combat.next()
    this.lootRng = () => streams.loot.next()
    for (const plan of Object.values(createGeneratedEncounterPlans(blueprint, faction))) {
      const regionKey = String(plan.regionId)
      const plans = this.generatedEncounterPlans.get(regionKey) ?? []
      plans.push(plan)
      this.generatedEncounterPlans.set(regionKey, plans)
    }
    for (const region of blueprint.regions) {
      this.chronicleEncounterPlanControl.set(String(region.id), region.territory)
      this.refreshChronicleEncounterPlans(String(region.id))
    }
    this.lootMaterials = this.createLootMaterials()
    this.zoneArtProfiles = createZoneArtProfiles(this.palette)
    this.dayNightKeyframes = createDayNightKeyframes(this.palette, this.visualPolicy.mode === 'enhanced')
    this.weatherFrostColor
      .copy(this.palette.worldFog)
      .lerp(this.palette.worldSun, 0.58)
    const generatedPlayer = restoredRun?.player
    const configuredBoon = getStartingBoonEffects(launch.config.selectedBoonId)
    const boon = restoredRun ? null : configuredBoon
    this.objectives =
      generatedPlayer?.objectives.map((objective) => ({ ...objective })) ??
      // W2-2, PR B — every new run's camp is the choice between two caravans.
      createGeneratedObjectives(blueprint, faction, { caravanSpine: this.caravanBeats?.spine === true })
    const finaleIdentity = createFinaleIdentity(blueprint, faction)
    const finaleDelta = this.generatedWorld.regions.getSavedDelta(finaleIdentity.regionId)
    const finaleRestore = normalizeFinaleState(restoredRun?.directorState.finale, finaleIdentity, {
      defeatedActorIds: finaleDelta?.defeatedActorIds ?? [],
      clearedEncounterIds: finaleDelta?.clearedEncounterIds ?? [],
      objectiveDone: this.objectives.some((objective) => objective.id === finaleIdentity.objectiveId && objective.done),
    })
    this.finale = finaleRestore.state
    if (restoredRun) prepareFinaleResume(this.finale)
    if (finaleRestore.rejected) this.callbacks.onNotice(FINALE_RESTORE_WARNING, 'warning')
    this.restoreEncounterRemnants(
      restoredRun?.directorState.encounterRemnants,
      restoredRun?.directorState.encounterCompositions,
    )
    this.body = generatedPlayer ? { ...generatedPlayer.body } : createHealthyBody()
    this.upgrades = normalizeUpgradeLevels(generatedPlayer?.upgrades)
    const baseMaxHealth = getMaxHealth(this.upgrades)
    const baseMaxStamina = getMaxStamina(this.upgrades)
    this.generatedHealthBonus = generatedMaximumBonus(
      generatedPlayer?.maxHealth,
      baseMaxHealth,
      configuredBoon?.startingHealthBonus ?? 0,
    )
    this.generatedStaminaBonus = generatedMaximumBonus(
      generatedPlayer?.maxStamina,
      baseMaxStamina,
      configuredBoon?.startingStaminaBonus ?? 0,
    )
    this.maxHealth = baseMaxHealth + this.generatedHealthBonus
    this.maxStamina = baseMaxStamina + this.generatedStaminaBonus
    this.health = Math.min(
      this.maxHealth,
      generatedPlayer?.health ?? this.maxHealth,
    )
    this.stamina = Math.min(
      this.maxStamina,
      generatedPlayer?.stamina ?? this.maxStamina,
    )
    this.gold = generatedPlayer?.gold ?? 55 + (boon?.startingGoldBonus ?? 0)
    this.kills = generatedPlayer?.kills ?? 0
    this.damage =
      generatedPlayer?.damage ??
      (faction === 'villain' ? 31 : faction === 'guard' ? 28 : 26) +
        (boon?.startingDamageBonus ?? 0)
    const restoredDirector = restoredRun?.directorState
    const restoredMastery = normalizeCombatMastery(restoredDirector?.combatMastery, faction)
    Object.assign(this.combatMastery, restoredMastery.state)
    Object.assign(this.melee, restoredMastery.melee)
    this.abilityCooldown = restoredMastery.abilityCooldown
    this.attackCooldown = restoredMastery.attackCooldown
    if (restoredMastery.rejected) this.callbacks.onNotice(COMBAT_MASTERY_SAVE_WARNING, 'warning')
    const restoredEvent = restoredRun?.eventState
    const initializeGeneratedStartingSquad = shouldInitializeStartingSquad(
      restoredDirector?.startingSquadVersion,
      restoredRun?.companions?.length ?? 0,
    )
    this.elapsed = this.readSerializableNumber(restoredDirector, 'elapsed', 0)
    this.generatedSupplyCount = Math.max(
      0,
      Math.floor(
        this.readSerializableNumber(
          restoredDirector,
          'supplyCount',
          boon?.startingSupplyCount ?? 0,
        ),
      ),
    )
    const restoredSquadResource = restoreSquadResourceState(
      restoredDirector?.squadResource,
      {
        recoverySiteIds: this.generatedBlueprint.sites
          .filter((site) => site.kind === 'recovery')
          .map((site) => String(site.id)),
        companions: restoredRun?.companions ?? [],
        faction,
        startingSquadVersion: restoredDirector?.startingSquadVersion,
        bounds: this.generatedBlueprint.bounds,
      },
    )
    this.squadResource = restoredSquadResource.state
    if (restoredSquadResource.rejected) {
      this.callbacks.onNotice(SQUAD_RESOURCE_SAVE_WARNING, 'warning')
    }
    this.generatedRunStatus = restoredRun?.status ?? 'active'
    this.campaignCompleted = this.objectives.every((objective) => objective.done)
    this.threatTier = restoreThreatTier(
      restoredDirector?.threatTier,
      this.elapsed,
      this.campaignProgressSteps(),
    )
    // The clock's tier is a function of `elapsed`, so a continue knows what was announced.
    this.announcedScalingTier = getEnemyScalingTier(this.elapsed)
    this.eventCooldown =
      Math.min(
        this.eventCooldownRange().max,
        this.readSerializableNumber(
          restoredEvent,
          'eventCooldown',
          Math.max(0, FIRST_EVENT_AT - this.elapsed),
        ),
      )
    this.eventSequence = Math.max(
      0,
      Math.floor(this.readSerializableNumber(restoredEvent, 'eventSequence', 0)),
    )
    const defaultNextWave =
      this.elapsed < THREAT_WAVE_FIRST_AT
        ? THREAT_WAVE_FIRST_AT
        : this.elapsed + Math.min(45, threatWaveInterval(this.threatTier))
    this.nextThreatWaveAt = Math.max(
      this.elapsed,
      Math.min(
        this.readSerializableNumber(
          restoredDirector,
          'nextThreatWaveAt',
          defaultNextWave,
        ),
        this.elapsed + threatWaveInterval(this.threatTier),
      ),
    )
    this.championDamageBonus = Math.min(
      CHAMPION_DAMAGE_CAP,
      Math.max(
        0,
        this.readSerializableNumber(
          restoredDirector,
          'championDamageBonus',
          0,
        ),
      ),
    )
    this.caravanCooldown = Math.max(
      0,
      this.readSerializableNumber(restoredDirector, 'caravanCooldown', 0),
    )
    this.caravanDirection =
      this.readSerializableNumber(restoredDirector, 'caravanDirection', 1) < 0
        ? -1
        : 1
    this.caravanDefenseCredit =
      restoredDirector?.caravanDefenseCredit === true
    this.caravanAidCooldown = Math.max(
      0,
      this.readSerializableNumber(restoredDirector, 'caravanAidCooldown', 0),
    )
    // W1-2 backlog — absent in older saves, which brought every escort back at once.
    this.caravanEscortsDown = THREE.MathUtils.clamp(
      Math.floor(this.readSerializableNumber(restoredDirector, 'caravanEscortsDown', 0)),
      0,
      CARAVAN_ESCORT_COUNT,
    )
    this.caravanEscortRespawnAt = this.elapsed + THREE.MathUtils.clamp(
      this.readSerializableNumber(restoredDirector, 'caravanEscortRespawnIn', 0),
      0,
      CARAVAN_ESCORT_RESPAWN_DELAY,
    )

    const instrumented = this.graphicsClock ? createInstrumentedGraphicsRenderer() : null
    this.renderer = instrumented?.renderer ??
      new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.rendererDevicePixelRatio = window.devicePixelRatio
    if (this.visualPolicy.mode === 'enhanced') {
      const viewport = resolveVisualViewport(this.visualPolicy.render,
        this.container.clientWidth, this.container.clientHeight, window.devicePixelRatio)
      this.renderer.setDrawingBufferSize(viewport.cssWidth, viewport.cssHeight, viewport.pixelRatio)
    } else this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    this.renderer.shadowMap.enabled = true
    // `PCFSoftShadowMap` is deprecated in three 0.185: `WebGLShadowMap.render`
    // overwrites it with `PCFShadowMap` on the first frame and warns. Naming the
    // type we actually get keeps the code honest, silences a warning that was
    // burying others, and makes `shadow.radius` the real softness control.
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    // ACES rolls saturated faction colour towards white and lifts blacks — exactly
    // wrong for ink. Neutral keeps hue and keeps outlines black.
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = this.visualPolicy.mode === 'enhanced' ? 1.12 : 1
    this.renderer.domElement.className = 'game-canvas'
    this.renderer.domElement.setAttribute('aria-label', 'Трёхмерный игровой мир')
    this.container.appendChild(this.renderer.domElement)
    this.postProcessor = new BloomPostProcessor(
      this.renderer,
      this.scene,
      this.camera,
      this.visualPolicy.post.enabled,
      { enhanced: this.visualPolicy.mode === 'enhanced', antialiasing: this.visualPolicy.post.antialiasing },
    )

    this.backgroundColor.copy(this.palette.worldSky)
    this.scene.background = this.backgroundColor
    this.fog = new THREE.Fog(this.palette.worldFog, 48, 132)
    this.scene.fog = this.fog
    this.player = this.createCharacter(faction, true)
    if (faction === 'elf' && this.visualPolicy.mode === 'legacy') {
      this.legacyBowPresentation = new LegacyBowPresentation(this.player, {
        bowGeometry: this.acquireArtGeometry('char-weapon:bow:grip', () => buildWeaponGrip('bow')),
        arrowGeometry: this.acquireArtGeometry('legacy-bow:nocked-arrow', buildIllustratedNockedArrow),
        stringGeometry: this.acquireArtGeometry('legacy-bow:string', () => new THREE.BoxGeometry(0.016, 1, 0.016)),
        bowMaterial: this.characterSharedMaterial('leather'),
        arrowMaterial: this.characterSharedMaterial('steel'),
        stringMaterial: this.characterSharedMaterial('dark'),
      })
    }
    this.weaponTrail = this.createWeaponTrail()
    const weaponParent = this.player.getObjectByName('weapon') ?? this.player
    weaponParent.add(this.weaponTrail)
    const generatedStart = this.generatedWorld.getStartPosition(faction)
    const spawn = restoredRun?.currentLocation.worldPosition ?? [
      generatedStart.x,
      generatedStart.y,
      generatedStart.z,
    ]
    this.player.position.set(spawn[0], spawn[1], spawn[2])
    const restoredHeading = restoredRun?.currentLocation.heading
    if (typeof restoredHeading === 'number' && Number.isFinite(restoredHeading)) {
      this.player.rotation.y = restoredHeading
    }
    this.clampWorldPosition(this.player.position, PLAYER_COLLIDER_RADIUS)
    const initialGround = this.groundHeightAt(
      this.player.position.x,
      this.player.position.z,
    )
    if (this.player.position.y < initialGround) {
      this.player.position.y = initialGround
    }
    this.scene.add(this.player)
    this.applySavedBodyAppearance()
    this.playerOutline = this.registerOutline(this.player, this.visualPolicy.mode === 'enhanced' ? 'structural' : 'player')
    if (this.visualPolicy.camera.foregroundFade) {
      const sources: THREE.Mesh[] = []
      this.player.traverse((object) => {
        if (!(object instanceof THREE.Mesh) || StylizedArtLibrary.isOutlineShell(object) ||
            !StylizedArtLibrary.isOpaque(object.material)) return
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        if (materials.every(hasStylizedShader)) sources.push(object)
      })
      for (const source of sources) this.playerRenderBindings.push(
        this.artLibrary.getRenderSourceBinding(source) ?? this.artLibrary.bindRenderSource(source, { visibility: true }),
      )
    }
    this.lastZone = this.zoneAtPosition(this.player.position.x, this.player.position.z)
    this.audio.setMusicContext({
      faction: this.faction,
      zone: this.lastZone,
      intensity: this.musicIntensity,
      threatTier: this.threatTier,
      outcome: this.musicOutcome,
    })
    if (!restoredRun) {
      this.achievements.beginRun(faction, this.lastZone, launch.runId)
    }
    this.weatherZone = this.lastZone
    this.setWeatherTarget(WEATHER_BY_ZONE[this.weatherZone], true)

    this.setupLights()
    this.createAtmosphere()
    const worldRootIndex = this.scene.children.length
    if (!restoredRun && boon?.revealAdjacentRegions) {
      const startRegionId = this.generatedWorld.getRegionIdAt(
        this.player.position.x,
        this.player.position.z,
      )
      const startRegion = blueprint.regions.find(
        (region) => region.id === startRegionId,
      )
      if (startRegion) {
        for (const region of blueprint.regions) {
          if (
            Math.abs(region.coordinate.x - startRegion.coordinate.x) <= 1 &&
            Math.abs(region.coordinate.y - startRegion.coordinate.y) <= 1
          ) {
            this.generatedWorld.regions.markDiscovered(region.id)
          }
        }
      }
    }
    this.generatedWorld.update({
      focus: {
        x: this.player.position.x,
        z: this.player.position.z,
      },
      deltaSeconds: 0,
    })
    this.setupWeather()
    this.applyGroundWeather()
    this.updateDayNight()
    this.updateWeather(0)
    this.updateAtmosphere(0)
    this.resolveCharacterOverlaps(this.player.position, PLAYER_COLLIDER_RADIUS)
    if (this.generatedWorld.legacySight) this.generatedWorld.collectLegacySightSources(this.cameraObstacles)
    else this.collectCameraObstacles(this.scene.children.slice(worldRootIndex))
    this.initializeLootPool()
    this.restoreGeneratedLoot(restoredDirector)
    this.caravan = this.createCaravan()
    this.placeGeneratedCaravan()
    this.caravan.position.x = this.readSerializableNumber(
      restoredDirector,
      'caravanX',
      this.caravan.position.x,
    )
    this.caravan.position.z = this.readSerializableNumber(
      restoredDirector,
      'caravanZ',
      this.caravan.position.z,
    )
    this.projectGeneratedCaravanOntoPatrol()
    this.clampWorldPosition(this.caravan.position, 3)
    this.caravan.position.y = this.groundHeightAt(
      this.caravan.position.x,
      this.caravan.position.z,
    )
    this.scene.add(this.caravan)
    this.registerNamedInteractableOutline(this.caravan, 'cargo')
    this.initializeCaravanBeatCarts()
    this.cameraYaw =
      restoredHeading ??
      getFactionStartHeading(this.generatedBlueprint, faction, this.player.position)
    const playerPresenter = characterPresenter(this.player)
    if (playerPresenter) {
      if (restoredHeading === undefined) {
        const forward = this.getAimDirection()
        this.player.rotation.y = Math.atan2(forward.x, forward.z)
      }
      playerPresenter.faceTravel(0, true, false)
    }
    const restoredSquad = restoreSquadCommandState(
      restoredDirector?.squadCommand,
      createSquadCommandState({
        x: this.player.position.x,
        z: this.player.position.z,
        heading: Math.atan2(Math.sin(this.cameraYaw), Math.cos(this.cameraYaw)),
      }, restoredRun ? restoredDirector?.squadFollowing === true : true),
      this.generatedWorld.bounds,
    )
    this.squadCommand = restoredSquad.state
    if (restoredSquad.rejected) {
      this.callbacks.onNotice(SQUAD_COMMAND_COPY.invalidSave, 'warning')
    }
    this.restoreGeneratedCompanions(restoredRun?.companions ?? [])
    if (initializeGeneratedStartingSquad) this.spawnGeneratedStartingSquad()
    this.syncGeneratedRegions()
    this.updateCaravanBeats(0)
    this.updateCamera(0, true)
    this.reconcileSquadFocus()

    this.boundKeyDown = this.onKeyDown.bind(this)
    this.boundKeyUp = this.onKeyUp.bind(this)
    this.boundMouseMove = this.onMouseMove.bind(this)
    this.boundMouseDown = this.onMouseDown.bind(this)
    this.boundMouseUp = this.onMouseUp.bind(this)
    this.boundPointerDown = this.onWorldPointerDown.bind(this)
    this.boundPointerMove = this.onWorldPointerMove.bind(this)
    this.boundPointerUp = this.onWorldPointerUp.bind(this)
    this.boundPointerCancel = this.onWorldPointerCancel.bind(this)
    this.boundLostPointerCapture = this.onWorldPointerCancel.bind(this)
    this.boundContextMenu = this.onContextMenu.bind(this)
    this.boundWindowBlur = this.onWindowBlur.bind(this)
    this.boundPointerLock = this.onPointerLockChange.bind(this)
    this.boundPointerLockError = () => this.onPointerLockFailure(new Error('PointerLockError'))
    this.boundFocusIn = (event) => {
      if (!isEditableGameplayTarget(event.target)) return
      this.releaseGameplayInput()
      this.emitView(true)
    }
    this.boundVisibilityChange = this.onVisibilityChange.bind(this)
    this.renderer.domElement.tabIndex = 0
    this.pointerFallback = window.matchMedia('(pointer: coarse)').matches
    window.addEventListener('keydown', this.boundKeyDown)
    window.addEventListener('keyup', this.boundKeyUp)
    document.addEventListener('mousemove', this.boundMouseMove)
    document.addEventListener('mousedown', this.boundMouseDown)
    document.addEventListener('mouseup', this.boundMouseUp)
    this.renderer.domElement.addEventListener('pointerdown', this.boundPointerDown)
    document.addEventListener('pointermove', this.boundPointerMove)
    document.addEventListener('pointerup', this.boundPointerUp)
    document.addEventListener('pointercancel', this.boundPointerCancel)
    this.renderer.domElement.addEventListener('lostpointercapture', this.boundLostPointerCapture)
    document.addEventListener('contextmenu', this.boundContextMenu)
    document.addEventListener('pointerlockchange', this.boundPointerLock)
    document.addEventListener('pointerlockerror', this.boundPointerLockError)
    document.addEventListener('focusin', this.boundFocusIn)
    document.addEventListener('visibilitychange', this.boundVisibilityChange)
    window.addEventListener('blur', this.boundWindowBlur)
    window.addEventListener('pagehide', this.pageHideAudioOwner)
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(this.container)
    this.resize()
    this.emitView(true)
    if (instrumented && this.graphicsClock) {
      const initializationMs = performance.now() - diagnosticStarted
      this.graphicsDiagnostics = new GraphicsDiagnostics(
        this.renderer, this.scene, instrumented.resources, instrumented.defaultSamples, this.graphicsClock, {
          runtime: () => this.graphicsRuntimeFrame(),
          snapshot: () => ({ ...this.graphicsRuntimeSnapshot(), initializationMs }),
          subsystemRoots: () => this.graphicsSubsystemRoots(),
          subsystemInventory: () => this.graphicsSubsystemInventory(),
          world: () => ({
            blueprint: this.generatedBlueprint,
            regions: this.generatedBlueprint.regions.map((region) => ({
              id: region.id, biome: region.biome, center: this.generatedWorld.getRegionCenter(region.id),
              bounds: this.generatedWorld.getRegionBounds(region.id),
            })),
            bridges: this.generatedBlueprint.bridges.map((bridge) => ({
              ...bridge, position: this.generatedWorld.getBridgePosition(bridge),
            })),
            sites: this.generatedBlueprint.sites.map((site) => ({
              ...site, position: this.generatedWorld.getSitePosition(site),
            })),
          }),
          stage: (request) => this.stageGraphicsFixture(request),
          present: () => {
            this.updateDayNight()
            this.updateWeather(0)
            this.updateAtmosphere(0)
            this.scene.updateMatrixWorld(true)
            this.graphicsCharacterPortrait?.restoreCameraProjection()
            this.updateCamera(0, true)
            this.graphicsCharacterPortrait?.present(this.camera)
            this.emitView(true)
          },
          frame: (delta) => this.renderLogicalFrame(delta, 'manual'),
          save: () => this.saveGeneratedRun(),
          input: (keys) => {
            this.keys.clear()
            for (const code of keys) this.setInput(code, true)
            this.setShield(keys.includes('KeyR'))
          },
          probe: (points) => points.map((point) => ({
            ...point, y: this.groundHeightAt(point.x, point.z),
            walkable: this.isWalkablePosition(point.x, point.z, 1.1),
            region: this.generatedWorld.getRegionIdAt(point.x, point.z) ?? null,
            biome: this.generatedWorld.getBiomeAt(point.x, point.z) ?? null,
          })),
        },
      )
    }
  }

  start(): void {
    // Open the audio device on the launch gesture, outside the first movement frame.
    // Playback still waits for gameplay input; other launches retain lazy creation.
    if (navigator.userActivation?.isActive) this.audio.prime()
    this.clock.start()
    this.frameHandle = requestAnimationFrame(this.loop)
  }

  destroy(): void {
    this.inputDisposed = true
    this.releaseGameplayInput()
    const errors: unknown[] = []
    const attempt = (action: () => void): void => {
      try {
        action()
      } catch (error) {
        errors.push(error)
      }
    }
    cancelAnimationFrame(this.frameHandle)
    attempt(() => this.cancelActiveEvents())
    attempt(() => this.clearAmbientLife())
    attempt(() => this.clearLootRuntime())
    attempt(() => this.secondaryEffects?.dispose())
    attempt(() => this.transientBudget.clear())
    attempt(() => this.resizeObserver.disconnect())
    window.removeEventListener('keydown', this.boundKeyDown)
    window.removeEventListener('keyup', this.boundKeyUp)
    document.removeEventListener('mousemove', this.boundMouseMove)
    document.removeEventListener('mousedown', this.boundMouseDown)
    document.removeEventListener('mouseup', this.boundMouseUp)
    this.renderer.domElement.removeEventListener('pointerdown', this.boundPointerDown)
    document.removeEventListener('pointermove', this.boundPointerMove)
    document.removeEventListener('pointerup', this.boundPointerUp)
    document.removeEventListener('pointercancel', this.boundPointerCancel)
    this.renderer.domElement.removeEventListener('lostpointercapture', this.boundLostPointerCapture)
    document.removeEventListener('contextmenu', this.boundContextMenu)
    document.removeEventListener('pointerlockchange', this.boundPointerLock)
    document.removeEventListener('pointerlockerror', this.boundPointerLockError)
    document.removeEventListener('focusin', this.boundFocusIn)
    document.removeEventListener('visibilitychange', this.boundVisibilityChange)
    window.removeEventListener('blur', this.boundWindowBlur)
    window.removeEventListener('pagehide', this.pageHideAudioOwner)
    if (document.pointerLockElement === this.renderer.domElement) {
      attempt(() => document.exitPointerLock())
    }
    attempt(() => this.clearGraphicsCombatCover())
    attempt(() => this.generatedWorld.dispose())
    attempt(() => this.graphicsFoundation?.dispose())
    attempt(() => this.graphicsCharacterPortrait?.dispose())
    this.graphicsCharacterPortrait = null
    // Before the sweep, not during it. A shell borrows its source's geometry,
    // material and instance matrix, so the traversal below would either skip it or
    // free buffers the source still owns; `releaseOutline` is the only path that
    // returns a shell's own renderer state and nothing else. docs/08 section 8
    // makes this mandatory for callers, so the engine had better do it too.
    // The traversal is guarded independently as well: today every outline here is
    // tracked in one of these lists, but the moment an instanced batch is outlined
    // through some path that forgets to register, an unguarded `dispose()` on the
    // shell would free the source's shared `instanceMatrix`. Belt and braces,
    // because that failure renders garbage rather than throwing.
    this.outlineBindings.forEach((binding) =>
      attempt(() => this.artLibrary.releaseOutline(binding)),
    )
    this.interactableOutlineBindings.forEach((entry) =>
      attempt(() => this.artLibrary.releaseOutline(entry.binding)),
    )
    for (const binding of this.playerRenderBindings.splice(0)) {
      attempt(() => this.artLibrary.releaseRenderSource(binding))
    }
    for (const presenter of this.characterPresenters) attempt(() => presenter.dispose())
    this.characterPresenters.clear()
    attempt(() => this.legacyBowPresentation?.dispose())
    this.legacyBowPresentation = null
    for (const presenter of this.creaturePresenters) attempt(() => presenter.dispose())
    this.creaturePresenters.clear()
    for (const presenter of this.wagonPresenters) presenter.dispose()
    this.wagonPresenters.clear()
    const geometries = new Set<THREE.BufferGeometry>()
    const materials = new Set<THREE.Material>()
    this.scene.traverse((object) => {
      if (
        !(object instanceof THREE.Mesh) &&
        !(object instanceof THREE.Sprite) &&
        !(object instanceof THREE.Points) &&
        !(object instanceof THREE.Line)
      ) {
        return
      }
      if (object instanceof THREE.InstancedMesh && !StylizedArtLibrary.isOutlineShell(object)) {
        object.dispose()
      }
      if (
        object instanceof THREE.Mesh ||
        object instanceof THREE.Points ||
        object instanceof THREE.Line
      ) {
        geometries.add(object.geometry)
      }
      const material = object.material
      if (Array.isArray(material)) material.forEach((entry) => materials.add(entry))
      else materials.add(material)
    })
    this.telegraphGeometries.forEach((geometry) => geometries.add(geometry))
    geometries.forEach((geometry) => {
      if (!StylizedArtLibrary.isLibraryOwned(geometry)) {
        attempt(() => geometry.dispose())
      }
    })
    materials.forEach((material) => {
      if (!StylizedArtLibrary.isLibraryOwned(material)) {
        attempt(() => material.dispose())
      }
    })
    attempt(() => this.postProcessor.dispose())
    attempt(() => this.sun.shadow.dispose())
    attempt(() => this.artGeometry.dispose())
    attempt(() => this.artLibrary.dispose())
    attempt(() => this.renderer.dispose())
    attempt(() => this.renderer.domElement.remove())
    this.actors.forEach((actor) =>
      attempt(() => actor.healthBarTexture.dispose()),
    )
    this.damageNumberFx.forEach((entry) =>
      attempt(() => entry.texture.dispose()),
    )
    this.generatedTextures.forEach((texture) =>
      attempt(() => texture.dispose()),
    )
    this.generatedTextures.clear()
    this.zoneArtMaterials.clear()
    this.zoneDecorationSets.length = 0
    this.outlineBindings.length = 0
    this.interactableOutlineBindings.length = 0
    this.projectiles.length = 0
    this.projectileSourcesToClear.clear()
    this.eventPropTargets.clear()
    this.generatedNavigationCache.clear()
    this.squadNavigation.clear()
    this.squadBlockedSeconds.clear()
    this.squadIntents.clear()
    this.generatedNavigationRegionSignature = ''
    this.generatedCaravanPatrolReady = false
    this.telegraphPool.length = 0
    this.telegraphGeometries.clear()
    attempt(() => this.audio.destroy())
    attempt(() => this.graphicsDiagnostics?.dispose())
    if (errors.length > 0) {
      throw new AggregateError(errors, 'Game engine cleanup was incomplete')
    }
  }

  setPaused(paused: boolean): void {
    if (paused) {
      this.releaseGameplayInput()
      this.clearTransientCombatFeedback()
    }
    this.paused = paused
    this.keys.clear()
    if (paused && document.pointerLockElement === this.renderer.domElement) document.exitPointerLock()
    this.audio.setPaused(paused)
    this.emitView(true)
  }

  requestPointerLock(): void {
    if (this.paused || this.ended || this.inputDisposed || this.pointerLockPending) return
    this.resumeAudio()
    this.pointerLockPending = true
    try {
      if (typeof this.renderer.domElement.requestPointerLock !== 'function') {
        this.onPointerLockFailure(new Error('NotSupportedError'))
        return
      }
      const request = this.renderer.domElement.requestPointerLock()
      if (request) void request.catch((error: unknown) => this.onPointerLockFailure(error))
    } catch (error) {
      this.onPointerLockFailure(error)
    }
  }

  setInput(code: string, active: boolean): void {
    if (active && !this.paused && !this.ended && !isEditableGameplayTarget(document.activeElement)) {
      this.resumeAudio()
      this.keys.add(code)
    } else {
      this.keys.delete(code)
      if (code === 'Space') this.jumpAccentArmed = true
    }
    if (code === 'KeyR' && this.faction === 'elf') this.setBowAiming(active, 'button')
  }

  setMusicMuted(muted: boolean): void {
    if (!muted) this.resumeAudio()
    this.audio.setMusicMuted(muted)
  }

  setSfxVolume(volume: number): void {
    this.audio.setSfxVolume(volume)
  }

  getVisualPolicy(): VisualQualityPolicy {
    return this.visualPolicy
  }

  private updateVisualPolicy(settings: Partial<VisualSettings>): void {
    this.visualPolicy = resolveVisualPolicy(
      { ...this.visualPolicy.preferences, ...settings },
      { reducedMotion: this.reducedMotion, enhancedAvailable: this.visualPolicy.previewAvailable },
    )
  }

  setDynamicDayNight(enabled: boolean): void {
    if (this.dynamicDayNight === enabled) return
    this.dynamicDayNight = enabled
    this.updateVisualPolicy({ dynamicDayNight: enabled })
    this.updateDayNight()
    this.updateWeather(0)
    this.updateAtmosphere(0)
  }

  setWeatherEnabled(enabled: boolean): void {
    if (this.weatherEnabled === enabled) return
    this.weatherEnabled = enabled
    this.updateVisualPolicy({ weatherEnabled: enabled })
    this.renderer.domElement.dataset.weather = enabled ? this.weatherTarget : 'disabled'
    if (!enabled) {
      this.lightningFlash = 0
      this.thunderDelay = -1
    }
    this.updateDayNight()
    this.updateWeather(0)
    this.updateAtmosphere(0)
  }

  setBloomEnabled(enabled: boolean): void {
    this.updateVisualPolicy({ bloomEnabled: enabled })
    this.postProcessor.setEnabled(this.visualPolicy.post.enabled, this.visualPolicy.post.antialiasing)
  }

  setInkOutlinesEnabled(enabled: boolean): void {
    if (this.inkOutlinesEnabled === enabled) return
    this.inkOutlinesEnabled = enabled
    this.updateVisualPolicy({ inkOutlinesEnabled: enabled })
    this.updatePlayerOutlineVisibility()
    for (const actor of this.actors) this.updateActorOutlineVisibility(actor)
    this.updateInteractableOutlines()
    this.generatedWorld.setOutlineDressing(enabled)
  }

  setFoliageQuality(quality: FoliageQuality): void {
    if (this.groundFoliageQuality === quality) return
    this.groundFoliageQuality = quality
    this.updateVisualPolicy({ foliageQuality: quality })
    this.generatedWorld.setDecorationDensity(this.visualPolicy.density.foliage)
  }

  setScreenShakeEnabled(enabled: boolean): void {
    this.screenShakeEnabled = enabled
    this.updateVisualPolicy({ screenShakeEnabled: enabled })
    if (!enabled) {
      this.resetCameraMotion()
      this.hitStopRemaining = Math.min(this.hitStopRemaining, HIT_STOP_REDUCED_MAX)
    }
  }

  stopAudio(): void {
    this.audio.destroy()
  }

  getAchievements(): AchievementView[] {
    return this.achievements.getCatalogue()
  }

  getAchievementSummary(): AchievementSummary {
    return this.achievements.getSummary()
  }

  getCurrentRunAchievements(): AchievementView[] {
    return this.achievements.getCurrentRunUnlocks()
  }

  getGeneratedBlueprint(): WorldBlueprint {
    return this.generatedBlueprint
  }

  getGeneratedWorldBlueprint(): WorldBlueprint {
    return this.getGeneratedBlueprint()
  }

  getGeneratedWorldDebug(): GeneratedWorldRuntimeDebugSnapshot {
    return this.generatedWorld.getDebugSnapshot()
  }

  getGeneratedWorldDebugSnapshot(): GeneratedWorldRuntimeDebugSnapshot {
    return this.getGeneratedWorldDebug()
  }

  getGeneratedRegionId(): string | null {
    return this.generatedRegionIdAt(
      this.player.position.x,
      this.player.position.z,
    )
  }

  setBowAiming(active: boolean, source: BowAimSource = 'button'): void {
    if (this.faction !== 'elf') return
    if (active) {
      if (this.paused || this.ended || this.health <= 0 || this.combatMastery.evadeRemaining > 0 ||
          isPlayerMeleeCommitted(this.melee) || isEditableGameplayTarget(document.activeElement)) return
      if (this.body.leftArm === 'missing' && this.body.rightArm === 'missing') {
        this.callbacks.onNotice(ABILITY_BLOCKED_NO_ARMS_NOTICE, 'warning')
        return
      }
      this.bowAim.sources.add(source)
    } else this.bowAim.sources.delete(source)
    const aiming = this.bowAim.sources.size > 0
    if (aiming === this.bowAiming) return
    this.bowAiming = aiming
    if (aiming) {
      this.resumeAudio()
      this.bowOverviewPitch = this.cameraPitch
      this.cameraPitch = 0
      this.resolveBowAim()
    } else {
      this.cameraPitch = this.bowOverviewPitch
      ;(characterPresenter(this.player) ?? this.legacyBowPresentation)?.setBowAiming(false)
    }
    this.cameraVisibility.reset()
    this.emitView(true)
  }

  private cancelBowAim(): void {
    if (!this.bowAiming) return
    this.bowAim.sources.clear()
    this.setBowAiming(false)
  }

  private resolveBowAim(): void {
    this.bowAim.resolve(this.player.position, this.cameraYaw, this.cameraPitch,
      this.body.leftArm === 'missing', BOW_RANGE, this.bowFirstHit)
    this.player.rotation.y = this.bowAim.heading
  }

  private presentBowAim(): void {
    if (!this.bowAiming) return
    const presenter = characterPresenter(this.player)
    const bow = presenter ?? this.legacyBowPresentation
    // Entering aim is not a free cancellation of an already paid melee animation.
    const visible = this.melee.phase === 'idle' &&
      (this.activePlayerAttackKind === 'arrow' || this.attackAnimation <= 0)
    if (!bow) return
    if (bow.bowAimingActive !== visible) bow.setBowAiming(visible)
    if (visible) {
      const torso = presenter?.anatomy.torsoPivot ?? (this.player.userData.rig as CharacterRig).torsoPivot
      if (!torso) throw new Error('Bow presentation requires the player torso')
      applyChestPose(torso, 0, 0, 0)
      bow.poseBowAim(this.bowAim.origin, this.bowAim.direction)
    }
  }

  useAbility(): void {
    if (this.faction === 'guard') {
      this.setShield(true)
      return
    }
    if (this.paused || this.ended || this.abilityCooldown > 0 ||
        this.combatMastery.evadeRemaining > 0 || isEditableGameplayTarget(document.activeElement)) return

    const ability = ABILITY_INFO[this.faction]
    if (
      ability.id === 'bow' &&
      this.body.leftArm === 'missing' &&
      this.body.rightArm === 'missing'
    ) {
      this.callbacks.onNotice(ABILITY_BLOCKED_NO_ARMS_NOTICE, 'warning')
      return
    }
    if (this.stamina < ability.staminaCost) {
      this.callbacks.onNotice(ABILITY_BLOCKED_NO_STAMINA_NOTICE, 'warning')
      return
    }
    // Roadmap 1.1 — the ability is one of the three cancels. It is refused outright while
    // the finisher is committed, which is what "only the third beat commits" means for
    // the two factions whose ability is their only other verb.
    if (isPlayerMeleeCommitted(this.melee)) return
    this.cancelMelee()

    this.resumeAudio()
    this.stamina -= ability.staminaCost
    this.abilityCooldown = ability.cooldownMax
    delayStaminaRegeneration(this.combatMastery)
    this.menacePlayer()
    if (ability.id === 'bow') this.fireArrow()
    else this.cleave()
    this.achievements.recordAbilityUse(ability.id)
    this.emitView(true)
  }

  /**
   * §5D — the player has just drawn steel, and stays frightening for a few seconds.
   *
   * This is the only channel through which the *player* alarms a village, and it is
   * deliberately an action rather than proximity: villagers who scattered from anybody
   * walking past would make a village unapproachable, and walking in and *then* swinging
   * is the whole joke.
   */
  private menacePlayer(): void {
    this.civilianMenaceUntil = this.elapsed + CIVILIAN_MENACE_SECONDS
  }

  setShield(active: boolean): void {
    if (this.faction !== 'guard') return
    if (!active) {
      if (!this.shieldActive) return
      this.dropShield()
      this.emitView(true)
      return
    }
    if (
      this.paused ||
      this.ended ||
      this.shieldActive ||
      this.abilityCooldown > 0 ||
      this.stamina <= 0 ||
      this.combatMastery.evadeRemaining > 0 ||
      isEditableGameplayTarget(document.activeElement) ||
      // The guard's fourth cancel. Same rule as the other three: everything but the
      // committed finisher.
      isPlayerMeleeCommitted(this.melee)
    ) {
      return
    }
    this.cancelMelee()
    this.resumeAudio()
    this.shieldActive = true
    raisePerfectGuard(this.combatMastery)
    this.achievements.recordAbilityUse('shield')
    this.updateShieldPose()
    this.emitView(true)
  }

  attack(): void {
    if (this.paused || this.ended || this.combatMastery.evadeRemaining > 0 ||
        isEditableGameplayTarget(document.activeElement)) return
    if (this.bowAiming) {
      this.useAbility()
      return
    }
    this.resumeAudio()
    this.menacePlayer()
    if (!this.honestMelee) {
      this.legacyAttack()
      return
    }
    // Roadmap 1.1 — the press is *buffered*, not resolved. Everything that decides what
    // the swing hits happens at the contact frame in `updatePlayerMelee`, which is what
    // makes a whiff possible: the old code resolved a target at the instant of the press,
    // so nothing could step out of the way in between.
    bufferPlayerMelee(this.melee)
    this.emitView(true)
  }

  evade(): void {
    const aim = this.getAimDirection()
    const move = cameraRelativeMovement(this.keys, this.cameraYaw)
    const result = beginEvade(this.combatMastery, {
      stamina: this.stamina,
      body: this.body,
      melee: this.melee,
      paused: this.paused,
      ended: this.ended || this.health <= 0,
      inputBlocked: isEditableGameplayTarget(document.activeElement),
      moveX: move.x,
      moveZ: move.z,
      aimX: aim.x,
      aimZ: aim.z,
    })
    if (!result.accepted) {
      if (!this.paused && !this.ended && result.reason !== 'input') {
        this.callbacks.onNotice(describeEvadeRefused(result.reason), 'warning')
      }
      return
    }
    this.stamina -= result.staminaSpent
    this.cancelBowAim()
    this.dropShield()
    this.attackAnimation = 0
    this.activePlayerAttackKind = 'melee'
    this.resumeAudio()
    this.playSound('whiff', { intensity: 0.45 })
    this.emitView(true)
  }

  /**
   * The pre-1.1 swing, kept as the flag's off arm.
   *
   * A 0.52 s cooldown, a 3.6 m nearest-hostile scan and a facing snap. Once anything
   * hostile was inside that radius the swing could not miss and could not be aimed, which
   * is the asymmetry roadmap 1.1 exists to close.
   */
  private legacyAttack(): void {
    if (this.attackCooldown > 0 || isPlayerMeleeCommitted(this.melee)) return
    this.attackCooldown = 0.52
    delayStaminaRegeneration(this.combatMastery)
    this.attackAnimation = 1
    this.activePlayerAttackKind = 'melee'

    // §5D — hostiles first, always. A villager is only a legal target when there is
    // nothing to fight, so walking into a village mid-raid cannot make the swing meant
    // for the wolf land on the man running away from it. Being *able* to whack a peasant
    // is the joke; having the auto-target do it for you is a bug.
    let target: Actor | null = null
    let bestDistance = 3.6
    let bystander: Actor | null = null
    let bestBystanderDistance = 3.6
    for (const actor of this.actors) {
      if (!actor.alive) continue
      const distance = actor.mesh.position.distanceTo(this.player.position)
      if (actor.hostileToPlayer) {
        if (distance >= bestDistance) continue
        target = actor
        bestDistance = distance
      } else if (actor.allegiance === 'civilian') {
        if (distance >= bestBystanderDistance) continue
        bystander = actor
        bestBystanderDistance = distance
      }
    }
    target = target ?? bystander

    if (!target) {
      this.playSound('swing')
      return
    }

    const targetDirection = target.mesh.position.clone().sub(this.player.position)
    this.player.rotation.y = Math.atan2(targetDirection.x, targetDirection.z)
    const dealt = Math.max(
      8,
      this.damage - this.armPenalty() + Math.floor(this.combatRng() * 7),
    )
    this.damageActor(target, dealt, this.player.position, this.faction, true, {
      attackKind: 'melee',
      detachChance: 0.45,
    })
  }

  /** Missing arms cost damage. One place, because three swings read it. */
  private armPenalty(): number {
    return (
      (this.body.leftArm === 'missing' ? 5 : 0) +
      (this.body.rightArm === 'missing' ? 9 : 0)
    )
  }

  /**
   * One frame of the player's melee sequence: advance it, spend the finisher's stamina,
   * and resolve the contact frame of any beat that reached it.
   *
   * The whole point is that the beat resolves *here*, a wind-up after the press, against
   * whoever is inside the arc at that moment — the same shape `updateActorAction` uses for
   * every NPC, so both halves of the fight now revalidate at resolution time.
   */
  private updatePlayerMelee(delta: number): void {
    if (this.combatMastery.evadeRemaining > 0) return
    if (!this.honestMelee) {
      // Finish an already-paid saved commitment; only new attacks use the comparison arm.
      this.melee.bufferRemaining = 0
      if (this.melee.phase === 'idle' && this.melee.lockout <= 0) return
    }
    const step = advancePlayerMelee(this.melee, { delta, stamina: this.stamina })
    if (step.startedBeat > 0) {
      const spec = playerBeatSpec(step.startedBeat)
      this.stamina = Math.max(0, this.stamina - step.staminaSpent)
      delayStaminaRegeneration(this.combatMastery)
      this.attackAnimation = 1
      this.activePlayerAttackKind = spec.attackKind
      const aim = this.getAimDirection()
      this.player.rotation.y = Math.atan2(aim.x, aim.z)
      if (step.finisherStalled) {
        this.callbacks.onNotice(FINISHER_BLOCKED_NO_STAMINA_NOTICE, 'warning')
      }
    }
    if (step.contactBeat > 0) this.resolveMeleeContact(playerBeatSpec(step.contactBeat))
  }

  /**
   * The contact frame: the camera-facing arc, the soft assist, and the whiff.
   *
   * The arc is the same test `cleave()` uses — inside the reach, and no further off the
   * aim vector than the beat allows — and the assist only ever chooses between candidates
   * that already passed it. That ordering is the mechanic: an assist that could reach past
   * the arc would be the old unmissable swing wearing a cone.
   */
  private resolveMeleeContact(spec: PlayerBeatSpec): void {
    const aim = this.getAimDirection()
    const candidates: MeleeArcCandidate[] = []
    for (const actor of this.actors) {
      if (!actor.alive) continue
      const hostile = actor.hostileToPlayer
      if (!hostile && actor.allegiance !== 'civilian') continue
      const offset = actor.mesh.position.clone().sub(this.player.position)
      offset.y = 0
      const distance = offset.length()
      if (distance > spec.reach) continue
      candidates.push({
        id: actor.id,
        distance,
        aimDot: distance > 0.001 ? offset.normalize().dot(aim) : 1,
        hostile,
      })
    }

    const chosen = selectMeleeTarget(candidates, spec)
    if (!chosen) {
      // An honest miss. `whiff` is the cue the NPCs already use for one, so the player's
      // swing sounds like the thing it now is.
      this.playSound('swing')
      this.playSound('whiff', { position: this.player.position, intensity: 0.5 })
      return
    }
    const target = this.actors.find((actor) => actor.id === chosen.id)
    if (!target?.alive) return
    if (this.combatLineOfSight) {
      const line = this.combatLineOfSight.melee(
        this.player.position,
        target.mesh.position,
        this.actorColliderRadiusForRole(target.role),
        'playerMelee',
      )
      const rejected = line.status === 'blocked'
      this.recordOrdinaryMeleeLos('player', rejected)
      if (rejected) {
        this.playSound('swing')
        this.playSound('whiff', {
          position: this.player.position,
          intensity: 0.5,
        })
        return
      }
    }

    // The soft half of the assist: face what the swing found. It is inside the arc by
    // construction, so this can only ever turn the player *within* the arc they aimed.
    const toTarget = target.mesh.position.clone().sub(this.player.position)
    toTarget.y = 0
    if (toTarget.lengthSq() > 0.0001) {
      this.player.rotation.y = Math.atan2(toTarget.x, toTarget.z)
    }

    // One draw per landed beat, which is exactly what the pre-1.1 swing spent: a whiff
    // drew nothing then and draws nothing now, so the combat stream still advances once
    // per hit rather than once per press.
    const dealt =
      Math.max(8, this.damage - this.armPenalty() + Math.floor(this.combatRng() * 7)) *
      spec.damageMultiplier
    this.damageActor(target, dealt, this.player.position, this.faction, true, {
      attackKind: spec.attackKind,
      detachChance: spec.commits ? 0.7 : 0.45,
      knockback: spec.knockback,
    })
  }

  /**
   * Sprint, jump, the faction ability or the shield, used as the defensive verb.
   *
   * This is the whole of 1.1's answer to a telegraph for elf and villain, and the reason
   * there is no sixth control: the inputs already exist, and enemy contact already
   * revalidates range at resolution time, so getting out of the way has always worked —
   * what was missing was a way to *abandon a swing* in order to do it.
   */
  private cancelMelee(): void {
    if (!this.honestMelee) return
    if (cancelPlayerMelee(this.melee)) this.emitView(true)
  }

  interact(): void {
    if (this.paused || this.ended) return
    this.resumeAudio()
    if (this.focusCaravanBeatChoice()) {
      this.emitView(true)
      return
    }
    const touched = this.activeEvents.find((event) => event.onInteract?.() === true)
    if (touched) {
      // W1-1 — a robbed cart or a cut rope is a commitment an arriving contract waits for.
      touched.playerInteracted = true
      this.markEventContribution(touched)
      this.emitView(true)
      return
    }
    if (this.handleVillainMusterInteraction()) {
      this.emitView(true)
      return
    }
    if (this.handleGeneratedInteraction()) {
      this.emitView(true)
      return
    }
    const playerPosition = this.player.position
    if (playerPosition.distanceTo(this.caravan.position) < 7) {
      if (this.faction === 'guard') {
        if (this.caravanAidCooldown > 0) {
          this.callbacks.onNotice(CARAVAN_DEFENSE_COOLDOWN_NOTICE, 'info')
        } else if (!this.caravanDefenseCredit) {
          this.callbacks.onNotice(CARAVAN_DEFENSE_NOT_EARNED_NOTICE, 'info')
        } else if (this.health >= this.maxHealth) {
          this.callbacks.onNotice(CARAVAN_DEFENDED_BY_PLAYER_NOTICE, 'info')
        } else {
          const healed = Math.min(8, this.maxHealth - this.health)
          this.health += healed
          this.caravanDefenseCredit = false
          this.caravanAidCooldown = CARAVAN_DEFENSE_AID_COOLDOWN
          this.callbacks.onNotice(describeCaravanDefenseAid(healed), 'success')
          this.playSound('objective')
        }
        this.emitView(true)
        return
      }
      if (this.isOrdinaryCaravanGuarded()) {
        this.callbacks.onNotice(CARAVAN_STILL_GUARDED_NOTICE, 'warning')
        this.emitView(true)
        return
      }
      if (this.caravanCooldown > 0) {
        this.callbacks.onNotice(describeCaravanAlreadyRobbed(this.caravanRobbedBy ?? null), 'warning')
        this.emitView(true)
        return
      }
      this.gold += 95
      this.achievements.recordGoldEarned(95)
      this.achievements.recordCaravanRobbed(false)
      this.caravanCooldown = 40
      this.caravanRobbedFlash = 1
      this.caravanRobbedBy = 'player'
      // W1-2 — the player got there first: whoever was loading is now loading an empty cart.
      if (this.ordinaryCaravanLootSite) cancelCaravanLoot(this.ordinaryCaravanLootSite.claim)
      this.callbacks.onNotice(describeCaravanRobbed(95), 'success')
      this.playSound('coin')
      this.spawnAmbush()
      this.emitView(true)
    }
  }

  commandSquad(order?: SquadCommandMode, focusTargetId?: string): boolean {
    if (this.ended || (this.paused && order === undefined)) return false
    const members = this.actors.filter((actor) => isSquadMember(actor, this.faction))
    if (members.length === 0) {
      this.callbacks.onNotice(SQUAD_COMMAND_COPY.empty, 'info')
      return false
    }
    const mode = order ?? (this.squadCommand.baseStance === 'hold' ? 'follow' : 'hold')
    if (!isSquadCommandMode(mode)) {
      this.callbacks.onNotice(SQUAD_COMMAND_COPY.invalidOrder, 'warning')
      return false
    }
    const anchor = { x: this.player.position.x, z: this.player.position.z,
      heading: Math.atan2(Math.sin(this.cameraYaw), Math.cos(this.cameraYaw)) }
    if (mode === 'hold') {
      const radius = Math.max(...members.map((actor) => this.actorColliderRadiusForRole(actor.role)))
      const position = findSquadWalkablePosition(anchor, (point) =>
        this.isWalkablePosition(point.x, point.z, radius), 2.4)
      if (!position) {
        this.callbacks.onNotice(SQUAD_COMMAND_COPY.invalidAnchor, 'warning')
        return false
      }
      anchor.x = position.x
      anchor.z = position.z
    }
    if (mode === 'focus') {
      const target = this.actors.find((actor) => actor.id === focusTargetId)
      if (!target || !isSquadFocusTarget(
        target, this.faction, this.player.position, target.mesh.position,
        this.isSquadTargetVisible(target, true),
      )) {
        this.callbacks.onNotice(SQUAD_COMMAND_COPY.invalidTarget, 'warning')
        return false
      }
    }
    this.resumeAudio()
    this.squadCommand = issueSquadCommand(this.squadCommand, mode, anchor, focusTargetId ?? null)
    this.squadNavigation.clear()
    this.squadBlockedSeconds.clear()
    this.squadIntents.clear()
    for (const actor of members) {
      actor.targetId = null
      actor.retaliationTimer = 0
      actor.alertTimer = 0
      actor.alertPos = null
    }
    this.achievements.recordSquadCommand()
    this.callbacks.onNotice(
      describeSquadOrder(this.faction, mode),
      mode === 'hold' ? 'info' : 'success',
    )
    this.playSound('command')
    this.emitView(true)
    return true
  }

  treatCompanionWithRation(companionId: string): boolean {
    if (this.ended) return false
    const actor = this.actors.find(
      (candidate) => candidate.id === companionId && isSquadMember(candidate, this.faction),
    )
    if (!actor) {
      this.callbacks.onNotice(COMPANION_TREATMENT_UNAVAILABLE_NOTICE, 'warning')
      return false
    }
    const distance = squadDistance(actor.mesh.position, this.player.position)
    if (distance > COMPANION_TREATMENT_RANGE) {
      this.callbacks.onNotice(COMPANION_TREATMENT_TOO_FAR_NOTICE, 'warning')
      return false
    }
    if (actor.hp >= actor.maxHp) {
      this.callbacks.onNotice(COMPANION_TREATMENT_FULL_NOTICE, 'warning')
      return false
    }
    if (this.generatedSupplyCount <= 0) {
      this.callbacks.onNotice(COMPANION_TREATMENT_NO_RATIONS_NOTICE, 'warning')
      return false
    }
    const treatment = healCompanionHealth(actor.hp, actor.maxHp, RATION_COMPANION_HEAL)
    if (treatment.restored <= 0) return false
    actor.hp = treatment.health
    this.generatedSupplyCount -= 1
    actor.healthBarVisibleUntil = this.elapsed + 3.4
    this.drawActorHealthBar(actor)
    this.callbacks.onNotice(
      describeCompanionRation(actor.role, treatment.restored),
      'success',
      'outcome',
    )
    this.playSound('objective')
    this.emitView(true)
    return true
  }

  purchase(
    item: ShopItem,
    treatmentTargetId: 'player' | string = 'player',
  ): { ok: boolean; message: string } {
    // Roadmap 1.6 — «Интендантский устав» takes the upgrade shelf away entirely. Refused
    // here rather than only hidden in the panel, because the panel is one caller.
    if (item.upgrade && this.doctrineEffects.tradeOnlyCare) {
      return {
        ok: false,
        message: `${item.name}: интендантский устав такого не отпускает. Только лечение и протезы.`,
      }
    }
    const currentLevel = item.upgrade ? this.upgrades[item.upgrade] : 0
    if (item.upgrade && currentLevel >= (item.maxLevel ?? Number.POSITIVE_INFINITY)) {
      return { ok: false, message: `${item.name}: достигнут максимальный уровень.` }
    }
    const price = getShopItemPrice(item, this.upgrades, this.activeShopPriceMultiplier)
    if (this.gold < price) return { ok: false, message: 'Золота не хватает.' }

    if (item.id === 'arm') {
      const part = this.firstPartWithStatus(['leftArm', 'rightArm'], 'missing')
      if (!part) return { ok: false, message: 'Обе руки на месте. Протез пока лишний.' }
      this.body[part] = 'prosthetic'
      this.restorePlayerLimb(part)
    } else if (item.id === 'leg') {
      const part = this.firstPartWithStatus(['leftLeg', 'rightLeg'], 'missing')
      if (!part) return { ok: false, message: 'Обе ноги на месте. Протез пока лишний.' }
      this.body[part] = 'prosthetic'
      this.restorePlayerLimb(part)
    } else if (item.id === 'eye') {
      const part = this.firstPartWithStatus(['leftEye', 'rightEye'], 'missing')
      if (!part) return { ok: false, message: 'Оба глаза на месте. Протез пока лишний.' }
      this.body[part] = 'prosthetic'
    } else if (item.id === 'medicine') {
      if (treatmentTargetId === 'player') {
        if (this.health >= this.maxHealth && this.body.bleeding === 0 && !this.hasWounds()) {
          return { ok: false, message: 'Пользователь здоров. Лечить нечего.' }
        }
        this.health = Math.min(this.maxHealth, this.health + 55)
        this.body.bleeding = 0
        this.healWounds()
      } else {
        const actor = this.actors.find(
          (candidate) =>
            candidate.id === treatmentTargetId &&
            isSquadMember(candidate, this.faction),
        )
        if (!actor) return { ok: false, message: COMPANION_TREATMENT_UNAVAILABLE_NOTICE }
        const distance = squadDistance(actor.mesh.position, this.player.position)
        if (distance > COMPANION_TREATMENT_RANGE) {
          return { ok: false, message: COMPANION_TREATMENT_TOO_FAR_NOTICE }
        }
        if (actor.hp >= actor.maxHp) {
          return { ok: false, message: COMPANION_TREATMENT_FULL_NOTICE }
        }
        const treatment = healCompanionHealth(
          actor.hp,
          actor.maxHp,
          MEDICINE_COMPANION_HEAL,
        )
        actor.hp = treatment.health
        actor.healthBarVisibleUntil = this.elapsed + 3.4
        this.drawActorHealthBar(actor)
        this.gold -= price
        this.achievements.recordPurchase(item.id)
        this.playSound('coin')
        this.emitView(true)
        return {
          ok: true,
          message: describeCompanionMedicine(actor.role, treatment.restored),
        }
      }
    } else if (item.id === 'blade') {
      this.damage += 8
      this.upgrades.blade += 1
    } else if (item.id === 'vitality') {
      this.upgrades.vitality += 1
      this.maxHealth = getMaxHealth(this.upgrades) + this.generatedHealthBonus
      this.health = Math.min(this.maxHealth, this.health + MAX_HEALTH_PER_LEVEL)
    } else {
      this.upgrades.endurance += 1
      this.maxStamina = getMaxStamina(this.upgrades) + this.generatedStaminaBonus
      this.stamina = Math.min(this.maxStamina, this.stamina + MAX_STAMINA_PER_LEVEL)
    }

    this.gold -= price
    this.achievements.recordPurchase(item.id)
    this.playSound('coin')
    this.emitView(true)
    const levelSuffix = item.upgrade ? ` Уровень ${this.upgrades[item.upgrade]}.` : ''
    return { ok: true, message: `${item.name}: покупка завершена.${levelSuffix}` }
  }

  saveGeneratedRun(): ActiveRunSaveV3 {
    const savedEventCooldown = this.playerAnchoredEvent
      ? Math.max(this.eventCooldown, this.eventCooldownRange().min)
      : this.eventCooldown
    this.syncCaravanBeatCombat()
    this.captureLiveFinale()
    this.syncChronicleToRegionDeltas()
    const regionState = this.generatedWorld.regions.saveState()
    const startSiteId = this.generatedBlueprint.starts[this.faction]
    const regionId =
      this.generatedWorld.getRegionIdAt(
        this.player.position.x,
        this.player.position.z,
      ) ??
      this.generatedBlueprint.sites.find(
        (site) => site.id === startSiteId,
      )?.regionId
    if (!regionId) throw new Error('Generated start site is missing')
    const regionBounds = this.generatedWorld.getRegionBounds(regionId)
    if (!regionBounds) throw new Error('Player is outside the generated world')
    const achievementRunState = this.achievements.getRunState()
    if (!achievementRunState) throw new Error('Generated achievement run state is missing')
    const timestamp = new Date(
      Math.max(Date.now(), Date.parse(this.generatedRun.startedAt)),
    ).toISOString()
    const save: ActiveRunSaveV3 = {
      version: ACTIVE_RUN_SAVE_VERSION,
      runId: this.generatedRun.runId,
      config: {
        ...this.generatedRun.config,
        ...(this.generatedRun.config.modifiers
          ? { modifiers: [...this.generatedRun.config.modifiers] }
          : {}),
      },
      status: this.generatedRunStatus,
      startedAt: this.generatedRun.startedAt,
      updatedAt: timestamp,
      blueprintFingerprint: this.generatedBlueprint.fingerprint,
      // Roadmap 1.6 — the *other* fingerprint, and the reason there are two. The line above
      // says which world this is; this one says which run. Doctrines never enter the world
      // hash, because two identical worlds must not get two different world identities —
      // see `run/ruleset.ts`.
      rulesetFingerprint: computeRunRulesetFingerprint({
        seed: this.generatedRun.config.seed,
        generatorVersion: this.generatedRun.config.generatorVersion,
        faction: this.generatedRun.config.faction,
        selectedBoonId: this.generatedRun.config.selectedBoonId,
        doctrines: this.doctrines.equipped,
      }),
      currentLocation: {
        regionId: String(regionId),
        localPosition: [
          this.player.position.x - regionBounds.minX,
          this.player.position.y,
          this.player.position.z - regionBounds.minZ,
        ],
        worldPosition: [
          this.player.position.x,
          this.player.position.y,
          this.player.position.z,
        ],
        heading: this.cameraYaw,
      },
      player: {
        health: this.health,
        maxHealth: this.maxHealth,
        stamina: this.stamina,
        maxStamina: this.maxStamina,
        gold: this.gold,
        kills: this.kills,
        damage: this.damage,
        body: { ...this.body },
        objectives: this.objectives.map((objective) => ({ ...objective })),
        upgrades: { ...this.upgrades },
      },
      companions: this.actors
        .filter((actor) => isSquadMember(actor, this.faction))
        .map((actor) => ({
          id: actor.id,
          role: actor.role,
          ...(actor.squadSlot === null ? {} : { formationSlot: actor.squadSlot }),
          health: actor.hp,
          maxHealth: actor.maxHp,
          worldPosition: [
            actor.mesh.position.x,
            actor.mesh.position.y,
            actor.mesh.position.z,
          ],
        })),
      discoveredRegionIds: regionState.discoveredRegionIds.map(String),
      regionDeltas: regionState.deltas,
      directorState: {
        finale: serializeFinaleState(this.finale),
        elapsed: this.elapsed,
        squadFollowing: this.squadCommand.baseStance === 'follow',
        squadCommand: serializeSquadCommandState(this.squadCommand),
        squadResource: serializeSquadResourceState(this.getSquadResourceState()),
        startingSquadVersion: STARTING_SQUAD_VERSION,
        threatTier: this.threatTier,
        nextThreatWaveAt: this.nextThreatWaveAt,
        championDamageBonus: this.championDamageBonus,
        supplyCount: this.generatedSupplyCount,
        caravanCooldown: this.caravanCooldown,
        caravanDirection: this.caravanDirection,
        caravanX: this.caravan.position.x,
        caravanZ: this.caravan.position.z,
        caravanDefenseCredit: this.caravanDefenseCredit === true,
        caravanAidCooldown: Number.isFinite(this.caravanAidCooldown)
          ? Math.max(0, this.caravanAidCooldown)
          : 0,
        // W1-2 backlog — the road cart's dead stay dead across a continue.
        caravanEscortsDown: this.caravanEscortsDown ?? 0,
        caravanEscortRespawnIn: Math.max(0, (this.caravanEscortRespawnAt ?? 0) - this.elapsed),
        // W2-2 — the run's caravan beats. The version-1 `bridgeAmbush` block is read on
        // restore and migrated, and never written again.
        caravanBeats: this.caravanBeats
          ? serializeCaravanBeatsState(this.caravanBeats)
          : null,
        // W3-4 — what is left of every pack met and not beaten, the field's own wounds included,
        // so a continue fields no more of a pack than a walk out of its square would.
        encounterRemnants: this.serializeEncounterRemnantsForSave(),
        encounterCompositions: serializeEncounterCompositions(
          this.encounterCompositions ?? createEncounterCompositions(),
        ),
        pendingHints: this.hints.pending(),
        combatMastery: serializeCombatMastery(
          this.combatMastery, this.melee, this.abilityCooldown, this.attackCooldown, this.shieldActive,
        ),
        chronicleCommitments: serializeChronicleCommitmentState(
          this.chronicleCommitments,
        ) as SerializableState[string],
        // Roadmap 1.4 — the pin and every contract's state. A decision that does not
        // survive a reload is not a decision.
        campaignContracts: serializeCampaignContractState(
          this.campaignContracts,
        ) as SerializableState[string],
        // Roadmap 1.6 — the same argument, one rung up: a rule the run committed to at
        // minute three has to still be the rule after a checkpoint and a continue.
        doctrines: serializeDoctrineRunState(
          this.doctrines,
        ) as SerializableState[string],
        expedition: this.expeditionPlanner.serialize(),
        pendingLoot: this.lootPickups
          .filter((pickup) => pickup.active)
          .sort((left, right) => left.serial - right.serial)
          .map((pickup) => ({
            reward: { ...pickup.reward },
            position: [
              pickup.root.position.x,
              pickup.root.position.y,
              pickup.root.position.z,
            ],
          })),
      },
      eventState: {
        eventCooldown: savedEventCooldown,
        eventSequence: this.eventSequence,
        active: false,
      },
      chronicleState: cloneChronicleState(this.chronicleState),
      rngStates: {
        combat: this.generatedRngStreams.combat.getState(),
        director: this.generatedRngStreams.director.getState(),
        event: this.generatedRngStreams.event.getState(),
        loot: this.generatedRngStreams.loot.getState(),
        chronicle: this.generatedRngStreams.chronicle.getState(),
        rumour: this.generatedRngStreams.rumour.getState(),
        injury: this.generatedRngStreams.injury.getState(),
      },
      achievementRunState,
      ...(this.runEnding && this.generatedRunStatus !== 'active'
        ? { ending: { ...this.runEnding } }
        : {}),
    }
    const normalized = normalizeActiveRunSaveV3(save)
    if (!normalized) throw new Error('Generated run save failed validation')
    return normalized
  }

  private readonly loop = (): void => {
    const elapsedDelta = this.clock.getDelta()
    try {
      if (this.graphicsDiagnostics?.manual) this.graphicsDiagnostics.poll()
      else this.renderLogicalFrame(elapsedDelta, 'active')
    } catch (error) {
      this.graphicsDiagnostics?.fail(error instanceof Error ? error : new Error(String(error)))
      throw error
    }
    this.frameHandle = requestAnimationFrame(this.loop)
  }

  private renderLogicalFrame(elapsedDelta: number, source: 'active' | 'manual'): void {
    if (this.graphicsCharacterPortrait && (source !== 'manual' || elapsedDelta !== 0)) {
      throw new Error('Staged portraits permit only zero-simulation manual renders')
    }
    this.graphicsDiagnostics?.beginFrame(elapsedDelta, source)
    const visualDelta = Math.min(elapsedDelta, 0.05)
    if (!this.paused && !this.ended) this.graphicsClock?.advance(visualDelta)
    let stopped = 0
    if (!this.paused && !this.ended && this.hitStopRemaining > 0) {
      stopped = Math.min(this.hitStopRemaining, elapsedDelta)
      this.hitStopRemaining = Math.max(0, this.hitStopRemaining - stopped)
    }
    const gameplayDelta = Math.min(Math.max(0, elapsedDelta - stopped), 0.05)
    if (!this.paused && !this.ended && gameplayDelta > 0) this.update(gameplayDelta)
    if (!this.paused && !this.ended) this.updateCameraEffects(visualDelta)
    this.graphicsFoundation?.update(this.graphicsClock?.timeSeconds ?? this.elapsed)
    this.graphicsCharacterPortrait?.restoreCameraProjection()
    this.updateCamera(visualDelta, false)
    this.graphicsCharacterPortrait?.present(this.camera)
    for (const presenter of this.characterPresenters) {
      presenter.updateLod(this.camera, this.visualPolicy)
      presenter.projectGroundMarkers(this.markerGround)
    }
    for (const presenter of this.creaturePresenters) presenter.updateLod(this.camera, this.visualPolicy)
    this.presentBowAim()
    // A close diagnostic camera can change LOD; record/fit the geometry actually submitted.
    this.graphicsCharacterPortrait?.present(this.camera)
    if (this.skyMaterial instanceof PaintedSky) this.atmosphereRoot.position.copy(this.camera.position)
    this.audioListenerRight.setFromMatrixColumn(this.camera.matrixWorld, 0)
    this.audio.setListener(this.camera.position, this.audioListenerRight)
    this.updateMusicContext()
    this.graphicsDiagnostics?.meter.endUpdate()
    this.prepareTransientEffects()
    try {
      this.transientBudget.apply()
      this.postProcessor.render()
    } finally {
      this.transientBudget.restore()
    }
    this.graphicsDiagnostics?.endFrame()
  }

  private combatLosDiagnostics(): CombatLosRuntimeDiagnostics {
    this.combatLosRuntime ??= createCombatLosRuntimeDiagnostics()
    return this.combatLosRuntime
  }

  private captureCombatLosFrame(): void {
    const lineOfSight = this.combatLineOfSight
    if (!lineOfSight) return
    const frame: CombatLosFrameStats = lineOfSight.snapshot()
    const total = this.combatLosDiagnostics()
    total.frames += 1
    total.npcBroadPhaseQueries += frame.npcBroadPhaseQueries
    total.playerBroadPhaseQueries += frame.playerBroadPhaseQueries
    total.cacheHits += frame.cacheHits
    total.archerDeferrals += frame.archerDeferrals
    total.npcMeleeFailClosed += frame.npcMeleeFailClosed
    total.npcArrowFailClosed += frame.npcArrowFailClosed
    if (
      frame.npcBroadPhaseQueries > 0 ||
      frame.playerBroadPhaseQueries > 0 ||
      frame.cacheHits > 0
    ) {
      total.resolverFrameMilliseconds.push(frame.resolverMilliseconds)
      if (total.resolverFrameMilliseconds.length > 600) {
        total.resolverFrameMilliseconds.shift()
      }
    }
  }

  private recordOrdinaryMeleeLos(
    owner: 'player' | 'npc',
    rejected: boolean,
  ): void {
    const diagnostics = this.combatLosDiagnostics()
    if (owner === 'player') {
      diagnostics.playerMeleeAttempts += 1
      if (rejected) diagnostics.playerMeleeRejected += 1
    } else {
      diagnostics.npcMeleeAttempts += 1
      if (rejected) diagnostics.npcMeleeRejected += 1
    }
  }

  private advanceBlockedArcherHolds(
    blockedIds: ReadonlySet<string>,
    delta: number,
  ): void {
    this.blockedArcherHoldSeconds ??= new Map()
    for (const actorId of [...this.blockedArcherHoldSeconds.keys()]) {
      if (!blockedIds.has(actorId)) {
        this.blockedArcherHoldSeconds.delete(actorId)
      }
    }
    const diagnostics = this.combatLosDiagnostics()
    for (const actorId of blockedIds) {
      const held =
        (this.blockedArcherHoldSeconds.get(actorId) ?? 0) +
        Math.max(0, delta)
      this.blockedArcherHoldSeconds.set(actorId, held)
      diagnostics.longestBlockedArcherHold = Math.max(
        diagnostics.longestBlockedArcherHold,
        held,
      )
    }
  }

  private combatLosSnapshot() {
    const diagnostics = this.combatLosDiagnostics()
    const {
      resolverFrameMilliseconds,
      ...counts
    } = diagnostics
    const timings = [...resolverFrameMilliseconds]
      .sort((left, right) => left - right)
    const timingTotal = timings.reduce(
      (sum, value) => sum + value,
      0,
    )
    return {
      ...counts,
      resolverTiming: {
        samples: timings.length,
        meanMilliseconds:
          timings.length > 0 ? timingTotal / timings.length : 0,
        p95Milliseconds:
          timings.length > 0
            ? timings[Math.ceil(timings.length * 0.95) - 1]
            : 0,
      },
      playerMeleeRejectedShare:
        diagnostics.playerMeleeAttempts > 0
          ? diagnostics.playerMeleeRejected /
            diagnostics.playerMeleeAttempts
          : 0,
      npcMeleeRejectedShare:
        diagnostics.npcMeleeAttempts > 0
          ? diagnostics.npcMeleeRejected /
            diagnostics.npcMeleeAttempts
          : 0,
      currentBlockedArcherHolds: Object.fromEntries(
        [...(this.blockedArcherHoldSeconds ?? new Map())]
          .sort(([left], [right]) => left.localeCompare(right)),
      ),
    }
  }

  private update(delta: number): void {
    this.combatLineOfSight?.beginFrame()
    this.elapsed += delta
    // Layer 5 — the world's night and the world's weather, read once per frame from
    // `WorldEnvironment` rather than from the renderer. `this.nightFactor` is pinned to
    // zero whenever the day/night cycle is switched off for performance and
    // `this.weatherEnabled` gates the precipitation, so neither may be read by anything
    // that decides what the world *does*.
    this.ambientNightFactor = computeNightFactor(this.elapsed)
    this.announceNightfall(delta)
    const storm = computeStormFactor(this.weatherWeights)
    this.ambientStormPace = weatherPaceMultiplier(storm)
    this.ambientStormHunch = weatherHunch(storm)
    this.updateLoot(delta)
    this.updateThreat()
    this.updateChronicle(delta)
    this.updateAmbientBeasts(delta)
    this.updateAmbientCivilians(delta)
    this.cleanupDeadActors()
    this.shakeClock += delta
    this.trauma = Math.max(0, this.trauma - SHAKE_DECAY * delta)
    this.damageFlash = Math.max(0, this.damageFlash - FLASH_DECAY * delta)
    this.attackCooldown = Math.max(0, this.attackCooldown - delta)
    this.attackAnimation = Math.max(0, this.attackAnimation - delta * 4.2)
    this.abilityCooldown = Math.max(0, this.abilityCooldown - delta)
    this.caravanCooldown = Math.max(0, this.caravanCooldown - delta)
    this.caravanAidCooldown = Math.max(0, this.caravanAidCooldown - delta)
    this.caravanRobbedFlash = Math.max(0, this.caravanRobbedFlash - delta * 2)
    this.moraleNoticeCooldown = Math.max(0, this.moraleNoticeCooldown - delta)
    this.updatePlayerMelee(delta)
    this.updatePlayer(delta)
    this.graphicsDiagnostics?.meter.beginStreaming()
    this.generatedWorld.update({
      focus: {
        x: this.player.position.x,
        z: this.player.position.z,
      },
      deltaSeconds: delta,
    })
    this.syncGeneratedRegions()
    this.refreshGeneratedCameraObstacles()
    this.graphicsDiagnostics?.meter.endStreaming()
    this.updateCaravan(delta)
    this.updateCaravanBeats(delta)
    if (!this.finaleWithinArena()) {
      suspendFinale(this.finale)
      this.clearFinaleThreats()
    }
    this.updateProjectiles(delta)
    this.updateActors(delta)
    this.captureCombatLosFrame()
    this.syncCaravanBeatCombat()
    this.updateTorches()
    this.updateCampfires(delta)
    this.updateWildlife(delta)
    this.updateInteractableOutlines()
    this.updateParticles(delta)
    this.updateComicHitFx(delta)
    this.updateDecals(delta)
    this.updateDayNight()
    this.updateWeather(delta)
    this.updateAtmosphere(delta)

    if (this.body.bleeding > 0) {
      // Roadmap 1.6 — «Устав сухого пайка». The ration is spent by the wound rather than by
      // the player, and it stops the bleed outright instead of nudging it down. The check
      // sits ahead of the tick so the doctrine costs the run a ration and not a heartbeat
      // of health, which is what makes it a different rule rather than a faster one.
      if (this.doctrineEffects.rationOnBleed && this.generatedSupplyCount > 0) {
        this.generatedSupplyCount -= 1
        this.body.bleeding = 0
        this.callbacks.onNotice(RATION_ON_BLEED_NOTICE, 'success')
        this.playSound('objective')
        this.bleedFxCooldown = 0
        this.emitView(true)
      } else {
        const healthBeforeBleed = this.health
        this.health -= this.body.bleeding * delta
        // A wound that finishes the job on its own is a different story from a blow that
        // does, and the сводка is allowed to say which one it was.
        if (healthBeforeBleed > 0 && this.health <= 0) this.bledOut = true
        this.bleedFxCooldown -= delta
        if (this.bleedFxCooldown <= 0) {
          this.bleedFxCooldown = BLEED_FX_INTERVAL
          this.createBleedParticle()
          this.spawnDecal(this.player.position, 'blood', 0.55)
        }
      }
    } else {
      this.bleedFxCooldown = 0
    }
    if (this.health <= 0) {
      this.endGame('defeat')
      return
    }
    this.updateMission()
    // Roadmap 1.4 — after the mission check and before the event director, so a contract
    // that just failed forward is already failed when `updateEvents` looks at its event.
    this.updateFactionContract(delta)
    this.updateEvents(delta)
    this.updatePrompt()
    this.emitView(false)
  }

  /**
   * W2-1 — night is a phase of the run now, so the run says when it starts, once.
   *
   * Read off the world's night (`computeNightFactor` of the simulation's own clock), at the
   * threshold where the villagers gather and the fires are lit, so the line and what the
   * player sees agree. An edge rather than a level: a continue in the middle of a night says
   * nothing, and nothing has to be saved for that to be true.
   */
  private announceNightfall(delta: number): void {
    if (this.ended || delta <= 0) return
    if (!nightFellBetween(this.elapsed - delta, this.elapsed, CAMPFIRE_NIGHT_THRESHOLD)) return
    this.callbacks.onNotice(NIGHT_FALL_NOTICE, 'warning')
  }

  private readSerializableNumber(
    state: SerializableState | undefined,
    key: string,
    fallback: number,
  ): number {
    const value = state?.[key]
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback
  }


  private zoneAtPosition(x: number, z: number): ZoneId {
    const biome = this.generatedWorld.getBiomeAt(x, z)
    return biome === 'neutral' ||
      biome === 'palace' ||
      biome === 'forest' ||
      biome === 'fort'
      ? biome
      : 'neutral'
  }

  private groundHeightAt(x: number, z: number): number {
    return this.generatedWorld.sampleHeight(x, z)
  }

  private get visualElapsed(): number {
    return this.graphicsClock?.timeSeconds ?? this.elapsed
  }

  private graphicsRuntimeFrame() {
    return {
      elapsed: this.elapsed, paused: this.paused, ended: this.ended, health: this.health,
      npcCount: this.actors.length, aliveNpcs: this.actors.filter((actor) => actor.alive).length,
      movingNpcs: this.actors.filter((actor) => actor.alive && actor.velocity.lengthSq() > 0.01).length,
      actingNpcs: this.actors.filter((actor) => actor.alive && actor.action !== null).length,
      region: this.generatedWorld.currentRegionId ?? null,
      visibleRegions: [...this.generatedWorld.regions.getVisibleRegionIds()].sort(),
      simulatedRegions: [...this.generatedWorld.regions.getSimulatedRegionIds()].sort(),
      ...(this.transientBudget ? { transientPresentation: this.transientBudget.snapshot() } : {}),
      ...(this.visualPolicy.mode === 'enhanced' ? {
        cameraPresentation: {
          x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z,
          boom: this.cameraVisibility.debug.boomDistance, shoulder: this.cameraVisibility.debug.shoulder,
          overflows: this.cameraVisibility.debug.overflows,
          targetProbes: this.cameraVisibility.debug.targetProbes,
          visibleTargetProbes: this.cameraVisibility.debug.visibleTargetProbes,
          visibilityCut: this.cameraVisibility.debug.visibilityCut,
          framingCut: this.cameraVisibility.debug.framingCut,
          framedTargetProbes: this.cameraVisibility.debug.framedTargetProbes,
          framingError: this.cameraVisibility.debug.framingError,
          torsoNdcX: this.cameraVisibility.debug.torsoNdcX,
          torsoNdcY: this.cameraVisibility.debug.torsoNdcY,
          headNdcX: this.cameraVisibility.debug.headNdcX,
          headNdcY: this.cameraVisibility.debug.headNdcY,
          trianglesTested: this.cameraVisibility.debug.triangleTests,
          fadedInstances: this.generatedWorld.presentation!.debug.fadedInstances,
          worldShadowDraws: this.generatedWorld.presentation!.debug.shadowDraws,
          worldShadowInstances: this.generatedWorld.presentation!.debug.shadowInstances,
          worldShadowTriangles: this.generatedWorld.presentation!.debug.shadowTriangles,
        },
      } : {}),
    }
  }

  private graphicsSubsystemRoots(): GraphicsSourceRoot[] {
    return [
      { root: this.player, subsystem: 'dynamicArt' },
      { root: this.caravan, subsystem: 'dynamicArt' },
      ...this.actors.map((actor) => ({ root: actor.mesh, subsystem: 'dynamicArt' as const })),
      ...[...this.creaturePresenters].map((presenter) => ({ root: presenter.root, subsystem: 'dynamicArt' as const })),
      ...[...this.wagonPresenters].map((presenter) => ({ root: presenter.root, subsystem: 'dynamicArt' as const })),
      { root: this.atmosphereRoot, subsystem: 'postAndEffects' },
      ...this.flames.map((root) => ({ root, subsystem: 'postAndEffects' as const })),
    ]
  }

  private graphicsSubsystemInventory(): GraphicsSubsystemInputs {
    const world = this.generatedWorld.getVisualInventory()
    const effects = this.getTransientEffectInventory()
    return {
      policy: this.getVisualPolicy(), roots: this.graphicsSubsystemRoots(),
      owners: [
        ...[...this.characterPresenters].map((presenter) => ({
          name: `character:${presenter.root.id}`, subsystem: 'dynamicArt' as const, sources: presenter.sources,
          receipts: presenter.allocationReceipts(), missing: [],
        })),
        ...[...this.creaturePresenters].map((presenter) => ({
          name: `creature:${presenter.root.id}`, subsystem: 'dynamicArt' as const, sources: [presenter.source],
          receipts: presenter.allocationReceipts(), missing: [],
        })),
        { name: 'world', subsystem: 'world', sources: world.sources, receipts: world.receipts, missing: world.missing },
        { name: 'transient-effects', subsystem: 'postAndEffects', sources: effects.sources, receipts: effects.receipts, missing: effects.missing },
      ],
      standardPipelineTextures: this.artLibrary.getStandardTextureInventory(),
      missing: [
        'Engine geometry cache entries not exposed by a live presenter are outside the retained CPU inventory',
        'Unused shared material-library resources and hidden injected-uniform textures have no inventory API',
        'Persistent effects outside registered atmosphere/flame roots are unattributed, not world art',
      ],
    }
  }

  private graphicsRuntimeSnapshot() {
    return {
      ...this.graphicsRuntimeFrame(), faction: this.faction,
      worldSeed: this.generatedBlueprint.seed, fingerprint: this.generatedBlueprint.fingerprint,
      player: this.player.position.toArray(), heading: this.player.rotation.y,
      pointerInput: { locked: document.pointerLockElement === this.renderer.domElement, fallback: this.pointerFallback },
      camera: { position: this.camera.position.toArray(), yaw: this.cameraYaw, pitch: this.cameraPitch,
        fov: this.camera.fov, near: this.camera.near, far: this.camera.far,
        horizontalDistance: Math.hypot(this.camera.position.x - this.player.position.x,
          this.camera.position.z - this.player.position.z) },
      presentation: { dynamicDayNight: this.dynamicDayNight, weather: this.weatherEnabled,
        ink: this.inkOutlinesEnabled, foliage: this.groundFoliageQuality, cameraEffects: this.screenShakeEnabled,
        reducedMotion: this.reducedMotion, visualNightFactor: this.nightFactor },
      visualPolicy: this.getVisualPolicy(),
      rendering: {
        atmosphere: this.visualPolicy.mode === 'enhanced' ? {
          revision: ATMOSPHERE_REVISION, wetness: this.artEnvironment.wetness,
          profile: { ...this.artEnvironment.atmosphere, color: this.artEnvironment.atmosphere.color.toArray() },
        } : null,
        secondaryEffects: this.secondaryEffects?.snapshot() ?? null,
        contacts: this.contactPresentation?.snapshot() ?? null,
        transientEffects: this.transientBudget?.snapshot() ?? null,
        camera: { ...this.cameraVisibility.debug },
        bindings: this.artLibrary.getRenderBindingStats(),
        post: this.postProcessor.getDebugSnapshot(),
        foundationFixture: this.graphicsFoundation?.snapshot() ?? null,
        characterPortrait: this.graphicsCharacterPortrait?.snapshot() ?? null,
        portraitContext: this.graphicsCharacterPortrait ? [this.player, ...this.actors
          .filter((actor) => isSquadMember(actor, this.faction)).map((actor) => actor.mesh)].map((root) => {
          const head = root.getObjectByName('head')
          const point = (head ?? root).getWorldPosition(new THREE.Vector3()).project(this.camera)
          return { player: root === this.player, projectedHead: point.toArray(),
            headInsideClip: Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1 && Math.abs(point.z) <= 1 }
        }) : null,
      },
      simulationWeather: { target: this.weatherTarget, weights: { ...this.weatherWeights } },
      characterCaptureState: {
        stamina: this.stamina, abilityCooldown: this.abilityCooldown, attackCooldown: this.attackCooldown,
        body: { ...this.body }, melee: { ...this.melee }, defense: { ...this.combatMastery },
        actions: this.actors.map((actor) => ({ id: actor.id, action: actor.action, reaction: actor.reaction,
          reactionRemaining: actor.reactionRemaining, deathAge: actor.deathAge })),
      },
      combatLineOfSight: this.combatLosSnapshot(),
      rngStates: Object.fromEntries(Object.entries(this.generatedRngStreams).map(([key, stream]) => [key, stream.getState()])),
      actors: this.actors.map((actor) => ({
        id: actor.id, role: actor.role, allegiance: actor.allegiance, budget: actor.budgetCategory,
        alive: actor.alive, hp: actor.hp, maxHp: actor.maxHp, position: actor.mesh.position.toArray(),
        squad: isSquadMember(actor, this.faction), action: actor.action?.phase ?? null,
      })),
      actorBudget: this.actorUsageByCategory(), maxNpcs: MAX_ACTORS,
      world: this.generatedWorld.getDebugSnapshot(),
      scene: graphicsSceneEvidence(this.scene, this.camera, [
        { id: 'player', position: this.player.position },
        ...this.actors.filter((actor) => isSquadMember(actor, this.faction))
          .map((actor) => ({ id: actor.id, position: actor.mesh.position })),
      ]),
    }
  }

  private stageGraphicsFixture(request: GraphicsFixtureStage): void {
    if (!this.graphicsDiagnostics?.manual) throw new Error('Graphics staging requires explicit manual diagnostics')
    validateGraphicsStage(request)
    this.clearGraphicsCombatCover()
    if (request.portrait !== undefined) {
      const subject = request.portrait ? this.graphicsPortraitSubject(request.portrait) : null
      this.graphicsCharacterPortrait?.dispose()
      this.graphicsCharacterPortrait = null
      if (request.portrait && subject) {
        this.graphicsCharacterPortrait = new GraphicsCharacterPortrait(request.portrait, subject,
          (target, pose) => this.poseGraphicsPortrait(target, pose))
      }
      return
    }
    if (this.graphicsCharacterPortrait) throw new Error('Clear portrait staging before changing world prerequisites')
    const points = [request.player, ...(request.companions ?? []).map((entry) => entry.position)]
    const bounds = this.generatedWorld.bounds
    for (const point of points) {
      if (point && (point.x < bounds.minX || point.x > bounds.maxX || point.z < bounds.minZ || point.z > bounds.maxZ)) {
        throw new Error('Fixture position is outside the production world')
      }
    }
    const companions = (request.companions ?? []).map((entry) => {
      const actor = this.actors.find((candidate) => candidate.id === entry.id && isSquadMember(candidate, this.faction))
      if (!actor) throw new Error(`Fixture companion is absent: ${entry.id}`)
      return { actor, position: entry.position }
    })
    if (request.player) this.player.position.copy(request.player)
    this.generatedWorld.update({ focus: this.player.position, deltaSeconds: 0, recentre: true })
    this.syncGeneratedRegions()
    this.refreshGeneratedCameraObstacles()
    for (const { actor, position } of companions) {
      actor.mesh.position.copy(position)
      actor.home.copy(position)
      actor.wanderTarget.copy(position)
    }
    if (request.camera) {
      this.cameraYaw = request.camera.yaw
      this.cameraPitch = request.camera.pitch
    }
    if (request.crowd) this.stageGraphicsCrowd()
    if (request.combatCover) this.stageGraphicsCombatCover()
    if (request.foundation !== undefined) {
      this.graphicsFoundation?.dispose()
      this.graphicsFoundation = request.foundation
        ? new GraphicsFoundationFixture(this.artLibrary, this.scene, this.player.position, this.cameraYaw) : null
    }
    if (request.antialiasing !== undefined) {
      if (this.visualPolicy.mode !== 'enhanced') throw new Error('AA comparison requires enhanced preview')
      this.postProcessor.setAntialiasing(request.antialiasing)
    }
  }

  private graphicsPortraitSubject(request: GraphicsCharacterPortraitRequest): PortraitSubject {
    const companionIndex = request.subject === 'player' ? -1 : Number(request.subject.slice(-1))
    const companions = this.actors.filter((actor) => isSquadMember(actor, this.faction))
      .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    const actor = companionIndex < 0 ? null : companions[companionIndex]
    if (companionIndex >= 0 && !actor) throw new Error(`Portrait companion is absent: ${request.subject}`)
    const root = actor?.mesh ?? this.player
    const presenter = characterPresenter(root)
    const plan: unknown = root.userData.characterPlan
    const weapon = presenter?.weaponKind ?? (plan && typeof plan === 'object' && 'weapon' in plan &&
      typeof plan.weapon === 'string' ? plan.weapon : null)
    return { root, id: actor?.id ?? 'player', role: actor?.role ?? 'player', faction: actor?.allegiance ?? this.faction,
      player: actor === null, alive: actor ? actor.alive : this.health > 0, weapon }
  }

  private poseGraphicsPortrait(subject: PortraitSubject, preset: PortraitPose): void {
    const rig = subject.root.userData.rig as CharacterRig | undefined
    if (!rig || rig.beast) throw new Error('Character portraits require a production humanoid rig')
    const pose: CharacterPose = {
      stride: preset === 'walk' ? 0.45 : 0, attack: preset === 'contact' ? 0.8 : 0,
      anticipation: preset === 'windup' || preset === 'aim' ? 0.85 : 0,
      recovery: 0, flinch: 0, stagger: 0,
    }
    this.animateCharacter(subject.root, pose)
    const torso = subject.root.getObjectByName('torso-pivot')
    const head = subject.root.getObjectByName('head-pivot')
    if (torso) applyChestPose(torso, rig.lean - pose.anticipation * 0.1 + pose.attack * 0.12,
      -pose.stride * 0.07 + pose.anticipation * 0.13 - pose.attack * 0.18, 0)
    if (head && torso) applyHeadPose(head, 0, solveHeadYaw(torso.rotation.x, torso.rotation.y, torso.rotation.z, 0, 0), 0)
    if (preset === 'guard') {
      const shield = subject.root.getObjectByName('shield')
      if (!shield) throw new Error('Portrait shield equipment is absent')
      shield.position.set(0, SHIELD_GUARD_Y - rig.waistY, 0.58)
      shield.rotation.set(-0.08, 0, 0, 'XYZ')
    }
    if (preset === 'aim') {
      const arm = rig.mainHand > 0 ? rig.rightArm : rig.leftArm
      const elbow = rig.mainHand > 0 ? rig.rightElbow : rig.leftElbow
      const off = rig.mainHand > 0 ? rig.leftArm : rig.rightArm
      const offElbow = rig.mainHand > 0 ? rig.leftElbow : rig.rightElbow
      if (arm) arm.rotation.set(-1.22, 0, rig.mainHand * 0.17, 'XYZ')
      if (elbow) elbow.rotation.x = elbowRotation(0.12)
      // The archer's own draw at this anticipation: string hand folded back to the jaw.
      if (off) off.rotation.set(-1.54, 0, -rig.mainHand * 0.3, 'XYZ')
      if (offElbow) offElbow.rotation.x = elbowRotation(2.2)
      this.placeWeaponInHand(rig, arm, -1.22, rig.mainHand * 0.17, elbowRotation(0.12), 0.06, -rig.mainHand * 0.12)
    }
    const presenter = characterPresenter(subject.root)
    if (presenter) {
      presenter.syncAttachments()
      presenter.poseSupport(preset === 'aim' ? 0.85 : Math.max(pose.anticipation, pose.attack * 0.8))
    }
  }

  private stageGraphicsCrowd(): void {
    // Only the diagnostic adapter calls this. These are production actors, not
    // decorative clones: claimActorSlot, AI, HP, attack timing and death remain real.
    const origin = this.player.position
    let attempts = 0
    const placed: THREE.Vector3[] = []
    const nextPosition = () => {
      while (attempts < 800) {
        const angle = attempts++ * 2.399963229728653
        const radius = 4 + (attempts % 7) * 1.7
        const x = origin.x + Math.cos(angle) * radius
        const z = origin.z + Math.sin(angle) * radius
        if (!this.isWalkablePosition(x, z, 1.1) || placed.some((point) => Math.hypot(point.x - x, point.z - z) < 2)) continue
        const position = new THREE.Vector3(x, this.groundHeightAt(x, z), z)
        placed.push(position)
        return position
      }
      throw new Error('Could not find enough separated, walkable crowd prerequisite positions')
    }
    for (const actor of this.actors) {
      const position = nextPosition()
      actor.mesh.position.copy(position)
      actor.home.copy(position)
      actor.wanderTarget.copy(position)
    }
    while (this.actors.length < MAX_ACTORS) {
      const index = this.actors.length
      const position = nextPosition()
      if (!this.reserveActorSlots('campaign', 1)) throw new Error('Production actor budget refused the crowd fixture')
      this.spawnActor(index % 4 === 0 ? (this.faction === 'guard' ? 'elf' : 'guard') : this.faction,
        index % 5 === 0 ? 'archer' : 'soldier', position.x, position.z, index, {
          budget: 'campaign', appearanceId: `graphics-crowd:${index}`,
          objectiveEligible: false, squadEligible: false,
        })
    }
    if (this.actors.length !== MAX_ACTORS) throw new Error(`Crowd prerequisite reached ${this.actors.length}, not ${MAX_ACTORS} NPCs`)
    if (this.reserveActorSlots('ambient', 1)) throw new Error('Production NPC cap unexpectedly admitted a 26th slot')
  }

  private stageGraphicsCombatCover(): void {
    const origin = this.player.position
    const regionId = this.generatedRegionIdAt(origin.x, origin.z)
    if (!regionId) throw new Error('Combat-cover fixture is outside a generated region')
    const direction = origin.z + 12 < this.generatedWorld.bounds.maxZ ? 1 : -1
    const wallZ = origin.z + direction * 5
    const archerZ = origin.z + direction * 10
    const colliderId = 'graphics-fixture:combat-cover'
    this.generatedWorld.collision.registerBox({
      id: colliderId,
      regionId,
      x: origin.x,
      z: wallZ,
      halfWidth: 36,
      halfDepth: 0.25,
      tags: ['wall', 'graphics-fixture'],
    })
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(72, 3, 0.5),
      new THREE.MeshStandardMaterial({
        color: this.palette.borderStrong,
        roughness: 0.9,
      }),
    )
    wall.name = colliderId
    wall.position.set(
      origin.x,
      this.groundHeightAt(origin.x, wallZ) + 1.5,
      wallZ,
    )
    this.scene.add(wall)

    if (!this.reserveActorSlots('campaign', 1)) {
      this.generatedWorld.collision.removeCollider(colliderId)
      this.scene.remove(wall)
      wall.geometry.dispose()
      wall.material.dispose()
      throw new Error('Production actor budget refused the combat-cover archer')
    }
    const enemyFaction: Faction =
      this.faction === 'guard' ? 'villain' : 'guard'
    const archer = this.spawnActor(
      enemyFaction,
      'archer',
      origin.x,
      archerZ,
      this.actors.length,
      {
        budget: 'campaign',
        appearanceId: 'graphics-combat-cover:archer',
        objectiveEligible: false,
        squadEligible: false,
        hostileToPlayer: true,
      },
    )
    archer.playerAggro = true
    archer.home.copy(archer.mesh.position)
    archer.wanderTarget.copy(archer.mesh.position)
    this.graphicsCombatCover = {
      colliderId,
      actorId: archer.id,
      wall,
    }
  }

  private clearGraphicsCombatCover(): void {
    const fixture = this.graphicsCombatCover
    if (!fixture) return
    this.graphicsCombatCover = null
    this.generatedWorld.collision.removeCollider(fixture.colliderId)
    this.removeActorById(fixture.actorId)
    this.scene.remove(fixture.wall)
    fixture.wall.geometry.dispose()
    const material = fixture.wall.material
    if (Array.isArray(material)) {
      for (const entry of material) entry.dispose()
    } else {
      material.dispose()
    }
  }

  private generatedRegionIdAt(x: number, z: number): string | null {
    const regionId = this.generatedWorld.getRegionIdAt(x, z)
    return regionId === undefined ? null : String(regionId)
  }

  private clampWorldPosition(position: THREE.Vector3, radius = 0): void {
    const bounds = this.generatedWorld.bounds
    position.x = THREE.MathUtils.clamp(
      position.x,
      bounds.minX + radius,
      bounds.maxX - radius,
    )
    position.z = THREE.MathUtils.clamp(
      position.z,
      bounds.minZ + radius,
      bounds.maxZ - radius,
    )
  }

  private isWithinWorldBounds(x: number, z: number, margin = 0): boolean {
    const bounds = this.generatedWorld.bounds
    return (
      x >= bounds.minX - margin &&
      x <= bounds.maxX + margin &&
      z >= bounds.minZ - margin &&
      z <= bounds.maxZ + margin
    )
  }

  private createRegionDelta(regionId: string): RegionDelta {
    return {
      version: REGION_DELTA_VERSION,
      regionId,
      revision: 0,
      clearedEncounterIds: [],
      defeatedActorIds: [],
      removedPropIds: [],
      collectedLootIds: [],
      completedInteractionIds: [],
      completedEventIds: [],
      chronicle:
        this.chronicleRegions.get(regionId) ??
        createRegionChronicleState(
          this.generatedBlueprint.regions.find(
            (region) => String(region.id) === regionId,
          )?.territory ?? 'neutral',
        ),
      state: {},
    }
  }

  private mutateGeneratedRegionDelta(
    regionId: string,
    mutation: (delta: RegionDelta) => void,
  ): void {
    const source =
      this.generatedWorld.regions.getSavedDelta(regionId) ??
      this.createRegionDelta(regionId)
    const delta: RegionDelta = {
      ...source,
      clearedEncounterIds: [...source.clearedEncounterIds],
      defeatedActorIds: [...source.defeatedActorIds],
      removedPropIds: [...source.removedPropIds],
      collectedLootIds: [...source.collectedLootIds],
      completedInteractionIds: [...source.completedInteractionIds],
      completedEventIds: [...source.completedEventIds],
      chronicle: cloneRegionChronicleState(source.chronicle),
      state: { ...source.state },
    }
    mutation(delta)
    delta.revision += 1
    delta.clearedEncounterIds.sort()
    delta.defeatedActorIds.sort()
    delta.collectedLootIds.sort()
    delta.completedInteractionIds.sort()
    if (!this.generatedWorld.regions.applyRegionDelta(regionId, delta)) {
      throw new Error(`Could not update generated region delta: ${regionId}`)
    }
  }

  /**
   * W3-3 — the generated plan as this run first staged it. The generator's plan remains the
   * immutable base, so an ownership change can validate and discard an old composition.
   */
  private runtimeEncounterPlan(
    plan: GeneratedEncounterPlan,
  ): GeneratedEncounterPlan {
    this.stagedEncounterPlans ??= new Map()
    const staged = this.stagedEncounterPlans.get(plan.encounterId)
    if (staged) return staged
    this.encounterCompositions ??= createEncounterCompositions()
    const restored = applyStoredEncounterComposition(
      this.encounterCompositions,
      plan,
      this.generatedBlueprint.seed,
      this.faction,
    )
    if (restored) {
      this.stagedEncounterPlans.set(plan.encounterId, restored)
      return restored
    }
    return plan
  }

  /** The first materialisation fixes a hostile non-boss pack's roles for the rest of the run. */
  private stageGeneratedEncounterPlan(
    plan: GeneratedEncounterPlan,
  ): GeneratedEncounterPlan {
    const existing = this.runtimeEncounterPlan(plan)
    if (existing !== plan) return existing
    this.encounterCompositions ??= createEncounterCompositions()
    this.stagedEncounterPlans ??= new Map()
    const result = stageEncounterComposition(
      this.encounterCompositions,
      plan,
      this.generatedBlueprint.seed,
      this.faction,
      this.threatTier,
      this.protectedEncounterCompositionIds(),
    )
    if (result.evictedEncounterId) {
      this.stagedEncounterPlans.delete(result.evictedEncounterId)
    }
    if (result.entry) {
      this.stagedEncounterPlans.set(plan.encounterId, result.plan)
    } else if (result.overflow && !this.encounterCompositionOverflowNoticed) {
      this.encounterCompositionOverflowNoticed = true
      this.callbacks.onNotice(
        ENCOUNTER_COMPOSITIONS_CAP_WARNING,
        'warning',
      )
    }
    return result.plan
  }

  private protectedEncounterCompositionIds(): Set<string> {
    const protectedIds = remnantEncounterIds(
      this.encounterRemnants ?? createEncounterRemnants(),
    )
    for (const actor of this.actors ?? []) {
      if (
        actor.alive &&
        actor.generatedEncounterId &&
        actor.eventOwnerId === null &&
        actor.hp < actor.maxHp
      ) {
        protectedIds.add(actor.generatedEncounterId)
      }
    }
    return protectedIds
  }

  private runtimeEncounterPlansIn(
    regionId: string,
  ): GeneratedEncounterPlan[] {
    return (this.generatedEncounterPlans?.get(regionId) ?? [])
      .map((plan) => this.runtimeEncounterPlan(plan))
  }

  /**
   * W3-4 — the plan an actor's remnant is kept against: one of the generator's own packs in its
   * square. Not the player's finale, whose bodies `FinaleDirector` saves, nor a caravan beat's or
   * an event's actors, nor a soldier a commander called, which keep their own rules.
   */
  private remnantPlanFor(actor: Actor): GeneratedEncounterPlan | null {
    const regionId = actor.generatedRegionId
    const encounterId = actor.generatedEncounterId
    if (!regionId || !encounterId || !actor.generatedSpawnId || actor.eventOwnerId !== null) return null
    if (encounterId === this.finale?.identity.encounterId) return null
    const base = (this.generatedEncounterPlans?.get(regionId) ?? []).find(
      (plan) => plan.encounterId === encounterId,
    ) ?? null
    return base ? this.runtimeEncounterPlan(base) : null
  }

  /**
   * W3-4 — a living member leaving the field, for whatever reason — its square streamed out, the
   * budget made it yield, it stepped back for a staging — leaves its wounds with its pack.
   */
  private captureEncounterRemnant(actor: Actor): void {
    if (!actor.alive || !actor.generatedSpawnId || !this.encounterRemnants) return
    const plan = this.remnantPlanFor(actor)
    if (plan) noteRemnantDeparture(this.encounterRemnants, plan, actor.generatedSpawnId, actor.hp, actor.maxHp)
  }

  /** W3-4 — the remnants a save carries: the ledger, and the wounds of every member on the field. */
  private serializeEncounterRemnantsForSave(): EncounterRemnantsSave {
    const live: LiveRemnantBody[] = []
    for (const actor of this.actors) {
      if (!actor.alive || !actor.generatedSpawnId) continue
      const plan = this.remnantPlanFor(actor)
      if (plan) live.push({ plan, spawnId: actor.generatedSpawnId, health: actor.hp, maxHealth: actor.maxHp })
    }
    // Read defensively: headless fixtures build a partial engine.
    return serializeEncounterRemnants(this.encounterRemnants ?? createEncounterRemnants(), live)
  }

  /**
   * W3-4 — the saved remnants, held to this world. A save from before W3-4 has none, and every
   * pack it met is fielded whole, as it was then. A block that cannot be trusted is dropped with
   * a warning, and so is a remnant this world could not have written; a square the chronicle
   * gave to another side since fields its new owners fresh, without a word.
   */
  private restoreEncounterRemnants(
    value: unknown,
    compositionValue?: unknown,
  ): void {
    const restored = normalizeEncounterRemnants(value)
    const compositionRestore = normalizeEncounterCompositions(
      compositionValue,
    )
    this.encounterRemnants = restored.remnants
    this.encounterCompositions = compositionRestore.compositions
    this.stagedEncounterPlans = new Map()

    const basePlans = new Map<string, GeneratedEncounterPlan>()
    for (const list of this.generatedEncounterPlans.values()) {
      for (const plan of list) basePlans.set(plan.encounterId, plan)
    }
    let compositionDropped = 0
    for (const encounterId of [
      ...this.encounterCompositions.entries.keys(),
    ]) {
      const plan = basePlans.get(encounterId)
      const cleared =
        plan !== undefined &&
        (
          this.generatedWorld.regions
            .getSavedDelta(String(plan.regionId))
            ?.clearedEncounterIds.includes(encounterId) ??
          false
        )
      if (
        !plan ||
        plan.kind === 'boss' ||
        !plan.hostileToPlayer ||
        cleared
      ) {
        this.encounterCompositions.entries.delete(encounterId)
        compositionDropped += 1
        continue
      }
      const staged = applyStoredEncounterComposition(
        this.encounterCompositions,
        plan,
        this.generatedBlueprint.seed,
        this.faction,
      )
      if (staged) {
        this.stagedEncounterPlans.set(plan.encounterId, staged)
      } else {
        compositionDropped += 1
      }
    }

    const protectedIds = remnantEncounterIds(restored.remnants)
    for (const encounterId of protectedIds) {
      if (this.stagedEncounterPlans.has(encounterId)) continue
      const plan = basePlans.get(encounterId)
      const signature = savedRemnantSignature(
        restored.remnants,
        encounterId,
      )
      if (!plan || !signature) continue
      const recovered = recoverEncounterCompositionFromRemnant(
        this.encounterCompositions,
        plan,
        signature,
        this.generatedBlueprint.seed,
        this.faction,
        protectedIds,
      )
      if (recovered?.entry) {
        this.stagedEncounterPlans.set(encounterId, recovered.plan)
      }
    }

    const plans = new Map<string, GeneratedEncounterPlan>()
    for (const [encounterId, plan] of basePlans) {
      plans.set(
        encounterId,
        this.stagedEncounterPlans.get(encounterId) ?? plan,
      )
    }
    const reconciled = reconcileEncounterRemnants(restored.remnants, {
      plan: (encounterId) => plans.get(encounterId),
      cleared: (encounterId) => {
        const plan = plans.get(encounterId)
        return plan !== undefined &&
          (this.generatedWorld.regions.getSavedDelta(String(plan.regionId))?.clearedEncounterIds
            .includes(encounterId) ?? false)
      },
      finale: (encounterId) => encounterId === this.finale.identity.encounterId,
    })
    if (restored.rejected || reconciled.dropped > 0) {
      this.callbacks.onNotice(ENCOUNTER_REMNANTS_SAVE_WARNING, 'warning')
    }
    if (compositionRestore.rejected || compositionDropped > 0) {
      this.callbacks.onNotice(
        ENCOUNTER_COMPOSITIONS_SAVE_WARNING,
        'warning',
      )
    }
  }

  private recordGeneratedActorDeath(actor: Actor): void {
    const regionId = actor.generatedRegionId
    const encounterId = actor.generatedEncounterId
    if (!regionId || !encounterId) return
    const spawnId = actor.generatedSpawnId
    const ownedFinale = finaleOwnsActor(this.finale.identity, actor)
    // W3-4 — the fallen stay fallen when their square streams back in, and after a continue.
    const remnantPlan = this.remnantPlanFor(actor)
    if (remnantPlan && spawnId && this.encounterRemnants) {
      noteRemnantFall(this.encounterRemnants, remnantPlan, spawnId)
    }
    if ((actor.generatedUnique || ownedFinale) && spawnId) {
      this.mutateGeneratedRegionDelta(regionId, (delta) => {
        if (!delta.defeatedActorIds.includes(spawnId)) {
          delta.defeatedActorIds.push(spawnId)
        }
      })
    }
    const finalNode = this.generatedBlueprint.objectives[this.faction].nodes.find(
      (node) => node.id === this.finale.identity.objectiveId,
    )
    const finaleDefeated = ownedFinale && recordFinaleDeath(
      this.finale, actor, finalNode !== undefined && this.generatedPrerequisitesDone(finalNode),
    )
    if (finaleDefeated) {
      this.clearFinaleThreats()
      for (const escort of [...this.actors]) {
        if (escort !== actor && finaleOwnsActor(this.finale.identity, escort)) this.removeActorById(escort.id)
      }
      this.mutateGeneratedRegionDelta(regionId, (next) => {
        if (!next.clearedEncounterIds.includes(encounterId)) next.clearedEncounterIds.push(encounterId)
      })
      this.callbacks.onNotice(describeFinaleDefeat(this.finale.identity.profile), 'success')
    }
    if (actor.generatedObjectiveId && (!ownedFinale || finaleDefeated)) {
      const node = this.generatedBlueprint.objectives[this.faction].nodes.find(
        (candidate) => candidate.id === actor.generatedObjectiveId,
      )
      if (node) this.completeGeneratedObjective(node)
    }
    const hasLivingActor = this.actors.some(
      (candidate) =>
        candidate !== actor &&
        candidate.alive &&
        candidate.generatedRegionId === regionId &&
        candidate.generatedEncounterId === encounterId,
    )
    if (hasLivingActor) return
    const basePlan = (this.generatedEncounterPlans.get(regionId) ?? []).find(
      (candidate) => candidate.encounterId === encounterId,
    )
    const plan = basePlan ? this.runtimeEncounterPlan(basePlan) : undefined
    const activationSpawns = this.generatedActivationSpawns.get(regionId)
    if (
      plan &&
      activationSpawns &&
      !plan.spawns.every((spawn) => activationSpawns.has(spawn.id))
    ) {
      return
    }
    // W1-6 — a pack that stepped back to make room was not beaten. While any of it is away
    // the encounter is not cleared, whoever happens to fall last.
    if (plan && this.isEncounterParked(regionId, plan)) return
    this.mutateGeneratedRegionDelta(regionId, (delta) => {
      if (!delta.clearedEncounterIds.includes(encounterId)) {
        delta.clearedEncounterIds.push(encounterId)
      }
    })
    // W3-4 — beaten: nothing of it is left to remember.
    if (this.encounterRemnants) forgetRemnant(this.encounterRemnants, encounterId)
    if (this.encounterCompositions) {
      forgetEncounterComposition(
        this.encounterCompositions,
        encounterId,
      )
    }
    this.stagedEncounterPlans?.delete(encounterId)
  }

  private syncGeneratedRegions(): void {
    const nextRegions = new Set(
      this.generatedWorld.regions.getSimulatedRegionIds().map(String),
    )
    const navigationSignature = `${this.generatedWorld.regions
      .getVisibleRegionIds()
      .map(String)
      .sort()
      .join('|')}::${[...nextRegions].sort().join('|')}`
    if (navigationSignature !== this.generatedNavigationRegionSignature) {
      this.generatedNavigationRegionSignature = navigationSignature
      this.generatedNavigationCache.clear()
    }
    for (const regionId of this.simulatedGeneratedRegions) {
      if (nextRegions.has(regionId)) continue
      if (regionId === this.finale.identity.regionId) {
        suspendFinale(this.finale)
        this.clearFinaleThreats()
      }
      for (const actor of [...this.actors]) {
        if (
          actor.generatedRegionId === regionId &&
          !isSquadMember(actor, this.faction) &&
          (actor.generatedEncounterId !== null || actor.eventOwnerId === null)
        ) {
          this.removeActorById(actor.id)
        }
      }
      this.generatedActivationSpawns.delete(regionId)
      // W1-6 — a pack that stepped back leaves with its square, and comes back with it once.
      this.parkedGeneratedSpawns?.delete(regionId)
      this.parkedPacksCalledHome?.delete(regionId)
    }
    this.simulatedGeneratedRegions.clear()
    const orderedRegions = [...nextRegions].sort((left, right) =>
      Number(right === this.finale.identity.regionId) - Number(left === this.finale.identity.regionId))
    for (const regionId of orderedRegions) {
      this.simulatedGeneratedRegions.add(regionId)
      if (!this.generatedActivationSpawns.has(regionId)) {
        this.generatedActivationSpawns.set(regionId, new Set())
      }
      this.returnParkedPacks(regionId)
      this.spawnGeneratedRegionEncounters(regionId)
    }
    if (this.getSquadResourceState().pending.length > 0) {
      this.materializePendingSquadReinforcements()
    }
  }

  private restoreGeneratedCompanions(
    companions: readonly RunCompanionState[],
  ): void {
    for (const companion of [...companions].sort((left, right) => left.id.localeCompare(right.id))) {
      if (companion.health <= 0) continue
      if (this.actors.some((actor) => actor.id === companion.id)) continue
      if (!this.reserveActorSlots('squad', 1)) break
      const actor = this.spawnActor(
        this.faction,
        companion.role,
        companion.worldPosition[0],
        companion.worldPosition[2],
        this.actorSequence,
        {
          budget: 'squad',
          objectiveEligible: false,
          squadEligible: true,
          generatedRegionId: null,
          hostileToPlayer: false,
          appearanceId: companion.id,
        },
      )
      actor.id = companion.id
      actor.maxHp = companion.maxHealth
      actor.hp = Math.min(companion.maxHealth, companion.health)
      this.assignSquadSlot(actor, companion.formationSlot)
      const legacySequence = /-(\d+)$/.exec(companion.id)
      const sequence = legacySequence ? Number(legacySequence[1]) : -1
      if (Number.isInteger(sequence) && sequence >= 0 && sequence <= 0xffffffff) {
        this.actorSequence = Math.max(this.actorSequence, sequence + 1)
      }
      actor.home.copy(actor.mesh.position)
      actor.wanderTarget.copy(actor.mesh.position)
      if (actor.role === 'captive') {
        const weapon = actor.mesh.getObjectByName('weapon')
        if (weapon) weapon.visible = true
        // A restored companion was rescued before the save was written, so it must
        // come back armed *and* untied.
        this.unbindActorArms(actor)
      }
    }
  }

  private spawnGeneratedStartingSquad(): void {
    for (const [index, member] of getStartingSquad(this.faction).entries()) {
      const id = startingSquadIdentity(this.faction, index)
      if (this.actors.some((actor) => actor.id === id)) continue
      if (!this.reserveActorSlots('squad', 1)) break
      const radius = this.actorColliderRadiusForRole(member.role)
      const desired = {
        x: this.player.position.x + member.offsetX,
        z: this.player.position.z + member.offsetZ,
      }
      const position = findSquadWalkablePosition(desired, (point) =>
        this.isWalkablePosition(point.x, point.z, radius) &&
        (this.isMovementPathClear(point.x, point.z, this.player.position.x, this.player.position.z, radius) ||
          this.generatedWorld.findPath(point, this.player.position) !== null), 8)
      if (!position) throw new Error(`No reachable starting position for companion ${id}`)
      const actor = this.spawnActor(
        this.faction,
        member.role,
        position.x,
        position.z,
        this.actorSequence,
        {
          budget: 'squad',
          objectiveEligible: false,
          squadEligible: true,
          generatedRegionId: null,
          hostileToPlayer: false,
          appearanceId: id,
        },
      )
      actor.id = id
      this.assignSquadSlot(actor)
      actor.home.copy(actor.mesh.position)
      actor.wanderTarget.copy(actor.mesh.position)
    }
  }

  private assignSquadSlot(actor: Actor, preferred?: number): void {
    if (!isSquadMember(actor, this.faction)) return
    const occupied = new Set(this.actors
      .filter((other) => other !== actor && isSquadMember(other, this.faction))
      .flatMap((other) => other.squadSlot === null ? [] : [other.squadSlot]))
    actor.squadSlot = isSquadSlot(preferred) && !occupied.has(preferred)
      ? preferred : allocateSquadSlot(actor.id, occupied)
  }

  private restoreGeneratedLoot(state: SerializableState | undefined): void {
    const pendingLoot = state?.pendingLoot
    if (!Array.isArray(pendingLoot)) return
    const labels: Record<LootRewardKind, string> = {
      coins: 'Звонкая мелочь',
      medicine: 'Пузырёк знахаря',
      whetstone: 'Точильный камень',
    }
    for (const value of pendingLoot.slice(0, LOOT_MAX_ACTIVE)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const rewardValue = value.reward
      const position = value.position
      if (
        !rewardValue ||
        typeof rewardValue !== 'object' ||
        Array.isArray(rewardValue) ||
        !Array.isArray(position) ||
        position.length !== 3
      ) {
        continue
      }
      const kind =
        rewardValue.kind === 'coins' ||
        rewardValue.kind === 'medicine' ||
        rewardValue.kind === 'whetstone'
          ? rewardValue.kind
          : null
      const rarity =
        rewardValue.rarity === 'common' ||
        rewardValue.rarity === 'uncommon' ||
        rewardValue.rarity === 'rare' ||
        rewardValue.rarity === 'legendary'
          ? rewardValue.rarity
          : null
      const amount = rewardValue.amount
      const [x, y, z] = position
      if (
        !kind ||
        !rarity ||
        typeof amount !== 'number' ||
        !Number.isFinite(amount) ||
        amount <= 0 ||
        typeof x !== 'number' ||
        !Number.isFinite(x) ||
        typeof y !== 'number' ||
        !Number.isFinite(y) ||
        typeof z !== 'number' ||
        !Number.isFinite(z)
      ) {
        continue
      }
      const pickup = this.lootPickups.find((candidate) => !candidate.active)
      if (!pickup) break
      pickup.reward = { kind, rarity, amount, label: labels[kind] }
      pickup.state = 'idle'
      pickup.velocity.set(0, 0, 0)
      pickup.age = 0
      pickup.idleAge = 0
      pickup.active = true
      pickup.serial = ++this.lootSequence
      pickup.root.position.set(x, y, z)
      pickup.root.visible = true
      this.configureLootVisual(pickup)
      pickup.tokenRoot.scale.setScalar(1)
    }
  }

  private spawnGeneratedRegionEncounters(regionId: string): void {
    const delta =
      this.generatedWorld.regions.getSavedDelta(regionId) ??
      this.createRegionDelta(regionId)
    const activationSpawns = this.generatedActivationSpawns.get(regionId)
    if (!activationSpawns) return
    const graph = this.generatedBlueprint.objectives[this.faction]
    const finalNode = graph.nodes.find((node) => node.id === graph.finalNodeId)
    const finalReady = finalNode ? this.generatedPrerequisitesDone(finalNode) : false
    const finaleSiteId = this.generatedBlueprint.finales[this.faction]
    const startSiteId = this.generatedBlueprint.starts[this.faction]
    const startRegionId = this.generatedBlueprint.sites.find(
      (site) => site.id === startSiteId,
    )?.regionId
    const finalEncounterId = this.generatedBlueprint.encounters.find(
      (encounter) =>
        encounter.kind === 'boss' &&
        encounter.siteId === finaleSiteId,
    )?.id
    reconcileFinale(this.finale, this.finaleAuthority())
    // W3-4 — read defensively: headless fixtures build a partial engine.
    const remnants = this.encounterRemnants ?? null
    const orderedPlans = [...(this.generatedEncounterPlans.get(regionId) ?? [])].sort(
      (left, right) => Number(right.encounterId === finalEncounterId) - Number(left.encounterId === finalEncounterId),
    )
    for (const basePlan of orderedPlans) {
      if (delta.clearedEncounterIds.includes(basePlan.encounterId)) continue
      if (regionId === startRegionId && basePlan.kind !== 'boss') continue
      const isFinalEncounter = basePlan.encounterId === finalEncounterId
      if (isFinalEncounter && (!finalReady || this.finale.defeated)) continue
      if (this.shouldDeferGeneratedEncounter(basePlan, activationSpawns)) continue
      const plan = this.stageGeneratedEncounterPlan(basePlan)
      for (const spawn of plan.spawns) {
        if (activationSpawns.has(spawn.id)) continue
        if (isFinalEncounter && !finaleCanSpawn(this.finale, spawn.id)) {
          activationSpawns.add(spawn.id)
          continue
        }
        if (this.actors.some((actor) => actor.generatedSpawnId === spawn.id)) {
          activationSpawns.add(spawn.id)
          continue
        }
        if (spawn.unique && delta.defeatedActorIds.includes(spawn.id)) {
          activationSpawns.add(spawn.id)
          continue
        }
        // W3-4 — a member that fell on an earlier visit is done, like a defeated unique.
        if (!isFinalEncounter && remnants && isRemnantFallen(remnants, plan, spawn.id)) {
          activationSpawns.add(spawn.id)
          continue
        }
        // Reserve only once this spawn is actually going to happen: reserving can make
        // lower-priority categories give up actors, and nothing should die for a slot
        // that is then skipped.
        if (!this.reserveActorSlots('campaign', 1)) return
        const savedBody = isFinalEncounter ? finaleSavedBody(this.finale, spawn.id) : null
        const ownedBoss = isFinalEncounter && spawn.id === this.finale.identity.bossId
        const actor = this.spawnActor(
          spawn.faction,
          spawn.role,
          savedBody?.x ?? spawn.worldX,
          savedBody?.z ?? spawn.worldZ,
          this.actorSequence++,
          {
            budget: 'campaign',
            objectiveEligible: spawn.objectiveEligible,
            squadEligible: false,
            generatedRegionId: regionId,
            generatedEncounterId: plan.encounterId,
            generatedSpawnId: spawn.id,
            generatedObjectiveId:
              spawn.objective && isFinalEncounter ? graph.finalNodeId : null,
            generatedUnique: spawn.unique,
            hostileToPlayer: plan.hostileToPlayer,
            healthScale: cappedEncounterHealthScale(
              this.enemyHealthMultiplier(spawn.faction),
              plan.difficulty,
              plan.hostileToPlayer,
            ),
            ...(ownedBoss ? { finaleProfile: this.finale.identity.profile } : {}),
          },
        )
        if (ownedBoss && !savedBody) {
          actor.maxHp = Math.round(FINALE_PROFILES[this.faction].health * this.enemyHealthMultiplier(actor.allegiance))
          actor.hp = actor.maxHp
        }
        if (savedBody) {
          actor.maxHp = savedBody.maxHealth
          actor.hp = savedBody.health
          actor.mesh.rotation.y = savedBody.heading
          actor.attackCooldown = savedBody.cooldown
          if (ownedBoss && Math.hypot(actor.mesh.position.x - savedBody.x, actor.mesh.position.z - savedBody.z) > 0.1) {
            interruptFinale(this.finale)
          }
        }
        // W3-4 — a survivor comes back to its post as the same body: the maximum it had and the
        // health it left with. Taken only now that the slot was granted, so no wound is lost.
        const wound = !isFinalEncounter && remnants ? takeRemnantWound(remnants, plan, spawn.id) : null
        if (wound) {
          actor.maxHp = wound.maxHealth
          actor.hp = Math.min(wound.health, wound.maxHealth)
          this.drawActorHealthBar(actor)
        }
        if (isFinalEncounter) {
          actor.home.set(
            this.finale.identity.arena.x, actor.mesh.position.y, this.finale.identity.arena.z,
          )
          this.captureFinaleActor(actor)
          this.drawActorHealthBar(actor)
        }
        actor.playerAggro = plan.hostileToPlayer
        activationSpawns.add(spawn.id)
      }
    }
  }

  private shouldDeferGeneratedEncounter(
    plan: GeneratedEncounterPlan,
    activationSpawns: ReadonlySet<string>,
  ): boolean {
    if (plan.kind === 'boss' || plan.spawns.some((spawn) => spawn.objective || spawn.objectiveEligible)) {
      return false
    }
    // W2-2 — every unsettled beat keeps ordinary encounters off its cart lane, as the bridge did.
    const beats = this.caravanBeatEntries().filter((entry) => entry.plan.regionId === plan.regionId)
    if (beats.length === 0) return false
    const started = plan.spawns.some((spawn) =>
      activationSpawns.has(spawn.id) ||
      this.actors.some((actor) =>
        actor.generatedEncounterId === plan.encounterId &&
        actor.generatedSpawnId === spawn.id))
    if (started) return false
    return plan.spawns.some((spawn) => beats.some((entry) =>
      caravanBeatReservesStagingPoint(entry.plan, entry.state, { x: spawn.worldX, z: spawn.worldZ })))
  }

  private refreshGeneratedCameraObstacles(): void {
    const signature = this.generatedWorld.regions
      .getVisibleRegionIds()
      .map(String)
      .sort()
      .join('|')
    if (signature === this.generatedCameraRegionSignature) return
    this.generatedCameraRegionSignature = signature
    this.cameraObstacles.length = 0
    if (this.generatedWorld.legacySight) this.generatedWorld.collectLegacySightSources(this.cameraObstacles)
    else this.collectCameraObstacles(
      this.scene.children.filter(
        (child) => child.userData.generatedWorldRegionId !== undefined,
      ),
    )
    this.applyChronicleRazedVisuals()
  }

  private placeGeneratedCaravan(): void {
    const path = this.generatedBlueprint.criticalPaths[this.faction]
    const startRegion = this.generatedWorld.getRegionCenter(path.regionIds[0])
    const destinationRegion = this.generatedWorld.getRegionCenter(
      path.regionIds[1] ?? path.regionIds[0],
    )
    const fallback = this.generatedWorld.getStartPosition(this.faction)
    const start = startRegion ?? fallback
    const destination = destinationRegion ?? fallback
    this.generatedCaravanTravelDirection
      .set(destination.x - start.x, destination.z - start.z)
      .normalize()
    if (this.generatedCaravanTravelDirection.lengthSq() === 0) {
      this.generatedCaravanTravelDirection.set(1, 0)
    }
    this.generatedCaravanPatrolStart.set(
      start.x +
        this.generatedCaravanTravelDirection.x * GENERATED_CARAVAN_PATROL_NEAR,
      0,
      start.z +
        this.generatedCaravanTravelDirection.y * GENERATED_CARAVAN_PATROL_NEAR,
    )
    this.generatedCaravanPatrolEnd.set(
      start.x +
        this.generatedCaravanTravelDirection.x * GENERATED_CARAVAN_PATROL_FAR,
      0,
      start.z +
        this.generatedCaravanTravelDirection.y * GENERATED_CARAVAN_PATROL_FAR,
    )
    this.clampWorldPosition(
      this.generatedCaravanPatrolStart,
      GENERATED_CARAVAN_COLLIDER_RADIUS,
    )
    this.clampWorldPosition(
      this.generatedCaravanPatrolEnd,
      GENERATED_CARAVAN_COLLIDER_RADIUS,
    )
    this.generatedCaravanPatrolStart.y = this.groundHeightAt(
      this.generatedCaravanPatrolStart.x,
      this.generatedCaravanPatrolStart.z,
    )
    this.generatedCaravanPatrolEnd.y = this.groundHeightAt(
      this.generatedCaravanPatrolEnd.x,
      this.generatedCaravanPatrolEnd.z,
    )
    this.generatedCaravanPatrolReady =
      this.generatedCaravanPatrolStart.distanceToSquared(
        this.generatedCaravanPatrolEnd,
      ) > 1
    this.caravan.position.copy(this.generatedCaravanPatrolStart)
  }

  private projectGeneratedCaravanOntoPatrol(): void {
    if (!this.generatedCaravanPatrolReady) return
    const segmentX =
      this.generatedCaravanPatrolEnd.x - this.generatedCaravanPatrolStart.x
    const segmentZ =
      this.generatedCaravanPatrolEnd.z - this.generatedCaravanPatrolStart.z
    const lengthSquared = segmentX * segmentX + segmentZ * segmentZ
    if (lengthSquared <= 0.0001) return
    const progress = THREE.MathUtils.clamp(
      ((this.caravan.position.x - this.generatedCaravanPatrolStart.x) *
        segmentX +
        (this.caravan.position.z - this.generatedCaravanPatrolStart.z) *
          segmentZ) /
        lengthSquared,
      0,
      1,
    )
    this.caravan.position.x =
      this.generatedCaravanPatrolStart.x + segmentX * progress
    this.caravan.position.z =
      this.generatedCaravanPatrolStart.z + segmentZ * progress
  }

  /** W2-2 — every beat with its plan and its scene objects. Empty for a run without beats. */
  private caravanBeatEntries(): CaravanBeatEntry[] {
    const state = this.caravanBeats
    if (!state) return []
    // Read defensively: an engine assembled field by field for a test may have no beats.
    const plans = this.caravanBeatPlans ?? []
    const entries: CaravanBeatEntry[] = []
    for (const beat of state.beats) {
      const plan = plans.find((candidate) => candidate.id === beat.id)
      if (plan) entries.push({ plan, state: beat, runtime: this.caravanBeatRuntime?.get(beat.id) ?? null })
    }
    return entries
  }

  private caravanBeatEntry(beatId: string): CaravanBeatEntry | null {
    return this.caravanBeatEntries().find((entry) => entry.plan.id === beatId) ?? null
  }

  private initializeCaravanBeatCarts(): void {
    for (const entry of this.caravanBeatEntries()) {
      const { plan, state } = entry
      if (state.phase === 'unavailable') continue
      const cart = this.createCaravan(true)
      cart.name = `caravan-beat-cart:${plan.id}`
      cart.position.set(state.cargoX, this.groundHeightAt(state.cargoX, state.cargoZ), state.cargoZ)
      const direction = -plan.approachSign
      cart.rotation.y = Math.atan2(-plan.axis.z * direction, plan.axis.x * direction)
      this.scene.add(cart)
      this.registerNamedInteractableOutline(cart, 'cargo')
      const runtime: CaravanBeatRuntime = {
        cart,
        spawnRetryAt: 0,
        capacityNoticeShown: false,
        stalled: 0,
        lootSite: {
          claim: createCaravanClaimState(),
          cart,
          defend: plan.role === 'defend',
          isEscort: (actorId) => this.isCaravanBeatEnemy(plan.id, actorId),
          sparkle: 0,
        },
      }
      this.caravanBeatRuntime.set(plan.id, runtime)
      this.updateCaravanBeatCartAppearance({ plan, state, runtime })
      this.registerCaravanBeatCargoTarget({ plan, state, runtime })
    }
  }

  private isCaravanBeatEnemy(beatId: string, actorId: string): boolean {
    const spawnId = this.actors.find((actor) => actor.id === actorId)?.generatedSpawnId
    const state = spawnId ? this.caravanBeatEntry(beatId)?.state : undefined
    return state?.combatants.some((entry) => entry.enemy && entry.id === spawnId) ?? false
  }

  private registerCaravanBeatCargoTarget(entry: CaravanBeatEntry): void {
    const { plan, state, runtime } = entry
    const id = caravanBeatCargoTargetId(plan.id)
    if (!runtime || plan.role !== 'defend' || state.phase !== 'fighting' || state.cargoHealth <= 0) {
      this.eventPropTargets.delete(id)
      return
    }
    const existing = this.eventPropTargets.get(id)
    if (existing) {
      existing.hp = state.cargoHealth
      existing.maxHp = state.cargoMaxHealth
      existing.position = runtime.cart.position
      existing.object = runtime.cart
      return
    }
    this.eventPropTargets.set(id, {
      id,
      ownerId: caravanBeatOwnerId(plan.id),
      object: runtime.cart,
      hp: state.cargoHealth,
      maxHp: state.cargoMaxHealth,
      position: runtime.cart.position,
      attackRange: 4.4,
    })
  }

  private updateCaravanBeatCartAppearance(entry: CaravanBeatEntry): void {
    const { state, runtime } = entry
    if (!runtime) return
    const burned = state.phase === 'resolved' && state.outcome === 'burn'
    const cargo = runtime.cart.getObjectByName('cargo')
    if (cargo) {
      cargo.scale.y = state.phase === 'lost'
        ? 0.18
        : burned
          ? 0.12
          : state.phase === 'resolved' && state.outcome !== null && !isCaravanBeatLaneOutcome(state.outcome)
            ? 0.32
            : 1
    }
    runtime.cart.rotation.z = state.phase === 'lost' || burned ? 0.08 : 0
  }

  private updateCaravanBeats(delta: number): void {
    const entries = this.caravanBeatEntries()
    if (entries.length === 0) return
    const visible = this.generatedWorld.regions.getVisibleRegionIds().map(String)
    const plans = this.caravanBeatPlans ?? []
    for (const entry of entries) {
      const { plan, state, runtime } = entry
      if (!runtime || state.phase === 'unavailable') continue
      const cart = runtime.cart
      // PR B — a road beat waits for the camp's choice, and the offer not taken has gone.
      if (state.phase === 'declined' || isCaravanBeatDormant(plan, plans, this.caravanBeats)) {
        cart.visible = false
        continue
      }
      cart.visible = visible.includes(plan.regionId) && !caravanBeatCartGone(state)
      if (state.phase !== 'delivering') {
        wagonPresenter(cart)?.update(delta, 0, this.characterHeightSample)
      }
      const away = this.player.position.distanceTo(cart.position)
      const abandoned = advanceCaravanBeatAbandon(plan, state, away, delta)
      if (abandoned) {
        this.settleAbandonedCaravanBeat(entry, abandoned)
        continue
      }
      const simulated = this.simulatedGeneratedRegions.has(plan.regionId)
      if (state.phase === 'approach') {
        const waiting = away <= CARAVAN_BEAT_ACTIVATION_RADIUS && simulated
        // The road was too crowded at the last try: the cart's saved clock runs while the
        // player waits by it, and at its end the cart goes through without its fight.
        if (waiting && runtime.stagingRefused) {
          state.stagingStalled = Math.min(
            CARAVAN_BEAT_STAGING_GIVE_UP_SECONDS,
            state.stagingStalled + Math.max(0, delta),
          )
          if (state.stagingStalled >= CARAVAN_BEAT_STAGING_GIVE_UP_SECONDS) {
            this.giveUpCaravanBeatStaging(entry)
            continue
          }
        }
        if (waiting && this.elapsed >= runtime.spawnRetryAt) {
          this.materializeCaravanBeat(entry)
        }
        continue
      }
      if (
        !caravanBeatCartGone(state) &&
        simulated &&
        away <= CARAVAN_ESCORT_RANGE &&
        this.elapsed >= runtime.spawnRetryAt
      ) {
        this.materializeCaravanBeat(entry)
      }
      if (state.phase === 'fighting') {
        this.registerCaravanBeatCargoTarget(entry)
        this.refreshCaravanBeatOrders(entry)
        this.advanceCaravanBeatLoot(entry, delta, true)
        continue
      }
      this.eventPropTargets.delete(caravanBeatCargoTargetId(plan.id))
      if (state.phase === 'secured') this.advanceCaravanBeatLoot(entry, delta, false)
      else if (state.phase === 'delivering') this.updateCaravanBeatDelivery(entry, delta)
    }
  }

  /**
   * W1-2 — the claim rules on a beat's cart. While its escort (or the raiders) still stand
   * the cart is guarded; the frame they fall, a player who won the fight holds it, and after
   * that a passer-by hostile to the cart's owner can load it over the visible channel.
   */
  private advanceCaravanBeatLoot(entry: CaravanBeatEntry, delta: number, fighting: boolean): void {
    const { plan, state, runtime } = entry
    if (!runtime) return
    const step = this.advanceCaravanLoot(runtime.lootSite, delta, {
      guarded: fighting,
      escortFell: false,
      empty: false,
      quietClaim: true,
      mayLoot: (actor) => actor.alive &&
        hostile(actor.allegiance, plan.owner) &&
        !state.combatants.some((combatant) => combatant.id === actor.generatedSpawnId) &&
        !isSquadMember(actor, this.faction) &&
        !finaleOwnsActor(this.finale.identity, actor),
    })
    if (step.plundered && state.phase === 'secured') this.loseCaravanBeat(entry, 'looted')
  }

  private materializeCaravanBeat(entry: CaravanBeatEntry): boolean {
    const { plan, state, runtime } = entry
    if (!runtime || caravanBeatCartGone(state)) return false
    const missing = state.combatants.filter((combatant) =>
      !combatant.defeated &&
      !this.actors.some((actor) => actor.generatedSpawnId === combatant.id))
    if (missing.length === 0) {
      if (state.phase === 'approach') this.beginCaravanBeatFight(entry)
      return true
    }
    const placements = new Map<string, THREE.Vector3>()
    for (const combatant of missing) {
      const position = this.findCaravanBeatSpawnPosition(plan, combatant)
      if (!position) {
        if (state.phase === 'approach') {
          state.phase = 'unavailable'
          state.unavailableReason = describeCaravanBeatNoGround(plan.placement)
          state.cargoHealth = 0
          state.combatants = []
          runtime.cart.visible = false
          this.callbacks.onNotice(state.unavailableReason, 'warning')
          this.eventPropTargets.delete(caravanBeatCargoTargetId(plan.id))
          this.emitView(true)
        }
        return false
      }
      placements.set(combatant.id, position)
    }
    if (!this.requestBeatStagingRoom(missing.length)) {
      runtime.spawnRetryAt = this.elapsed + CARAVAN_BEAT_SPAWN_RETRY_SECONDS
      if (state.phase === 'approach') runtime.stagingRefused = true
      if (!runtime.capacityNoticeShown) {
        runtime.capacityNoticeShown = true
        this.callbacks.onNotice(CARAVAN_BEAT_CAPACITY_NOTICE, 'info')
      }
      return false
    }
    runtime.stagingRefused = false
    state.stagingStalled = 0

    const firstEnemy = state.combatants.find((candidate) => candidate.enemy)
    for (const combatant of missing) {
      const position = placements.get(combatant.id)
      if (!position) continue
      const attacksCargo =
        (state.phase === 'approach' || state.phase === 'fighting') &&
        plan.role === 'defend' &&
        combatant === firstEnemy
      const actor = this.spawnActor(
        combatant.allegiance,
        combatant.role,
        position.x,
        position.z,
        this.actorSequence++,
        {
          budget: 'campaign',
          objectiveEligible: false,
          squadEligible: false,
          aiMode: attacksCargo ? 'attackEventProp' : 'normal',
          eventOwnerId: caravanBeatOwnerId(plan.id),
          eventPropTargetId: attacksCargo ? caravanBeatCargoTargetId(plan.id) : null,
          generatedRegionId: plan.regionId,
          generatedEncounterId: plan.id,
          generatedSpawnId: combatant.id,
          generatedUnique: true,
          appearanceId: combatant.id,
          hostileToPlayer: combatant.enemy,
        },
      )
      if (combatant.maxHealth > 0) {
        actor.maxHp = combatant.maxHealth
        actor.hp = Math.min(combatant.maxHealth, combatant.health)
        this.drawActorHealthBar(actor)
      } else {
        combatant.maxHealth = actor.maxHp
        combatant.health = actor.hp
      }
      actor.home.copy(runtime.cart.position)
      actor.wanderTarget.copy(position)
    }
    if (state.phase === 'approach') this.beginCaravanBeatFight(entry)
    runtime.capacityNoticeShown = false
    this.registerCaravanBeatCargoTarget(entry)
    this.refreshCaravanBeatOrders(entry)
    this.emitView(true)
    return true
  }

  /**
   * The cart's fight starts. W1-1's rule holds for caravans as for contracts: a random event
   * the player is not in the middle of is stood down rather than fought over the cart.
   */
  private beginCaravanBeatFight(entry: CaravanBeatEntry): void {
    entry.state.phase = 'fighting'
    // Read defensively: an engine assembled field by field for a test has no event list.
    const interrupted = this.activeEvents ? this.playerAnchoredEvent : null
    if (
      interrupted &&
      interrupted.state === 'active' &&
      !interrupted.contractNodeId &&
      !this.isPlayerEngagedWith(interrupted)
    ) {
      this.standDownRandomEvent(interrupted, describeRandomEventStoodDownForCaravan(interrupted.title))
    }
    // PR B — the camp's caravan met first is the one taken; any other still waiting goes.
    const beats = this.caravanBeats
    if (beats && entry.plan.slot === 'offer') {
      const declined = declineOtherCaravanOffers(this.caravanBeatPlans ?? [], beats, entry.plan.id)
      for (const id of declined) {
        const other = this.caravanBeatRuntime?.get(id)
        if (other) other.cart.visible = false
      }
      if (declined.length > 0) this.callbacks.onNotice(describeCaravanOffersDeclined(this.faction), 'info')
    }
  }

  private findCaravanBeatSpawnPosition(
    plan: CaravanBeatPlan,
    combatant: CaravanBeatCombatantState,
  ): THREE.Vector3 | null {
    const authored = plan.spawnPoints.find((entry) => entry.combatantId === combatant.id)
    if (!authored) return null
    const radius = this.actorColliderRadiusForRole(combatant.role)
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const ring = attempt === 0 ? 0 : 0.8 + Math.floor((attempt - 1) / 4) * 0.8
      const angle = attempt * Math.PI * 0.5
      const x = authored.x + Math.cos(angle) * ring
      const z = authored.z + Math.sin(angle) * ring
      if (!this.isWalkablePosition(x, z, radius)) continue
      return new THREE.Vector3(x, this.groundHeightAt(x, z), z)
    }
    return null
  }

  private refreshCaravanBeatOrders(entry: CaravanBeatEntry): void {
    const { state, runtime } = entry
    if (!runtime || state.phase !== 'fighting') return
    for (const actor of this.actors) {
      const combatant = state.combatants.find((candidate) => candidate.id === actor.generatedSpawnId)
      if (!combatant || !actor.alive || actor.aiMode === 'attackEventProp') continue
      if (actor.order) {
        actor.order.kind = 'hold'
        actor.order.position.copy(runtime.cart.position)
        actor.order.timer = COMMANDER_ORDER_DURATION
      } else {
        actor.order = {
          kind: 'hold',
          position: runtime.cart.position.clone(),
          timer: COMMANDER_ORDER_DURATION,
        }
      }
    }
  }

  private captureCaravanBeatActor(actor: Actor): void {
    if (!actor.generatedSpawnId) return
    for (const entry of this.caravanBeatEntries()) {
      const combatant = entry.state.combatants.find((candidate) => candidate.id === actor.generatedSpawnId)
      if (!combatant) continue
      combatant.maxHealth = Math.max(combatant.maxHealth, actor.maxHp)
      combatant.health = actor.alive ? Math.max(0, actor.hp) : 0
      if (!actor.alive) combatant.defeated = true
      return
    }
  }

  private syncCaravanBeatCombat(): void {
    for (const entry of this.caravanBeatEntries()) {
      const { plan, state, runtime } = entry
      if (!runtime || state.phase === 'unavailable') continue
      for (const actor of this.actors) {
        if (!actor.generatedSpawnId) continue
        const combatant = state.combatants.find((candidate) => candidate.id === actor.generatedSpawnId)
        if (!combatant) continue
        combatant.maxHealth = Math.max(combatant.maxHealth, actor.maxHp)
        combatant.health = actor.alive ? Math.max(0, actor.hp) : 0
        if (!actor.alive) combatant.defeated = true
      }
      const target = this.eventPropTargets.get(caravanBeatCargoTargetId(plan.id))
      if (target) state.cargoHealth = Math.max(0, target.hp)
      state.cargoX = runtime.cart.position.x
      state.cargoZ = runtime.cart.position.z
      if (state.phase === 'delivering') {
        state.progress = caravanBeatDeliveryProgress(plan, runtime.cart.position)
      } else if (state.phase === 'resolved' && state.outcome && isCaravanBeatLaneOutcome(state.outcome)) {
        state.progress = 1
      }
      if (state.phase !== 'fighting') continue
      if (state.cargoHealth <= 0) {
        this.loseCaravanBeat(entry, 'destroyed')
        continue
      }
      if (caravanBeatRemainingEnemies(state) === 0) {
        state.phase = 'secured'
        this.eventPropTargets.delete(caravanBeatCargoTargetId(plan.id))
        this.callbacks.onNotice(describeCaravanBeatSecuredNotice(plan.role), 'success')
        this.playSound('objective')
        this.emitView(true)
      }
    }
  }

  /** The cargo is gone: destroyed in the fight, loaded by somebody else, or left too long. */
  private loseCaravanBeat(entry: CaravanBeatEntry, cause: 'destroyed' | 'looted' | 'abandoned'): void {
    const { plan, state, runtime } = entry
    state.phase = 'lost'
    state.cargoHealth = 0
    state.outcome = null
    state.rewardPaid = false
    state.abandonRemaining = null
    const market = this.writeCaravanBeatMarket(entry, 'lost')
    state.consequence = describeCaravanBeatLost(plan.role, cause, market)
    this.eventPropTargets.delete(caravanBeatCargoTargetId(plan.id))
    for (const actor of this.actors) {
      if (!state.combatants.some((combatant) => combatant.id === actor.generatedSpawnId)) continue
      actor.eventPropTargetId = null
      if (actor.aiMode === 'attackEventProp') actor.aiMode = 'normal'
    }
    if (runtime) cancelCaravanLoot(runtime.lootSite.claim)
    this.updateCaravanBeatCartAppearance(entry)
    this.callbacks.onNotice(state.consequence, 'danger', 'outcome')
    this.playSound('event')
    this.emitView(true)
  }

  /** The player left an engaged cart for `CARAVAN_BEAT_ABANDON_SECONDS`; it settles itself. */
  private settleAbandonedCaravanBeat(entry: CaravanBeatEntry, ending: CaravanBeatAbandonEnding): void {
    const { state } = entry
    if (ending === 'unattended') {
      this.resolveCaravanBeatDelivery(entry, true)
      return
    }
    // A cart whose escort is already down is not escaping anywhere: left standing, it is taken.
    if (ending === 'lost' || (ending === 'escaped' && caravanBeatRemainingEnemies(state) === 0)) {
      this.loseCaravanBeat(entry, 'abandoned')
      return
    }
    if (ending === 'release') {
      state.phase = 'resolved'
      state.outcome = 'release'
      state.rewardPaid = true
      this.applyCaravanBeatOutcome(entry, 'release', true)
      return
    }
    // A robbery the player never finished: the cart and what is left of its escort go on.
    state.phase = 'escaped'
    state.outcome = null
    state.rewardPaid = false
    const market = this.writeCaravanBeatMarket(entry, 'escaped')
    state.consequence = describeCaravanBeatEscaped(market)
    this.sendCaravanBeatOnItsWay(entry)
    this.callbacks.onNotice(state.consequence, 'warning', 'outcome')
    this.emitView(true)
  }

  /** The cart left the road with whoever was still walking beside it; nothing comes back. */
  private sendCaravanBeatOnItsWay(entry: CaravanBeatEntry): void {
    const { plan, state, runtime } = entry
    for (const actor of [...this.actors]) {
      if (!actor.alive) continue
      if (state.combatants.some((combatant) => combatant.id === actor.generatedSpawnId)) {
        this.removeActorById(actor.id)
      }
    }
    if (runtime) {
      cancelCaravanLoot(runtime.lootSite.claim)
      runtime.cart.visible = false
    }
    this.eventPropTargets.delete(caravanBeatCargoTargetId(plan.id))
  }

  private updateCaravanBeatDelivery(entry: CaravanBeatEntry, delta: number): void {
    const { plan, state, runtime } = entry
    if (!runtime || state.phase !== 'delivering' || !state.outcome || state.rewardPaid) return
    const cart = runtime.cart
    if (this.player.position.distanceTo(cart.position) > CARAVAN_BEAT_DELIVERY_ESCORT_RADIUS) {
      runtime.stalled = 0
      wagonPresenter(cart)?.update(delta, 0, this.characterHeightSample)
      return
    }
    const dx = plan.deliveryEnd.x - cart.position.x
    const dz = plan.deliveryEnd.z - cart.position.z
    const remaining = Math.hypot(dx, dz)
    if (remaining <= 0.12) {
      this.resolveCaravanBeatDelivery(entry)
      return
    }
    const requested = Math.min(remaining, Math.max(0, delta) * CARAVAN_BEAT_DELIVERY_SPEED)
    if (requested <= 0) return
    const beforeX = cart.position.x
    const beforeZ = cart.position.z
    this.moveCharacter(
      cart.position,
      dx / remaining * requested,
      dz / remaining * requested,
      GENERATED_CARAVAN_COLLIDER_RADIUS,
    )
    const movedX = cart.position.x - beforeX
    const movedZ = cart.position.z - beforeZ
    const travelled = Math.hypot(movedX, movedZ)
    cart.position.y = this.groundHeightAt(cart.position.x, cart.position.z)
    if (travelled > 0.0001) cart.rotation.y = Math.atan2(-movedZ, movedX)
    const wagon = wagonPresenter(cart)
    if (wagon) wagon.update(delta, travelled, this.characterHeightSample)
    else if (travelled > 0.0001) {
      for (const wheel of cart.getObjectsByProperty('name', 'wheel')) {
        wheel.rotation.z -= travelled / wheelRadiusOf(wheel)
      }
    }
    // A cart wedged against something the lane test did not see would otherwise wait for
    // ever beside a player doing everything right: after a few seconds it is through.
    runtime.stalled = travelled < requested * 0.2 ? runtime.stalled + delta : 0
    if (runtime.stalled >= CARAVAN_BEAT_DELIVERY_STALL_SECONDS) {
      this.resolveCaravanBeatDelivery(entry)
      return
    }
    state.cargoX = cart.position.x
    state.cargoZ = cart.position.z
    state.progress = caravanBeatDeliveryProgress(plan, cart.position)
    if (state.progress >= 0.995 && Math.hypot(
      plan.deliveryEnd.x - cart.position.x,
      plan.deliveryEnd.z - cart.position.z,
    ) <= 0.35) {
      this.resolveCaravanBeatDelivery(entry)
    }
  }

  /** The walk is over, with the player beside the cart or, `unattended`, without them. */
  private resolveCaravanBeatDelivery(entry: CaravanBeatEntry, unattended = false): void {
    const { plan, state, runtime } = entry
    if (!runtime || state.phase !== 'delivering' || !state.outcome || state.rewardPaid) return
    runtime.cart.position.set(
      plan.deliveryEnd.x,
      this.groundHeightAt(plan.deliveryEnd.x, plan.deliveryEnd.z),
      plan.deliveryEnd.z,
    )
    state.cargoX = plan.deliveryEnd.x
    state.cargoZ = plan.deliveryEnd.z
    state.progress = 1
    state.phase = 'resolved'
    state.rewardPaid = true
    state.abandonRemaining = null
    runtime.stalled = 0
    this.applyCaravanBeatOutcome(entry, state.outcome, unattended)
  }

  /**
   * Pays an outcome and writes what it did to the world, once. Every caller has already set
   * `rewardPaid`, which is what a save carries, so a continue can never pay twice.
   */
  private applyCaravanBeatOutcome(
    entry: CaravanBeatEntry,
    outcome: CaravanBeatOutcome,
    unattended: boolean,
  ): void {
    const { plan, state } = entry
    const reward = caravanBeatReward(plan, outcome)
    const gold = unattended ? 0 : reward.gold
    const rations = unattended ? 0 : reward.rations
    if (gold > 0) {
      this.gold += gold
      this.achievements.recordGoldEarned(gold)
    }
    if (rations > 0) this.generatedSupplyCount += rations
    let thinned = false
    const beats = this.caravanBeats
    if (
      reward.burnsSupply &&
      beats &&
      caravanBeatThinsGarrison(this.faction, plan, beats.garrisonThinned)
    ) {
      thinned = thinFinaleGarrison(this.finale, (spawnId) => this.isFinaleEscortOnField(spawnId)) !== null
      if (thinned) beats.garrisonThinned = true
    }
    // Counted here, where an outcome is applied exactly once, so «Грабить корованы» sees it once.
    if (caravanBeatCountsAsRobbery(outcome)) this.achievements.recordCaravanRobbed(false)
    const market = this.writeCaravanBeatMarket(entry, outcome)
    state.consequence = describeCaravanBeatOutcome({
      outcome,
      gold,
      rations,
      thinnedGarrison: thinned,
      unattended,
      market,
    })
    if (outcome === 'burn' && entry.runtime) {
      this.spawnDecal(entry.runtime.cart.position, 'scorch', 3.2)
    }
    // Sent on alone, the cart leaves the road with the soldier who was walking beside it.
    if (outcome === 'release') this.sendCaravanBeatOnItsWay(entry)
    this.updateCaravanBeatCartAppearance(entry)
    // W3-6 — a cart's ending moves the finale gate's count, so its line is never dropped; one
    // that finished without the player is still a delivery or a release, not flavour.
    this.callbacks.onNotice(
      state.consequence,
      'success',
      'outcome',
    )
    if (
      this.faction === 'guard' &&
      !unattended &&
      (outcome === 'deliver' || outcome === 'confiscate')
    ) {
      const position = entry.runtime?.cart.position ?? {
        x: state.cargoX,
        z: state.cargoZ,
      }
      this.earnSquadReinforcement({
        id: `${plan.id}:guard-reinforcement`,
        source: 'guardOrder',
        role: 'soldier',
        position: { x: position.x, z: position.z },
      })
    }
    this.playSound(gold > 0 ? 'coin' : 'objective')
    this.emitView(true)
  }

  /**
   * One beat's write to the world's market, through the chronicle's own helpers: an arrival
   * or a loss with no roll. Returns the before/after price line the outcome's words carry.
   */
  private writeCaravanBeatMarket(
    entry: CaravanBeatEntry,
    ending: CaravanBeatEnding,
  ): { regionLabel: string; before: number; after: number } | null {
    const { plan } = entry
    const write = caravanBeatMarketWrite(plan, ending)
    const regionId = plan.marketRegionId
    if (!write || !regionId) return null
    const change = caravanBeatMarketChange(
      write,
      this.chronicleRegions.get(regionId)?.supply ?? SUPPLY_BASELINE,
    )
    const idPrefix = `${CARAVAN_BEAT_CHRONICLE_PREFIX}${plan.id}`
    if (write.kind === 'arrival') {
      resolveRegionalCaravanDelivery({
        state: this.chronicleState,
        regions: this.chronicleRegions,
        idPrefix,
        regionId,
        faction: plan.owner,
        siteId: plan.marketSiteId,
      })
    } else {
      resolveRegionalCaravanLoss({
        state: this.chronicleState,
        regions: this.chronicleRegions,
        idPrefix,
        regionId: plan.regionId,
        supplyRegionId: regionId,
        faction: plan.owner,
        siteId: plan.marketSiteId,
        loss: write.amount,
      })
    }
    this.syncChronicleToRegionDeltas()
    return change ? { regionLabel: this.regionGridLabel(regionId), ...change } : null
  }

  private livingSquadCount(): number {
    return (this.actors ?? []).filter(
      (actor) => isSquadMember(actor, this.faction),
    ).length
  }

  private getSquadResourceState(): SquadResourceState {
    if (this.squadResource) return this.squadResource
    const recoverySiteIds = this.generatedBlueprint?.sites
      ?.filter((site) => site.kind === 'recovery')
      .map((site) => String(site.id)) ?? []
    this.squadResource = createSquadResourceState(recoverySiteIds)
    return this.squadResource
  }

  private materializePendingSquadReinforcements(): number {
    let joined = 0
    const resource = this.getSquadResourceState()
    for (const pending of [...resource.pending]) {
      if (this.actors.some((actor) => actor.id === pending.id)) {
        removePendingSquadReinforcement(resource, pending.id)
        continue
      }
      const radius = this.actorColliderRadiusForRole(pending.role)
      const position = findSquadWalkablePosition(
        pending.position,
        (point) => this.isWalkablePosition(point.x, point.z, radius),
        6,
      )
      if (!position || !this.reserveActorSlots('squad', 1)) continue
      const actor = this.spawnActor(
        this.faction,
        pending.role,
        position.x,
        position.z,
        this.actorSequence++,
        {
          budget: 'squad',
          objectiveEligible: false,
          squadEligible: true,
          generatedRegionId: null,
          hostileToPlayer: false,
          appearanceId: pending.id,
        },
      )
      actor.id = pending.id
      this.assignSquadSlot(actor)
      actor.home.copy(actor.mesh.position)
      actor.wanderTarget.copy(actor.mesh.position)
      removePendingSquadReinforcement(resource, pending.id)
      this.callbacks.onNotice(
        describeSquadReinforcementJoined(pending.source),
        'success',
        'outcome',
      )
      joined += 1
    }
    return joined
  }

  private earnSquadReinforcement(input: {
    id: string
    source: 'elfDefense' | 'guardOrder' | 'villainMuster'
    role: ActorRole
    position: SquadPoint
  }): boolean {
    const living = this.livingSquadCount()
    if (!queueSquadReinforcement(this.getSquadResourceState(), living, input)) {
      if (input.source !== 'villainMuster') {
        this.callbacks.onNotice(
          describeSquadReinforcementFull(input.source),
          'warning',
        )
      }
      return false
    }
    if (this.materializePendingSquadReinforcements() === 0) {
      this.callbacks.onNotice(
        describeSquadReinforcementWaiting(input.source),
        'success',
        'outcome',
      )
    }
    return true
  }

  /** The villain's press-gang: one fresh companion at the cart, up to the squad cap. */
  private recruitCaravanBeatCompanion(entry: CaravanBeatEntry): boolean {
    const { plan, runtime } = entry
    if (!runtime) return false
    const members = this.livingSquadCount()
    if (availableSquadCapacity(this.getSquadResourceState(), members) <= 0) return false
    const role: ActorRole = this.faction === 'villain' ? 'minion' : 'soldier'
    const radius = this.actorColliderRadiusForRole(role)
    const position = findSquadWalkablePosition(
      { x: runtime.cart.position.x, z: runtime.cart.position.z },
      (point) => this.isWalkablePosition(point.x, point.z, radius),
      6,
    )
    if (!position || !this.reserveActorSlots('squad', 1)) return false
    const id = `${plan.id}:recruit`
    const actor = this.spawnActor(this.faction, role, position.x, position.z, this.actorSequence++, {
      budget: 'squad',
      objectiveEligible: false,
      squadEligible: true,
      generatedRegionId: null,
      hostileToPlayer: false,
      appearanceId: id,
    })
    actor.id = id
    this.assignSquadSlot(actor)
    actor.home.copy(actor.mesh.position)
    actor.wanderTarget.copy(actor.mesh.position)
    recordImmediateSquadReinforcement(this.getSquadResourceState(), 'villainPress')
    return true
  }

  private generatedPrerequisitesDone(node: FactionObjectiveNode): boolean {
    return objectivePrerequisitesDone(node, this.objectives) &&
      (node.id !== this.generatedBlueprint.objectives[this.faction].finalNodeId ||
        this.campaignGate().finaleOpen)
  }

  /**
   * W2-2, PR B — the caravan spine's gate on the finale, asked by every campaign question the
   * engine has: readiness, the active node, the board, the finale's spawn and its completion.
   * A run without a spine is always open.
   */
  private campaignGate(): CampaignGate {
    return { finaleOpen: caravanSpineGate(this.caravanBeats ?? null).open }
  }

  private getActiveGeneratedObjective(): FactionObjectiveNode | null {
    // Roadmap 1.4 — the pinned node if it is still ready, and only then the first ready
    // one. Everything downstream reads this: the marker, the prompt, the arrival check and
    // the contract driver, so the pin moves all four together or none of them.
    return resolveActiveObjectiveNode(
      this.generatedBlueprint,
      this.faction,
      this.objectives,
      this.campaignContracts.pinnedNodeId,
      this.campaignGate(),
    )
  }

  private getReadyGeneratedObjectives(): FactionObjectiveNode[] {
    return getReadyObjectiveNodes(
      this.generatedBlueprint,
      this.faction,
      this.objectives,
      this.campaignGate(),
    )
  }

  /**
   * Roadmap 1.4 — takes on one of the ready campaign nodes, or drops the pin.
   *
   * The HUD's second write into the simulation, and the same rules as `pinRumour`: no RNG,
   * no clock. A pin that is not one of the currently ready nodes is refused rather than
   * stored, so the state can never claim a commitment to something the player cannot do.
   */
  pinObjective(nodeId: string | null): void {
    if (this.ended) return
    const ready = this.getReadyGeneratedObjectives()
    const previousId = this.campaignContracts.pinnedNodeId
    if (!pinObjective(this.campaignContracts, nodeId, ready.map((node) => node.id))) {
      return
    }
    const pinnedId = this.campaignContracts.pinnedNodeId
    if (pinnedId !== null) {
      const text = this.objectives.find((entry) => entry.id === pinnedId)?.text
      if (text) this.callbacks.onNotice(describeObjectivePinned(text), 'info')
    } else if (previousId !== null) {
      const text = this.objectives.find((entry) => entry.id === previousId)?.text
      if (text) this.callbacks.onNotice(describeObjectiveDropped(text), 'info')
    }
    this.emitView(true)
  }

  setExpeditionTarget(target: ExpeditionTargetIdentity | null): void {
    if (this.ended) return
    if (!this.expeditionPlanner.select(target, this.buildExpeditionInput())) {
      this.callbacks.onNotice(EXPEDITION_TARGET_UNAVAILABLE_NOTICE, 'warning')
      return
    }
    this.emitView(true)
  }

  setExpeditionPreference(preference: ExpeditionPreference): void {
    if (this.ended) return
    if (!this.expeditionPlanner.setPreference(preference)) {
      this.callbacks.onNotice(EXPEDITION_PREFERENCE_INVALID_NOTICE, 'warning')
      return
    }
    this.emitView(true)
  }

  /** W2-2 — charts the road to one beat in the atlas, as `trackBridgeAmbush` did for the bridge. */
  trackCaravanBeat(beatId: string): boolean {
    if (this.ended) return false
    const input = this.buildExpeditionInput()
    if (!(input.caravanBeats ?? []).some((target) => target.id === beatId) ||
      !this.expeditionPlanner.select({ kind: 'caravanBeat', id: beatId }, input)) {
      return false
    }
    this.emitView(true)
    return true
  }

  /**
   * W2-2 — the side's own verb on a secured cart. Refused unless the verb is this side's,
   * the cart's defenders are all down, and the player is standing at it; once accepted the
   * outcome is applied exactly once, or the walk begins.
   */
  chooseCaravanBeat(beatId: string, outcome: CaravanBeatOutcome): boolean {
    if (this.ended) return false
    const entry = this.caravanBeatEntry(beatId)
    if (!entry || !entry.runtime) return false
    const { plan, state, runtime } = entry
    if (!caravanBeatChoices(this.faction, plan).includes(outcome)) return false
    this.syncCaravanBeatCombat()
    if (!caravanBeatCanChoose(state, this.player.position)) return false
    if (this.actors.some((actor) =>
      actor.alive &&
      state.combatants.some((combatant) => combatant.enemy && combatant.id === actor.generatedSpawnId))) {
      return false
    }
    if (outcome === 'press' && !this.recruitCaravanBeatCompanion(entry)) {
      const members = this.livingSquadCount() + this.getSquadResourceState().pending.length
      this.callbacks.onNotice(
        members >= CARAVAN_BEAT_SQUAD_CAP ? CARAVAN_BEAT_SQUAD_FULL_NOTICE : CARAVAN_BEAT_NO_ROOM_NOTICE,
        'warning',
      )
      return false
    }

    state.outcome = outcome
    state.abandonRemaining = null
    this.eventPropTargets.delete(caravanBeatCargoTargetId(plan.id))
    cancelCaravanLoot(runtime.lootSite.claim)
    if (isCaravanBeatLaneOutcome(outcome)) {
      state.phase = 'delivering'
      state.consequence = null
      runtime.stalled = 0
      this.callbacks.onNotice(describeCaravanBeatDeliveryStarted(outcome), 'info')
      this.updateCaravanBeatCartAppearance(entry)
      this.emitView(true)
    } else {
      state.phase = 'resolved'
      state.rewardPaid = true
      this.applyCaravanBeatOutcome(entry, outcome, false)
    }
    return true
  }

  private buildExpeditionInput(): ExpeditionInput {
    const discoveredRegionIds = new Set(this.generatedWorld.discoveredRegionIds.map(String))
    const player = { x: this.player.position.x, z: this.player.position.z }
    // W2-3 — the cards time a walk as the compass would chart it, on the legs the player has now.
    const knowledge = {
      faction: this.faction, discoveredRegionIds,
      chronicleRegions: this.chronicleRegions, contestedRegionIds: this.chronicleContestedRegionIds,
    }
    const walkSpeed = PLAYER_WALK_SPEED * playerLegMobility(this.body)
    const travel = (point: { x: number; z: number }) =>
      this.expeditionPlanner.measureTravel(knowledge, player, point, walkSpeed)
    const plans = this.caravanBeatPlans ?? []
    const beats = this.caravanBeats ?? null
    // PR B — the caravan the compass follows on its own, measured by road like the cards.
    const leads = caravanSpineLeads(plans, beats, (point) => travel(point).meters)
    return {
      faction: this.faction,
      player,
      heading: this.cameraYaw,
      objectives: this.objectives,
      activeObjectiveId: this.getActiveGeneratedObjective()?.id ?? null,
      contracts: buildCampaignContractViews({
        blueprint: this.generatedBlueprint, faction: this.faction,
        objectives: this.objectives, contracts: this.campaignContracts,
        sitePosition: (id) => this.generatedWorld.getSitePosition(id) ?? null,
        championDamageBonus: this.championDamageBonus,
        travel,
        gate: this.campaignGate(),
      }),
      rumours: this.buildRumourViews(knowledge, player, walkSpeed),
      discoveredRegionIds,
      chronicleRegions: this.chronicleRegions,
      contestedRegionIds: this.chronicleContestedRegionIds,
      caravanBeats: caravanBeatExpeditionTargets(this.faction, plans, beats, travel),
      leadingCaravanBeatId: leads.leading,
      trailingCaravanBeatId: leads.trailing,
    }
  }

  /** W2-2 — the beats as the HUD reads them, from the same expedition the compass uses. */
  private buildCaravanBeatsView(expedition: ExpeditionView): CaravanBeatsView {
    const plans = this.caravanBeatPlans ?? []
    const market = plans[0]?.marketRegionId ?? null
    const player = { x: this.player.position.x, z: this.player.position.z }
    const knowledge = {
      faction: this.faction,
      discoveredRegionIds: new Set(this.generatedWorld.discoveredRegionIds.map(String)),
      chronicleRegions: this.chronicleRegions, contestedRegionIds: this.chronicleContestedRegionIds,
    }
    const walkSpeed = PLAYER_WALK_SPEED * playerLegMobility(this.body)
    return buildCaravanBeatsView({
      blueprint: this.generatedBlueprint,
      faction: this.faction,
      objectives: this.objectives,
      player,
      heading: this.cameraYaw,
      expedition,
      squadSize: this.livingSquadCount() + this.getSquadResourceState().pending.length,
      garrisonThinned: this.caravanBeats?.garrisonThinned ?? false,
      // The same question `applyCaravanBeatOutcome` asks, so the panel never over-promises.
      garrisonCanThin: this.finale
        ? finaleGarrisonThinTarget(this.finale, (spawnId) => this.isFinaleEscortOnField(spawnId)) !== null
        : false,
      marketSupply: market === null
        ? null
        : this.chronicleRegions.get(market)?.supply ?? SUPPLY_BASELINE,
      // W2-3 — the same memoised walk the contract cards quote. Read defensively: an engine
      // assembled field by field for a test may have no discovered squares.
      travel: this.generatedWorld.discoveredRegionIds
        ? (point) => this.expeditionPlanner.measureTravel(knowledge, player, point, walkSpeed)
        : undefined,
    }, plans, this.caravanBeats ?? null)
  }

  /** A palace escort standing in the world right now, which a burned cart cannot send away. */
  private isFinaleEscortOnField(spawnId: string): boolean {
    return this.actors.some((actor) => actor.alive && actor.generatedSpawnId === spawnId)
  }

  private contractCopyContext(node: FactionObjectiveNode): ContractCopyContext {
    const site = this.generatedBlueprint.sites.find(
      (candidate) => candidate.id === node.siteId,
    )
    return {
      regionLabel: this.regionGridLabel(String(node.regionId)),
      siteLabel: site ? generatedSiteLabel(site.kind) : null,
    }
  }

  /**
   * One frame of every live contract, and the whole of the fail-forward guarantee.
   *
   * Roadmap 2.1 — a **loop**, because the fork now carries a contract on each arm. Only
   * one may be on the ground at a time (`activeContractNodeId`), which is a budget rule as
   * much as a design one: two contracts' worth of actors would starve the chronicle.
   *
   * Three exits per contract, and every one of them ends with a node the player can still
   * finish:
   *
   * - the builder went down on the ground and the contract is now `active`, with its own
   *   bounded clock;
   * - the clock ran out, or the engine stood on the site for the whole start grace
   *   genuinely unable to stage the event — no chronicle room even after the game's own
   *   events made way, or no walkable ground — so the contract **fails forward**, and from
   *   that moment the node completes by walking to its site;
   * - the event resolved on its own terms, which `finishEvent` records.
   *
   * The site is one of this faction's objective sites, so `chronicleRumourReserved` already
   * keeps it out of every rumour's stake and out of every raid's reach. A contract cannot
   * burn down the place it needs.
   */
  private updateFactionContract(delta: number): void {
    for (const node of getContractNodes(this.generatedBlueprint, this.faction)) {
      this.updateContractNode(node, delta)
    }
  }

  private updateContractNode(node: FactionObjectiveNode, delta: number): void {
    const template = findContractTemplate(node.contract)
    if (!template) return
    const objective = this.objectives.find((entry) => entry.id === node.id)
    // Roadmap 2.1 — a skipped arm is finished with, so its clock stops. Without this the
    // road the player did not take would keep counting down behind them and announce its
    // own failure minutes later, which is a notice about a decision already made.
    if (!objective || objective.done || objective.skipped === true) return
    const progress = ensureContractProgress(this.campaignContracts, node)
    if (!progress || !isContractLive(progress.status)) return

    const site = this.generatedWorld.getSitePosition(node.siteId)
    const onSite =
      site !== undefined &&
      Math.hypot(
        site.x - this.player.position.x,
        site.z - this.player.position.z,
      ) <= CONTRACT_TRIGGER_RADIUS

    // The contract only *starts* on the arm the player took on, which is what makes the
    // pin a decision rather than a label. Once it is on the ground its clock runs whether
    // or not the pin moves — a fight you walked away from is still happening.
    //
    // W1-1 — and only a genuine inability to stage it spends the start grace. Standing
    // beside an arm the player did not take, waiting behind the contract already on the
    // ground and a random event of the game's own making are none of them that.
    let stalled: ContractStartBlock | null = null
    if (
      progress.status === 'offered' &&
      onSite &&
      site &&
      objectivePrerequisitesDone(node, this.objectives) &&
      this.getActiveGeneratedObjective()?.id === node.id
    ) {
      const outcome = this.startContractEvent(node, template, site)
      if (outcome === 'started') {
        this.contractWaitExplained = null
        beginContract(this.campaignContracts, node, template)
        this.callbacks.onNotice(describeContractStarted(template.id), 'warning')
        this.playSound('event')
        this.emitView(true)
        return
      }
      if (outcome === 'queued' || outcome === 'engaged') {
        this.explainContractWait(node, template, outcome)
      }
      // A wait is not a stall and not a departure: the grace is paused, neither spent nor
      // refreshed, and an `offered` contract has no other clock to run.
      if (outcome === 'queued' || outcome === 'engaged' || outcome === 'settling') return
      stalled = outcome
    } else if (this.contractWaitExplained?.nodeId === node.id) {
      this.contractWaitExplained = null
    }

    const tick = advanceContract(progress, template, delta, stalled !== null)
    if (tick.kind === 'expired' || tick.kind === 'abandoned') {
      this.failContractForward(
        node,
        template,
        tick.kind === 'expired'
          ? describeContractFailed(template.id, this.contractCopyContext(node))
          : describeContractAbandoned(
              template.id,
              this.contractCopyContext(node),
              stalled ?? 'crowded',
            ),
      )
    }
  }

  /**
   * W1-1 — says once per visit why the contract the player reached is not starting yet:
   * the other arm is still on the ground, or a random event the player is in the middle of
   * has to finish first. Nothing is spent while it waits. The running contract's clock, the
   * event's own clock, or the player walking away from the event is what bounds the wait.
   */
  private explainContractWait(
    node: FactionObjectiveNode,
    template: FactionContractTemplate,
    reason: ContractWaitReason,
  ): void {
    if (this.contractWaitExplained?.nodeId !== node.id) {
      this.contractWaitExplained = { nodeId: node.id, reasons: new Set() }
    }
    if (this.contractWaitExplained.reasons.has(reason)) return
    let message: string | null = null
    if (reason === 'engaged') {
      const event = this.playerAnchoredEvent
      message = event ? describeContractWaitsForEvent(template.id, event.title) : null
    } else {
      const runningId =
        this.activeEvents.find((event) => event.contractNodeId)?.contractNodeId ??
        this.activeContractNodeId
      const running = findContractTemplate(
        this.generatedBlueprint.objectives[this.faction].nodes.find(
          (candidate) => candidate.id === runningId,
        )?.contract,
      )
      message = running ? describeContractQueued(template.id, running.id) : null
    }
    if (!message) return
    this.contractWaitExplained.reasons.add(reason)
    this.callbacks.onNotice(message, 'info')
  }

  /**
   * Ends a contract as failed and says so, in the one sentence that matters: the payout is
   * gone and the run is not.
   */
  private failContractForward(
    node: FactionObjectiveNode,
    template: FactionContractTemplate,
    message: string,
  ): void {
    if (!resolveContract(this.campaignContracts, node.id, 'failed')) return
    if (this.activeContractNodeId === node.id) {
      const live = this.activeEvents.find((event) => event.contractNodeId === node.id)
      if (live && live.state === 'active') live.state = 'failed'
      this.activeContractNodeId = null
    }
    // `failForward` is true on every shipped template; the branch exists so the engine
    // still says something honest if a future one is not, rather than silently locking a
    // node. `tests/factionContracts.test.ts` is where the impossible case is proved to be
    // reported rather than survived.
    this.callbacks.onNotice(
      template.failForward
        ? message
        : isRandomWorldEventKind(template.eventKind)
          ? WORLD_EVENT_FAILURE_MESSAGES[template.eventKind]
          : message,
      'danger',
    )
    this.playSound('eventFail')
    this.emitView(true)
  }

  /**
   * Puts the contract's shipped builder on the ground at the objective's site.
   *
   * This is the whole of the "adapt the builders" work, and roadmap 2.1 is where it
   * finishes. Five of the ten take an optional origin and a contract passes the site
   * instead of letting them pick a ring around the player. The other five are the
   * chronicle's **located** builders, which take a `PendingMaterialization`, so a contract
   * hands them one describing its own site. Nothing about what any builder *does* changed:
   * the caravan still has its escort, the house still burns, the captive is still guarded
   * by two, the pack still comes for the homestead.
   *
   * **A builder is allowed to say no**, and five of these can — an actor budget with no
   * room, a walkable position it could not find, a beast pack that came back empty. That
   * is not a hole in the guarantee, it is the reason `startGraceSeconds` exists: the
   * contract stays `offered`, the grace runs out in front of the player, and the node
   * fails forward into an arrival.
   *
   * W1-1 — the game's own events make way for it, never the other way round. A random
   * event the player was merely near is stood down without a penalty, and the chronicle's
   * located fights are handed back farthest first when the builder needs their slots. A
   * random event the player is in the middle of is the exception: the contract waits for it
   * (`engaged`) rather than make a fight vanish under the player's blade. What is left to
   * say no is genuine, and it is named: `crowded` when the actor budget cannot be
   * reclaimed, `noGround` when the builder found nowhere to stand. Waiting behind the
   * contract already on the ground is not a no but a queue, and the running contract's
   * clock is what bounds it.
   *
   * W1-6 — and when the game's own events are not room enough, the player's own idle packs
   * out of sight step back for it (`makeRoomForStaging`). Enemies never do.
   */
  private startContractEvent(
    node: FactionObjectiveNode,
    template: FactionContractTemplate,
    site: { x: number; z: number },
  ): ContractStartOutcome {
    if (
      this.activeContractNodeId !== null ||
      this.activeEvents.some((event) => event.contractNodeId)
    ) {
      return 'queued'
    }
    const interrupted = this.playerAnchoredEvent
    // Resolved this frame and not yet paid: `updateEvents` finishes it first, and the
    // contract starts on the next frame instead of racing that payout.
    if (interrupted && interrupted.state !== 'active') return 'settling'
    // In the middle of it: the player finishes what they started, on the event's own terms.
    if (interrupted && this.isPlayerEngagedWith(interrupted)) return 'engaged'
    const required = EVENT_REQUIRED_SLOTS[template.eventKind]
    if (!this.chronicleRoomOnceEventsMakeWay(required, interrupted)) return 'crowded'
    if (interrupted) this.standDownRandomEvent(interrupted)
    this.reclaimChronicleSlotsForContract(required)
    this.makeRoomForStaging('chronicle', required)
    const origin = new THREE.Vector3(site.x, 0, site.z)
    origin.y = this.groundHeightAt(origin.x, origin.z)
    const event = this.buildContractEvent(node, template, origin)
    if (!event) return this.chronicleCapacity() < required ? 'crowded' : 'noGround'
    event.contractNodeId = node.id
    event.title = describeContractTitle(template.id)
    // The contract's clock replaces the builder's, when the builder had one at all. It is
    // the bound that makes stranding impossible, so it is never left to the event.
    event.timer = template.timeoutSeconds
    this.activeEvents.push(event)
    this.activeContractNodeId = node.id
    return 'started'
  }

  /**
   * W1-1 — ends a random player-anchored event because the player reached their contract.
   *
   * The interruption is the game's own, so the event is closed the way a save closes one:
   * it and everything it put on the ground go, no stat is written, nothing is paid or
   * failed, and the director's cooldown is floored exactly as `saveGeneratedRun` floors it,
   * without a draw from the event stream. A random event has no chronicle situation to be
   * handed back to, which is why this is a stand-down rather than a hand-back. It only ever
   * happens to an event the player is not engaged in (`isPlayerEngagedWith`).
   */
  private standDownRandomEvent(event: WorldEvent, notice?: string): void {
    this.releaseEvent(event)
    this.eventCooldown = Math.max(this.eventCooldown, this.eventCooldownRange().min)
    this.callbacks.onNotice(notice ?? describeRandomEventStoodDown(event.title), 'info')
  }

  /**
   * W1-1 — whether the player is in the middle of `event`: within
   * `EVENT_ENGAGEMENT_RADIUS` of its marker, and either they have acted on it or they
   * traded blows with one of its actors in the last `EVENT_ENGAGEMENT_WINDOW` seconds.
   *
   * Acting on it — a robbed cart, a cut rope — lasts until the event resolves, because what
   * it pays depends on terms the event keeps: the escape distance or its own clock. Every
   * event the player can act on is bounded that way. A fight lasts only while blows are
   * traded, which is what bounds the two events that have no clock, the champion and the
   * captive: walk away or stop fighting, and the contract takes over.
   */
  private isPlayerEngagedWith(event: WorldEvent): boolean {
    const away = Math.hypot(
      event.markerPos.x - this.player.position.x,
      event.markerPos.z - this.player.position.z,
    )
    if (away > EVENT_ENGAGEMENT_RADIUS) return false
    if (event.playerInteracted === true) return true
    return (
      event.playerExchangeAt !== undefined &&
      this.elapsed - event.playerExchangeAt <= EVENT_ENGAGEMENT_WINDOW
    )
  }

  private eventContributionKey(event: WorldEvent): string | null {
    if (event.contractNodeId) return `contract:${event.contractNodeId}`
    if (event.situationId) return `situation:${event.situationId}`
    return null
  }

  private markEventContribution(event: WorldEvent): void {
    event.playerContributed = true
    const key = this.eventContributionKey(event)
    if (key) markFightContribution(this.getSquadResourceState(), key)
  }

  private eventHasPlayerContribution(event: WorldEvent): boolean {
    return event.playerContributed === true ||
      hasFightContribution(this.getSquadResourceState(), this.eventContributionKey(event))
  }

  /** W1-1 — stamps the event owning `actorId`, if any, with a blow traded with the player. */
  private notePlayerExchange(actorId: string): void {
    for (const event of this.activeEvents) {
      if (!event.ownedActorIds.includes(actorId)) continue
      event.playerExchangeAt = this.elapsed
      this.markEventContribution(event)
    }
  }

  /** Chronicle slots a builder could take right now, if the categories below it yielded. */
  private chronicleCapacity(): number {
    this.actorBudget.sync(this.actorUsageByCategory())
    return this.actorBudget.capacityFor('chronicle')
  }

  /**
   * W1-1 — whether a contract could have `required` chronicle slots once the game's own
   * events made way: the interrupted random event, then every located fight that is not a
   * contract. Arithmetic on a scratch ledger, so nothing is stood down or handed back for a
   * start that would fail anyway.
   *
   * W1-6 — and the player's own packs that could step back right now.
   */
  private chronicleRoomOnceEventsMakeWay(
    required: number,
    interrupted: WorldEvent | null,
  ): boolean {
    const usage = this.actorUsageByCategory()
    for (const event of [
      ...(interrupted ? [interrupted] : []),
      ...this.locatedEvents.filter((located) => !located.contractNodeId),
    ]) {
      usage.chronicle -= this.actors.filter(
        (actor) =>
          actor.budgetCategory === 'chronicle' && event.ownedActorIds.includes(actor.id),
      ).length
    }
    const packs = this.standAsidePacks()
    if (packs.length > 0) usage.campaign -= parkableBodies(this.stagingViewer(), packs)
    const ledger = new ActorBudget()
    ledger.sync(usage)
    return ledger.capacityFor('chronicle') >= required
  }

  /** W1-1 — hands located fights back to the chronicle, farthest first, until it fits. */
  private reclaimChronicleSlotsForContract(required: number): void {
    for (const event of this.locatedEventsByDistance()) {
      if (this.chronicleCapacity() >= required) return
      if (event.contractNodeId) continue
      this.dematerializeEvent(
        event,
        describeEventHandbackForContract(this.regionGridLabel(event.regionId)),
      )
    }
  }

  /**
   * W1-6 — makes room for `count` actors of `category` for a set piece the player has
   * reached, by asking the player's **own** idle packs out of sight to step back into their
   * squares, farthest first, as many as it is short (`world/StagingRoom.ts`). Enemies never
   * step back, nor do the squad, a commander, uniques, objectives, the finale or an event's
   * actors. True when the room is there.
   *
   * Every call holds back the packs that already stepped back for
   * `STAGING_PARK_HOLD_SECONDS`, so a staging that keeps retrying keeps its room. A contract
   * asks for `chronicle`; a caravan beat that materialises into `campaign` asks the same way,
   * then reserves its slots with `reserveActorSlots`.
   */
  private makeRoomForStaging(category: ActorBudgetCategory, count: number): boolean {
    this.parkHoldUntil = Math.max(this.parkHoldUntil ?? 0, this.elapsed + STAGING_PARK_HOLD_SECONDS)
    const shortfall = count - this.stagingRoom(category)
    if (shortfall <= 0) return true
    const packs = this.standAsidePacks()
    if (packs.length === 0) return false
    const chosen = choosePacksToPark(this.stagingViewer(), packs, shortfall)
    if (!chosen) return false
    for (const pack of chosen) this.parkGeneratedPack(pack)
    return this.stagingRoom(category) >= count
  }

  /** W1-6 — what `category` could take once everything below it but a contract yielded. */
  private stagingRoom(category: ActorBudgetCategory): number {
    const pinned = createActorBudgetUsage()
    for (const actor of this.actors) {
      if (this.isContractOwnedActor(actor.id)) pinned[actor.budgetCategory] += 1
    }
    return stagingCapacity(this.actorUsageByCategory(), category, pinned)
  }

  /** W1-6 — the player's own packs in the simulated squares that might step back. */
  private standAsidePacks(): StagingPack[] {
    return gatherStagingPacks(
      this.simulatedGeneratedRegions ?? [],
      (regionId) => this.runtimeEncounterPlansIn(regionId),
      (regionId, encounterId) =>
        this.actors
          .filter(
            (actor) =>
              actor.generatedRegionId === regionId && actor.generatedEncounterId === encounterId,
          )
          .map((actor) => this.stagingBody(actor)),
    )
  }

  /** W1-6 — one body, as `StagingRoom` judges it: is it idle, and may it go at all. */
  private stagingBody(actor: Actor): StagingBody {
    return {
      alive: actor.alive,
      hostileToPlayer: actor.hostileToPlayer,
      x: actor.mesh.position.x,
      z: actor.mesh.position.z,
      busy:
        actor.targetId !== null ||
        actor.action !== null ||
        actor.playerAggro ||
        actor.aggroMemory > 0 ||
        actor.routTimer > 0 ||
        actor.rageTimer > 0 ||
        actor.retaliationTimer > 0 ||
        actor.alertTimer > 0 ||
        actor.reaction !== 'none' ||
        actor.hp < actor.maxHp ||
        actor.chargeWindup > 0 ||
        actor.chargeTimer > 0 ||
        actor.order?.kind === 'assault' ||
        actor.order?.kind === 'escort' ||
        this.caravanLootCartFor(actor) !== null,
      untouchable:
        actor.budgetCategory !== 'campaign' ||
        isSquadMember(actor, this.faction) ||
        actor.eventOwnerId !== null ||
        actor.role === 'commander' ||
        actor.generatedUnique ||
        actor.objectiveEligible ||
        actor.generatedObjectiveId !== null ||
        finaleOwnsActor(this.finale.identity, actor),
    }
  }

  /**
   * W1-6 — what the player can see: the rendered camera's horizontal view cone, read off the
   * camera itself, so the bow's aim and the shake are what is checked.
   */
  private stagingViewer(): StagingViewer {
    const forward = this.camera.getWorldDirection(new THREE.Vector3())
    return {
      player: { x: this.player.position.x, z: this.player.position.z },
      camera: { x: this.camera.position.x, z: this.camera.position.z },
      forward: { x: forward.x, z: forward.z },
      halfFov: horizontalHalfFov(this.camera.fov, this.camera.aspect),
    }
  }

  /**
   * W1-6 — one of the player's own packs steps back into its square. Its living members leave
   * the field, which is not a death: nothing drops or pays, and no defeat is recorded. Its
   * spawns stay activated, so the spawner leaves them be until they come back, and so do any
   * of its members that had not been fielded yet: the pack goes, and comes back, whole.
   */
  private parkGeneratedPack(pack: StagingPack): void {
    const basePlan = (this.generatedEncounterPlans.get(pack.regionId) ?? []).find(
      (candidate) => candidate.encounterId === pack.key,
    )
    const plan = basePlan ? this.runtimeEncounterPlan(basePlan) : null
    const activation = this.generatedActivationSpawns.get(pack.regionId)
    if (!plan || !activation || !this.parkedGeneratedSpawns) return
    let parked = this.parkedGeneratedSpawns.get(pack.regionId)
    if (!parked) {
      parked = new Set()
      this.parkedGeneratedSpawns.set(pack.regionId, parked)
    }
    for (const spawn of plan.spawns) {
      const body = this.actors.find(
        (actor) =>
          actor.generatedRegionId === pack.regionId &&
          actor.generatedEncounterId === plan.encounterId &&
          actor.generatedSpawnId === spawn.id,
      )
      if (body) {
        // The fallen stay fallen.
        if (!body.alive) continue
        this.removeActorById(body.id)
        parked.add(spawn.id)
      } else if (!activation.has(spawn.id)) {
        activation.add(spawn.id)
        parked.add(spawn.id)
      }
    }
  }

  /**
   * W1-6 — packs that stepped back come home, once no staging has asked for room for
   * `STAGING_PARK_HOLD_SECONDS`, when the whole pack fits without anyone yielding and none of
   * its stations is near the player or in sight. A player who walks up to the empty post calls
   * the pack home, and from then on only sight keeps it away (`stagingPostVisited`). Releasing
   * the spawns is all it takes: the spawner puts them back on their stations this same frame,
   * once each.
   */
  private returnParkedPacks(regionId: string): void {
    const parked = this.parkedGeneratedSpawns?.get(regionId)
    if (!parked || parked.size === 0) return
    const activation = this.generatedActivationSpawns.get(regionId)
    if (!activation) return
    const viewer = this.stagingViewer()
    for (const plan of this.runtimeEncounterPlansIn(regionId)) {
      const away = plan.spawns.filter((spawn) => parked.has(spawn.id))
      if (away.length === 0) continue
      const stations = away.map((spawn) => ({ x: spawn.worldX, z: spawn.worldZ }))
      // Noted even while the hold runs, so a visit during it still counts once it is over.
      const calledHome = this.stagingPostVisited(regionId, plan.encounterId, viewer, stations)
      if (this.elapsed < this.parkHoldUntil) continue
      if (!canReturnPack(viewer, stations, calledHome)) continue
      this.actorBudget.sync(this.actorUsageByCategory())
      if (this.actorBudget.availableFor('campaign') < away.length) continue
      for (const spawn of away) {
        parked.delete(spawn.id)
        activation.delete(spawn.id)
      }
      this.parkedPacksCalledHome?.get(regionId)?.delete(plan.encounterId)
    }
  }

  /**
   * W1-6 — the empty-post rule: whether the player has walked up to the post of a pack that
   * stepped back, within `STAGING_POST_RADIUS` of any of its stations, now or at any time since
   * it stepped back.
   */
  private stagingPostVisited(
    regionId: string,
    encounterId: string,
    viewer: StagingViewer,
    stations: readonly StagingPoint[],
  ): boolean {
    let visited = this.parkedPacksCalledHome.get(regionId)
    if (isAtPost(viewer, stations)) {
      if (!visited) {
        visited = new Set()
        this.parkedPacksCalledHome.set(regionId, visited)
      }
      visited.add(encounterId)
    }
    return visited?.has(encounterId) ?? false
  }

  /** W1-6 — whether any of this encounter is away making room. Read defensively, for tests. */
  private isEncounterParked(regionId: string, plan: GeneratedEncounterPlan): boolean {
    const parked = this.parkedGeneratedSpawns?.get(regionId)
    return parked !== undefined && plan.spawns.some((spawn) => parked.has(spawn.id))
  }

  private buildContractEvent(
    node: FactionObjectiveNode,
    template: FactionContractTemplate,
    origin: THREE.Vector3,
  ): WorldEvent | null {
    switch (template.eventKind) {
      case 'richCaravan':
        return this.startRichCaravanEvent(origin)
      case 'defendHome':
        return this.startDefendHomeEvent(origin)
      case 'rescue':
        return this.startRescueEvent(origin)
      case 'champion':
        return this.startChampionEvent(origin)
      case 'bounty':
        return this.startBountyEvent(origin)
      case 'factionRaid':
        return this.startFactionRaidEvent(this.contractSituation(node, template))
      case 'caravanAmbush':
        return this.startCaravanAmbushEvent(this.contractSituation(node, template))
      case 'warband':
        return this.startWarbandEvent(this.contractSituation(node, template))
      case 'beastRaid':
        return this.startBeastRaidEvent(this.contractSituation(node, template))
      case 'aftermath':
        return this.startAftermathEvent(this.contractSituation(node, template))
    }
  }

  /**
   * The situation a contract hands to one of the chronicle's located builders.
   *
   * A `PendingMaterialization` is normally something the chronicle *found*: a raid it had
   * already decided on, at a square it already knows the state of. A contract is the same
   * shape of fact — a thing happening at a named site in a named square — so the builders
   * need no change at all, only a caller that fills the record honestly.
   *
   * Every field is read off the world rather than invented. The attacker is a faction that
   * is genuinely not the player's, the defender is whoever actually holds the square, and
   * the beast pressure is the square's own — floored only so `planBeastPack` cannot hand
   * back an empty pack and turn a contract into a no-op the player would have to wait out.
   * The id is the node's, so one contract can never produce two situations.
   */
  private contractSituation(
    node: FactionObjectiveNode,
    template: FactionContractTemplate,
  ): PendingMaterialization {
    const regionId = String(node.regionId)
    const chronicle = this.chronicleRegions.get(regionId)
    const region = this.generatedBlueprint.regions.find(
      (candidate) => String(candidate.id) === regionId,
    )
    const defender = chronicle?.control ?? region?.territory ?? null
    return {
      id: `contract-${node.id}`,
      kind: template.eventKind as PendingMaterialization['kind'],
      regionId,
      sourceRegionId: null,
      siteId: node.siteId,
      faction: this.contractOpponentFaction(defender),
      defender,
      // `caravanAmbush` refuses a situation with no caravan on it. The id is the node's, so
      // the hand-back looks for a caravan the chronicle does not have and resolves to
      // nothing — which is the honest outcome: a contract's cart is the contract's, and the
      // chronicle's own convoys are not moved by it.
      caravanId: `contract-cart-${node.id}`,
      beastPressure: Math.max(0.6, chronicle?.beastPressure ?? 0),
      urgency: 1,
    }
  }

  /** A faction that is not the player's, preferring one that is not holding the ground. */
  private contractOpponentFaction(defender: Territory | null): Faction {
    const options = (['elf', 'guard', 'villain'] as Faction[]).filter(
      (faction) => faction !== this.faction,
    )
    return options.find((faction) => faction !== defender) ?? options[0]
  }

  private completeGeneratedObjective(node: FactionObjectiveNode): boolean {
    if (!this.generatedPrerequisitesDone(node)) return false
    if (node.id === this.finale.identity.objectiveId && !isFinaleDefeated(this.finale.identity, this.finaleAuthority())) return false
    return this.completeObjective(node.id)
  }

  private generatedInteraction() {
    const site = this.generatedWorld.findNearbySite(
      { x: this.player.position.x, z: this.player.position.z },
      6,
    )
    const node = this.getActiveGeneratedObjective()
    return {
      site,
      node,
      ...chooseGeneratedInteraction({
        site: site ?? null,
        objective: node ? {
          siteId: node.siteId, kind: node.kind,
          liveContract: node.contract !== undefined && isContractLive(getContractStatus(this.campaignContracts, node)),
        } : null,
        sabotage: Boolean(site && this.pendingSabotageAt(site.id)),
        razed: Boolean(site && this.isChronicleSiteRazed(site.id)),
        caravanDistance: this.player.position.distanceTo(this.caravan.position),
        supplyCount: this.generatedSupplyCount,
        health: this.health, maxHealth: this.maxHealth,
        rationOnBleed: this.doctrineEffects.rationOnBleed,
      }),
    }
  }

  private playerNeedsRecoveryTreatment(): boolean {
    return this.health < this.maxHealth ||
      this.stamina < this.maxStamina ||
      this.body.bleeding > 0 ||
      this.hasWounds()
  }

  private isAtVillainMusterSite(): boolean {
    if (this.faction !== 'villain' || !this.generatedWorld || !this.generatedBlueprint) {
      return false
    }
    const site = this.generatedWorld.findNearbySite(
      { x: this.player.position.x, z: this.player.position.z },
      6,
    )
    return String(site?.id ?? '') === String(this.generatedBlueprint.starts.villain)
  }

  private getVillainMusterPrompt(): string | null {
    if (!this.isAtVillainMusterSite()) return null
    const resource = this.getSquadResourceState()
    if (resource.casualties <= 0) return null
    const livingSquad = this.livingSquadCount()
    return describeVillainMusterPrompt({
      casualties: resource.casualties,
      squadSize: livingSquad + resource.pending.length,
      cap: SQUAD_RESOURCE_CAP,
      remaining: Math.max(
        0,
        VILLAIN_MUSTER_LIMIT - resource.villainMustersUsed,
      ),
    })
  }

  private handleVillainMusterInteraction(): boolean {
    const atOldFort = this.isAtVillainMusterSite()
    const livingSquad = this.livingSquadCount()
    if (!canVillainMuster({
      state: this.getSquadResourceState(),
      faction: this.faction,
      livingSquad,
      atOldFort,
    })) return false
    const earned = this.earnSquadReinforcement({
      id: 'squad:villain:muster:0',
      source: 'villainMuster',
      role: 'minion',
      position: {
        x: this.player.position.x,
        z: this.player.position.z,
      },
    })
    if (earned) this.playSound('command')
    return earned
  }

  private recoveryCompanions(): Actor[] {
    return this.actors.filter((actor) =>
      isSquadMember(actor, this.faction) &&
      canTreatCompanion({
        health: actor.hp,
        maxHealth: actor.maxHp,
        distance: squadDistance(actor.mesh.position, this.player.position),
      }))
  }

  private handleGeneratedInteraction(): boolean {
    const { site, node, kind, targetsObjective: targetsNode } = this.generatedInteraction()
    if (kind === 'ration') {
      this.generatedSupplyCount -= 1
      this.health = Math.min(this.maxHealth, this.health + 35)
      this.body.bleeding = Math.max(0, this.body.bleeding - 0.35)
      this.callbacks.onNotice(describeRationEaten(35), 'success')
      this.playSound('objective')
      return true
    }
    if (kind === 'none' || kind === 'caravan' || !site) return false
    if (kind === 'sabotage') {
      const sabotage = this.pendingSabotageAt(site.id)
      if (sabotage && markRumourActioned(
        this.chronicleCommitments,
        this.rumourContext(),
        sabotage.id,
      )) {
        this.callbacks.onNotice(SABOTAGE_DONE_NOTICE, 'success')
        this.playSound('objective')
        this.syncChronicleToRegionDeltas()
        return true
      }
      this.callbacks.onNotice(GENERATED_ACTION_UNAVAILABLE_NOTICE, 'warning')
      return true
    }

    const delta =
      this.generatedWorld.regions.getSavedDelta(site.regionId) ??
      this.createRegionDelta(String(site.regionId))
    const interacted = delta.completedInteractionIds.includes(site.id)
    const collected = delta.collectedLootIds.includes(site.id)
    if (
      (site.kind === 'shop' || site.kind === 'recovery') &&
      this.isChronicleSiteRazed(site.id)
    ) {
      this.callbacks.onNotice(describeRazedSite(site.kind), 'warning')
      // A burned shop sells nothing and a burned healer treats nobody — but the campaign
      // node here is "go and look", and the player did. Returning before
      // `completeGeneratedObjective` left an objective sited on a razeable square
      // permanently unfinishable once the chronicle got to it, which is a stranded run.
      // Roadmap 1.5 moves the optional sites around the map, so the squares an objective
      // can land on are now the squares a raid can reach; the hazard was always here and
      // the placement change is what made it reachable.
      if (targetsNode && node) {
        this.mutateGeneratedRegionDelta(String(site.regionId), (next) => {
          if (!next.completedInteractionIds.includes(site.id)) {
            next.completedInteractionIds.push(site.id)
          }
        })
        this.completeGeneratedObjective(node)
      }
      return true
    }
    if (site.kind === 'shop') {
      // Roadmap 1.6 — «Интендантский устав» freezes the scarcity surcharge. Not a smaller
      // multiplier: the rule that the multiplier exists at all stops applying, which is the
      // half of the card that pays for the upgrade shelf being empty.
      this.activeShopPriceMultiplier = this.doctrineEffects.tradeOnlyCare
        ? 1
        : getSupplyPriceMultiplier(
            this.chronicleRegions.get(String(site.regionId)),
          )
      this.callbacks.onShop()
    } else if (site.kind === 'recovery') {
      const remaining = recoveryTreatmentsRemaining(this.getSquadResourceState(), String(site.id))
      const playerTreated = this.playerNeedsRecoveryTreatment()
      const companions = this.recoveryCompanions()
      if (
        remaining > 0 &&
        (playerTreated || companions.length > 0) &&
        consumeRecoveryTreatment(this.getSquadResourceState(), String(site.id))
      ) {
        if (playerTreated) {
          this.health = Math.min(this.maxHealth, this.health + 40)
          this.stamina = this.maxStamina
          this.body.bleeding = 0
          this.healWounds()
        }
        for (const actor of companions) {
          const treatment = healCompanionHealth(
            actor.hp,
            actor.maxHp,
            RECOVERY_COMPANION_HEAL,
          )
          actor.hp = treatment.health
          actor.healthBarVisibleUntil = this.elapsed + 3.4
          this.drawActorHealthBar(actor)
        }
        this.callbacks.onNotice(
          describeRecoveryTreated(
            playerTreated,
            companions.length,
            recoveryTreatmentsRemaining(this.getSquadResourceState(), String(site.id)),
          ),
          'success',
          'outcome',
        )
        this.playSound('objective')
      } else if (remaining <= 0) {
        this.callbacks.onNotice(RECOVERY_EXHAUSTED_NOTICE, 'warning')
      } else {
        this.callbacks.onNotice(RECOVERY_NOBODY_HURT_NOTICE, 'info')
      }
    } else if (site.kind === 'treasure' || node?.kind === 'claim') {
      if (collected) {
        this.callbacks.onNotice(TREASURE_ALREADY_LOOTED_NOTICE, 'info')
      } else {
        const reward = 28 + Math.floor(this.lootRng() * 43)
        this.gold += reward
        this.achievements.recordGoldEarned(reward)
        this.mutateGeneratedRegionDelta(String(site.regionId), (next) => {
          if (!next.collectedLootIds.includes(site.id)) {
            next.collectedLootIds.push(site.id)
          }
          if (!next.completedInteractionIds.includes(site.id)) {
            next.completedInteractionIds.push(site.id)
          }
        })
        this.callbacks.onNotice(describeTreasureFound(reward), 'success')
        this.playSound('coin')
      }
    } else if (!interacted) {
      this.mutateGeneratedRegionDelta(String(site.regionId), (next) => {
        if (!next.completedInteractionIds.includes(site.id)) {
          next.completedInteractionIds.push(site.id)
        }
      })
      this.callbacks.onNotice(describeSiteInspected(site.kind), 'success')
    }

    if (targetsNode && node) {
      if (!interacted) {
        this.mutateGeneratedRegionDelta(String(site.regionId), (next) => {
          if (!next.completedInteractionIds.includes(site.id)) {
            next.completedInteractionIds.push(site.id)
          }
        })
      }
      this.completeGeneratedObjective(node)
    }
    return true
  }

  private getGeneratedPrompt(): string {
    const muster = this.getVillainMusterPrompt()
    if (muster) return muster
    const {
      site: nearbySite,
      kind,
      targetsObjective,
    } = this.generatedInteraction()
    if (nearbySite) {
      if (kind === 'sabotage') {
        return describeSabotagePrompt(generatedSiteLabel(nearbySite.kind))
      }
      if (kind === 'inspect' || kind === 'claim') {
        return kind === 'claim'
          ? `[E] Забрать награду: ${generatedSiteLabel(nearbySite.kind)}`
          : `[E] Осмотреть: ${generatedSiteLabel(nearbySite.kind)}`
      }
      if (kind === 'ruin') return `[E] Осмотреть: ${describeRazedSite(nearbySite.kind)}`
      if (kind === 'shop') {
        return `[E] Купить что-нибудь: ${generatedSiteLabel(nearbySite.kind)}`
      }
      if (kind === 'recovery') {
        return describeRecoveryPrompt({
          remaining: recoveryTreatmentsRemaining(
            this.getSquadResourceState(),
            String(nearbySite.id),
          ),
          total: RECOVERY_TREATMENTS_PER_SITE,
          completesErrand: targetsObjective,
          treatsPlayer: this.playerNeedsRecoveryTreatment(),
          companionCount: this.recoveryCompanions().length,
        })
      }
      if (kind === 'treasure') {
        const claimed = this.generatedWorld.regions
          .getSavedDelta(nearbySite.regionId)
          ?.collectedLootIds.includes(nearbySite.id)
        return claimed
          ? `${generatedSiteLabel(nearbySite.kind)}: уже пусто`
          : `[E] Осмотреть: ${generatedSiteLabel(nearbySite.kind)}`
      }
    }
    if (kind === 'caravan') {
      // W1-2 — while somebody else loads the cart the HUD cue says so, and an emptied cart
      // says who emptied it. Only the palace guard needs the early word: it cannot rob.
      const looting = (this.ordinaryCaravanLootSite?.claim.looterId ?? null) !== null
      if (this.faction === 'guard' && (looting || this.caravanCooldown > 0)) {
        return looting ? '' : describeCaravanEmptyPrompt(this.caravanRobbedBy ?? null)
      }
      if (this.faction === 'guard') {
        if (this.caravanDefenseCredit && this.caravanAidCooldown <= 0 && this.health < this.maxHealth) {
          return '[E] Получить перевязку за защиту корована'
        }
        return this.caravanDefenseCredit && this.health >= this.maxHealth
          ? 'Перевязка заслужена, но здоровье полное'
          : this.caravanAidCooldown > 0
            ? 'Интендант пополняет перевязь'
            : 'Корован под охраной'
      }
      if (this.isOrdinaryCaravanGuarded()) return 'Живая охрана не даёт взять груз'
      return this.caravanCooldown > 0
        ? describeCaravanEmptyPrompt(this.caravanRobbedBy ?? null)
        : '[E] ГРАБИТЬ КОРОВАН'
    }
    if (kind === 'ration') {
      return `[E] Съесть паёк • ${this.generatedSupplyCount}`
    }
    return ''
  }

  private getCaravanBeatPrompt(): string | null {
    for (const { plan, state, runtime } of this.caravanBeatEntries()) {
      if (!runtime || state.phase === 'unavailable') continue
      const distance = this.player.position.distanceTo(runtime.cart.position)
      if (state.phase === 'secured' && distance <= CARAVAN_BEAT_CHOICE_RADIUS + 2) {
        return distance <= CARAVAN_BEAT_CHOICE_RADIUS
          ? document.pointerLockElement === this.renderer.domElement
            ? CARAVAN_BEAT_PROMPTS.releaseCursor
            : CARAVAN_BEAT_PROMPTS.chooseWithButtons
          : CARAVAN_BEAT_PROMPTS.approachToChoose
      }
      if (state.phase === 'delivering' && distance <= CARAVAN_BEAT_DELIVERY_ESCORT_RADIUS + 5) {
        return distance <= CARAVAN_BEAT_DELIVERY_ESCORT_RADIUS
          ? CARAVAN_BEAT_PROMPTS.walkBeside
          : CARAVAN_BEAT_PROMPTS.returnToCart
      }
      if (state.phase === 'fighting' && distance <= CARAVAN_BEAT_ACTIVATION_RADIUS) {
        return caravanBeatRemainingEnemies(state) > 0
          ? plan.role === 'defend' ? CARAVAN_BEAT_PROMPTS.defend : CARAVAN_BEAT_PROMPTS.rob
          : CARAVAN_BEAT_PROMPTS.clear
      }
    }
    return null
  }

  private focusCaravanBeatChoice(): boolean {
    const secured = this.caravanBeatEntries().some(({ state, runtime }) =>
      runtime !== null &&
      state.phase === 'secured' &&
      this.player.position.distanceTo(runtime.cart.position) <= CARAVAN_BEAT_CHOICE_RADIUS)
    if (!secured) return false
    if (document.pointerLockElement === this.renderer.domElement) {
      this.releaseGameplayInput()
      document.exitPointerLock()
    }
    this.callbacks.onNotice(CARAVAN_BEAT_CHOICE_FOCUS_NOTICE, 'info')
    return true
  }
  private isWalkablePosition(x: number, z: number, radius: number): boolean {
    return this.generatedWorld.collision.isWalkablePosition(x, z, radius)
  }

  private getSquadNavigation(actor: Actor, requested: SquadPoint): {
    waypoint: SquadPoint | null
    destination: SquadPoint | null
    blocked: boolean
  } {
    let entry = this.squadNavigation.get(actor.id)
    const radius = this.actorColliderRadiusForRole(actor.role)
    const directlyReachable = (point: SquadPoint): boolean => this.isMovementPathClear(
      actor.mesh.position.x, actor.mesh.position.z, point.x, point.z, radius,
    )
    if (entry?.direct && entry.destination && !directlyReachable(entry.destination)) {
      entry = undefined
    }
    if (!entry || entry.revision !== this.squadNavigationRevision ||
      (this.elapsed >= entry.nextPlanAt &&
        (squadDistance(entry.requested, requested) > 1 ||
          entry.path === null ||
          (this.squadBlockedSeconds.get(actor.id) ?? 0) >= SQUAD_BLOCKED_SECONDS))) {
      const destination = findSquadWalkablePosition(requested, (point) =>
        this.isWalkablePosition(point.x, point.z, radius) &&
        (this.squadCommand.mode !== 'hold' || squadDistance(point, this.squadCommand.anchor) <= SQUAD_HOLD_RADIUS))
      const direct = destination !== null && directlyReachable(destination)
      const path = destination
        ? direct ? [destination] : findSquadNavigationPath(actor.mesh.position, destination, {
            findPath: (start, end) => this.generatedWorld.findPath(start, end),
            pathClear: (start, end) => this.isMovementPathClear(start.x, start.z, end.x, end.z, radius),
            walkable: (point) => this.isWalkablePosition(point.x, point.z, radius),
          })
        : null
      entry = {
        requested: { x: requested.x, z: requested.z },
        destination,
        path,
        waypoint: 0,
        direct,
        revision: this.squadNavigationRevision,
        nextPlanAt: this.elapsed + (path ? 0.5 : 1),
      }
      this.squadNavigation.set(actor.id, entry)
    }
    if (!entry.path || !entry.destination) {
      return { waypoint: null, destination: entry.destination, blocked: true }
    }
    if (!entry.direct && directlyReachable(entry.destination)) entry.direct = true
    while (entry.waypoint < entry.path.length &&
      squadDistance(actor.mesh.position, entry.path[entry.waypoint]) <= 0.7) {
      entry.waypoint += 1
    }
    return {
      waypoint: entry.direct ? null : entry.path[entry.waypoint] ?? null,
      destination: entry.destination,
      blocked: false,
    }
  }

  private isSquadTargetVisible(actor: Actor, requireOnScreen: boolean): boolean {
    if (!actor.mesh.visible || this.isInactiveFinaleActor(actor)) return false
    const aim = actor.mesh.position.clone()
    aim.y += 1.3
    if (requireOnScreen) {
      this.camera.updateMatrixWorld()
      const projected = aim.clone().project(this.camera)
      if (Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1 ||
        projected.z < -1 || projected.z > 1) return false
    }
    const eye = this.player.position.clone()
    eye.y += 1.5
    const direction = aim.clone().sub(eye)
    const distance = direction.length()
    if (distance < 0.01) return true
    this.squadSightRaycaster.set(eye, direction.clone().normalize())
    this.squadSightRaycaster.near = 0.1
    this.squadSightRaycaster.far = Math.max(0.1, distance - 0.5)
    if (this.squadSightRaycaster.intersectObjects(this.cameraObstacles, false).length > 0) return false
    for (let step = 1; step < Math.ceil(distance); step += 1) {
      const along = step / distance
      if (this.groundHeightAt(eye.x + direction.x * along, eye.z + direction.z * along) >
        eye.y + direction.y * along) return false
    }
    return true
  }

  private reconcileSquadFocus(): void {
    if (this.squadCommand.mode !== 'focus') return
    const target = this.actors.find((actor) => actor.id === this.squadCommand.focusTargetId)
    if (target && isSquadFocusTarget(
      target, this.faction, this.player.position, target.mesh.position,
      this.isSquadTargetVisible(target, false),
    )) return
    this.squadCommand = finishSquadFocus(this.squadCommand)
    this.squadNavigation.clear()
    this.squadIntents.clear()
    this.callbacks.onNotice(SQUAD_COMMAND_COPY.focusLost, 'info')
  }

  private buildLiveSquadCommandView(): SquadCommandView {
    const combatTargets = this.getCombatTargets()
    const focusView = (actor: Actor): SquadFocusView => ({
      id: actor.id, role: actor.role, health: Math.max(0, actor.hp),
      maxHealth: actor.maxHp, distance: squadDistance(actor.mesh.position, this.player.position),
    })
    const members = this.actors
      .filter((actor) => isSquadMember(actor, this.faction))
      .sort((left, right) => (left.squadSlot ?? 0) - (right.squadSlot ?? 0))
    const targets = combatTargets.filter((actor) =>
      isSquadFocusTarget(actor, this.faction, this.player.position, actor.mesh.position, true) &&
      this.isSquadTargetVisible(actor, true))
      .sort((left, right) => squadDistance(left.mesh.position, this.player.position) -
        squadDistance(right.mesh.position, this.player.position) || left.id.localeCompare(right.id))
    const focused = this.actors.find((actor) =>
      actor.alive && actor.id === this.squadCommand.focusTargetId)
    return buildSquadCommandView(this.squadCommand, members.map((actor) => {
      const distance = squadDistance(actor.mesh.position, this.player.position)
      const intent = this.squadIntents.get(actor.id) ?? selectSquadIntent(
        actor, combatTargets, this.faction, this.squadCommand, this.player.position,
        this.cameraYaw, actorPosition,
      )
      return {
        id: actor.id,
        role: actor.role,
        slot: actor.squadSlot ?? 0,
        health: Math.max(0, actor.hp),
        maxHealth: actor.maxHp,
        distance,
        status: squadMemberStatus({
          intent, distance, blockedSeconds: this.squadBlockedSeconds.get(actor.id) ?? 0,
          routing: actor.routTimer > 0, reacting: actor.reaction !== 'none', attacking: actor.action !== null,
        }),
      }
    }), targets.map(focusView), focused ? focusView(focused) : null)
  }

  private buildLiveSquadResourceView(): SquadResourceView {
    const musterSiteId = String(this.generatedBlueprint.starts[this.faction])
    const musterSite = this.generatedBlueprint.sites.find(
      (site) => String(site.id) === musterSiteId,
    )
    const livingSquad = this.actors.filter(
      (actor) => isSquadMember(actor, this.faction),
    ).length
    return buildSquadResourceView({
      state: this.getSquadResourceState(),
      rations: this.generatedSupplyCount,
      playerHealth: this.health,
      playerMaxHealth: this.maxHealth,
      faction: this.faction,
      livingSquad,
      musterSiteId,
      musterRegionLabel: this.regionGridLabel(
        musterSite ? String(musterSite.regionId) : null,
      ),
    })
  }

  private resolveCharacterOverlaps(position: THREE.Vector3, radius: number): boolean {
    const resolved = this.generatedWorld.collision.resolveMovement(
      { x: position.x, z: position.z },
      { x: position.x, z: position.z },
      radius,
      { preventSteepTerrain: true },
    )
    position.x = resolved.x
    position.z = resolved.z
    this.clampWorldPosition(position, radius)
    return resolved.blocked
  }

  private moveCharacter(
    position: THREE.Vector3,
    movementX: number,
    movementZ: number,
    radius: number,
    allowInactiveBounds = false,
  ): boolean {
    const resolved = this.generatedWorld.collision.resolveMovement(
      { x: position.x, z: position.z },
      { x: position.x + movementX, z: position.z + movementZ },
      radius,
      {
        preventSteepTerrain: true,
        requireActiveBounds: !allowInactiveBounds,
      },
    )
    position.x = resolved.x
    position.z = resolved.z
    return resolved.blocked
  }

  private isMovementPathClear(
    startX: number,
    startZ: number,
    endX: number,
    endZ: number,
    radius: number,
  ): boolean {
    const dx = endX - startX
    const dz = endZ - startZ
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / COLLISION_MAX_STEP))
    for (let step = 1; step <= steps; step += 1) {
      const progress = step / steps
      if (
        !this.isWalkablePosition(
          startX + dx * progress,
          startZ + dz * progress,
          radius,
        )
      ) {
        return false
      }
    }
    return true
  }

  private getGeneratedNavigationWaypoint(
    position: THREE.Vector3,
    destination: THREE.Vector3,
    radius: number,
  ): THREE.Vector3 | null {
    const bounds = this.generatedWorld.bounds
    const cell = (value: number, minimum: number): number =>
      Math.floor((value - minimum) / GENERATED_NAVIGATION_CELL_SIZE)
    const key = [
      cell(position.x, bounds.minX),
      cell(position.z, bounds.minZ),
      cell(destination.x, bounds.minX),
      cell(destination.z, bounds.minZ),
      Math.round(radius * 10),
    ].join(':')
    let entry = this.generatedNavigationCache.get(key)
    if (entry && entry.expiresAt <= this.elapsed) {
      this.generatedNavigationCache.delete(key)
      entry = undefined
    }
    if (!entry) {
      for (const [cachedKey, cached] of this.generatedNavigationCache) {
        if (cached.expiresAt <= this.elapsed) {
          this.generatedNavigationCache.delete(cachedKey)
        }
      }
      if (this.generatedNavigationCache.size >= GENERATED_NAVIGATION_CACHE_LIMIT) {
        const oldestKey = this.generatedNavigationCache.keys().next().value
        if (oldestKey !== undefined) this.generatedNavigationCache.delete(oldestKey)
      }
      const path = this.generatedWorld.findPath(
        { x: position.x, z: position.z },
        { x: destination.x, z: destination.z },
      )
      entry = {
        expiresAt: this.elapsed + GENERATED_NAVIGATION_CACHE_TTL,
        waypoints:
          path && path.length > 0
            ? path.map((waypoint) => [waypoint.x, waypoint.z] as const)
            : null,
      }
      this.generatedNavigationCache.set(key, entry)
    }

    const minimumDistance = Math.max(0.65, radius * 1.25)
    const waypoint = entry.waypoints?.find(
      ([x, z]) =>
        Math.hypot(x - position.x, z - position.z) > minimumDistance,
    )
    if (!waypoint) return null
    this.navigationWaypoint.set(
      waypoint[0],
      this.groundHeightAt(waypoint[0], waypoint[1]),
      waypoint[1],
    )
    return this.navigationWaypoint
  }

  private getNavigationWaypoint(
    position: THREE.Vector3,
    destination: THREE.Vector3,
    radius: number,
  ): THREE.Vector3 | null {
    if (
      this.isMovementPathClear(
        position.x,
        position.z,
        destination.x,
        destination.z,
        radius,
      )
    ) {
      return null
    }
    return this.getGeneratedNavigationWaypoint(position, destination, radius)
  }

  private actorColliderRadiusForRole(role: ActorRole): number {
    if (isBeastRole(role)) return BEAST_PROFILES[role].colliderRadius
    return role === 'brute' || role === 'champion'
      ? LARGE_ACTOR_COLLIDER_RADIUS
      : ACTOR_COLLIDER_RADIUS
  }

  private moveActorWithSteering(
    actor: Actor,
    desiredDirection: THREE.Vector3,
    distance: number,
    allowInactiveBounds = false,
    actualDirectionOut?: THREE.Vector3,
    holdAnchor?: SquadPoint,
  ): number {
    const radius = this.actorColliderRadiusForRole(actor.role)
    const startX = actor.mesh.position.x
    const startZ = actor.mesh.position.z
    const steeringSign = Math.sin(actor.phase * 3.17 + 0.4) >= 0 ? 1 : -1
    let bestX = startX
    let bestZ = startZ
    let bestScore = Number.NEGATIVE_INFINITY

    for (const baseAngle of NPC_STEERING_ANGLES) {
      const angle = baseAngle * steeringSign
      const cos = Math.cos(angle)
      const sin = Math.sin(angle)
      const directionX = desiredDirection.x * cos - desiredDirection.z * sin
      const directionZ = desiredDirection.x * sin + desiredDirection.z * cos
      this.collisionProbe.copy(actor.mesh.position)
      this.moveCharacter(
        this.collisionProbe,
        directionX * distance,
        directionZ * distance,
        radius,
        allowInactiveBounds,
      )
      const movedX = this.collisionProbe.x - startX
      const movedZ = this.collisionProbe.z - startZ
      if (holdAnchor && !isSquadHoldStepAllowed(actor.mesh.position, this.collisionProbe, holdAnchor)) continue
      const travelled = Math.hypot(movedX, movedZ)
      const forwardProgress = movedX * desiredDirection.x + movedZ * desiredDirection.z
      const score = forwardProgress + travelled * 0.18 - Math.abs(angle) * distance * 0.015
      if (score <= bestScore) continue
      bestScore = score
      bestX = this.collisionProbe.x
      bestZ = this.collisionProbe.z
    }

    actor.mesh.position.x = bestX
    actor.mesh.position.z = bestZ
    actor.mesh.position.y = this.groundHeightAt(bestX, bestZ)
    const movedX = bestX - startX
    const movedZ = bestZ - startZ
    const travelled = Math.hypot(movedX, movedZ)
    if (actualDirectionOut) {
      if (travelled > 0.0001) actualDirectionOut.set(movedX / travelled, 0, movedZ / travelled)
      else actualDirectionOut.set(0, 0, 0)
    }
    return travelled
  }

  private updatePlayer(delta: number): void {
    if (this.bowAiming && (this.health <= 0 ||
        (this.body.leftArm === 'missing' && this.body.rightArm === 'missing'))) this.cancelBowAim()
    const presenter = characterPresenter(this.player)
    ;(presenter ?? this.legacyBowPresentation)?.advanceActionPresentation(delta,
      !this.bowAiming && this.activePlayerAttackKind !== 'arrow')
    const wasOnGround = this.onGround
    const forward = this.getAimDirection()
    const movement = cameraRelativeMovement(this.keys, this.cameraYaw)
    const move = new THREE.Vector3(movement.x, 0, movement.z)
    const staminaRegenDelayed = this.combatMastery.staminaRegenDelay > 0
    const evadeMotion = advanceCombatMastery(this.combatMastery, delta)
    const evading = evadeMotion.activeSeconds > 0

    // Roadmap 1.1 — movement stays live through beats one and two and stops dead for the
    // finisher. That single line is the price of the third beat, and
    // `PLAYER_MELEE_FINISHER_COMMITMENT` is how long it lasts.
    const committed = isPlayerMeleeCommitted(this.melee)
    if (committed || evading) move.set(0, 0, 0)

    const missingLegs = missingPlayerLegs(this.body)
    let mobility = playerLegMobility(this.body)
    if (
      this.faction === 'elf' &&
      this.zoneAtPosition(this.player.position.x, this.player.position.z) === 'forest'
    ) {
      mobility *= 1.14
    }

    const sprinting =
      !this.shieldActive &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
      this.stamina > 2 &&
      move.lengthSq() > 0 &&
      missingLegs === 0
    // The rising edge, not the held key: breaking into a run is the cancel, and holding
    // shift through the whole fight must not make every beat uncancellable-by-accident.
    if (sprinting && !this.wasSprinting) this.cancelMelee()
    this.wasSprinting = sprinting
    this.isSprinting = sprinting
    if (sprinting) this.cancelBowAim()
    const speed =
      PLAYER_WALK_SPEED *
      mobility *
      (sprinting ? 1.65 : 1) *
      (this.shieldActive ? SHIELD_SPEED_MULTIPLIER : 1)
    if (this.shieldActive) {
      this.stamina = Math.max(0, this.stamina - delta * SHIELD_STAMINA_DRAIN)
      if (this.stamina === 0) {
        this.dropShield()
        this.callbacks.onNotice(SHIELD_DROPPED_NOTICE, 'warning')
      }
    } else if (sprinting) {
      // Roadmap 1.6 — «Устав скорого шага». The drain is not smaller, it is gone; what
      // moves is the *condition* on recovery, below.
      if (!this.doctrineEffects.forcedMarch) {
        this.stamina = Math.max(0, this.stamina - delta * 24)
      }
    } else if (
      !evading &&
      !staminaRegenDelayed &&
      (!this.doctrineEffects.forcedMarch || move.lengthSq() > 0)
    ) {
      // The same doctrine's other half: standing still returns nothing, so the run cannot be
      // rested through. Walking still does, which is what keeps it a sidegrade rather than a
      // tax on staying alive.
      this.stamina = Math.min(this.maxStamina, this.stamina + delta * 16)
    }

    let motion = 0
    let travelYaw: number | undefined
    if (evading) {
      const startX = this.player.position.x
      const startZ = this.player.position.z
      this.moveCharacter(this.player.position, evadeMotion.x, evadeMotion.z, PLAYER_COLLIDER_RADIUS)
      const movedX = this.player.position.x - startX
      const movedZ = this.player.position.z - startZ
      const travelled = Math.hypot(movedX, movedZ)
      const progress = 1 - this.combatMastery.evadeRemaining / EVADE_DURATION
      const stepPose = travelled > 0.001 ? Math.sin(progress * Math.PI) : 0
      if (travelled > 0.001) this.player.rotation.y = Math.atan2(movedX, movedZ)
      presenter?.playerStride(delta, this.playerGaitPhase, 0)
      this.animateCharacter(this.player, this.samplePlayerPose(stepPose * 0.62))
      const torso = this.player.getObjectByName('torso-pivot')
      if (torso) torso.rotation.x += stepPose * (this.reducedMotion ? 0.08 : 0.22)
    } else if (move.lengthSq() > 0) {
      move.normalize()
      const startX = this.player.position.x
      const startZ = this.player.position.z
      this.moveCharacter(
        this.player.position,
        move.x * speed * delta,
        move.z * speed * delta,
        PLAYER_COLLIDER_RADIUS,
      )
      this.player.rotation.y = this.shieldActive
        ? Math.atan2(forward.x, forward.z)
        : Math.atan2(move.x, move.z)
      const movedX = this.player.position.x - startX
      const movedZ = this.player.position.z - startZ
      const travelled = Math.hypot(movedX, movedZ)
      if (travelled > .0001) travelYaw = Math.atan2(movedX, movedZ)
      const gaitSpeed = PLAYER_WALK_SPEED * (sprinting ? 1.65 : 1)
      this.playerGaitPhase = (this.playerGaitPhase + travelled * (sprinting ? 15 : 10) / gaitSpeed) % (Math.PI * 2)
      if (this.onGround && speed * delta > 0) motion = Math.min(1, travelled / (speed * delta))
    } else if (this.shieldActive) {
      this.player.rotation.y = Math.atan2(forward.x, forward.z)
    }
    if (!evading) {
      const stride = presenter ? presenter.playerStride(delta, this.playerGaitPhase, motion)
        : Math.sin(this.playerGaitPhase) * 0.62 * motion
      this.animateCharacter(this.player, this.samplePlayerPose(stride))
    }

    const jumpHeld = this.keys.has('Space')
    let tookOff = false
    if (jumpHeld && this.jumpAccentArmed && this.onGround && missingLegs < 2 && !committed && !evading) {
      this.cancelMelee()
      this.verticalVelocity = missingLegs === 1 ? 6.2 : 8.5
      this.onGround = false
      tookOff = true
      this.playSound('jump')
    }
    const jumpLatch = advanceJumpAccentLatch(this.jumpAccentArmed, jumpHeld, tookOff)
    this.jumpAccentArmed = jumpLatch.armed
    if (jumpLatch.triggered) this.queueCameraAccent('jump', 1, 0.18)
    const groundHeight = this.groundHeightAt(
      this.player.position.x,
      this.player.position.z,
    )
    if (this.onGround) this.player.position.y = groundHeight
    this.verticalVelocity -= 23 * delta
    this.player.position.y += this.verticalVelocity * delta
    if (this.player.position.y <= groundHeight) {
      const landed = !this.onGround && this.verticalVelocity < -2
      this.player.position.y = groundHeight
      this.verticalVelocity = 0
      this.onGround = true
      if (landed) this.playSound('land')
    }
    const airborneUpdate = advanceAirborneState(
      this.airborneTime,
      wasOnGround,
      this.onGround,
      delta,
    )
    this.airborneTime = airborneUpdate.airborneTime
    if (airborneUpdate.landed) this.queueCameraAccent('land', -1.4, 0.16)
    if (this.bowAiming) this.resolveBowAim()
    if (presenter) {
      const pose = this.playerPose
      presenter.faceTravel(delta, this.bowAiming || this.shieldActive, this.melee.phase !== 'idle', travelYaw)
      if (this.faction === 'guard') this.updateShieldPose()
      presenter.syncAttachments()
      presenter.poseArrowRecovery()
      presenter.poseSupport(Math.max(pose.anticipation, pose.attack * 0.8))
      presenter.secondaryMotion(delta, pose.stride, pose.attack, this.reducedMotion)
      presenter.ground(delta, this.characterHeightSample, this.onGround && !evading,
        presenter.anatomy.bodyPivot.position.y, this.playerGaitPhase, motion * speed)
    }
    this.presentBowAim()
  }

  private finaleAuthority(): FinaleAuthority {
    const delta = this.generatedWorld.regions.getSavedDelta(this.finale.identity.regionId)
    return {
      defeatedActorIds: delta?.defeatedActorIds ?? [],
      clearedEncounterIds: delta?.clearedEncounterIds ?? [],
      objectiveDone: this.objectives.some((objective) =>
        objective.id === this.finale.identity.objectiveId && objective.done),
    }
  }

  private captureFinaleActor(actor: Actor): void {
    if (!finaleOwnsActor(this.finale.identity, actor) || !actor.generatedSpawnId) return
    captureFinaleBody(this.finale, actor.generatedSpawnId, {
      health: actor.hp, maxHealth: actor.maxHp,
      x: actor.mesh.position.x, z: actor.mesh.position.z,
      heading: Math.atan2(Math.sin(actor.mesh.rotation.y), Math.cos(actor.mesh.rotation.y)),
      cooldown: Math.max(actor.attackCooldown, actor.action
        ? actor.action.duration - actor.action.elapsed : 0),
    })
  }

  private captureLiveFinale(): void {
    for (const actor of this.actors) this.captureFinaleActor(actor)
  }

  private finaleWithinArena(): boolean {
    const boss = this.finale.boss
    const arena = this.finale.identity.arena
    return !this.finale.defeated && boss !== null && this.health > 0 &&
      this.simulatedGeneratedRegions.has(this.finale.identity.regionId) &&
      Math.hypot(this.player.position.x - arena.x, this.player.position.z - arena.z) <= FINALE_ENGAGE_RADIUS &&
      Math.hypot(this.player.position.x - boss.x, this.player.position.z - boss.z) <= FINALE_ENGAGE_RADIUS
  }

  private isInactiveFinaleActor(actor: Actor): boolean {
    return finaleOwnsActor(this.finale.identity, actor) && !this.finaleWithinArena()
  }

  private getCombatTargets(): Actor[] {
    return this.finaleWithinArena()
      ? this.actors
      : this.actors.filter((actor) => !this.isInactiveFinaleActor(actor))
  }

  private finaleRelevant(): boolean {
    const boss = this.finale.boss
    return boss !== null && this.finale.introduced &&
      Math.hypot(this.player.position.x - boss.x, this.player.position.z - boss.z) <= FINALE_ENGAGE_RADIUS
  }

  private finaleCoverHit(start: FinalePoint, end: FinalePoint, radius = 0): number | null {
    const colliders = this.generatedWorld.collision.queryBounds({
      minX: Math.min(start.x, end.x) - radius, maxX: Math.max(start.x, end.x) + radius,
      minZ: Math.min(start.z, end.z) - radius, maxZ: Math.max(start.z, end.z) + radius,
    })
    let first = firstFinaleCoverHit(start, end, colliders, radius)
    const steps = Math.max(1, Math.ceil(Math.hypot(end.x - start.x, end.z - start.z) / 0.4))
    for (let index = 0; index <= steps; index += 1) {
      const t = index / steps
      if (first !== null && t >= first) break
      const regionId = this.generatedRegionIdAt(
        start.x + (end.x - start.x) * t, start.z + (end.z - start.z) * t,
      )
      if (regionId === null || !this.simulatedGeneratedRegions.has(regionId)) {
        first = Math.max(0, (index - 1) / steps)
        break
      }
    }
    return first
  }

  private finaleLineClear(start: FinalePoint, end: FinalePoint): boolean {
    return this.finaleCoverHit(start, end) === null
  }

  /** Also the explicit NG-11 perfect-guard hook; ordinary flinch is not a parry. */
  private interruptFinaleAttack(sourceActorId: string): void {
    if (sourceActorId !== `generated:${this.finale.identity.bossId}`) return
    if (interruptFinale(this.finale)) this.hideFinaleTelegraphs()
  }

  private clearFinaleThreats(): void {
    this.hideFinaleTelegraphs()
    for (let index = this.projectiles.length - 1; index >= 0; index -= 1) {
      const projectile = this.projectiles[index]
      if (!projectile.finale) continue
      if (this.updatingProjectiles && projectile.sourceActorId) {
        this.projectileSourcesToClear.add(projectile.sourceActorId)
      } else this.removeProjectile(index)
    }
    for (const actor of this.actors) {
      if (!finaleOwnsActor(this.finale.identity, actor)) continue
      actor.action = null
      this.releaseActorTelegraph(actor.id)
    }
  }

  private moveFinaleActor(actor: Actor, destination: FinalePoint, distance: number): number {
    const target = new THREE.Vector3(destination.x, actor.mesh.position.y, destination.z)
    const waypoint = this.getNavigationWaypoint(actor.mesh.position, target, this.actorColliderRadiusForRole(actor.role))
    const direction = (waypoint ?? target).clone().sub(actor.mesh.position)
    direction.y = 0
    const remaining = direction.length()
    if (remaining < 0.05) return 0
    direction.normalize()
    const travelled = this.moveActorWithSteering(
      actor,
      direction,
      Math.min(distance, remaining),
      false,
      direction,
    )
    if (travelled > 0.0001) actor.mesh.rotation.y = Math.atan2(direction.x, direction.z)
    return travelled
  }

  private animateFinaleActor(actor: Actor, delta: number, travelled: number): void {
    actor.visualSpeed = delta > 0 ? travelled / delta : 0
    actor.motionBlend = THREE.MathUtils.damp(actor.motionBlend, Math.min(1.2, actor.visualSpeed / 3), 10, delta)
    this.advanceActorGait(actor, travelled, delta)
    actor.velocity.set(0, 0, 0)
    this.animateActorCharacter(actor, delta, 0)
    this.updateChampionAura(actor)
  }

  private updateFinaleBoss(actor: Actor, delta: number): void {
    this.captureFinaleActor(actor)
    const active = !this.paused && !this.ended && this.finaleWithinArena()
    const choice = selectThreat(actor, this.actors, FINALE_ENGAGE_RADIUS, actorPosition, active
      ? { position: this.player.position, hpFraction: this.health / this.maxHealth, provoked: true }
      : null)
    const target = choice === THREAT_PLAYER ? this.player.position : choice?.mesh.position ?? null
    const action = this.finale.action
    if (action?.stage === 'tell' && Math.hypot(
      actor.mesh.position.x - action.origin.x, actor.mesh.position.z - action.origin.z,
    ) > 0.12) this.interruptFinaleAttack(actor.id)
    if (action?.stage === 'contact' && FINALE_ATTACKS[action.id].shape === 'charge') {
      const x = actor.mesh.position.x - action.origin.x
      const z = actor.mesh.position.z - action.origin.z
      const lateral = x * action.direction.z - z * action.direction.x
      const along = x * action.direction.x + z * action.direction.z
      if (actor.knockbackVelocity.lengthSq() > 0.0001 || Math.abs(lateral) > 0.01 ||
        along < -0.01 || along > FINALE_ATTACKS[action.id].range + 0.01) {
        this.interruptFinaleAttack(actor.id)
      }
    }
    if (actor.reaction === 'stagger') this.interruptFinaleAttack(actor.id)
    const body = this.finale.boss
    if (!body) throw new Error('Finale boss snapshot is missing')
    const intents = advanceFinale(this.finale, {
      body, active, target, canSeeTarget: target !== null && this.finaleLineClear(actor.mesh.position, target),
      sourceHeight: actor.mesh.position.y + 1.45,
      targetHeight: (target?.y ?? actor.mesh.position.y) + 1.45,
      interrupted: actor.reaction === 'stagger',
    }, delta)
    let travelled = 0
    for (const intent of intents) {
      if (intent.kind === 'introduction' || intent.kind === 'transition') {
        this.clearFinaleThreats()
        this.callbacks.onNotice(FINALE_COPY[this.finale.identity.profile][intent.kind], 'warning')
        this.playSound('event', { position: actor.mesh.position, intensity: 0.85 })
      } else if (intent.kind === 'tell') {
        const pending = this.finale.action
        if (pending && FINALE_ATTACKS[pending.id].shape === 'charge') {
          pending.travelLimit = this.planFinaleCharge(actor, pending)
        }
        this.playSound('attackTell', { position: actor.mesh.position, intensity: 1 })
      } else if (intent.kind === 'move') {
        if (actor.reaction !== 'stagger') travelled += this.moveFinaleActor(actor, intent.destination, intent.distance)
      } else if (intent.kind === 'contact') {
        this.resolveFinaleContact(actor, intent.action)
      } else if (intent.kind === 'charge') {
        const start = actor.mesh.position.clone()
        const direction = intent.action.direction
        const along = (start.x - intent.action.origin.x) * direction.x +
          (start.z - intent.action.origin.z) * direction.z
        const left = Math.max(0, intent.action.travelLimit - along)
        const distance = Math.min(intent.distance, left)
        this.collisionProbe.copy(start)
        const end = { x: start.x + direction.x * distance, z: start.z + direction.z * distance }
        const outside = Math.hypot(end.x - this.finale.identity.arena.x, end.z - this.finale.identity.arena.z) > FINALE_ARENA_RADIUS
        const blocked = outside || this.moveCharacter(
          this.collisionProbe, direction.x * distance, direction.z * distance,
          this.actorColliderRadiusForRole(actor.role),
        )
        // No steering or sliding during a locked charge, even when a prop is hit.
        if (!blocked) {
          actor.mesh.position.copy(this.collisionProbe)
          actor.mesh.position.y = this.groundHeightAt(actor.mesh.position.x, actor.mesh.position.z)
          travelled += Math.hypot(actor.mesh.position.x - start.x, actor.mesh.position.z - start.z)
        } else this.interruptFinaleAttack(actor.id)
        this.resolveFinaleContact(actor, intent.action, { start, end: actor.mesh.position })
        if (distance >= left - 0.0001) this.interruptFinaleAttack(actor.id)
      }
    }
    const locked = this.finale.action
    if (locked) actor.mesh.rotation.y = Math.atan2(locked.direction.x, locked.direction.z)
    this.animateFinaleActor(actor, delta, travelled)
    this.captureFinaleActor(actor)
    this.updateFinaleTelegraphs()
  }

  private planFinaleCharge(actor: Actor, action: FinaleAction): number {
    const range = FINALE_ATTACKS[action.id].range
    const steps = Math.ceil(range / 0.1)
    const probe = actor.mesh.position.clone()
    const radius = this.actorColliderRadiusForRole(actor.role)
    let reached = 0
    for (let index = 1; index <= steps; index += 1) {
      const along = range * index / steps
      const x = action.origin.x + action.direction.x * along
      const z = action.origin.z + action.direction.z * along
      if (Math.hypot(x - this.finale.identity.arena.x, z - this.finale.identity.arena.z) > FINALE_ARENA_RADIUS ||
        this.moveCharacter(probe, x - probe.x, z - probe.z, radius)) break
      reached = along
    }
    return reached
  }

  private updateFinaleEscort(actor: Actor, delta: number): boolean {
    const index = this.finale.identity.escortIds.indexOf(actor.generatedSpawnId ?? '')
    if (index < 0) return false
    const waiting = !this.finaleWithinArena() || !this.finale.introduced ||
      this.finale.introRemaining > 0 || this.finale.transitionRemaining > 0 || this.finale.resumeRemaining > 0
    const holdingFront = this.finale.identity.profile === 'marshal' && this.finale.phase === 1
    const outside = Math.hypot(actor.mesh.position.x - this.finale.identity.arena.x,
      actor.mesh.position.z - this.finale.identity.arena.z) > FINALE_ARENA_RADIUS
    if (!waiting && !holdingFront && !outside) return false
    let travelled = 0
    if (waiting || outside) {
      actor.action = null
      actor.attackCooldown = Math.max(actor.attackCooldown, 0.65)
      this.releaseActorTelegraph(actor.id)
      if (actor.reaction !== 'stagger') {
        travelled = this.moveFinaleActor(actor, finaleEscortPost(this.finale, index), actor.speed * delta)
      }
    } else if (actor.action) {
      this.updateActorAction(actor, delta)
    } else if (actor.reaction !== 'stagger' && actor.routTimer <= 0) {
      const choice = selectThreat(actor, this.actors, 6, actorPosition, {
        position: this.player.position, hpFraction: this.health / this.maxHealth, provoked: true,
      })
      const target = choice === THREAT_PLAYER ? this.player.position : choice?.mesh.position ?? null
      const range = actor.role === 'archer' ? ARCHER_MAX_RANGE : 2.55
      if (target && target.distanceTo(actor.mesh.position) <= range && actor.attackCooldown <= 0 &&
        this.finaleLineClear(actor.mesh.position, target)) {
        this.startActorAction(actor, actor.role === 'archer' ? 'arrow' : choice === THREAT_PLAYER ? 'meleePlayer' : 'meleeActor',
          choice === THREAT_PLAYER || !choice ? { kind: 'player' } : { kind: 'actor', id: choice.id }, target, range)
      } else {
        travelled = this.moveFinaleActor(actor, finaleEscortPost(this.finale, index), actor.speed * delta)
      }
    }
    this.animateFinaleActor(actor, delta, travelled)
    this.captureFinaleActor(actor)
    return true
  }

  private resolveFinaleContact(
    actor: Actor, action: FinaleAction, sweep?: { start: FinalePoint; end: FinalePoint },
  ): void {
    if (!actor.alive || this.finale.defeated || !this.finaleWithinArena()) return
    const spec = FINALE_ATTACKS[action.id]
    if (spec.speed > 0 && spec.shape !== 'charge') {
      for (const angle of spec.angles) {
        const horizontal = Math.cos(action.pitch)
        const direction = new THREE.Vector3(
          (action.direction.x * Math.cos(angle) + action.direction.z * Math.sin(angle)) * horizontal,
          Math.sin(action.pitch),
          (action.direction.z * Math.cos(angle) - action.direction.x * Math.sin(angle)) * horizontal,
        )
        const origin = new THREE.Vector3(action.origin.x, action.originY, action.origin.z)
        this.spawnProjectile('actor', actor.allegiance, origin, direction.multiplyScalar(spec.speed),
          spec.range / spec.speed, spec.damage * this.enemyDamageMultiplier(actor), actor.id, 0, true, true)
      }
      this.playSound('arrow', { position: actor.mesh.position, intensity: 1 })
      return
    }
    const targets = [
      { id: 'player', x: this.player.position.x, z: this.player.position.z, radius: PLAYER_COLLIDER_RADIUS,
        alive: this.health > 0 && Math.abs(this.player.position.y - actor.mesh.position.y) < 2.4,
        hostile: actor.hostileToPlayer },
      ...this.actors.map((target) => ({
        id: target.id, x: target.mesh.position.x, z: target.mesh.position.z,
        radius: this.actorColliderRadiusForRole(target.role),
        alive: target.alive && Math.abs(target.mesh.position.y - actor.mesh.position.y) < 2.4,
        hostile: hostile(actor.allegiance, target.allegiance),
      })),
    ]
    const hits = resolveFinaleContactTargets(action, targets, (from, to) => this.finaleLineClear(from, to), sweep)
    for (const id of hits) {
      if (id === 'player') {
        const incoming = actor.mesh.position.clone().sub(this.player.position)
        if (incoming.lengthSq() < 0.001) incoming.set(-action.direction.x, 0, -action.direction.z)
        const result = this.damagePlayer(spec.damage * this.enemyDamageMultiplier(actor), incoming, true, {
          attackKind: 'allyMelee', sourceActorId: actor.id,
          source: { role: actor.role, allegiance: actor.allegiance },
        })
        // A perfect guard cancels the remaining contacts in this signature sweep.
        if (result.blocked && !result.applied) break
      } else {
        const target = this.actors.find((candidate) => candidate.id === id)
        if (target?.alive) this.damageActor(target, spec.damage, actor.mesh.position, actor.allegiance, false, {
          attackKind: 'allyMelee', sourceActorId: actor.id,
        })
      }
    }
    if (!sweep && hits.length === 0) this.playSound('whiff', { position: actor.mesh.position, intensity: 1 })
  }

  private hideFinaleTelegraphs(): void {
    for (const mesh of this.finaleTelegraphs) mesh.visible = false
    this.finaleTelegraphAction = null
  }

  private updateFinaleTelegraphs(): void {
    const action = this.finale.action
    if (!action || action.stage !== 'tell' || this.finale.suspended || this.finale.defeated || this.paused || this.ended) {
      this.hideFinaleTelegraphs()
      return
    }
    const spec = FINALE_ATTACKS[action.id]
    const angles = spec.shape === 'fan' ? spec.angles : [0]
    if (this.finaleTelegraphAction !== action) {
      this.hideFinaleTelegraphs()
      this.finaleTelegraphAction = action
      for (let index = 0; index < angles.length; index += 1) {
        let mesh = this.finaleTelegraphs[index]
        if (!mesh) {
          const geometry = new THREE.BufferGeometry()
          geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(64 * 9), 3))
          mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
            color: this.palette.warning, transparent: true, opacity: 0.65,
            side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
          }))
          mesh.name = 'finale-telegraph'
          mesh.renderOrder = 3
          this.finaleTelegraphs.push(mesh)
          this.scene.add(mesh)
        }
        const angle = angles[index]
        const dx = action.direction.x * Math.cos(angle) + action.direction.z * Math.sin(angle)
        const dz = action.direction.z * Math.cos(angle) - action.direction.x * Math.sin(angle)
        const positions = mesh.geometry.getAttribute('position')
        const bounds = new THREE.Box3()
        const vertexPosition = new THREE.Vector3()
        let count = 0
        const vertex = (x: number, z: number): void => {
          // Generated roads sit 0.14 above terrain; warnings must not disappear under them.
          vertexPosition.set(x, this.groundHeightAt(x, z) + 0.24, z)
          positions.setXYZ(count++, vertexPosition.x, vertexPosition.y, vertexPosition.z)
          bounds.expandByPoint(vertexPosition)
        }
        if (spec.shape === 'cone') {
          const rays = 24
          for (let ray = 0; ray < rays; ray += 1) {
            vertex(action.origin.x, action.origin.z)
            for (const fraction of [ray / rays, (ray + 1) / rays]) {
              const theta = -spec.halfAngle + spec.halfAngle * 2 * fraction
              const end = {
                x: action.origin.x + (dx * Math.cos(theta) + dz * Math.sin(theta)) * spec.range,
                z: action.origin.z + (dz * Math.cos(theta) - dx * Math.sin(theta)) * spec.range,
              }
              const hit = this.finaleCoverHit(action.origin, end) ?? 1
              vertex(action.origin.x + (end.x - action.origin.x) * hit,
                action.origin.z + (end.z - action.origin.z) * hit)
            }
          }
        } else {
          // Movement clipping and the damage envelope are different radii. Caps
          // advertise nearby contact even when a charge cannot leave its start.
          const width = spec.width + PLAYER_COLLIDER_RADIUS
          const range = spec.speed > 0 ? spec.range * Math.cos(action.pitch) : spec.range
          const end = { x: action.origin.x + dx * range, z: action.origin.z + dz * range }
          const length = spec.shape === 'charge'
            ? action.travelLimit
            : range * (this.finaleCoverHit(action.origin, end, FINALE_PROJECTILE_RADIUS) ?? 1)
          const segments = 8
          for (let segment = 0; segment < segments; segment += 1) {
            const near = length * segment / segments
            const far = length * (segment + 1) / segments
            for (const [along, side] of [[near, -1], [near, 1], [far, 1], [near, -1], [far, 1], [far, -1]]) {
              vertex(action.origin.x + dx * along + dz * side * width,
                action.origin.z + dz * along - dx * side * width)
            }
          }
          const capSegments = 16
          const capRadius = width / Math.cos(Math.PI / (capSegments * 2))
          for (const [along, startAngle] of [[0, Math.PI / 2], [length, -Math.PI / 2]]) {
            const cx = action.origin.x + dx * along
            const cz = action.origin.z + dz * along
            for (let segment = 0; segment < capSegments; segment += 1) {
              vertex(cx, cz)
              for (const fraction of [segment / capSegments, (segment + 1) / capSegments]) {
                const theta = startAngle + fraction * Math.PI
                vertex(cx + (dx * Math.cos(theta) + dz * Math.sin(theta)) * capRadius,
                  cz + (dz * Math.cos(theta) - dx * Math.sin(theta)) * capRadius)
              }
            }
          }
        }
        positions.needsUpdate = true
        mesh.geometry.setDrawRange(0, count)
        bounds.getBoundingSphere(mesh.geometry.boundingSphere ??= new THREE.Sphere())
        mesh.visible = true
      }
    }
    for (const mesh of this.finaleTelegraphs) {
      mesh.material.opacity = 0.42 + finaleProgress(this.finale) * 0.35
    }
  }

  private advanceActorGait(actor: Actor, travelled: number, delta: number): void {
    // Squad catch-up and a boar's charge lengthen the stride rather than
    // spinning the feet faster than a sprint. A blocked actor advances zero.
    actor.gaitPhase += Math.min(travelled * actorGaitCadence(actor.role), 15 * delta)
    const desiredStride = Math.sin(actor.gaitPhase) * 0.62 * actor.motionBlend
    actor.stride = THREE.MathUtils.damp(actor.stride, desiredStride, 15, delta)
  }

  /** Stops movement state together so stale speed cannot restart a gait after an action. */
  private settleActorLocomotion(actor: Actor, delta: number): void {
    actor.velocity.set(0, 0, 0)
    actor.visualSpeed = 0
    actor.stride = decayStrideOnStagger(actor.stride, delta)
    actor.motionBlend = THREE.MathUtils.damp(actor.motionBlend, 0, 9, delta)
    actor.turnLean = THREE.MathUtils.damp(actor.turnLean, 0, 8, delta)
  }

  private updateActors(delta: number): void {
    // Global collision revision also ticks for unchanged active bounds; region revisions
    // identify real geometry changes without turning every frame into a new path search.
    this.squadNavigationRevision = this.generatedNavigationRegionSignature + ':' +
      this.generatedWorld.navigation.getActiveRegions()
        .map((id) => `${id}:${this.generatedWorld.collision.getRevision(id)}`).join('|')
    this.reconcileSquadFocus()
    const combatTargets = this.getCombatTargets()
    const blockedArcherIds = new Set<string>()
    for (const actor of this.actors) {
      this.updateActorIndicators(actor)
      if (!actor.alive) {
        this.updateActorDeathMotion(actor, delta)
        continue
      }
      actor.attackCooldown = Math.max(0, actor.attackCooldown - delta)
      actor.wanderTimer = Math.max(0, actor.wanderTimer - delta)
      actor.idleTimer = Math.max(0, actor.idleTimer - delta)
      actor.retreatTimer = Math.max(0, actor.retreatTimer - delta)
      actor.aggroMemory = Math.max(0, actor.aggroMemory - delta)
      actor.rageTimer = Math.max(0, actor.rageTimer - delta)
      actor.alertCooldown = Math.max(0, actor.alertCooldown - delta)
      actor.retaliationTimer = Math.max(0, actor.retaliationTimer - delta)
      actor.routTimer = Math.max(0, actor.routTimer - delta)
      actor.rallyTimer = Math.max(0, actor.rallyTimer - delta)
      actor.commanderLostTimer = Math.max(0, actor.commanderLostTimer - delta)
      actor.alertTimer = Math.max(0, actor.alertTimer - delta)
      if (actor.alertTimer <= 0) actor.alertPos = null
      actor.chargeCooldown = Math.max(0, actor.chargeCooldown - delta)
      if (actor.order) {
        actor.order.timer -= delta
        if (actor.order.timer <= 0) actor.order = null
      }
      this.updateActorReaction(actor, delta)
      const knockbackSpeed = this.updateActorKnockback(actor, delta)
      if (finaleOwnsActor(this.finale.identity, actor)) {
        if (actor.generatedSpawnId === this.finale.identity.bossId) {
          this.updateFinaleBoss(actor, delta)
          continue
        }
        if (this.updateFinaleEscort(actor, delta)) continue
      }
      if (actor.role === 'commander' && actor.reaction !== 'stagger') {
        this.updateCommander(actor, delta)
      }
      this.updateActorMorale(actor, delta)
      // §5D — where a villager is heading next: another spot in the village by day, the
      // fire by night. Run before the movement block so the routine is what `home` says.
      if (actor.allegiance === 'civilian') this.updateCivilianRoutine(actor)
      if (isBeastRole(actor.role) && this.updateBeastCharge(actor, delta)) continue
      if (actor.action) {
        this.updateActorAction(actor, delta)
        this.settleActorLocomotion(actor, delta)
        this.animateActorCharacter(actor, delta, 0)
        this.updateChampionAura(actor)
        continue
      }
      if (actor.reaction === 'stagger' || knockbackSpeed > KNOCKBACK_STEER_THRESHOLD) {
        this.settleActorLocomotion(actor, delta)
        this.animateActorCharacter(actor, delta, 0)
        this.updateChampionAura(actor)
        continue
      }
      if (actor.aiMode === 'captive') {
        this.settleActorLocomotion(actor, delta)
        this.animateActorCharacter(actor, delta, 0)
        continue
      }
      // Broken: it runs, and it does not stop to fight. A pack clears the square; a
      // soldier falls back on his rally point and can be talked round.
      if (actor.routTimer > 0) {
        this.updateRoutingActor(actor, delta)
        continue
      }
      // W1-2 — a looter at a cart is busy with the cargo, not the fight: it stays put and
      // keeps loading until a hit, a rout or an escort takes it off the job.
      const lootCart = this.caravanLootCartFor(actor)
      if (lootCart) {
        this.faceActorToward(actor, lootCart, delta)
        this.settleActorLocomotion(actor, delta)
        this.animateActorCharacter(actor, delta, 0)
        continue
      }

      const toPlayer = this.player.position.clone().sub(actor.mesh.position)
      toPlayer.y = 0
      const playerDistance = toPlayer.length()
      const direction = new THREE.Vector3()
      const facingDirection = new THREE.Vector3()
      let moving = false
      let movementDistanceLimit = Number.POSITIVE_INFINITY
      let targetActor: Actor | null = null
      let targetEventProp: EventPropTarget | null = null
      let targetsPlayer = false
      let pursuesPlayer = false
      /** Walking to a remembered or reported position rather than at something visible. */
      let investigating = false
      let targetPosition: THREE.Vector3 | null = null
      let wandering = false
      let followingFormation = false
      let squadPathUnavailable = false
      const baseAggroRange = isBeastRole(actor.role)
        ? BEAST_SENSE_RANGE
        : actor.role === 'archer'
          ? 18
          : 15
      const enraged = actor.rageTimer > 0
      const senseRange = baseAggroRange + (enraged ? RAGE_RANGE_BONUS : 0)
      const leashRange = isBeastRole(actor.role)
        ? BEAST_LEASH_RANGE
        : senseRange * 2.25
      const colliderRadius = this.actorColliderRadiusForRole(actor.role)
      const hostileToPlayer = actor.hostileToPlayer
      const commandedSquadMember =
        isSquadMember(actor, this.faction)
      const squadIntent = selectSquadIntent(
        actor, combatTargets, this.faction, this.squadCommand, this.player.position,
        this.cameraYaw, actorPosition,
      )
      if (squadIntent) this.squadIntents.set(actor.id, squadIntent)
      const canSensePlayer = hostileToPlayer && playerDistance < senseRange
      const canTrackPlayer =
        hostileToPlayer && actor.playerAggro && playerDistance < leashRange
      // Captured before the sense block writes it, so "spotted the player just now" can
      // be told apart from "has been chasing them for a while" and only the first shouts.
      const wasPursuingPlayer = actor.playerAggro
      if (canSensePlayer || canTrackPlayer) {
        actor.playerAggro = true
        actor.aggroMemory = AGGRO_MEMORY_DURATION
        if (actor.lastKnownTargetPos) actor.lastKnownTargetPos.copy(this.player.position)
        else actor.lastKnownTargetPos = this.player.position.clone()
      }
      const pursuit = evaluatePlayerPursuit({
        hostileToPlayer,
        playerAggro: actor.playerAggro,
        aggroMemory: actor.aggroMemory,
        playerDistance,
        senseRange,
        leashRange,
      })
      const shouldPursuePlayer = pursuit.shouldPursue
      if (!shouldPursuePlayer) {
        actor.playerAggro = false
        actor.aggroMemory = 0
        actor.lastKnownTargetPos = null
      }
      let retaliationTarget: Actor | null = null
      if (commandedSquadMember) {
        actor.retaliationTimer = 0
        actor.targetId = null
      } else if (actor.retaliationTimer > 0 && actor.targetId) {
        const candidate = this.actors.find((other) => other.id === actor.targetId)
        if (
          candidate?.alive &&
          candidate.id !== actor.ignoredTargetId &&
          hostile(actor.allegiance, candidate.allegiance)
        ) {
          retaliationTarget = candidate
        } else {
          actor.retaliationTimer = 0
          actor.targetId = null
        }
      }
      const assignedEventProp = actor.eventPropTargetId
        ? this.eventPropTargets.get(actor.eventPropTargetId)
        : undefined

      if (squadIntent) {
        targetActor = squadIntent.target
        actor.targetId = targetActor?.id ?? null
        if (targetActor) {
          targetPosition = targetActor.mesh.position
        } else {
          followingFormation = squadIntent.catchUp
          const navigation = this.getSquadNavigation(actor, squadIntent.destination)
          squadPathUnavailable = navigation.blocked
          const destination = navigation.waypoint ?? navigation.destination
          if (destination && !navigation.blocked) {
            direction.set(destination.x - actor.mesh.position.x, 0, destination.z - actor.mesh.position.z)
            const distance = direction.length()
            if (distance > (navigation.waypoint ? 0.12 : SQUAD_ARRIVAL_DISTANCE)) {
              direction.normalize()
              moving = true
              movementDistanceLimit = distance
            }
            if (this.squadCommand.mode === 'hold' && navigation.destination &&
              squadDistance(actor.mesh.position, navigation.destination) <= SQUAD_ARRIVAL_DISTANCE) {
              this.squadIntents.set(actor.id, { ...squadIntent, status: 'holding' })
            }
          }
        }
      } else if (retaliationTarget) {
        targetActor = retaliationTarget
        targetPosition = retaliationTarget.mesh.position
      } else if (
        actor.aiMode === 'attackEventProp' &&
        assignedEventProp &&
        assignedEventProp.hp > 0 &&
        actor.rageTimer <= 0
      ) {
        actor.targetId = null
        actor.playerAggro = false
        targetEventProp = assignedEventProp
        targetPosition = targetEventProp.position
      } else {
        // §5C.1 — one scored pass over every hostile *and* the player, rather than the
        // Layer 3 order of "can I see the player? then nothing else exists". That
        // ordering measured out as a step function at 21 m (§9 Q2); scoring them
        // together is what removes it.
        //
        // The ranges are unchanged: a soldier still only picks NPC fights within 6.5 m
        // and only while the player is close enough to see it happen, because NPCs
        // converging across a whole square was never the problem.
        const huntRadius = commandedSquadMember
          ? actor.role === 'archer'
            ? 15
            : 9
          : isBeastRole(actor.role)
            ? BEAST_SENSE_RANGE
            : actor.role === 'archer'
              ? 15
              : 6.5
        const canHunt =
          actor.role !== 'commander' &&
          (commandedSquadMember || playerDistance < 32 || isBeastRole(actor.role))
        const playerThreat: PlayerThreat | null =
          shouldPursuePlayer && (pursuit.canSense || pursuit.canTrack)
            ? {
                position: this.player.position,
                hpFraction: this.maxHealth > 0 ? this.health / this.maxHealth : 1,
                provoked: actor.playerAggro,
              }
            : null
        const previousTargetId = actor.targetId
        const choice =
          canHunt || playerThreat
            ? selectThreat(
                actor,
                combatTargets,
                canHunt ? huntRadius : 0,
                actorPosition,
                playerThreat,
              )
            : null

        if (choice === THREAT_PLAYER) {
          actor.targetId = null
          pursuesPlayer = true
          targetsPlayer = true
          targetPosition = this.player.position
          // Something to fight outranks a report of something to fight.
          actor.alertTimer = 0
          actor.alertPos = null
          // §5C.3 — a beast that has just caught the player's scent tells the pack.
          if (!wasPursuingPlayer) {
            this.announceSighting(actor, null, this.player.position)
          }
        } else if (choice) {
          targetActor = choice
          actor.targetId = choice.id
          targetPosition = choice.mesh.position
          actor.alertTimer = 0
          actor.alertPos = null
          // §5C.3 — first sight of something new is worth shouting about. Re-shouting at
          // the same target every 1.5 s would just be noise.
          if (choice.id !== previousTargetId) {
            this.announceSighting(actor, choice.id, choice.mesh.position)
          }
        } else {
          actor.targetId = null
          if (shouldPursuePlayer && actor.lastKnownTargetPos) {
            pursuesPlayer = true
            investigating = true
            targetPosition = actor.lastKnownTargetPos
          } else if (actor.alertTimer > 0 && actor.alertPos) {
            // §5C.3 — an ally shouted. Go and look, then decide for yourself: the alert
            // carries a place, not an order, so the scoring above runs again on arrival.
            if (
              actor.mesh.position.distanceToSquared(actor.alertPos) <=
              ALERT_ARRIVAL_DISTANCE * ALERT_ARRIVAL_DISTANCE
            ) {
              actor.alertTimer = 0
              actor.alertPos = null
            } else {
              investigating = true
              targetPosition = actor.alertPos
            }
          } else if (actor.role !== 'commander') {
            const postDistance = this.moveToOrderPost(actor, direction, colliderRadius)
            if (postDistance > 0) {
              // §5C.4 — a standing order beats wandering: a garrison holds its site
              // instead of drifting, and a raid walks onto what it came for.
              moving = true
              movementDistanceLimit = postDistance
            } else {
              wandering = true
              let navigationTarget = this.getNavigationWaypoint(
                actor.mesh.position,
                actor.wanderTarget,
                colliderRadius,
              )
              const toWaypoint = (navigationTarget ?? actor.wanderTarget)
                .clone()
                .sub(actor.mesh.position)
              toWaypoint.y = 0
              if (
                actor.wanderTimer <= 0 ||
                toWaypoint.length() < 0.65 ||
                actor.mesh.position.distanceTo(actor.home) > 10
              ) {
                this.chooseWanderTarget(actor)
                navigationTarget = this.getNavigationWaypoint(
                  actor.mesh.position,
                  actor.wanderTarget,
                  colliderRadius,
                )
                toWaypoint
                  .copy(navigationTarget ?? actor.wanderTarget)
                  .sub(actor.mesh.position)
                toWaypoint.y = 0
              }
              const waypointDistance = toWaypoint.length()
              if (
                actor.idleTimer <= 0 &&
                waypointDistance > (navigationTarget ? 0.005 : 0.3)
              ) {
                direction.copy(toWaypoint).normalize()
                moving = true
                if (navigationTarget) movementDistanceLimit = waypointDistance
              }
            }
          }
        }
      }

      if (targetPosition) {
        const offset = targetPosition.clone().sub(actor.mesh.position)
        offset.y = 0
        const distance = offset.length()
        if (distance > 0.001) facingDirection.copy(offset).normalize()
        const squadNavigation = commandedSquadMember
          ? this.getSquadNavigation(actor, targetPosition) : null
        const navigationTarget = squadNavigation
          ? squadNavigation.waypoint
          : this.getNavigationWaypoint(actor.mesh.position, targetPosition, colliderRadius)
        const readyArcherInBand = this.shouldHoldArcherRange(
          actor,
          targetEventProp,
          distance,
        )

        if (readyArcherInBand) {
          const sight = this.tryStartArcherAction(
            actor,
            targetActor,
            targetPosition,
          )
          if (sight === 'blocked') blockedArcherIds.add(actor.id)
        } else if (squadNavigation?.blocked) {
          squadPathUnavailable = true
        } else if (navigationTarget) {
          const navigationOffset = new THREE.Vector3(
            navigationTarget.x - actor.mesh.position.x, 0, navigationTarget.z - actor.mesh.position.z,
          )
          navigationOffset.y = 0
          const navigationDistance = navigationOffset.length()
          if (navigationDistance > 0.005) {
            direction.copy(navigationOffset).normalize()
            facingDirection.copy(direction)
            moving = true
            movementDistanceLimit = navigationDistance
          }
        } else if (investigating) {
          if (distance > 0.75) {
            direction.copy(facingDirection)
            moving = true
          }
        } else if (actor.role === 'archer' && !targetEventProp) {
          if (distance < ARCHER_MIN_RANGE) {
            direction.copy(facingDirection).negate()
            moving = true
          } else if (distance > ARCHER_MAX_RANGE) {
            direction.copy(facingDirection)
            moving = true
          }
          if (distance <= ARCHER_MAX_RANGE + 0.75 && actor.attackCooldown <= 0) {
            this.tryStartArcherAction(
              actor,
              targetActor,
              targetPosition,
            )
          }
        } else if (actor.retreatTimer > 0) {
          direction.copy(facingDirection).negate()
          moving = true
        } else if (
          actor.role === 'boar' &&
          !targetEventProp &&
          actor.chargeCooldown <= 0 &&
          distance > 3.4 &&
          distance < BOAR_CHARGE_RANGE
        ) {
          // A boar does not close the distance, it commits to it. The wind-up is the
          // tell; after that it cannot steer, so it can be side-stepped.
          actor.chargeWindup = BOAR_CHARGE_WINDUP
          actor.chargeDirection.copy(facingDirection)
          actor.velocity.set(0, 0, 0)
        } else {
          const stopDistance = targetEventProp
            ? targetEventProp.attackRange
            : targetsPlayer
              ? 2.55
              : 2.45
          if (distance > stopDistance) {
            direction.copy(facingDirection)
            // §5C.5 — secondary attackers come in off the line instead of queueing on
            // the primary's approach. The offset fades to nothing over the last few
            // metres, or the offset point would rotate as fast as the attacker moves
            // and it would orbit the target forever.
            const flank = this.flankApproachOffset(
              actor,
              targetActor,
              targetsPlayer,
              distance,
              stopDistance,
            )
            if (flank !== 0) direction.applyAxisAngle(WORLD_UP, flank)
            moving = true
          } else if (actor.attackCooldown <= 0) {
            if (targetsPlayer) {
              this.startActorAction(
                actor,
                'meleePlayer',
                { kind: 'player' },
                targetPosition,
                stopDistance,
              )
            } else if (targetActor) {
              this.startActorAction(
                actor,
                'meleeActor',
                { kind: 'actor', id: targetActor.id },
                targetPosition,
                stopDistance,
              )
            } else if (targetEventProp) {
              this.startActorAction(
                actor,
                'eventProp',
                { kind: 'eventProp', id: targetEventProp.id },
                targetPosition,
                stopDistance,
              )
            }
          }
        }
      }

      if (actor.action) {
        this.settleActorLocomotion(actor, delta)
        this.animateActorCharacter(actor, delta, 0)
        this.updateChampionAura(actor)
        continue
      }

      if (actor.role !== 'commander' && !squadPathUnavailable) {
        const separation = this.getActorSeparation(actor)
        if (separation.lengthSq() > 0.0001) {
          direction.addScaledVector(separation, moving ? 0.72 : 1)
          moving = true
        }
      }

      let desiredSpeed = 0
      if (moving && direction.lengthSq() > 0) {
        const movementSpeed = followingFormation
          ? getSquadFollowSpeed(actor.speed, playerDistance)
          : actor.speed
        // §5D — a storm slows the *walking*, never the fighting. Trudging through sleet
        // is what weather looks like; a 22% combat penalty in the rain would be a balance
        // change nobody asked for, and it comes from `WorldEnvironment`'s mix rather than
        // from `weatherEnabled`, so switching precipitation off cannot change it.
        const inCombat =
          targetsPlayer ||
          targetActor !== null ||
          targetEventProp !== null ||
          retaliationTarget !== null
        desiredSpeed =
          movementSpeed *
          (pursuesPlayer || retaliationTarget ? 1.25 : 1) *
          (enraged ? RAGE_SPEED_MULTIPLIER : 1) *
          (this.hasCommanderAura(actor) ? COMMANDER_SPEED_MULTIPLIER : 1) *
          (wandering ? actor.wanderPace : 1) *
          (inCombat || isBeastRole(actor.role) ? 1 : this.ambientStormPace)
        direction.normalize()
      }

      const velocityDamping = moving ? NPC_ACCELERATION_DAMPING : NPC_BRAKING_DAMPING
      const desiredVelocityX = direction.x * desiredSpeed
      const desiredVelocityZ = direction.z * desiredSpeed
      actor.velocity.x = THREE.MathUtils.damp(
        actor.velocity.x,
        desiredVelocityX,
        velocityDamping,
        delta,
      )
      actor.velocity.z = THREE.MathUtils.damp(
        actor.velocity.z,
        desiredVelocityZ,
        velocityDamping,
        delta,
      )

      const requestedSpeed = Math.hypot(actor.velocity.x, actor.velocity.z)
      let travelled = 0
      let movementProgress = 0
      if (requestedSpeed > 0.02) {
        direction.set(actor.velocity.x / requestedSpeed, 0, actor.velocity.z / requestedSpeed)
        const requestedDirectionX = direction.x
        const requestedDirectionZ = direction.z
        const requestedDistance = Math.min(requestedSpeed * delta, movementDistanceLimit)
        const beforeX = actor.mesh.position.x
        const beforeZ = actor.mesh.position.z
        travelled = this.moveActorWithSteering(
          actor,
          direction,
          requestedDistance,
          false,
          direction,
          commandedSquadMember && this.squadCommand.mode === 'hold' ? this.squadCommand.anchor : undefined,
        )
        movementProgress = (actor.mesh.position.x - beforeX) * requestedDirectionX +
          (actor.mesh.position.z - beforeZ) * requestedDirectionZ
        if (
          requestedDistance > 0.001 &&
          travelled / requestedDistance < NPC_BLOCKED_SPEED_RATIO
        ) {
          actor.velocity.multiplyScalar(0.35)
        }
      } else {
        actor.velocity.set(0, 0, 0)
      }
      if (commandedSquadMember) {
        this.squadBlockedSeconds.set(actor.id, advanceSquadBlockedTime(
          this.squadBlockedSeconds.get(actor.id) ?? 0, delta,
          moving ? Math.min(requestedSpeed * delta, movementDistanceLimit) : 0,
          movementProgress, squadPathUnavailable,
        ))
      }

      const actualSpeed = delta > 0 ? travelled / delta : 0
      actor.visualSpeed = THREE.MathUtils.damp(actor.visualSpeed, actualSpeed, 14, delta)
      const roleSpeed = Math.max(actor.speed, 0.1)
      const desiredMotionBlend = THREE.MathUtils.clamp(actor.visualSpeed / roleSpeed, 0, 1.18)
      actor.motionBlend = THREE.MathUtils.damp(actor.motionBlend, desiredMotionBlend, 9, delta)
      this.advanceActorGait(actor, travelled, delta)

      const turnDirection =
        actualSpeed > 0.08
          ? direction
          : facingDirection.lengthSq() > 0
            ? facingDirection
            : null
      let lookYaw = Math.sin(this.elapsed * 0.62 + actor.phase * 2.3) * 0.3
      if (turnDirection) {
        const targetYaw = Math.atan2(turnDirection.x, turnDirection.z)
        const yawDelta = Math.atan2(
          Math.sin(targetYaw - actor.mesh.rotation.y),
          Math.cos(targetYaw - actor.mesh.rotation.y),
        )
        actor.turnLean = THREE.MathUtils.damp(
          actor.turnLean,
          THREE.MathUtils.clamp(yawDelta, -0.5, 0.5),
          8,
          delta,
        )
        actor.mesh.rotation.y = dampAngle(actor.mesh.rotation.y, targetYaw, 9, delta)
        if (facingDirection.lengthSq() > 0) {
          const facingYaw = Math.atan2(facingDirection.x, facingDirection.z)
          lookYaw = THREE.MathUtils.clamp(
            Math.atan2(
              Math.sin(facingYaw - actor.mesh.rotation.y),
              Math.cos(facingYaw - actor.mesh.rotation.y),
            ),
            -0.65,
            0.65,
          )
        }
      } else {
        actor.turnLean = THREE.MathUtils.damp(actor.turnLean, 0, 8, delta)
      }
      this.animateActorCharacter(actor, delta, lookYaw)
      this.updateChampionAura(actor)
    }
    this.advanceBlockedArcherHolds(blockedArcherIds, delta)
    // A beast that ran clear of the field is gone, not standing at the map edge running
    // on the spot: this is what makes breaking a pack a way to actually end a raid.
    for (const actorId of this.fledBeastIds) this.removeActorById(actorId)
    this.fledBeastIds.length = 0
    if (this.squadCommand.mode === 'regroup') {
      const members = this.actors.filter((actor) => isSquadMember(actor, this.faction))
      if (members.length > 0 && members.every((actor) => {
        const navigation = this.squadNavigation.get(actor.id)
        if (!navigation?.destination || !navigation.path) return false
        const destination = navigation.destination
        return actor.routTimer <= 0 && actor.reaction === 'none' &&
          (this.squadBlockedSeconds.get(actor.id) ?? 0) < SQUAD_BLOCKED_SECONDS &&
          squadDistance(actor.mesh.position, destination) <= SQUAD_ARRIVAL_DISTANCE + 0.25 &&
          this.isMovementPathClear(actor.mesh.position.x, actor.mesh.position.z,
            destination.x, destination.z, this.actorColliderRadiusForRole(actor.role))
      })) {
        this.squadCommand = issueSquadCommand(this.squadCommand, 'follow', this.squadCommand.anchor)
        this.callbacks.onNotice(SQUAD_COMMAND_COPY.regrouped, 'success')
      }
    }
    this.syncActorTelegraphs()
  }

  /**
   * §5C.2 — morale, for everything on the field. One entry point, two reasons.
   *
   * `ActorAi.evaluateMorale` owns the rule; this counts the inputs and starts the clock.
   * The two halves are deliberately not two systems: cohesion breaks a pack that has
   * lost its own kind, individual morale breaks anything that is hurt, alone, or has
   * just watched its commander go down. A wolf whose kin size is one falls through the
   * first and is caught by the second, which is exactly the `bear+wolf+boar` case §9
   * measured at 0 routs and correctly refused to call a bug.
   *
   * Roles whose `actorResolve` is `null` never get here at all. That is where campaign
   * safety lives: a commander cannot rout, so an objective that requires killing him can
   * never be stranded by one.
   */
  private updateActorMorale(actor: Actor, delta: number): void {
    actor.moraleTimer -= delta
    if (actor.moraleTimer > 0) return
    actor.moraleTimer += MORALE_CHECK_INTERVAL
    if (actor.aiMode === 'captive' || actor.rallyTimer > 0) return

    // A commander in earshot is both a morale bonus and, for someone already running,
    // the thing that turns them round.
    const commander = this.nearbyCommander(actor)
    if (actor.routTimer > 0) {
      // §5D — panic tracks. A villager already running re-measures what frightened it on
      // every check, which does two things the frozen version got wrong: it keeps running
      // while the wolf is still there instead of stopping every four seconds to be
      // caught, and it runs from where the wolf *is* rather than from where it was when
      // the panic started — a stale `alarmPos` curves the villager back into it.
      if (actor.routReason === 'panic') {
        const chasing = this.findCivilianAlarmFor(actor)
        if (chasing) {
          actor.routTimer = CIVILIAN_PANIC_SECONDS
          if (actor.alarmPos) {
            actor.alarmPos.set(chasing.source.x, chasing.source.y, chasing.source.z)
          } else {
            actor.alarmPos = new THREE.Vector3(
              chasing.source.x,
              chasing.source.y,
              chasing.source.z,
            )
          }
        }
        return
      }
      if (commander) this.rallyActor(actor)
      return
    }
    // The rout timer ran out. Recovery has to happen *here* rather than in
    // `updateRoutingActor`, because the frame the timer reaches zero skips the routing
    // branch entirely — putting it there left it unreachable, and an actor that had run
    // its clock out simply re-broke on the same frame and ran forever.
    if (actor.routReason !== 'none') {
      const panicked = actor.routReason === 'panic'
      actor.routReason = 'none'
      actor.alarmPos = null
      actor.rallyTimer = panicked ? CIVILIAN_PANIC_RECOVERY : MORALE_RALLY_SECONDS
      return
    }

    const alarm = this.findCivilianAlarmFor(actor)
    const broke = evaluateMorale(actor.role, {
      hpFraction: actor.maxHp > 0 ? actor.hp / actor.maxHp : 1,
      groupShare: localGroupShare(actor, this.actors, MORALE_GROUP_RADIUS, actorPosition),
      packShare: this.beastPackShare(actor),
      commanderNearby: commander !== null,
      commanderLost: actor.commanderLostTimer > 0,
      alarmDistance: alarm ? alarm.distance : Number.POSITIVE_INFINITY,
    })
    if (broke === 'none') return
    // Roadmap 1.6 — «Устав звериного перемирия» takes nerve out of the world: nobody breaks
    // and nobody runs. A villager's panic is left alone on purpose — that is a bystander
    // reflex rather than a fight leaving the field, and suppressing it would turn the card
    // into "civilians stand still while a wolf eats them", which is a different rule than
    // the one written on it.
    if (this.doctrineEffects.beastTruce && broke !== 'panic') return

    // §5D — panic is shorter and shallower than a rout on purpose. A villager keeps its
    // back to whatever frightened it rather than falling back on a rally point it does
    // not have, and its nerve returns in a second and a half so that a wolf still
    // standing over it starts the reflex again instead of leaving it standing there for
    // the full twelve seconds of rally immunity.
    if (broke === 'panic') {
      actor.routTimer = CIVILIAN_PANIC_SECONDS
      if (alarm) {
        if (actor.alarmPos) {
          actor.alarmPos.set(alarm.source.x, alarm.source.y, alarm.source.z)
        } else {
          actor.alarmPos = new THREE.Vector3(
            alarm.source.x,
            alarm.source.y,
            alarm.source.z,
          )
        }
      }
    } else {
      actor.routTimer = isBeastRole(actor.role) ? BEAST_ROUT_SECONDS : MORALE_ROUT_SECONDS
    }
    actor.routReason = broke
    actor.action = null
    actor.targetId = null
    actor.playerAggro = false
    actor.aggroMemory = 0
    actor.lastKnownTargetPos = null
    this.announceMoraleEvent(actor, describeRout(broke))
  }

  /**
   * §5D — what this actor would run from, or `null`. Non-bystanders never have one, and
   * the player only counts for a few seconds after they swing at something.
   */
  private findCivilianAlarmFor(actor: Actor): CivilianAlarm | null {
    if (!isPacifistRole(actor.role)) return null
    return findCivilianAlarm(
      actor,
      this.actors,
      CIVILIAN_ALARM_RADIUS,
      actorPosition,
      this.elapsed < this.civilianMenaceUntil
        ? { position: this.player.position, menacing: true }
        : null,
    )
  }

  /**
   * A rout the player cannot see is a number; one they can see is a moment. Rate-limited
   * because a squad breaking together would otherwise fill the feed with the same line.
   */
  private announceMoraleEvent(actor: Actor, message: string): void {    if (this.moraleNoticeCooldown > 0) return
    if (actor.mesh.position.distanceTo(this.player.position) > MORALE_NOTICE_RANGE) return
    this.moraleNoticeCooldown = MORALE_NOTICE_COOLDOWN
    this.callbacks.onNotice(message, 'info')
  }

  /** A living commander of this actor's own side, close enough to be heard. */
  private nearbyCommander(actor: Actor): Actor | null {
    if (actor.role === 'commander') return null
    for (const other of this.actors) {
      if (
        other.alive &&
        other.role === 'commander' &&
        other.reaction !== 'stagger' &&
        allegianceRelation(other.allegiance, actor.allegiance) === 'friendly' &&
        other.mesh.position.distanceToSquared(actor.mesh.position) <=
          COMMANDER_ORDER_RANGE * COMMANDER_ORDER_RANGE
      ) {
        return other
      }
    }
    return null
  }

  /** Back in the line, and steadied long enough that it does not break again instantly. */
  private rallyActor(actor: Actor): void {
    if (actor.routTimer <= 0) return
    actor.routTimer = 0
    actor.routReason = 'none'
    actor.rallyTimer = MORALE_RALLY_SECONDS
    actor.commanderLostTimer = 0
    this.announceMoraleEvent(actor, RALLY_NOTICE)
  }

  /**
   * Share of this beast's original pack still standing *and still nearby*. Distance
   * matters: a wolf that has been drawn away from the pack is as alone as one whose
   * pack is dead, which is why chasing a single wolf off is a viable tactic.
   */
  private beastPackShare(actor: Actor): number {
    return beastPackShare(actor, this.actors, WOLF_PACK_RADIUS, actorPosition)
  }

  /**
   * A broken actor runs, and animates while it does. Where it runs is the difference
   * between the two halves of §5C.2:
   *
   * - **A beast runs from whatever broke it** and, past the leash, is gone. That is what
   *   makes breaking a pack a way to end a raid.
   * - **A soldier falls back on his rally point** — `home`, which for a garrison is the
   *   site it spawned on — and stays in the world the whole time. He can be chased down,
   *   he can be rallied, and he comes back when he has got his nerve back. Nothing that
   *   an objective might need ever leaves the map because it lost a morale check.
   */
  private updateRoutingActor(actor: Actor, delta: number): void {
    const away = new THREE.Vector3()
    if (actor.routReason === 'panic') {
      // §5D — a villager has no rally point to fall back on, so it simply puts the thing
      // that frightened it behind itself. `alarmPos` rather than `nearestThreatPosition`
      // because the frightening thing is very often not hostile to the villager at all:
      // two soldiers fighting each other are `neutral` to it by the matrix and would not
      // be found by a hostility search.
      away
        .copy(actor.mesh.position)
        .sub(actor.alarmPos ?? this.nearestThreatPosition(actor))
    } else if (isBeastRole(actor.role)) {
      away.copy(actor.mesh.position).sub(this.nearestThreatPosition(actor))
    } else {
      away.copy(actor.home).sub(actor.mesh.position)
      away.y = 0
      // The rally point is already underfoot: falling back on it is not an option, so
      // give ground to whatever is doing the killing instead. Without this a soldier who
      // breaks while standing on his post just stands there being hit — the "rout as
      // skip your turn" failure that inverted the first measurement this harness took.
      if (away.lengthSq() <= MORALE_RALLY_POINT_TOLERANCE * MORALE_RALLY_POINT_TOLERANCE) {
        away.copy(actor.mesh.position).sub(this.nearestThreatPosition(actor))
        actor.routTimer = Math.min(actor.routTimer, MORALE_LAST_STAND_SECONDS)
      }
    }
    away.y = 0
    if (away.lengthSq() < 0.0001) away.set(Math.sin(actor.phase), 0, Math.cos(actor.phase))
    away.normalize()
    // §5D — a villager runs harder than a soldier giving ground. Measured, not chosen:
    // at the ordinary 1.15× a villager cannot outpace a wolf and scattering saved zero
    // lives in 60 fights, which is dead content. See `CIVILIAN_PANIC_SPEED_MULTIPLIER`.
    const flightSpeed =
      actor.speed *
      (actor.routReason === 'panic' ? CIVILIAN_PANIC_SPEED_MULTIPLIER : 1.15)
    const travelled = this.moveActorWithSteering(
      actor,
      away,
      flightSpeed * delta,
      false,
      away,
    )
    const actualSpeed = delta > 0 ? travelled / delta : 0
    actor.velocity.set(away.x * actualSpeed, 0, away.z * actualSpeed)
    if (travelled > 0.0001) {
      const yaw = Math.atan2(away.x, away.z)
      actor.mesh.rotation.y = dampAngle(actor.mesh.rotation.y, yaw, 9, delta)
    }
    actor.visualSpeed = THREE.MathUtils.damp(actor.visualSpeed, actualSpeed, 14, delta)
    actor.motionBlend = THREE.MathUtils.damp(
      actor.motionBlend,
      THREE.MathUtils.clamp(actor.visualSpeed / Math.max(flightSpeed, 0.1), 0, 1.18),
      9,
      delta,
    )
    this.advanceActorGait(actor, travelled, delta)
    this.animateActorCharacter(actor, delta, 0)
    if (
      isBeastRole(actor.role) &&
      actor.mesh.position.distanceTo(this.player.position) > BEAST_LEASH_RANGE
    ) {
      this.fledBeastIds.push(actor.id)
    }
  }

  /** Nearest thing this actor is at war with — the player counts as one of them. */
  private nearestThreatPosition(actor: Actor): THREE.Vector3 {
    let nearest = this.player.position
    let bestDistance = actor.hostileToPlayer
      ? actor.mesh.position.distanceToSquared(this.player.position)
      : Number.POSITIVE_INFINITY
    for (const other of this.actors) {
      if (!other.alive || other === actor) continue
      if (!hostile(actor.allegiance, other.allegiance)) continue
      const distance = actor.mesh.position.distanceToSquared(other.mesh.position)
      if (distance >= bestDistance) continue
      bestDistance = distance
      nearest = other.mesh.position
    }
    return nearest
  }

  /**
   * The boar's committed charge. Returns true while the charge owns the actor, so the
   * normal steering, targeting and separation code is skipped for its duration.
   */
  private updateBeastCharge(actor: Actor, delta: number): boolean {
    if (actor.role !== 'boar') return false
    if (actor.chargeWindup > 0) {
      actor.chargeWindup = Math.max(0, actor.chargeWindup - delta)
      this.settleActorLocomotion(actor, delta)
      this.animateActorCharacter(actor, delta, 0)
      if (actor.chargeWindup <= 0) actor.chargeTimer = BOAR_CHARGE_DURATION
      return true
    }
    if (actor.chargeTimer <= 0) return false

    actor.chargeTimer = Math.max(0, actor.chargeTimer - delta)
    const step = BOAR_CHARGE_SPEED * delta
    this.collisionProbe.copy(actor.mesh.position)
    const blocked = this.moveCharacter(
      this.collisionProbe,
      actor.chargeDirection.x * step,
      actor.chargeDirection.z * step,
      this.actorColliderRadiusForRole(actor.role),
    )
    let travelled = 0
    if (!blocked) {
      travelled = Math.hypot(
        this.collisionProbe.x - actor.mesh.position.x,
        this.collisionProbe.z - actor.mesh.position.z,
      )
      actor.mesh.position.copy(this.collisionProbe)
      actor.mesh.position.y = this.groundHeightAt(actor.mesh.position.x, actor.mesh.position.z)
    }
    actor.mesh.rotation.y = Math.atan2(actor.chargeDirection.x, actor.chargeDirection.z)
    actor.visualSpeed = delta > 0 ? travelled / delta : 0
    actor.motionBlend = THREE.MathUtils.damp(actor.motionBlend, travelled > 0 ? 1.18 : 0, 14, delta)
    this.advanceActorGait(actor, travelled, delta)
    this.animateActorCharacter(actor, delta, 0)
    this.resolveBoarChargeContact(actor)
    // A charge that hits a wall ends there rather than grinding along it.
    if (actor.chargeTimer <= 0 || blocked || travelled < step * 0.25) {
      actor.chargeTimer = 0
      actor.chargeCooldown = BOAR_CHARGE_COOLDOWN
    }
    return true
  }

  private resolveBoarChargeContact(actor: Actor): void {
    const reach = this.actorColliderRadiusForRole(actor.role) + 1.5
    if (
      actor.hostileToPlayer &&
      this.health > 0 &&
      actor.mesh.position.distanceTo(this.player.position) <= reach
    ) {
      const incoming = actor.mesh.position.clone().sub(this.player.position)
      incoming.y = 0
      this.damagePlayer(BOAR_CHARGE_DAMAGE * this.enemyDamageMultiplier(actor), incoming, true, {
        attackKind: 'allyMelee',
        sourceActorId: actor.id,
        source: { role: actor.role, allegiance: actor.allegiance },
      })
      actor.chargeTimer = 0
      actor.chargeCooldown = BOAR_CHARGE_COOLDOWN
      return
    }
    for (const other of this.actors) {
      if (
        !other.alive ||
        other === actor ||
        !hostile(actor.allegiance, other.allegiance) ||
        actor.mesh.position.distanceTo(other.mesh.position) > reach
      ) {
        continue
      }
      this.damageActor(
        other,
        BOAR_CHARGE_DAMAGE,
        actor.mesh.position,
        actor.allegiance,
        false,
        { attackKind: 'allyMelee', sourceActorId: actor.id, knockback: 5 },
      )
      actor.chargeTimer = 0
      actor.chargeCooldown = BOAR_CHARGE_COOLDOWN
      return
    }
  }

  /**
   * Where a health bar floats. A quadruped's back is barely a metre off the ground, so
   * the humanoid offset would leave the bar hanging in the air above it. `spawnActor`
   * and the per-frame reposition must agree, or the spawn-time value is overwritten on
   * the very first frame.
   */
  private actorHealthBarHeight(role: ActorRole): number {
    if (!isBeastRole(role)) return 3.65
    // One number for four animals put the troll's bar through its own chest. The
    // bar renders with the depth test off, so "roughly above it" is not good enough
    // — clear the skull, which is the tallest thing on any of them.
    const rig = BEAST_RIG[role as BeastKind]
    return (rig ? Math.max(rig.backHeight, rig.headY) : 1.4) + 0.86
  }

  private updateActorIndicators(actor: Actor): void {
    const playerDistance = actor.mesh.position.distanceTo(this.player.position)
    const ring = actor.mesh.getObjectByName('faction-ring')
    if (ring) {
      ring.visible = actor.alive && playerDistance < 42
      if (ring instanceof THREE.Mesh && ring.material instanceof THREE.MeshBasicMaterial) {
        const ragePulse = (Math.sin(this.elapsed * 14 + actor.phase) + 1) * 0.5
        ring.material.color.copy(this.allegianceColor(actor.allegiance))
        if (actor.rageTimer > 0) {
          ring.material.color.lerp(this.palette.danger, 0.55 + ragePulse * 0.35)
          ring.material.opacity = 0.66 + ragePulse * 0.22
          ring.scale.setScalar(1.04 + ragePulse * 0.14)
        } else {
          ring.material.opacity = 0.48
          ring.scale.setScalar(1)
        }
      }
    }

    actor.healthBar.position.set(
      actor.mesh.position.x,
      actor.mesh.position.y + this.actorHealthBarHeight(actor.role) * actor.mesh.scale.y,
      actor.mesh.position.z,
    )
    actor.healthBar.visible =
      actor.alive &&
      actor.hostileToPlayer &&
      playerDistance < 34 &&
      (this.elapsed < actor.healthBarVisibleUntil || actor.rageTimer > 0)
    characterPresenter(actor.mesh)?.setStatusPresentation(actor.healthBar.visible, actor.alive)
    this.updateActorOutlineVisibility(actor, playerDistance * playerDistance)
  }

  private updateActorOutlineVisibility(actor: Actor, playerDistanceSq?: number): void {
    let distanceSq = playerDistanceSq
    if (distanceSq === undefined) {
      const dx = actor.mesh.position.x - this.player.position.x
      const dy = actor.mesh.position.y - this.player.position.y
      const dz = actor.mesh.position.z - this.player.position.z
      distanceSq = dx * dx + dy * dy + dz * dz
    }
    this.setOutlineVisible(
      actor.outlineBinding,
      this.inkOutlinesEnabled &&
        distanceSq <= OUTLINE_ACTOR_DISTANCE_SQ &&
        (actor.alive || this.elapsed < actor.outlineUntil),
    )
  }

  private registerOutline(root: THREE.Object3D, kind: OutlineKind): OutlineBinding {
    const binding = this.artLibrary.applyOutline(root, kind)
    for (const shell of binding.shells) {
      if (shell.parent?.userData.visualSubsystem === 'dynamicArt') shell.userData.visualSubsystem = 'dynamicArt'
    }
    this.outlineBindings.push(binding)
    this.setOutlineVisible(binding, false)
    return binding
  }

  private registerInteractableOutline(
    root: THREE.Object3D,
    positionRoot: THREE.Object3D = root,
  ): OutlineBinding {
    const binding = this.registerOutline(root, 'interactable')
    this.interactableOutlineBindings.push({ binding, positionRoot })
    this.updateInteractableOutline(binding, positionRoot)
    return binding
  }

  private registerNamedInteractableOutline(root: THREE.Object3D, name: string): OutlineBinding | null {
    const target = root.getObjectByName(name)
    return target ? this.registerInteractableOutline(target, root) : null
  }

  private updateInteractableOutlines(): void {
    for (const entry of this.interactableOutlineBindings) {
      this.updateInteractableOutline(entry.binding, entry.positionRoot)
    }
  }

  private updateInteractableOutline(binding: OutlineBinding, positionRoot: THREE.Object3D): void {
    const dx = positionRoot.position.x - this.player.position.x
    const dy = positionRoot.position.y - this.player.position.y
    const dz = positionRoot.position.z - this.player.position.z
    this.setOutlineVisible(
      binding,
      this.inkOutlinesEnabled &&
        dx * dx + dy * dy + dz * dz <= OUTLINE_INTERACTABLE_DISTANCE_SQ,
    )
  }

  private updatePlayerOutlineVisibility(): void {
    const distanceSq = this.camera.position.distanceToSquared(this.player.position)
    this.setOutlineVisible(
      this.playerOutline,
      this.inkOutlinesEnabled && distanceSq >= OUTLINE_PLAYER_HIDE_DISTANCE_SQ,
    )
  }

  private setOutlineVisible(binding: OutlineBinding, visible: boolean): void {
    for (const shell of binding.shells) {
      shell.userData.policyOutlineEnabled = visible
      shell.visible = visible && shell.parent?.userData.characterInkEnabled !== false
    }
  }

  private unregisterOutlineRoot(root: THREE.Object3D): void {
    for (let index = this.interactableOutlineBindings.length - 1; index >= 0; index -= 1) {
      const entry = this.interactableOutlineBindings[index]
      if (
        this.objectBelongsToRoot(root, entry.binding.root) ||
        this.objectBelongsToRoot(root, entry.positionRoot)
      ) {
        // Release, don't just forget. Dropping the reference detaches nothing and
        // frees nothing: an instanced shell owns a vertex array object that only
        // its own dispose event returns, and this runs every time an actor dies.
        this.artLibrary.releaseOutline(entry.binding)
        this.interactableOutlineBindings.splice(index, 1)
      }
    }
    for (let index = this.outlineBindings.length - 1; index >= 0; index -= 1) {
      const binding = this.outlineBindings[index]
      if (this.objectBelongsToRoot(root, binding.root)) {
        this.artLibrary.releaseOutline(binding)
        this.outlineBindings.splice(index, 1)
      }
    }
  }

  private objectBelongsToRoot(root: THREE.Object3D, candidate: THREE.Object3D): boolean {
    let current: THREE.Object3D | null = candidate
    while (current) {
      if (current === root) return true
      current = current.parent
    }
    return false
  }

  private getAimDirection(): THREE.Vector3 {
    return new THREE.Vector3(Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw))
  }

  private getViewDirection(): THREE.Vector3 {
    const direction = this.getAimDirection().multiplyScalar(Math.cos(this.cameraPitch))
    direction.y = -Math.sin(this.cameraPitch)
    return direction
  }

  private tryStartArcherAction(
    actor: Actor,
    targetActor: Actor | null,
    targetPosition: THREE.Vector3,
  ): 'clear' | 'blocked' | 'deferred' {
    const sight = this.combatLineOfSight?.segment(
      actor.mesh.position,
      targetPosition,
      'archerAdmission',
    ) ?? { status: 'clear' as const }
    if (sight.status !== 'clear') return sight.status
    this.startActorAction(
      actor,
      'arrow',
      targetActor
        ? { kind: 'actor', id: targetActor.id }
        : { kind: 'player' },
      targetPosition,
      ARCHER_MAX_RANGE,
    )
    return 'clear'
  }

  private shouldHoldArcherRange(
    actor: Actor,
    targetEventProp: EventPropTarget | null,
    distance: number,
  ): boolean {
    return (
      actor.role === 'archer' &&
      !targetEventProp &&
      actor.attackCooldown <= 0 &&
      distance >= ARCHER_MIN_RANGE &&
      distance <= ARCHER_MAX_RANGE
    )
  }

  private startActorAction(
    actor: Actor,
    kind: ActorActionKind,
    target: ActorAction['target'],
    targetPosition: THREE.Vector3,
    contactRange: number,
  ): void {
    if (!canStartAction(actor)) return
    actor.attackCooldown = this.actorAttackInterval(actor, actionCooldown(kind, actor.role))
    actor.velocity.set(0, 0, 0)
    const heading = targetPosition.clone().sub(actor.mesh.position)
    heading.y = 0
    if (heading.lengthSq() > 0.0001) heading.normalize()
    else heading.set(Math.sin(actor.mesh.rotation.y), 0, Math.cos(actor.mesh.rotation.y))
    const action: ActorAction = {
      kind,
      phase: 'windup',
      elapsed: 0,
      duration: actionWindup(actor.role),
      target,
      targetPosition: targetPosition.clone(),
      headingX: heading.x,
      headingZ: heading.z,
      headingLocked: false,
      contactRange,
    }
    actor.action = action
    this.faceActorToward(actor, targetPosition, 1)
    this.playActorActionSound(actor, action, 'attackTell')
  }

  private updateActorAction(actor: Actor, delta: number): void {
    const action = actor.action
    if (!action) return
    if (action.target.kind === 'actor') {
      const targetId = action.target.id
      const target = this.actors.find((candidate) => candidate.id === targetId)
      if (target && this.isInactiveFinaleActor(target)) {
        this.releaseActorTelegraph(actor.id)
        actor.action = null
        actor.targetId = null
        return
      }
    }
    const livePosition = this.resolveActorActionTarget(actor, action)
    const previousElapsed = action.elapsed
    const nextElapsed = previousElapsed + delta
    let contactPosition = livePosition
    if (livePosition) {
      if (!action.headingLocked) {
        const spec = actorTelegraphSpec(actor.role)
        const ordinaryMelee =
          action.phase === 'windup' &&
          (action.kind === 'meleePlayer' || action.kind === 'meleeActor') &&
          spec !== null &&
          spec.lockShare > 0
        const lockAt = ordinaryMelee
          ? action.duration * (1 - spec.lockShare)
          : Number.POSITIVE_INFINITY
        if (ordinaryMelee && nextElapsed >= lockAt) {
          const fraction = delta > 0
            ? THREE.MathUtils.clamp((lockAt - previousElapsed) / delta, 0, 1)
            : 1
          const lockPosition = action.targetPosition.clone().lerp(livePosition, fraction)
          this.updateActorActionHeading(actor, action, lockPosition)
          action.headingLocked = true
        } else {
          this.updateActorActionHeading(actor, action, livePosition)
        }
      }
      if (
        action.phase === 'windup' &&
        (action.kind === 'meleePlayer' || action.kind === 'meleeActor') &&
        nextElapsed >= action.duration
      ) {
        const fraction = delta > 0
          ? THREE.MathUtils.clamp((action.duration - previousElapsed) / delta, 0, 1)
          : 1
        contactPosition = action.targetPosition.clone().lerp(livePosition, fraction)
      }
      action.targetPosition.copy(livePosition)
    }
    this.faceActorHeading(actor, action.headingX, action.headingZ, delta)

    action.elapsed = nextElapsed
    if (action.phase === 'windup') {
      if (action.elapsed < action.duration) return
      this.releaseActorTelegraph(actor.id)
      this.resolveActorActionContact(actor, action, contactPosition)
      if (!actor.alive || actor.reaction === 'stagger' || actor.action !== action) return
      if (actor.role === 'scout') actor.retreatTimer = SCOUT_RETREAT_DURATION
      action.phase = 'recovery'
      action.elapsed = 0
      action.duration = actionRecovery(actor.role)
      return
    }

    if (action.elapsed >= action.duration) actor.action = null
  }

  private resolveActorActionTarget(
    actor: Actor,
    action: ActorAction,
  ): THREE.Vector3 | null {
    if (action.target.kind === 'player') {
      return this.health > 0 && actor.hostileToPlayer
        ? this.player.position
        : null
    }
    if (action.target.kind === 'actor') {
      const targetId = action.target.id
      const target = this.actors.find((candidate) => candidate.id === targetId)
      return target?.alive && !this.isInactiveFinaleActor(target) &&
        hostile(actor.allegiance, target.allegiance)
        ? target.mesh.position
        : null
    }
    const target = this.eventPropTargets.get(action.target.id)
    return target && target.hp > 0 ? target.position : null
  }

  private resolveActorActionContact(
    actor: Actor,
    action: ActorAction,
    sampledTargetPosition: THREE.Vector3 | null = null,
  ): void {
    const finaleActor = finaleOwnsActor(this.finale.identity, actor)
    if (finaleActor) {
      const target = this.resolveActorActionTarget(actor, action)
      if (!this.finaleWithinArena() || !target || !this.finaleLineClear(actor.mesh.position, target)) {
        this.playActorActionSound(actor, action, 'whiff')
        return
      }
    }
    if (action.kind === 'arrow') {
      const livePosition = this.resolveActorActionTarget(actor, action)
      if (!livePosition) {
        this.playActorActionSound(actor, action, 'whiff')
        return
      }
      if (!finaleActor && this.combatLineOfSight) {
        const sight = this.combatLineOfSight.segment(
          actor.mesh.position,
          livePosition,
          'npcArrow',
        )
        if (sight.status !== 'clear') {
          this.playActorActionSound(actor, action, 'whiff')
          return
        }
      }
      this.fireActorArrow(actor, livePosition)
      return
    }

    const livePosition = this.resolveActorActionTarget(actor, action)
    const shapePosition = sampledTargetPosition ?? livePosition
    const targetActorId = action.target.kind === 'actor' ? action.target.id : null
    const targetActor = targetActorId
      ? this.actors.find((candidate) => candidate.id === targetActorId)
      : null
    const targetRadius =
      action.target.kind === 'player'
        ? PLAYER_COLLIDER_RADIUS
        : targetActor
          ? this.actorColliderRadiusForRole(targetActor.role)
          : 0
    const connected = livePosition && shapePosition && (
      action.kind === 'meleePlayer' || action.kind === 'meleeActor'
        ? isWithinLockedMeleeShape({
            role: actor.role,
            offsetX: shapePosition.x - actor.mesh.position.x,
            offsetZ: shapePosition.z - actor.mesh.position.z,
            headingX: action.headingX,
            headingZ: action.headingZ,
            contactRange: action.contactRange,
            targetRadius,
          })
        : isWithinContact(actor.mesh.position.distanceTo(livePosition), action.contactRange)
    )
    if (!connected) {
      this.playActorActionSound(actor, action, 'whiff')
      return
    }
    if (
      !finaleActor &&
      livePosition &&
      (action.kind === 'meleePlayer' || action.kind === 'meleeActor') &&
      this.combatLineOfSight
    ) {
      const sight = this.combatLineOfSight.melee(
        actor.mesh.position,
        livePosition,
        targetRadius,
        'npcMelee',
      )
      const rejected = sight.status !== 'clear'
      this.recordOrdinaryMeleeLos('npc', rejected)
      if (rejected) {
        this.playActorActionSound(actor, action, 'whiff')
        return
      }
    }
    if (action.kind === 'meleePlayer') {
      this.actorAttackPlayer(actor)
      return
    }
    if (action.kind === 'meleeActor' && action.target.kind === 'actor') {
      const targetId = action.target.id
      const target = this.actors.find((candidate) => candidate.id === targetId)
      if (target?.alive && hostile(actor.allegiance, target.allegiance)) {
        this.actorAttackActor(actor, target)
      }
      return
    }
    if (action.kind === 'eventProp' && action.target.kind === 'eventProp') {
      const target = this.eventPropTargets.get(action.target.id)
      if (target && target.hp > 0) this.actorAttackEventProp(actor, target)
    }
  }

  private playActorActionSound(
    actor: Actor,
    action: ActorAction,
    cue: Extract<SoundCue, 'attackTell' | 'whiff'>,
  ): void {
    if (action.target.kind !== 'player') return
    const intensity =
      actor.role === 'champion' || actor.role === 'commander'
        ? 1
        : actor.role === 'brute'
          ? 0.82
          : 0.58
    this.playSound(cue, {
      position: actor.mesh.position,
      intensity,
      variantSeed: this.stableSeed(`${actor.id}:${action.kind}:${cue}`),
    })
  }

  private faceActorToward(actor: Actor, position: THREE.Vector3, delta: number): void {
    const offset = position.clone().sub(actor.mesh.position)
    offset.y = 0
    if (offset.lengthSq() <= 0.0001) return
    this.faceActorHeading(actor, offset.x, offset.z, delta)
  }

  private updateActorActionHeading(
    actor: Actor,
    action: ActorAction,
    position: THREE.Vector3,
  ): void {
    const offsetX = position.x - actor.mesh.position.x
    const offsetZ = position.z - actor.mesh.position.z
    const length = Math.hypot(offsetX, offsetZ)
    if (length <= 0.0001) return
    action.headingX = offsetX / length
    action.headingZ = offsetZ / length
  }

  private faceActorHeading(actor: Actor, headingX: number, headingZ: number, delta: number): void {
    if (Math.hypot(headingX, headingZ) <= 0.0001) return
    const yaw = Math.atan2(headingX, headingZ)
    actor.mesh.rotation.y =
      delta >= 1 ? yaw : dampAngle(actor.mesh.rotation.y, yaw, 13, delta)
  }

  private updateActorReaction(actor: Actor, delta: number): void {
    advanceReaction(actor, delta)
  }

  private applyActorDamageReaction(
    actor: Actor,
    result: DamageResult,
    attackKind: AttackKind,
    requestedKnockback: number,
  ): void {
    if (!result.applied) return
    actor.lastHitDirection.copy(result.direction)
    actor.lastHitDirection.y = 0
    if (actor.lastHitDirection.lengthSq() > 0.0001) actor.lastHitDirection.normalize()
    if (requestedKnockback > 0 && !result.killed) {
      const motionScale =
        !this.screenShakeEnabled || this.reducedMotion ? REDUCED_MOTION_COMBAT_SCALE : 1
      actor.knockbackVelocity.addScaledVector(
        actor.lastHitDirection,
        knockbackMagnitude(actor.role, requestedKnockback, motionScale),
      )
      if (actor.knockbackVelocity.length() > KNOCKBACK_MAX_SPEED) {
        actor.knockbackVelocity.setLength(KNOCKBACK_MAX_SPEED)
      }
    }
    if (!applyDamageReaction(actor, result, attackKind)) return

    // The stance broke. Everything below is scene-side and stays here: a telegraph is a
    // mesh and `CombatResolver` has no scene.
    actor.retreatTimer = 0
    actor.velocity.set(0, 0, 0)
    actor.action = null
    this.releaseActorTelegraph(actor.id)
    this.interruptFinaleAttack(actor.id)
  }

  private updateActorKnockback(actor: Actor, delta: number): number {
    const speed = actor.knockbackVelocity.length()
    if (speed <= 0.001) {
      actor.knockbackVelocity.set(0, 0, 0)
      return 0
    }
    const startX = actor.mesh.position.x
    const startZ = actor.mesh.position.z
    const requestedX = actor.knockbackVelocity.x * delta
    const requestedZ = actor.knockbackVelocity.z * delta
    this.moveCharacter(
      actor.mesh.position,
      requestedX,
      requestedZ,
      this.actorColliderRadiusForRole(actor.role),
    )
    actor.mesh.position.y = this.groundHeightAt(
      actor.mesh.position.x,
      actor.mesh.position.z,
    )
    const actualX = actor.mesh.position.x - startX
    const actualZ = actor.mesh.position.z - startZ
    if (Math.abs(actualX - requestedX) > 0.001) actor.knockbackVelocity.x = 0
    if (Math.abs(actualZ - requestedZ) > 0.001) actor.knockbackVelocity.z = 0
    actor.knockbackVelocity.multiplyScalar(Math.exp(-KNOCKBACK_DAMPING * delta))
    if (actor.knockbackVelocity.lengthSq() < 0.0001) {
      actor.knockbackVelocity.set(0, 0, 0)
    }
    return actor.knockbackVelocity.length()
  }

  private telegraphPriorityForRole(role: ActorRole): number {
    if (role === 'brute' || role === 'champion' || role === 'commander') return 3
    if (role === 'archer') return 2
    return 1
  }

  private syncActorTelegraphs(): void {
    if (
      this.paused ||
      this.ended ||
      document.hidden ||
      !document.hasFocus()
    ) {
      this.releaseAllTelegraphs()
      return
    }
    const selected = this.actors
      .filter((actor) =>
        actor.alive &&
        actor.action?.phase === 'windup' &&
        actorTelegraphSpec(actor.role) !== null,
      )
      .sort((left, right) => {
        const leftDirect = left.action?.target.kind === 'player'
        const rightDirect = right.action?.target.kind === 'player'
        if (leftDirect !== rightDirect) return leftDirect ? -1 : 1
        const distance =
          left.mesh.position.distanceToSquared(this.player.position) -
          right.mesh.position.distanceToSquared(this.player.position)
        if (Math.abs(distance) > 1e-9) return distance
        const severity =
          this.telegraphPriorityForRole(right.role) -
          this.telegraphPriorityForRole(left.role)
        if (severity !== 0) return severity
        return left.id < right.id ? -1 : left.id > right.id ? 1 : 0
      })
      .slice(0, TELEGRAPH_MAX)
    const selectedIds = new Set(selected.map((actor) => actor.id))
    for (const entry of this.telegraphPool) {
      if (entry.ownerId !== null && !selectedIds.has(entry.ownerId)) {
        this.releaseActorTelegraph(entry.ownerId)
      }
    }
    for (const actor of selected) {
      const spec = actorTelegraphSpec(actor.role)
      const action = actor.action
      if (!spec || !action) continue
      let entry = this.telegraphPool.find((candidate) => candidate.ownerId === actor.id)
      if (!entry) entry = this.telegraphPool.find((candidate) => candidate.ownerId === null)
      if (!entry && this.telegraphPool.length < TELEGRAPH_MAX) {
        entry = this.createActorTelegraph(spec.kind)
      }
      if (!entry) continue
      entry.ownerId = actor.id
      entry.kind = spec.kind
      entry.mesh.geometry = this.telegraphGeometry(spec.kind)
      entry.mesh.material.color.copy(
        actor.role === 'archer' ? this.palette.warning : this.palette.danger,
      )
      entry.mesh.visible = true
      this.updateActorTelegraph(actor, action)
    }
  }

  private createActorTelegraph(kind: ActorTelegraphKind): TelegraphEntry {
    const material = new THREE.MeshBasicMaterial({
      color: this.palette.warning,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const mesh = new THREE.Mesh(this.telegraphGeometry(kind), material)
    mesh.visible = false
    mesh.renderOrder = 2
    this.scene.add(mesh)
    const entry = { mesh, ownerId: null, kind }
    this.telegraphPool.push(entry)
    return entry
  }

  private updateActorTelegraph(actor: Actor, action: ActorAction): void {
    const entry = this.telegraphPool.find((candidate) => candidate.ownerId === actor.id)
    if (!entry) return
    const progress = THREE.MathUtils.clamp(action.elapsed / action.duration, 0, 1)
    const eased = 1 - (1 - progress) * (1 - progress)
    const lengthProgress = this.reducedMotion ? 1 : eased
    const yaw = Math.atan2(action.headingX, action.headingZ)
    const width = actorTelegraphSpec(actor.role)?.width ?? 0
    entry.mesh.position.set(
      actor.mesh.position.x,
      this.groundHeightAt(actor.mesh.position.x, actor.mesh.position.z) +
        TELEGRAPH_Y,
      actor.mesh.position.z,
    )
    entry.mesh.rotation.set(0, yaw, 0)
    entry.mesh.scale.set(
      width,
      1,
      Math.max(0.08, action.contactRange * (entry.kind === 'aim' ? 1 : lengthProgress)),
    )
    entry.mesh.material.opacity = 0.34 + eased * 0.48
  }

  private releaseActorTelegraph(actorId: string): void {
    const entry = this.telegraphPool.find((candidate) => candidate.ownerId === actorId)
    if (!entry) return
    entry.ownerId = null
    entry.mesh.visible = false
    entry.mesh.material.opacity = 0
  }

  private releaseAllTelegraphs(): void {
    for (const entry of this.telegraphPool) {
      entry.ownerId = null
      entry.mesh.visible = false
      entry.mesh.material.opacity = 0
    }
  }

  private telegraphGeometry(kind: ActorTelegraphKind): THREE.BufferGeometry {
    const existing = this.telegraphGeometries.get(kind)
    if (existing) return existing
    const geometry = new THREE.BufferGeometry()
    const positions =
      kind === 'wedge'
        ? [0, 0, 0, -0.5, 0, 1, 0.5, 0, 1]
        : kind === 'commander'
          ? [
              -0.5, 0, 0.08, 0.5, 0, 0.08, 0, 0, 0.42,
              -0.5, 0, 0.54, 0.5, 0, 0.54, 0, 0, 0.9,
            ]
          : [
              -0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 1,
              -0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 1,
            ]
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.computeBoundingSphere()
    this.telegraphGeometries.set(kind, geometry)
    return geometry
  }

  private fireArrow(): void {
    if (this.bowAiming) this.resolveBowAim()
    const direction = this.bowAiming ? this.bowAim.direction.clone() : this.getViewDirection()
    this.activePlayerAttackKind = 'arrow'
    if (!this.bowAiming) this.player.rotation.y = Math.atan2(direction.x, direction.z)
    const origin = this.bowAiming ? this.bowAim.origin.clone() : this.player.position
      .clone()
      .add(new THREE.Vector3(0, 1.75, 0))
      .addScaledVector(direction, 1)
    this.spawnProjectile(
      'player',
      this.faction,
      origin,
      direction.clone().multiplyScalar(BOW_SPEED).add(new THREE.Vector3(0, this.bowAiming ? 0 : 0.55, 0)),
      BOW_RANGE / BOW_SPEED,
      BOW_DAMAGE,
      null,
      0.25,
    )
    this.playSound('bow')
    this.presentBowAim()
    ;(characterPresenter(this.player) ?? this.legacyBowPresentation)?.beginArrowPresentation(
      direction, direction.y + (this.bowAiming ? 0 : 0.55 / BOW_SPEED))
  }

  private cleave(): void {
    const direction = this.getAimDirection()
    this.activePlayerAttackKind = 'cleave'
    this.player.rotation.y = Math.atan2(direction.x, direction.z)
    this.moveCharacter(
      this.player.position,
      direction.x * CLEAVE_DASH_DISTANCE,
      direction.z * CLEAVE_DASH_DISTANCE,
      PLAYER_COLLIDER_RADIUS,
    )
    this.attackAnimation = 1

    const armPenalty =
      (this.body.leftArm === 'missing' ? 5 : 0) +
      (this.body.rightArm === 'missing' ? 9 : 0)
    const dealt = Math.max(8, this.damage - armPenalty) * CLEAVE_DAMAGE_MULTIPLIER
    const feedbackEvents: CombatFeedbackEvent[] = []
    for (const actor of this.actors) {
      // §5D — the arc takes whoever is standing in it, villagers included. Unlike the
      // melee auto-target this is aimed by hand, so there is nothing to protect the
      // player from.
      if (!actor.alive) continue
      if (!actor.hostileToPlayer && actor.allegiance !== 'civilian') continue
      const offset = actor.mesh.position.clone().sub(this.player.position)
      offset.y = 0
      const distance = offset.length()
      if (
        distance > CLEAVE_RADIUS ||
        (distance > 0.001 && offset.normalize().dot(direction) < CLEAVE_ARC_DOT)
      ) {
        continue
      }
      if (this.visualPolicy.mode !== 'enhanced') {
        const impactPosition = actor.mesh.position.clone().add(new THREE.Vector3(0, 1.25, 0))
        const incomingDirection = this.player.position.clone().sub(actor.mesh.position)
        incomingDirection.y = 0
        this.createSparks(impactPosition, incomingDirection, SPARK_COUNT_CLEAVE)
      }
      const result = this.damageActor(actor, dealt, this.player.position, this.faction, true, {
        attackKind: 'cleave',
        detachChance: 0.75,
        knockback: CLEAVE_KNOCKBACK_DISTANCE,
        deferFeedback: true,
      })
      if (!result.applied) continue
      const event: CombatFeedbackEvent = {
        ...result,
        attackKind: 'cleave',
        targetId: actor.id,
        directPlayerAction: true,
      }
      feedbackEvents.push(event)
      this.presentCombatFeedback(event, { callout: false, hitStop: false, sound: false })
    }
    if (feedbackEvents.length > 0) {
      this.addTrauma(TRAUMA_CLEAVE)
      this.presentCleaveFeedback(feedbackEvents)
    }
    this.queueCameraAccent(
      'cleave',
      feedbackEvents.length > 0 ? 5.5 : 2,
      feedbackEvents.length > 0 ? 0.24 : 0.16,
    )
    this.playSound('cleave')
  }

  private fireActorArrow(actor: Actor, targetPosition: THREE.Vector3): void {
    const origin = actor.mesh.position.clone().add(new THREE.Vector3(0, 1.65, 0))
    const target = targetPosition.clone().add(new THREE.Vector3(0, 1.45, 0))
    const direction = target.sub(origin).normalize()
    origin.addScaledVector(direction, 0.85)
    this.spawnProjectile(
      'actor',
      actor.allegiance,
      origin,
      direction.multiplyScalar(ACTOR_ARROW_SPEED),
      1.25,
      this.actorDamageWithAura(actor, ACTOR_ARROW_DAMAGE) *
        this.enemyDamageMultiplier(actor),
      actor.id,
      0,
      finaleOwnsActor(this.finale.identity, actor),
    )
    if (actor.mesh.position.distanceTo(this.player.position) < 20) {
      this.playSound('arrow', {
        position: actor.mesh.position,
        variantSeed: this.actorSequence + actor.id.length,
      })
    }
  }

  private spawnProjectile(
    owner: Projectile['owner'],
    allegiance: Allegiance,
    position: THREE.Vector3,
    velocity: THREE.Vector3,
    life: number,
    damage: number,
    sourceActorId: string | null,
    detachChance: number,
    finale = false,
    straight = false,
  ): void {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.12, 0.9),
      new THREE.MeshStandardMaterial({
        color: this.allegianceColor(allegiance),
        emissive: this.allegianceColor(allegiance),
        emissiveIntensity: 0.35,
        roughness: 0.55,
      }),
    )
    mesh.position.copy(position)
    mesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      velocity.clone().normalize(),
    )
    mesh.castShadow = true
    this.scene.add(mesh)
    this.projectiles.push({
      mesh,
      velocity,
      life,
      owner,
      allegiance,
      damage,
      sourceActorId,
      travelled: 0,
      detachChance,
      finale,
      straight,
    })
  }

  private updateCommander(actor: Actor, delta: number): void {
    this.broadcastCommanderOrder(actor)
    if (!this.commanderGathersMen(actor)) return
    actor.reinforcementTimer -= delta
    if (actor.reinforcementTimer > 0) return
    actor.reinforcementTimer += COMMANDER_REINFORCEMENT_INTERVAL
    if (
      actor.reinforcementsCalled >= COMMANDER_REINFORCEMENT_LIMIT ||
      // W1-6 — out of his own side's share only: a summons never borrows the room a
      // contract or a located fight would stage in, and never pushes anyone out for it.
      // With no room it waits for the next call, as it always has.
      !this.reserveOwnActorSlots(actor.budgetCategory, 1)
    ) {
      return
    }

    const angle = actor.phase + actor.reinforcementsCalled * 1.9
    const position = actor.mesh.position.clone().add(
      new THREE.Vector3(Math.sin(angle) * 3.2, 0, Math.cos(angle) * 3.2),
    )
    this.spawnActor(
      actor.allegiance,
      'soldier',
      position.x,
      position.z,
      this.actors.length,
      {
        budget: actor.budgetCategory,
        objectiveEligible: false,
        squadEligible: false,
        generatedRegionId: actor.generatedRegionId,
        hostileToPlayer: actor.hostileToPlayer,
      },
    )
    actor.reinforcementsCalled += 1
    if (actor.mesh.position.distanceTo(this.player.position) < 35) {
      this.callbacks.onNotice(REINFORCEMENTS_ORDERED_NOTICE, 'warning')
    }
  }

  /**
   * W1-6 — whether a commander's reinforcement clock runs this frame.
   *
   * One hostile to the player keeps the old rule: the men he gathers are part of the fight
   * the player walks into, so he gathers them whether or not anyone is swinging yet. One
   * who is not — the guard's own garrisons at the two palace strongholds the elves and the
   * villain march on — calls for men only while his own are fighting, and his clock stands
   * still in between. He used to call four the moment his square streamed in, every time it
   * did, with nobody to fight, and those idle garrisons were what filled the room a guard
   * contract nearby needed.
   */
  private commanderGathersMen(commander: Actor): boolean {
    return (
      commander.hostileToPlayer ||
      isCommanderGroupEngaged(
        commander,
        this.actors,
        COMMANDER_ORDER_RANGE,
        (actor) => actor.mesh.position,
        (actor) => actor.action !== null,
      )
    )
  }

  /**
   * §5C.4 — a commander stops being furniture with an aura attached.
   *
   * Before Layer 4 a commander was a stationary damage buff that occasionally called
   * reinforcements; the actors around him made every decision alone. Now he hands out a
   * standing order, and the order is what an ally does when it has nothing to fight —
   * instead of wandering in a circle around wherever it happened to spawn.
   *
   * He picks the order from what is in front of him, not from a script: a prop his side
   * is taking apart means `assault`, otherwise he holds the ground he is on. The order
   * carries a timer rather than being cleared on his death, so a squad keeps its last
   * orders for a few seconds after the commander falls — which is both true to life and
   * how it avoids a frame where everyone forgets what they were doing at once.
   *
   * He himself keeps `speed: 0`. That is deliberate and stays: he is the fixed point the
   * rally is measured from, and a commander who chases has to be able to lose an
   * objective site, which is the one thing §7 says must not happen.
   */
  private broadcastCommanderOrder(commander: Actor): void {
    const assaultTarget = this.commanderAssaultTarget(commander)
    const kind: SquadOrderKind = assaultTarget ? 'assault' : 'hold'
    const position = assaultTarget ?? commander.mesh.position
    const rangeSq = COMMANDER_ORDER_RANGE * COMMANDER_ORDER_RANGE
    for (const actor of this.actors) {
      if (
        actor === commander ||
        !actor.alive ||
        actor.aiMode === 'captive' ||
        // A commander has his own post and cannot be sent to somebody else's.
        actor.role === 'commander' ||
        allegianceRelation(actor.allegiance, commander.allegiance) !== 'friendly' ||
        actor.mesh.position.distanceToSquared(commander.mesh.position) > rangeSq
      ) {
        continue
      }
      // An escort order comes from the caravan and outranks a commander standing near
      // the road: whoever is guarding the cart keeps guarding the cart.
      if (actor.order?.kind === 'escort') continue
      if (actor.order) {
        actor.order.kind = kind
        actor.order.position.copy(position)
        actor.order.timer = COMMANDER_ORDER_DURATION
      } else {
        actor.order = {
          kind,
          position: position.clone(),
          timer: COMMANDER_ORDER_DURATION,
        }
      }
    }
  }

  /** Whatever this commander's side has come to knock down, if anything. */
  private commanderAssaultTarget(commander: Actor): THREE.Vector3 | null {
    for (const actor of this.actors) {
      if (
        !actor.alive ||
        actor.aiMode !== 'attackEventProp' ||
        allegianceRelation(actor.allegiance, commander.allegiance) !== 'friendly' ||
        !actor.eventPropTargetId
      ) {
        continue
      }
      const prop = this.eventPropTargets.get(actor.eventPropTargetId)
      if (prop && prop.hp > 0) return prop.position
    }
    return null
  }

  /**
   * §5C.2 — the shock of watching the commander fall, applied to everyone who could see
   * it. On its own it is worth less than a light wound; on top of a bad fight it is what
   * turns a losing squad into a broken one.
   */
  private applyCommanderLossShock(commander: Actor): void {
    const rangeSq = COMMANDER_ORDER_RANGE * COMMANDER_ORDER_RANGE
    for (const actor of this.actors) {
      if (
        actor === commander ||
        !actor.alive ||
        allegianceRelation(actor.allegiance, commander.allegiance) !== 'friendly' ||
        actor.mesh.position.distanceToSquared(commander.mesh.position) > rangeSq
      ) {
        continue
      }
      actor.commanderLostTimer = MORALE_COMMANDER_SHOCK_SECONDS
      // The shock outranks a rally he handed out a moment ago: he is not there any more.
      actor.rallyTimer = 0
      actor.moraleTimer = 0
    }
  }

  private hasCommanderAura(actor: Actor): boolean {
    return this.actors.some(
      (other) =>
        other !== actor &&
        other.alive &&
        other.role === 'commander' &&
        other.reaction !== 'stagger' &&
        other.allegiance === actor.allegiance &&
        other.mesh.position.distanceToSquared(actor.mesh.position) <=
          COMMANDER_AURA_RANGE * COMMANDER_AURA_RANGE,
    )
  }

  private actorDamageWithAura(actor: Actor, damage: number): number {
    return (
      damage +
      (this.hasCommanderAura(actor) ? COMMANDER_DAMAGE_BONUS : 0) +
      (actor.rageTimer > 0 ? RAGE_DAMAGE_BONUS : 0)
    )
  }

  private actorAttackInterval(actor: Actor, interval: number): number {
    return interval * (actor.rageTimer > 0 ? RAGE_COOLDOWN_MULTIPLIER : 1)
  }

  private chooseWanderTarget(actor: Actor): void {
    actor.targetId = null
    const cycle = this.elapsed * 0.31 + actor.phase * 4.7
    const angle = cycle + Math.sin(cycle * 0.63) * 1.4
    const wanderRadius = 2.8 + (Math.sin(cycle * 1.17) + 1) * 2.6
    const colliderRadius = this.actorColliderRadiusForRole(actor.role)
    let foundTarget = false
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidateAngle = angle + attempt * 2.399963229728653
      const candidateRadius = Math.max(1.8, wanderRadius - attempt * 0.32)
      const x = actor.home.x + Math.sin(candidateAngle) * candidateRadius
      const z = actor.home.z + Math.cos(candidateAngle) * candidateRadius
      if (!this.isWalkablePosition(x, z, colliderRadius)) continue
      actor.wanderTarget.set(x, this.groundHeightAt(x, z), z)
      foundTarget = true
      break
    }
    if (!foundTarget) {
      if (this.isWalkablePosition(actor.home.x, actor.home.z, colliderRadius)) {
        actor.wanderTarget.copy(actor.home)
      } else {
        actor.wanderTarget.copy(actor.mesh.position)
      }
    }
    actor.wanderTimer = 3.8 + (Math.sin(cycle * 0.81) + 1) * 2.2
    actor.idleTimer = 0.35 + (Math.sin(cycle * 1.43 + 0.7) + 1) * 0.48
    actor.wanderPace = 0.72 + (Math.sin(cycle * 1.09 + 1.3) + 1) * 0.13
  }

  private getActorSeparation(actor: Actor): THREE.Vector3 {
    const separation = new THREE.Vector3()
    for (const other of this.actors) {
      if (!other.alive || other === actor) continue
      const offset = actor.mesh.position.clone().sub(other.mesh.position)
      offset.y = 0
      const distanceSquared = offset.lengthSq()
      const minimumDistance = actor.allegiance === other.allegiance ? 1.45 : 1.15
      if (distanceSquared >= minimumDistance * minimumDistance) continue
      if (distanceSquared < 0.0001) {
        offset.set(Math.sin(actor.phase * 9.1), 0, Math.cos(actor.phase * 9.1))
      } else {
        offset.normalize()
      }
      const distance = Math.sqrt(Math.max(distanceSquared, 0.0001))
      separation.addScaledVector(offset, (minimumDistance - distance) / minimumDistance)
    }
    return separation
  }

  private updateCaravan(delta: number): void {
    let wheelTravel = 0
    const regionId = this.generatedRegionIdAt(
      this.caravan.position.x,
      this.caravan.position.z,
    )
    const streaming =
      this.generatedCaravanPatrolReady &&
      regionId !== null &&
      this.simulatedGeneratedRegions.has(regionId)
    const panic = this.updateCaravanEscort(delta, regionId, streaming)
    // W1-2 — a cart somebody is loading stands still: the looter has the oxen by the yoke,
    // and a channel against a cart rolling away at panic speed could never be interrupted.
    const loot = this.ordinaryCaravanLootSite
    const held = loot !== null && loot.claim.looterId !== null
    if (streaming && !held) {
      let destination =
        this.caravanDirection > 0
          ? this.generatedCaravanPatrolEnd
          : this.generatedCaravanPatrolStart
      if (this.caravan.position.distanceTo(destination) <= 1.1) {
        this.caravanDirection *= -1
        destination =
          this.caravanDirection > 0
            ? this.generatedCaravanPatrolEnd
            : this.generatedCaravanPatrolStart
      }
      const waypoint =
        this.getNavigationWaypoint(
          this.caravan.position,
          destination,
          GENERATED_CARAVAN_COLLIDER_RADIUS,
        ) ?? destination
      const direction = waypoint.clone().sub(this.caravan.position)
      direction.y = 0
      const distance = direction.length()
      if (distance > 0.001) {
        direction.multiplyScalar(1 / distance)
        const previousX = this.caravan.position.x
        const previousZ = this.caravan.position.z
        // §5C.6 — a spooked driver whips the horses. It still has to stay on the road,
        // so panic is speed, not a new path: the cart cannot leave the road network.
        const speed = 3.4 * (panic ? CARAVAN_PANIC_SPEED_MULTIPLIER : 1)
        const requestedTravel = Math.min(delta * speed, distance)
        const blocked = this.moveCharacter(
          this.caravan.position,
          direction.x * requestedTravel,
          direction.z * requestedTravel,
          GENERATED_CARAVAN_COLLIDER_RADIUS,
        )
        const movedX = this.caravan.position.x - previousX
        const movedZ = this.caravan.position.z - previousZ
        wheelTravel = Math.hypot(movedX, movedZ)
        if (
          wheelTravel < 0.0001 ||
          (blocked && wheelTravel < requestedTravel * 0.2)
        ) {
          this.caravanDirection *= -1
        } else {
          this.caravan.rotation.y = Math.atan2(-movedZ, movedX)
        }
      }
      this.caravan.position.y = this.groundHeightAt(
        this.caravan.position.x,
        this.caravan.position.z,
      )
    }
    const wagon = wagonPresenter(this.caravan)
    if (wagon) wagon.update(delta, wheelTravel, this.characterHeightSample)
    else {
      const wheels = this.caravan.getObjectsByProperty('name', 'wheel')
      for (const wheel of wheels) wheel.rotation.z -= wheelTravel / wheelRadiusOf(wheel)
    }
    const cargo = this.caravan.getObjectByName('cargo')
    if (cargo instanceof THREE.Mesh) {
      const loading = loot ? caravanLootProgress(loot.claim) : 0
      this.presentCaravanCargo(
        cargo,
        this.caravanCooldown > 0 ? 1 - CARAVAN_LOOT_CARGO_SHARE : 1 - loading * CARAVAN_LOOT_CARGO_SHARE,
        held,
        this.caravanRobbedFlash,
        delta,
      )
    }
  }

  /**
   * W1-2 — the cargo is the world half of the looting cue: it sinks as it is carried off
   * and glows the warning colour while somebody is at it, so the race reads from the road
   * before the HUD bar is even looked at.
   */
  private presentCaravanCargo(
    cargo: THREE.Mesh,
    targetScale: number,
    looting: boolean,
    flash: number,
    delta: number,
  ): void {
    cargo.scale.y = THREE.MathUtils.lerp(cargo.scale.y, targetScale, Math.min(1, delta * 5))
    const material = cargo.material
    if (!(material instanceof THREE.MeshStandardMaterial)) return
    const pulse = looting ? 0.3 + 0.3 * (0.5 + 0.5 * Math.sin(this.elapsed * 9)) : 0
    const glow = Math.max(flash, pulse)
    material.emissive.copy(glow > 0 ? this.palette.warning : this.palette.bg)
    material.emissiveIntensity = glow
  }

  /**
   * §5C.6 — the caravan stops being a moving prop and becomes something with an interest
   * in its own survival: two guards who walk with it, a driver who bolts when something
   * comes out of the treeline, and a cart that is genuinely lost if the guards lose.
   *
   * **Escorts are charged to `ambient`, deliberately.** They are the lowest-priority
   * reserve, so the moment a materialized raid or a threat wave needs the slots the
   * guards are the first thing given up (§5.1) — and a cart losing its escort because a
   * settlement three hundred metres away is burning is a better failure than a raid
   * arriving two beasts short. It also means the escort costs nothing when the player is
   * nowhere near the road.
   *
   * Returns whether the cart is currently panicking, so the caller can move it faster.
   */
  private updateCaravanEscort(
    delta: number,
    regionId: string | null,
    streaming: boolean,
  ): boolean {
    this.caravanPanicTimer = Math.max(0, this.caravanPanicTimer - delta)
    const before = this.caravanEscortIds.length
    this.caravanEscortIds = this.caravanEscortIds.filter((id) =>
      this.actors.some((actor) => actor.id === id && actor.alive),
    )
    // A guard that has just died leaves a real gap. Without the delay the replacement
    // spawned in the same frame, 2.6 m from the cart and therefore already "guarding" —
    // which made the escort-down plunder path unreachable through combat, and popped a
    // fresh soldier out of thin air next to the player who had just killed one.
    if (this.caravanEscortIds.length < before) {
      this.caravanEscortRespawnAt = this.elapsed + CARAVAN_ESCORT_RESPAWN_DELAY
      // W1-2 backlog — the gap is remembered, and saved, so walking away and back or a
      // continue brings back only the guards who were still standing.
      this.caravanEscortsDown = Math.min(
        CARAVAN_ESCORT_COUNT,
        (this.caravanEscortsDown ?? 0) + before - this.caravanEscortIds.length,
      )
    }
    if ((this.caravanEscortsDown ?? 0) > 0 && this.elapsed >= this.caravanEscortRespawnAt) {
      this.caravanEscortsDown = 0
    }
    // W1-2 — the moment the last guard goes down is the moment the claim is decided.
    const escortFell = before > 0 && this.caravanEscortIds.length === 0
    const loot = (this.ordinaryCaravanLootSite ??= {
      claim: createCaravanClaimState(),
      cart: this.caravan,
      defend: !hostile(this.faction, CARAVAN_ALLEGIANCE),
      isEscort: (actorId) => this.caravanEscortIds.includes(actorId),
      sparkle: 0,
    })

    // Off-screen or in an unsimulated square: no guards, no panic, no cost.
    if (!streaming || this.player.position.distanceTo(this.caravan.position) > CARAVAN_ESCORT_RANGE) {
      for (const id of this.caravanEscortIds) this.removeActorById(id)
      this.caravanEscortIds = []
      // Nobody loads a cart the world is not simulating, and a claim does not outlive the
      // fight it was won in.
      cancelCaravanLoot(loot.claim)
      loot.claim.claim = 0
      loot.claim.wasGuarded = false
      return false
    }

    if (this.caravanEscortIds.length < CARAVAN_ESCORT_COUNT - (this.caravanEscortsDown ?? 0)) {
      this.spawnCaravanEscort(regionId)
    }

    // Guards walk with the cart rather than holding a post, which is what `escort` is.
    for (const guard of this.livingCaravanEscorts()) {
      guard.home.copy(this.caravan.position)
      if (guard.order) {
        guard.order.kind = 'escort'
        guard.order.position.copy(this.caravan.position)
        guard.order.timer = COMMANDER_ORDER_DURATION
      } else {
        guard.order = {
          kind: 'escort',
          position: this.caravan.position.clone(),
          timer: COMMANDER_ORDER_DURATION,
        }
      }
    }

    const raider = this.nearestCaravanThreat()
    if (raider) {
      this.caravanPanicTimer = CARAVAN_PANIC_SECONDS
      const guarding = this.livingCaravanEscorts()
      // The shout has to come from a *guard*, not from the raider: `acceptsAlert` sends
      // it to allies of whoever shouted, so raising it on the raider would have told the
      // wolves where the cart was.
      if (guarding.length > 0) {
        this.announceSighting(guarding[0], raider.id, raider.mesh.position)
      }
    }
    // W1-2 — the cart is no longer taken by whatever touches it first. A looter has to
    // stand at it for a full channel, the player's squad never loads it, and a player who
    // won the escort fight keeps it for a moment. Panic above still counts every hostile,
    // companions included: a driver does not ask whose side the knife is on.
    const step = this.advanceCaravanLoot(loot, delta, {
      guarded: this.isOrdinaryCaravanGuarded(),
      escortFell,
      empty: this.caravanCooldown > 0,
      mayLoot: (actor) => this.mayLootOrdinaryCaravan(actor),
    })
    if (step.plundered) this.plunderCaravan(step.plundered.kind)
    return this.caravanPanicTimer > 0
  }

  /**
   * Who may load the road cart: anything hostile to the palace guard's cart except its own
   * escort, the player's squad and a finale's actors. Beasts eat; everybody else carries.
   */
  private mayLootOrdinaryCaravan(actor: Actor): boolean {
    return actor.alive &&
      hostile(actor.allegiance, CARAVAN_ALLEGIANCE) &&
      !this.caravanEscortIds.includes(actor.id) &&
      !isSquadMember(actor, this.faction) &&
      !finaleOwnsActor(this.finale.identity, actor)
  }

  private livingCaravanEscorts(): Actor[] {
    const escorts: Actor[] = []
    for (const actor of this.actors) {
      if (actor.alive && this.caravanEscortIds.includes(actor.id)) escorts.push(actor)
    }
    return escorts
  }

  private isOrdinaryCaravanGuarded(): boolean {
    return this.livingCaravanEscorts().some((guard) =>
      guard.routTimer <= 0 &&
      guard.mesh.position.distanceToSquared(this.caravan.position) <=
        CARAVAN_GUARDED_RANGE * CARAVAN_GUARDED_RANGE)
  }

  /** The nearest thing that would happily take the cart, beast or raider alike. */
  private nearestCaravanThreat(): Actor | null {
    let nearest: Actor | null = null
    let bestDistance = CARAVAN_PANIC_RANGE * CARAVAN_PANIC_RANGE
    for (const actor of this.actors) {
      if (!actor.alive || actor.routTimer > 0) continue
      if (this.caravanEscortIds.includes(actor.id)) continue
      if (!hostile(actor.allegiance, CARAVAN_ALLEGIANCE)) continue
      const distance = actor.mesh.position.distanceToSquared(this.caravan.position)
      if (distance >= bestDistance) continue
      bestDistance = distance
      nearest = actor
    }
    return nearest
  }

  private spawnCaravanEscort(regionId: string | null): void {
    if (this.reserveActorSlotsUpTo('ambient', 1) < 1) return
    const angle = this.caravan.rotation.y + (this.caravanEscortIds.length ? 2.1 : -2.1)
    const spawn = new THREE.Vector3(
      this.caravan.position.x + Math.sin(angle) * 2.6,
      0,
      this.caravan.position.z + Math.cos(angle) * 2.6,
    )
    this.clampWorldPosition(spawn, 3)
    if (!this.isWalkablePosition(spawn.x, spawn.z, 1)) return
    const guard = this.spawnActor(
      CARAVAN_ALLEGIANCE,
      'soldier',
      spawn.x,
      spawn.z,
      this.actorSequence++,
      {
        budget: 'ambient',
        objectiveEligible: false,
        squadEligible: false,
        generatedRegionId: regionId,
      },
    )
    guard.home.copy(this.caravan.position)
    guard.wanderTarget.copy(guard.mesh.position)
    this.caravanEscortIds.push(guard.id)
  }

  /** Escort down and a looter's channel run out: the cart is gone whoever the player is. */
  private plunderCaravan(looter: CaravanLooterKind): void {
    this.caravanCooldown = CARAVAN_PLUNDER_COOLDOWN
    this.caravanDefenseCredit = false
    this.caravanRobbedFlash = 1
    this.caravanRobbedBy = looter
    this.playSound('event')
    if (this.player.position.distanceTo(this.caravan.position) < 60) {
      this.callbacks.onNotice(
        describeCaravanPlundered(looter === 'beast'),
        'warning',
      )
    }
  }

  /**
   * W1-2 — one frame of one cart's claim, for the road cart and a chronicle ambush alike.
   * The rules are `world/CaravanClaim.ts`; this samples the world for them and plays the
   * claim notice, the tell and the coins. Paying out is the caller's, because the two
   * carts lose different things.
   */
  private advanceCaravanLoot(
    site: CaravanLootSite,
    delta: number,
    world: {
      guarded: boolean
      escortFell: boolean
      empty: boolean
      mayLoot: (actor: Actor) => boolean
      /** W2-2 — a caravan beat says it was won in its own words, so the claim line stays quiet. */
      quietClaim?: boolean
    },
  ): CaravanClaimStep {
    const cart = site.cart.position
    const looterId = site.claim.looterId
    const current = looterId === null
      ? undefined
      : this.actors.find((actor) => actor.id === looterId)
    const step = advanceCaravanClaim(site.claim, {
      delta,
      elapsed: this.elapsed,
      guarded: world.guarded,
      escortFell: world.escortFell,
      empty: world.empty,
      playerRobs: !site.defend,
      playerDistance: Math.hypot(this.player.position.x - cart.x, this.player.position.z - cart.z),
      looter: current ? this.sampleCaravanLooter(current, cart, false) : null,
      candidate: looterId !== null || world.guarded || world.empty
        ? null
        : this.findCaravanLooter(cart, world.mayLoot),
      plunderRange: CARAVAN_PLUNDER_RANGE,
    })
    if (step.claimOpened && world.quietClaim !== true) this.callbacks.onNotice(CARAVAN_CLAIM_NOTICE, 'success')
    if (step.started) {
      site.sparkle = 0
      this.playSound('attackTell', {
        position: cart,
        intensity: CARAVAN_LOOT_TELL_INTENSITY,
        variantSeed: this.stableSeed(`${step.started}:caravan-loot`),
      })
    }
    if (site.claim.looterId !== null) this.presentCaravanLooting(site, delta)
    return step
  }

  /**
   * One actor next to one cart. A looter already at work only has to stay on its feet; a
   * candidate also has to be idle, so nothing starts loading in the middle of a fight —
   * which is also what keeps a looter the player just hit from going straight back to it.
   */
  private sampleCaravanLooter(
    actor: Actor,
    cart: THREE.Vector3,
    candidate: boolean,
  ): CaravanLooterSample {
    const steady = actor.alive &&
      actor.routTimer <= 0 &&
      actor.reaction !== 'stagger' &&
      actor.knockbackVelocity.lengthSq() <= KNOCKBACK_STEER_THRESHOLD * KNOCKBACK_STEER_THRESHOLD
    const idle = actor.aiMode === 'normal' &&
      actor.action === null &&
      actor.reaction === 'none' &&
      actor.targetId === null &&
      actor.retaliationTimer <= 0 &&
      actor.rageTimer <= 0 &&
      !(actor.hostileToPlayer && actor.playerAggro) &&
      actor.chargeWindup <= 0 &&
      actor.chargeTimer <= 0
    return {
      id: actor.id,
      distance: Math.hypot(actor.mesh.position.x - cart.x, actor.mesh.position.z - cart.z),
      ready: candidate ? steady && idle : steady,
      beast: isBeastRole(actor.role),
    }
  }

  /** The nearest idle actor within reach of the cart that `mayLoot` lets near the cargo. */
  private findCaravanLooter(
    cart: THREE.Vector3,
    mayLoot: (actor: Actor) => boolean,
  ): CaravanLooterSample | null {
    let best: CaravanLooterSample | null = null
    for (const actor of this.actors) {
      if (!actor.alive || !mayLoot(actor)) continue
      const sample = this.sampleCaravanLooter(actor, cart, true)
      if (!sample.ready || sample.distance > CARAVAN_PLUNDER_RANGE) continue
      if (!best || sample.distance < best.distance) best = sample
    }
    return best
  }

  /** A handful of coins leaving the cart on a beat, while the player is close enough to see. */
  private presentCaravanLooting(site: CaravanLootSite, delta: number): void {
    site.sparkle -= delta
    if (site.sparkle > 0) return
    site.sparkle = CARAVAN_LOOT_SPARKLE_INTERVAL
    if (this.paused || this.ended) return
    const cart = site.cart.position
    if (
      Math.hypot(this.player.position.x - cart.x, this.player.position.z - cart.z) >
      CARAVAN_LOOT_CUE_RANGE
    ) {
      return
    }
    const point = new THREE.Vector3(cart.x, cart.y + 2.7, cart.z)
    this.getSecondaryEffects().emit('shard', point, null, this.palette.warning, 4, this.visualPolicy)
  }

  /** The cart this actor is loading, or null. The hold, the pose and the cue read this. */
  private caravanLootCartFor(actor: Actor): THREE.Vector3 | null {
    for (const site of this.caravanLootSites()) {
      if (site.claim.looterId === actor.id) return site.cart.position
    }
    return null
  }

  /**
   * W1-2 — any hit that lands on a looter makes it drop the load, whoever swung, and a
   * player's hit on an escort is remembered for the claim. A palace guard who knocks a
   * looter off the road cart has defended it: that is what the quartermaster pays for.
   */
  private noteCaravanLootHit(target: Actor, result: DamageResult, byPlayer: boolean): void {
    if (!result.applied || !(result.dealt > 0)) return
    const ordinary = this.ordinaryCaravanLootSite
    for (const site of this.caravanLootSites()) {
      if (byPlayer && site.isEscort(target.id)) noteCaravanEscortHit(site.claim, this.elapsed)
      if (!interruptCaravanLoot(site.claim, target.id) || !byPlayer) continue
      this.callbacks.onNotice(describeCaravanLootInterrupted(site.defend), 'success')
      if (site === ordinary && this.faction === 'guard' && this.caravanCooldown <= 0) {
        this.caravanDefenseCredit = true
      }
    }
  }

  /**
   * A chronicle ambush's raiders do not wander off once the escort is down: idle ones walk
   * to the cart, which is how a cart nobody contests is still lost. During the player's
   * claim they stand back instead.
   */
  private directCaravanRaiders(
    raiderIds: readonly string[],
    site: CaravanLootSite,
    approach: boolean,
  ): void {
    const cart = site.cart.position
    for (const actor of this.actors) {
      if (!actor.alive || !raiderIds.includes(actor.id) || actor.id === site.claim.looterId) continue
      if (!approach) {
        if (actor.order?.kind === 'assault') actor.order = null
        continue
      }
      const dx = cart.x - actor.mesh.position.x
      const dz = cart.z - actor.mesh.position.z
      const length = Math.hypot(dx, dz)
      const scale = length > 0.001 ? CARAVAN_LOOT_APPROACH_OVERSHOOT / length : 0
      const order = actor.order ?? {
        kind: 'assault' as const,
        position: new THREE.Vector3(),
        timer: COMMANDER_ORDER_DURATION,
      }
      order.kind = 'assault'
      order.position.set(cart.x + dx * scale, cart.y, cart.z + dz * scale)
      order.timer = COMMANDER_ORDER_DURATION
      actor.order = order
    }
  }

  /** The cue the HUD shows: the nearest cart somebody else is loading within sight. */
  private buildCaravanLootCue(): CaravanLootView | null {
    let best: CaravanLootView | null = null
    for (const site of this.caravanLootSites()) {
      const cart = site.cart.position
      const view = buildCaravanLootView(site.claim, {
        playerDistance: Math.hypot(this.player.position.x - cart.x, this.player.position.z - cart.z),
        defend: site.defend,
      })
      if (view && (!best || view.distance < best.distance)) best = view
    }
    return best
  }

  /** Every cart the W1-2 rules apply to: the road cart, the chronicle's, and the run's beats. */
  private caravanLootSites(): CaravanLootSite[] {
    const ordinary = this.ordinaryCaravanLootSite
    const sites: CaravanLootSite[] = ordinary ? [ordinary] : []
    // Read defensively: an engine assembled field by field for a test has no event list.
    for (const event of this.activeEvents ?? []) if (event.lootSite) sites.push(event.lootSite)
    for (const runtime of this.caravanBeatRuntime?.values() ?? []) sites.push(runtime.lootSite)
    return sites
  }

  private updateProjectiles(delta: number): void {
    this.clearQueuedProjectiles()
    this.updatingProjectiles = true
    try {
    for (let index = this.projectiles.length - 1; index >= 0; index -= 1) {
      const projectile = this.projectiles[index]
      if (
        projectile.sourceActorId &&
        this.projectileSourcesToClear.has(projectile.sourceActorId)
      ) {
        this.removeProjectile(index)
        continue
      }
      const step = Math.min(delta, Math.max(0, projectile.life))
      if (step <= 0) {
        this.removeProjectile(index)
        continue
      }
      const start = projectile.mesh.position.clone()
      if (!projectile.straight) projectile.velocity.y -= PROJECTILE_GRAVITY * step
      const end = start.clone().addScaledVector(projectile.velocity, step)
      let segmentDistance = start.distanceTo(end)
      if (projectile.owner === 'player') {
        const remainingRange = Math.max(0, BOW_RANGE - projectile.travelled)
        if (segmentDistance > remainingRange && segmentDistance > 0) {
          end.copy(start).addScaledVector(
            projectile.velocity.clone().normalize(),
            remainingRange,
          )
          segmentDistance = remainingRange
        }
      }
      projectile.life -= step
      const hit = this.findProjectileHit(projectile, start, end)

      if (hit) {
        projectile.mesh.position.lerpVectors(start, end, hit.fraction)
        if (hit.player) {
          const incomingDirection = projectile.velocity.clone().negate()
          incomingDirection.y = 0
          this.damagePlayer(projectile.damage, incomingDirection, false, {
            attackKind: 'actorArrow',
            sourceActorId: projectile.sourceActorId ?? undefined,
            presentationPoint: projectile.mesh.position,
            presentationNormal: projectile.mesh.position.clone().sub(this.player.position).add(new THREE.Vector3(0, -1.45, 0)).normalize(),
            source: {
              // The shooter may already be dead by the time its arrow lands, in which case
              // the сводка names the side but not the role rather than guessing at one.
              role: this.actors.find((actor) => actor.id === projectile.sourceActorId)?.role,
              allegiance: projectile.allegiance,
            },
          })
        } else if (hit.actor) {
          const damage =
            projectile.owner === 'player'
              ? Math.max(
                  BOW_MIN_DAMAGE,
                  projectile.damage -
                    ((projectile.travelled + segmentDistance * hit.fraction) /
                      BOW_RANGE) *
                      (BOW_DAMAGE - BOW_MIN_DAMAGE),
                )
              : projectile.damage
          const sourcePosition = hit.actor.mesh.position
            .clone()
            .sub(projectile.velocity)
          sourcePosition.y = hit.actor.mesh.position.y
          this.damageActor(
            hit.actor,
            damage,
            sourcePosition,
            projectile.allegiance,
            projectile.owner === 'player',
            {
              attackKind: projectile.owner === 'player' ? 'arrow' : 'actorArrow',
              detachChance: projectile.detachChance,
              sourceActorId: projectile.sourceActorId ?? undefined,
              presentationPoint: projectile.mesh.position,
              presentationNormal: projectile.mesh.position.clone().sub(hit.actor.mesh.position).add(new THREE.Vector3(0, -1.45, 0)).normalize(),
            },
          )
        } else if (projectile.finale) {
          if (this.visualPolicy?.mode === 'enhanced') {
            const point = projectile.mesh.position
            const terrainContact = point.y <= this.groundHeightAt(point.x, point.z) + 0.11
            if (terrainContact) this.contactNormal.copy(this.generatedWorld.sampleNormal(point.x, point.z))
            else this.contactNormal.copy(projectile.velocity).negate().normalize()
            const contact = this.getContactPresentation().terrain(point, this.contactNormal, projectile.velocity,
              terrainContact ? this.generatedWorld.surfaces : null)
            this.presentPhysicalContact(contact, false, 'normal', true)
          } else this.createSparks(projectile.mesh.position, projectile.velocity.clone().normalize().negate(), 4)
        }
        this.removeProjectile(index)
        continue
      }

      projectile.mesh.position.copy(end)
      projectile.travelled += segmentDistance
      if (projectile.velocity.lengthSq() > 0.001) {
        projectile.mesh.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 0, 1),
          projectile.velocity.clone().normalize(),
        )
      }
      if (
        projectile.life <= 0 ||
        (projectile.owner === 'player' && projectile.travelled >= BOW_RANGE) ||
        !this.isWithinWorldBounds(end.x, end.z, 4) ||
        end.y < this.groundHeightAt(end.x, end.z) - 1
      ) {
        this.removeProjectile(index)
      }
    }
    } finally {
      this.updatingProjectiles = false
      this.clearQueuedProjectiles()
    }
  }

  private clearQueuedProjectiles(): void {
    if (this.projectileSourcesToClear.size === 0) return
    for (let index = this.projectiles.length - 1; index >= 0; index -= 1) {
      const sourceActorId = this.projectiles[index].sourceActorId
      if (
        sourceActorId &&
        this.projectileSourcesToClear.has(sourceActorId)
      ) {
        this.removeProjectile(index)
      }
    }
    this.projectileSourcesToClear.clear()
  }

  private findProjectileHit(
    projectile: ProjectileQuery,
    start: THREE.Vector3,
    end: THREE.Vector3,
  ): ProjectileHit | null {
    let nearest: ProjectileHit | null = null
    if (projectile.finale) {
      const cover = this.finaleCoverHit(start, end, FINALE_PROJECTILE_RADIUS)
      if (cover !== null) nearest = { fraction: cover, actor: null, player: false }
    }
    if (projectile.owner === 'player') {
      const cover = this.bowCoverHit(start, end)
      if (cover !== null) nearest = { fraction: cover, actor: null, player: false }
    }
    if (
      projectile.owner === 'actor' &&
      !projectile.finale &&
      this.combatLineOfSight
    ) {
      const cover = this.combatLineOfSight.segment(
        start,
        end,
        'npcArrow',
      )
      if (cover.status === 'blocked') {
        nearest = {
          fraction: cover.fraction,
          actor: null,
          player: false,
        }
      }
    }
    const steps = Math.max(1, Math.ceil(start.distanceTo(end) / 0.4))
    for (let index = 0; index <= steps; index += 1) {
      const fraction = index / steps
      if (nearest && fraction >= nearest.fraction) break
      const x = THREE.MathUtils.lerp(start.x, end.x, fraction)
      const z = THREE.MathUtils.lerp(start.z, end.z, fraction)
      if (THREE.MathUtils.lerp(start.y, end.y, fraction) <= this.groundHeightAt(x, z) + 0.1) {
        nearest = { fraction, actor: null, player: false }
        break
      }
    }
    const sourceActor = projectile.sourceActorId
      ? this.actors.find((actor) => actor.id === projectile.sourceActorId)
      : undefined
    if (
      projectile.owner === 'actor' &&
      (sourceActor?.hostileToPlayer ??
        hostile(projectile.allegiance, this.faction))
    ) {
      const playerCenter = this.projectileCenter.copy(this.player.position)
      playerCenter.y += 1.45
      const fraction = this.segmentSphereHit(start, end, playerCenter,
        projectile.finale ? PLAYER_COLLIDER_RADIUS + FINALE_PROJECTILE_RADIUS : PROJECTILE_HIT_RADIUS)
      if (fraction !== null && (!nearest || fraction < nearest.fraction)) nearest = { fraction, actor: null, player: true }
    }

    for (const actor of this.actors) {
      const canHit =
        projectile.owner === 'player'
          ? // §5D — a player arrow can hit a villager. Nothing auto-aims it, so this is
            // a decision the player made with the mouse rather than one the game made
            // for them, which is the same line the melee auto-target draws.
            actor.hostileToPlayer || actor.allegiance === 'civilian'
          : hostile(projectile.allegiance, actor.allegiance)
      if (!actor.alive || !canHit) continue
      const center = this.projectileCenter.copy(actor.mesh.position)
      center.y += 1.45
      const radius = projectile.finale
        ? this.actorColliderRadiusForRole(actor.role) + FINALE_PROJECTILE_RADIUS
        : actor.role === 'brute' ? 1.1 : PROJECTILE_HIT_RADIUS
      const fraction = this.segmentSphereHit(start, end, center, radius)
      if (fraction === null || (nearest && fraction >= nearest.fraction)) continue
      nearest = { fraction, actor, player: false }
    }
    return nearest
  }

  private bowCoverHit(start: THREE.Vector3, end: THREE.Vector3): number | null {
    const length = this.bowRayDirection.subVectors(end, start).length()
    if (length < 1e-8) return null
    this.bowRaycaster.set(start, this.bowRayDirection.multiplyScalar(1 / length))
    this.bowRaycaster.near = 0
    this.bowRaycaster.far = length
    this.bowIntersections.length = 0
    // The same canonical, unfaded sources used by squad sight in both visual modes.
    this.bowRaycaster.intersectObjects(this.cameraObstacles, false, this.bowIntersections)
    return this.bowIntersections.length > 0 ? this.bowIntersections[0].distance / length : null
  }

  private segmentSphereHit(
    start: THREE.Vector3,
    end: THREE.Vector3,
    center: THREE.Vector3,
    radius: number,
  ): number | null {
    const dx = end.x - start.x, dy = end.y - start.y, dz = end.z - start.z
    const ox = start.x - center.x, oy = start.y - center.y, oz = start.z - center.z
    const a = dx * dx + dy * dy + dz * dz
    if (a < 0.000001) return null
    const b = 2 * (ox * dx + oy * dy + oz * dz)
    const c = ox * ox + oy * oy + oz * oz - radius * radius
    if (c <= 0) return 0
    const discriminant = b * b - 4 * a * c
    if (discriminant < 0) return null
    const root = Math.sqrt(discriminant)
    const entry = (-b - root) / (2 * a)
    const exit = (-b + root) / (2 * a)
    if (entry >= 0 && entry <= 1) return entry
    if (exit >= 0 && exit <= 1) return exit
    return null
  }

  private removeProjectile(index: number): void {
    const projectile = this.projectiles[index]
    this.scene.remove(projectile.mesh)
    projectile.mesh.geometry.dispose()
    const material = projectile.mesh.material
    if (Array.isArray(material)) material.forEach((entry) => entry.dispose())
    else material.dispose()
    this.projectiles.splice(index, 1)
  }

  private updateParticles(delta: number): void {
    this.secondaryEffects?.update(delta, this.reducedMotion)
    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index]
      particle.life -= delta
      if (particle.mode === 'smoke') {
        particle.velocity.y += delta * 0.22
      } else if (particle.mode === 'spark') {
        particle.velocity.y -= delta * 18
      } else if (particle.mode === 'blood') {
        particle.velocity.y -= delta * 15
      } else if (particle.mode === 'gib') {
        particle.velocity.y -= delta * 12
      } else {
        particle.velocity.y -= delta * 9
      }
      particle.mesh.position.addScaledVector(particle.velocity, delta)
      if (
        (particle.mode === 'blood' || particle.mode === 'gib') &&
        particle.mesh.position.y <=
          this.groundHeightAt(
            particle.mesh.position.x,
            particle.mesh.position.z,
          ) +
            GORE_GROUND_Y &&
        particle.velocity.y < 0
      ) {
        if (particle.splatScale) {
          this.spawnDecal(particle.mesh.position, 'blood', particle.splatScale)
        }
        this.removeParticle(index)
        continue
      }
      particle.mesh.rotation.x +=
        delta *
        (particle.mode === 'smoke'
          ? 0.5
          : particle.mode === 'spark'
            ? 14
            : particle.mode === 'blood'
              ? 9
              : particle.mode === 'gib'
                ? 12
                : 4)
      particle.mesh.rotation.z +=
        delta *
        (particle.mode === 'smoke'
          ? 0.7
          : particle.mode === 'spark'
            ? 11
            : particle.mode === 'blood' || particle.mode === 'gib'
              ? 10
              : 3)
      if (particle.mode === 'smoke') {
        particle.mesh.scale.multiplyScalar(1 + delta * 0.42)
        const material = particle.mesh.material
        if (material instanceof THREE.MeshBasicMaterial) {
          material.opacity = Math.min(0.42, Math.max(0, particle.life * 0.22))
        }
      } else if (particle.mode === 'spark') {
        particle.mesh.scale.setScalar(
          THREE.MathUtils.clamp(particle.life / SPARK_LIFE, 0.01, 1),
        )
      } else if (particle.mode === 'blood' || particle.mode === 'gib') {
        const ratio = THREE.MathUtils.clamp(
          particle.life / Math.max(0.001, particle.initialLife ?? particle.life),
          0.2,
          1,
        )
        if (particle.baseScale) {
          particle.mesh.scale.copy(particle.baseScale).multiplyScalar(0.55 + ratio * 0.45)
        }
      } else {
        particle.mesh.scale.setScalar(Math.max(0.01, particle.life))
      }
      if (particle.life <= 0) {
        this.removeParticle(index)
      }
    }
  }

  private removeParticle(index: number): void {
    const particle = this.particles[index]
    if (particle.mode === 'blood' || particle.mode === 'gib') {
      this.activeGore = Math.max(0, this.activeGore - 1)
      particle.mesh.visible = false
      particle.splatScale = undefined
      this.particles.splice(index, 1)
      this.inactiveGoreParticles.push(particle)
      return
    }
    this.scene.remove(particle.mesh)
    particle.mesh.geometry.dispose()
    const material = particle.mesh.material
    if (Array.isArray(material)) material.forEach((entry) => entry.dispose())
    else material.dispose()
    this.particles.splice(index, 1)
  }

  private updatePrompt(): void {
    let eventPrompt: string | null = null
    for (const event of this.activeEvents) {
      eventPrompt = event.getPrompt?.() ?? null
      if (eventPrompt) break
    }
    this.prompt = eventPrompt ?? this.getCaravanBeatPrompt() ?? this.getGeneratedPrompt()
  }

  private updateMission(): void {
    const currentZone = this.zoneAtPosition(
      this.player.position.x,
      this.player.position.z,
    )
    if (currentZone !== this.lastZone) {
      this.lastZone = currentZone
      this.achievements.recordZone(currentZone)
      this.callbacks.onNotice(describeZoneDiscovered(currentZone), 'info')
    }
    // Roadmap 1.6 — «Устав следопыта» reveals a square's neighbours on entry, so discovery
    // stops being "where I have been" and becomes "what I could see from where I have been".
    // Guarded on the square rather than the frame, so it is one pass per crossing.
    if (this.doctrineEffects.scoutedHorizon) this.revealDoctrineHorizon()

    const node = this.getActiveGeneratedObjective()
    // Roadmap 1.4 — a node completes on arrival when it asked for an arrival, and also when
    // its contract fell through. The second clause is the fail-forward guarantee in the one
    // place the player meets it: the payout is gone, the road is not.
    const failedForward = isContractNodeCompletableByArrival(
      node ? getContractStatus(this.campaignContracts, node) : null,
      node === null ? null : findContractTemplate(node.contract),
    )
    // W2-2, PR B — in a spine run the camp is not reached, it is decided: standing at it
    // closes nothing while its two caravans wait.
    const campHeld = node !== null && node.id === this.campNode()?.id &&
      caravanSpineHoldsCamp(this.caravanBeatPlans ?? [], this.caravanBeats ?? null)
    if (
      node && !campHeld && node.id !== this.finale.identity.objectiveId &&
      (node.kind === 'arrive' || failedForward)
    ) {
      const site = this.generatedWorld.getSitePosition(node.siteId)
      if (
        site &&
        isWithinObjectiveArrival(
          this.player.position.x,
          this.player.position.z,
          site.x,
          site.z,
        )
      ) {
        this.completeGeneratedObjective(node)
      }
    }
    this.settleCaravanOpening()
    this.announceCaravanGate()
    const finalNode = this.generatedBlueprint.objectives[this.faction].nodes.find(
      (candidate) => candidate.id === this.finale.identity.objectiveId,
    )
    if (finalNode && isFinaleDefeated(this.finale.identity, this.finaleAuthority())) {
      this.completeGeneratedObjective(finalNode)
    }
    if (campaignObjectivesComplete(this.objectives)) {
      this.campaignCompleted = true
      this.endGame('victory')
    }
  }

  /** W2-2, PR B — the camp's node: the root that stands on the side's start. */
  private campNode(): FactionObjectiveNode | null {
    const graph = this.generatedBlueprint.objectives[this.faction]
    return graph.nodes.find((node) =>
      graph.rootNodeIds.includes(node.id) && node.siteId === this.generatedBlueprint.starts[this.faction]) ?? null
  }

  /**
   * W2-2, PR B — the camp's node closes on the frame the chosen caravan settles. Read off the
   * saved beats every frame rather than on the event, so a continue that stopped between the
   * two closes it on its first frame, and nothing can close it twice.
   */
  private settleCaravanOpening(): void {
    const state = this.caravanBeats
    if (!state?.spine || caravanSpineHoldsCamp(this.caravanBeatPlans ?? [], state)) return
    const camp = this.campNode()
    if (camp && !this.objectives.some((objective) => objective.id === camp.id && objective.done)) {
      this.completeGeneratedObjective(camp)
    }
  }

  /** W2-2, PR B — says once, on the frame it happens, that the caravans opened the finale. */
  private announceCaravanGate(): void {
    const state = this.caravanBeats
    if (!state?.spine) return
    const open = caravanSpineGate(state).open
    if (this.caravanGateWasOpen === false && open) {
      this.callbacks.onNotice(CARAVAN_SPINE_GATE_OPEN_NOTICE, 'success')
      this.playSound('objective')
    }
    this.caravanGateWasOpen = open
  }

  /**
   * W2-2, PR B — the one seam a caravan beat stages through.
   *
   * First W1-1's make-way: a random event the player is not in the middle of stands down for
   * the cart, as it would the moment the cart's fight began, so its fighters leave as a whole
   * rather than being plucked out of it one by one by the reservation. Then W1-6's step-back:
   * the player's own idle packs out of sight make room, as they do for a contract. Then a
   * campaign reservation, which makes ambient and chronicle bodies give way. Refused, the
   * caller waits on the road and retries (`CARAVAN_BEAT_SPAWN_RETRY_SECONDS`) with an honest
   * wait on its card, and after `CARAVAN_BEAT_STAGING_GIVE_UP_SECONDS` lets the cart through
   * without its fight.
   */
  private requestBeatStagingRoom(count: number): boolean {
    // Read defensively: an engine assembled field by field for a test has no event list.
    const interrupted = this.activeEvents ? this.playerAnchoredEvent : null
    if (
      interrupted &&
      interrupted.state === 'active' &&
      !interrupted.contractNodeId &&
      !this.isPlayerEngagedWith(interrupted)
    ) {
      this.standDownRandomEvent(interrupted, describeRandomEventStoodDownForCaravan(interrupted.title))
    }
    this.makeRoomForStaging('campaign', count)
    return this.reserveActorSlots('campaign', count)
  }

  /**
   * W2-2, PR B — fail-forward for a crowded road. A cart that waited by the player for its
   * whole `CARAVAN_BEAT_STAGING_GIVE_UP_SECONDS` goes through without its fight: closed as
   * unavailable, with no reward and no market write. It counts for the camp and for the
   * finale's gate, so a crowded road can delay a run but never strand it.
   */
  private giveUpCaravanBeatStaging(entry: CaravanBeatEntry): void {
    const { plan, state, runtime } = entry
    state.phase = 'unavailable'
    state.unavailableReason = describeCaravanBeatStagingGaveUp(plan.placement)
    state.cargoHealth = 0
    state.combatants = []
    state.stagingStalled = 0
    if (runtime) {
      runtime.cart.visible = false
      runtime.stagingRefused = false
    }
    this.eventPropTargets.delete(caravanBeatCargoTargetId(plan.id))
    // W3-6 — it still counts for the gate, so its line is an outcome the queue never drops.
    this.callbacks.onNotice(state.unavailableReason, 'warning', 'outcome')
    this.emitView(true)
  }

  /**
   * W2-2, PR B — «Взяться»: the player says which of the camp's caravans they will take. The
   * compass follows it, after an atlas choice and a taken rumour as always. Meeting a cart is
   * still what decides, so walking up to the other one takes that one instead.
   */
  chooseCaravanOffer(beatId: string): boolean {
    if (this.ended || !this.caravanBeats) return false
    const plans = this.caravanBeatPlans ?? []
    if (!recordCaravanOfferChoice(plans, this.caravanBeats, beatId)) return false
    const plan = plans.find((entry) => entry.id === beatId)
    if (plan) {
      this.callbacks.onNotice(
        describeCaravanOfferChosen(
          describeCaravanBeatTitle(plan.placement, this.faction, plan.role),
          this.regionGridLabel(plan.regionId),
        ),
        'info',
      )
    }
    this.emitView(true)
    return true
  }

  /**
   * W2-1 — the steps the threat tier answers to, read off the saved objective list.
   *
   * Derived every time rather than counted as completions happen, so a checkpoint and a
   * continue cannot count a step twice. W2-2's caravan beats join through
   * `countProgressSteps`'s own input.
   */
  private campaignProgressSteps(): number {
    return countProgressSteps({
      graph: this.generatedBlueprint.objectives[this.faction],
      objectives: this.objectives,
      // W2-2, PR B — every caravan the run met, whatever became of it, is a step.
      caravanBeatsResolved: caravanSpineProgressBeats(this.caravanBeats ?? null),
    })
  }

  /** W2-1 — the pacing tier the rules owe the run right now: the clock or the progress, whichever is further. */
  private threatTierTarget(): number {
    return getThreatTier(this.elapsed, this.campaignProgressSteps())
  }

  /** W2-1 — the tier enemy health and damage follow: the clock's alone. */
  private enemyScalingTier(): number {
    return getEnemyScalingTier(this.elapsed)
  }

  private updateThreat(): void {
    const nextTier = this.threatTierTarget()
    const scalingTier = this.enemyScalingTier()
    // W2-1 — two rises, each said for what it is. The HUD's tier is pacing and rises with
    // the clock or with progress; enemies get tougher with the clock alone. A rise the clock
    // paid for keeps the «сильнее» line, a rise the run earned says so and promises guests
    // rather than stats, and a clock tick under an already-earned tier still says the
    // enemies grew, because that is the change the player would otherwise never be told.
    const enemiesGrew = scalingTier > this.announcedScalingTier
    this.announcedScalingTier = Math.max(this.announcedScalingTier, scalingTier)
    if (nextTier > this.threatTier) {
      this.threatTier = nextTier
      const cause = nextTier > scalingTier ? 'progress' : 'time'
      this.callbacks.onNotice(
        describeThreatTier(this.threatTier, MAX_THREAT_TIER, cause),
        'warning',
      )
      if (enemiesGrew && cause === 'progress') {
        this.callbacks.onNotice(describeEnemiesStronger(scalingTier, MAX_THREAT_TIER), 'warning')
      }
      this.playSound('event')
      this.emitView(true)
    } else if (enemiesGrew) {
      this.callbacks.onNotice(describeEnemiesStronger(scalingTier, MAX_THREAT_TIER), 'warning')
      this.playSound('event')
    }
    this.updateDoctrineDraft()

    if (
      this.threatTier < 2 ||
      // Roadmap 1.6 — «Устав дозора» moves the wave off the clock and onto a closed
      // objective. Not a longer interval: the *trigger* is somewhere else, which is why the
      // scheduler is skipped outright rather than tuned.
      this.doctrineEffects.threatWavesOnObjective ||
      this.elapsed < this.nextThreatWaveAt ||
      this.hasNearbyEvent(THREAT_WAVE_EVENT_RADIUS)
    ) {
      return
    }

    const scheduledAt = this.nextThreatWaveAt
    this.nextThreatWaveAt = this.elapsed + threatWaveInterval(this.threatTier)
    const spawned = this.spawnThreatWave(scheduledAt)
    if (spawned > 0) {
      this.callbacks.onNotice(describeThreatWave(spawned, this.threatTier), 'warning')
      this.playSound('event')
    }
  }

  /**
   * Roadmap 1.6 — opens a draft when the threat tier reaches one of its anchors.
   *
   * The anchors are tiers 2, 3 and 4. Anchoring on the tier rather than on a timer of this
   * feature's own is deliberate: the tier already exists, is already persisted, already
   * paces the run, and — the load-bearing part — it decoupled this initiative from 1.4
   * entirely. W2-1 made the tier follow the run's progress as well as the clock, so the
   * drafts now arrive with the first, second and third closed step.
   *
   * W2-1 — and only at a calm moment. The tier rises on the frame it is earned, but the
   * cards wait until no hostile is at the player's throat — none chasing within 14 m, none
   * swinging or shooting at them within 38 m — and no finale is under way
   * (`isDoctrineDraftMomentCalm`), so a choice is never put on the table mid-fight. The
   * wait has a ceiling: after `DOCTRINE_DRAFT_MAX_HOLD_SECONDS` of run time the cards come
   * anyway, unless a finale is on or a blow is already on its way from within 14 m
   * (`mayOpenDoctrineDraft`), so a fight that never ends cannot starve the draft. The
   * draft stays a HUD card and a journal entry: it never opens or closes an overlay.
   *
   * A player who walks past an open offer meets it again rather than losing it, so the
   * announcement fires when a draft *becomes* pending and not on every frame it stays that
   * way. The offer itself consumes nothing: it is recomputed from the seed and the ledger by
   * `getDoctrineOffer`, which draws from its own derivation and never from the run's
   * persisted streams.
   */
  private updateDoctrineDraft(): void {
    if (this.ended) return
    if (!isDoctrineAnchorDue(this.doctrines, this.threatTier)) {
      this.doctrineDraftHeldSince = null
      return
    }
    this.doctrineDraftHeldSince ??= this.elapsed
    if (!this.draftMayOpen(this.elapsed - this.doctrineDraftHeldSince)) return
    this.doctrineDraftHeldSince = null
    if (!advanceDoctrineAnchors(this.doctrines, this.threatTier)) return
    const index = pendingDoctrineDraftIndex(this.doctrines)
    if (index === null) return
    this.callbacks.onNotice(
      describeDoctrineDraftOpened(index + 1, DOCTRINE_DRAFT_TIERS.length),
      'info',
    )
    this.playSound('objective')
    this.emitView(true)
  }

  /**
   * W2-1 — whether the waiting draft may open on this frame, `heldSeconds` into its wait: at
   * a calm moment, or past the ceiling at any moment but a finale and a blow from close by.
   */
  private draftMayOpen(heldSeconds: number): boolean {
    const engagedHostiles: { distance: number; targetingPlayer: boolean }[] = []
    for (const actor of this.actors) {
      if (!actor.alive || !actor.hostileToPlayer) continue
      const targetingPlayer = actor.action?.target.kind === 'player'
      if (!actor.playerAggro && !targetingPlayer) continue
      engagedHostiles.push({
        distance: actor.mesh.position.distanceTo(this.player.position),
        targetingPlayer,
      })
    }
    return mayOpenDoctrineDraft(
      {
        engagedHostiles,
        finaleEngaged:
          this.finale.introduced && !this.finale.suspended && this.finaleWithinArena(),
      },
      heldSeconds,
    )
  }

  /**
   * Takes a card off the table.
   *
   * Every refusal — the cap, a card that is not on offer, an id this build does not know —
   * lives in `equipDoctrine`, not here and not in the panel. The HUD disables a button, but
   * the button is not the cap: the engine, a restored save and a test are all callers, and
   * only one of them has a button.
   */
  chooseDoctrine(doctrineId: string): boolean {
    if (this.ended) return false
    if (!equipDoctrine(this.doctrines, this.generatedBlueprint.seed, doctrineId)) {
      return false
    }
    this.doctrineEffects = resolveDoctrineEffects(this.doctrines.equipped)
    const definition = getDoctrineDefinition(doctrineId)
    if (definition) {
      this.callbacks.onNotice(
        describeDoctrineTaken(definition.name, definition.rule),
        'success',
      )
    }
    this.playSound('command')
    // A drafted rule can change what the map is allowed to show, so the horizon is
    // re-published on the frame it is taken rather than on the next square boundary.
    if (this.doctrineEffects.scoutedHorizon) this.revealDoctrineHorizon()
    this.callbacks.onSaveRequest()
    this.emitView(true)
    return true
  }

  /** The cards on the table right now. Empty when no draft is open. */
  getDoctrineOfferIds(): string[] {
    return getDoctrineOffer(this.doctrines, this.generatedBlueprint.seed)
  }

  /** Equipped doctrine ids, in draft order. */
  getEquippedDoctrineIds(): string[] {
    return [...this.doctrines.equipped]
  }

  /**
   * «Устав следопыта» — the squares around the one the player is standing in.
   *
   * The boon `scout-map` does this once at launch; the doctrine does it every time the
   * player changes square, which is the rule that changes: discovery stops being "where I
   * have been" and becomes "what I could see from where I have been".
   */
  private revealDoctrineHorizon(): void {
    const currentId = this.generatedWorld.getRegionIdAt(
      this.player.position.x,
      this.player.position.z,
    )
    if (currentId === undefined) return
    if (String(currentId) === this.doctrineHorizonRegionId) return
    this.doctrineHorizonRegionId = String(currentId)
    const current = this.generatedBlueprint.regions.find(
      (region) => String(region.id) === String(currentId),
    )
    if (!current) return
    for (const region of this.generatedBlueprint.regions) {
      if (
        Math.abs(region.coordinate.x - current.coordinate.x) <= 1 &&
        Math.abs(region.coordinate.y - current.coordinate.y) <= 1
      ) {
        this.generatedWorld.regions.markDiscovered(region.id)
      }
    }
  }

  /**
   * Layer 3 — one prowler at a time in a square the chronicle says is loud. This is the
   * cheap, always-on half of the fauna: `ambient` budget, so it yields its slot the
   * moment a real fight needs the room, and it despawns when its region streams out.
   */
  private updateAmbientBeasts(delta: number): void {
    if (this.ended) return
    this.ambientBeastCooldown -= delta
    if (this.ambientBeastCooldown > 0) return
    this.ambientBeastCooldown = AMBIENT_BEAST_INTERVAL

    for (let index = this.actors.length - 1; index >= 0; index -= 1) {
      const actor = this.actors[index]
      if (actor.budgetCategory !== 'ambient' || !isBeastRole(actor.role)) continue
      if (!this.isRegionSimulated(actor.generatedRegionId)) {
        this.removeActorById(actor.id)
      }
    }

    const prowlers = this.actors.filter(
      (actor) => actor.budgetCategory === 'ambient' && isBeastRole(actor.role),
    ).length
    if (prowlers >= AMBIENT_BEAST_LIMIT) return

    const regionId = this.generatedRegionIdAt(
      this.player.position.x,
      this.player.position.z,
    )
    if (!regionId) return
    const chronicle = this.chronicleRegions.get(regionId)
    if (!chronicle || chronicle.beastPressure < AMBIENT_BEAST_PRESSURE) return
    // A materialized raid already put beasts on the board; two sources at once reads as
    // an infestation rather than a world.
    if (this.activeEvents.some((event) => event.kind === 'beastRaid')) return

    const spawn = this.pickAmbientBeastPosition()
    if (!spawn) return
    if (this.reserveActorSlotsUpTo('ambient', 1) < 1) return
    const role = planAmbientBeast(chronicle.beastPressure, this.generatedRngStreams.event)
    const beast = this.spawnActor(
      'beast',
      role,
      spawn.x,
      spawn.z,
      this.actorSequence++,
      {
        budget: 'ambient',
        objectiveEligible: false,
        squadEligible: false,
        generatedRegionId: regionId,
      },
    )
    beast.home.copy(beast.mesh.position)
    beast.wanderTarget.copy(beast.mesh.position)
    if (!this.announcedProwlerRegionIds.has(regionId)) {
      this.announcedProwlerRegionIds.add(regionId)
      this.callbacks.onNotice(describeBeastProwler(this.regionGridLabel(regionId)), 'info')
    }
  }

  /** Out of sight but within earshot: a prowler should be met, not spawned on top of. */
  private pickAmbientBeastPosition(): THREE.Vector3 | null {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const angle = this.eventRng() * TWO_PI
      const radius = 30 + this.eventRng() * (AMBIENT_BEAST_RADIUS - 30)
      const position = new THREE.Vector3(
        this.player.position.x + Math.sin(angle) * radius,
        0,
        this.player.position.z + Math.cos(angle) * radius,
      )
      this.clampWorldPosition(position, 3)
      if (!this.isWalkablePosition(position.x, position.z, 1)) continue
      position.y = this.groundHeightAt(position.x, position.z)
      return position
    }
    return null
  }

  // -------------------------------------------------------------------------
  // Layer 5 — ambient life
  // -------------------------------------------------------------------------

  /**
   * §5D — the villagers.
   *
   * They are the only part of Layer 5 that costs an actor slot, and they are charged to
   * `ambient` like the prowlers, so a materialized raid takes their slots before it
   * arrives short. That is the intended trade: a village that empties because something
   * is burning three hundred metres away is a better failure than a raid two beasts down.
   *
   * How many there are comes from the chronicle's `settlementIntegrity`, which is the
   * cheapest way to make a number the player has never seen legible on the ground — a
   * square that got raided last night is visibly quieter than one that did not.
   */
  private updateAmbientCivilians(delta: number): void {
    if (this.ended) return
    this.ambientCivilianCooldown -= delta
    if (this.ambientCivilianCooldown > 0) return
    this.ambientCivilianCooldown = CIVILIAN_INTERVAL

    const settlement = this.generatedWorld.findNearbySite(
      this.player.position.x,
      this.player.position.z,
      CIVILIAN_SPAWN_RADIUS,
      ['settlement', 'shop', 'recovery'],
    )
    const regionId = settlement ? String(settlement.regionId) : null
    const chronicle = regionId ? this.chronicleRegions.get(regionId) : undefined
    const wanted =
      settlement && regionId && chronicle && this.isRegionSimulated(regionId)
        ? planCivilianCount(chronicle.settlementIntegrity)
        : 0

    const civilians = this.actors.filter(
      (actor) => actor.allegiance === 'civilian' && actor.alive,
    )
    // Anyone whose village is behind them — a different square, or too far to be theirs.
    for (const civilian of civilians) {
      if (
        wanted > 0 &&
        settlement &&
        civilian.generatedRegionId === regionId &&
        civilian.mesh.position.distanceTo(this.player.position) <=
          CIVILIAN_SPAWN_RADIUS + CIVILIAN_HOME_RADIUS
      ) {
        continue
      }
      this.removeActorById(civilian.id)
    }

    const living = this.actors.filter(
      (actor) => actor.allegiance === 'civilian' && actor.alive,
    )
    if (!settlement || !regionId || living.length >= wanted) return

    const missing = Math.min(AMBIENT_CIVILIAN_LIMIT, wanted) - living.length
    if (missing <= 0) return
    // The reservation is a question, not a lease: `reserveActorSlotsUpTo` re-derives the
    // ledger from the live actor list, and so does the `claimActorSlot` inside every
    // `spawnActor` below, so a spot the ground refuses costs nothing.
    const granted = this.reserveActorSlotsUpTo('ambient', missing)
    if (granted <= 0) return

    const anchor = new THREE.Vector3(
      settlement.position.x,
      settlement.position.y,
      settlement.position.z,
    )
    let spawned = 0
    for (let index = 0; index < granted; index += 1) {
      const spot = this.pickVillagePosition(anchor)
      if (!spot) continue
      const civilian = this.spawnActor(
        'civilian',
        'peasant',
        spot.x,
        spot.z,
        this.actorSequence++,
        {
          budget: 'ambient',
          objectiveEligible: false,
          squadEligible: false,
          hostileToPlayer: false,
          generatedRegionId: regionId,
        },
      )
      civilian.home.copy(civilian.mesh.position)
      civilian.wanderTarget.copy(civilian.mesh.position)
      spawned += 1
    }
    if (spawned > 0 && !this.announcedVillageRegionIds.has(regionId)) {
      this.announcedVillageRegionIds.add(regionId)
      this.callbacks.onNotice(
        describeVillageLife(this.regionGridLabel(regionId), living.length + spawned),
        'info',
      )
    }
  }

  /** Somewhere in the village that is not on top of a house or another villager. */
  private pickVillagePosition(anchor: THREE.Vector3): THREE.Vector3 | null {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const angle = this.eventRng() * TWO_PI
      const radius = 4 + this.eventRng() * (CIVILIAN_HOME_RADIUS - 4)
      const position = new THREE.Vector3(
        anchor.x + Math.sin(angle) * radius,
        0,
        anchor.z + Math.cos(angle) * radius,
      )
      this.clampWorldPosition(position, 3)
      if (!this.isWalkablePosition(position.x, position.z, 0.6)) continue
      position.y = this.groundHeightAt(position.x, position.z)
      return position
    }
    return null
  }

  /**
   * §5D — where a villager is heading next.
   *
   * By day it is another spot in the village, which is what makes them read as walking
   * *between the houses* rather than pacing in a circle around one: `chooseWanderTarget`
   * already scatters an actor within a few metres of its `home`, so moving `home` is all
   * that is needed. At night it is the fire.
   *
   * The routine is decided by `computeNightFactor(this.elapsed)` — the simulation's
   * night — and never by the renderer's `this.nightFactor`, which is pinned to zero
   * whenever the day/night cycle is switched off for performance. Turning the cycle off
   * must not empty the campfires.
   */
  private updateCivilianRoutine(actor: Actor): void {
    if (actor.routTimer > 0) return
    const routine = civilianRoutine(this.ambientNightFactor)
    const fire = routine === 'gather' ? this.nearestCampfire(actor.mesh.position) : null
    if (fire) {
      const angle = actor.phase * 5.3
      const post = new THREE.Vector3(
        fire.position.x + Math.sin(angle) * CAMPFIRE_GATHER_RADIUS,
        0,
        fire.position.z + Math.cos(angle) * CAMPFIRE_GATHER_RADIUS,
      )
      if (this.isWalkablePosition(post.x, post.z, 0.6)) {
        post.y = this.groundHeightAt(post.x, post.z)
        actor.home.copy(post)
        return
      }
    }
    if (actor.mesh.position.distanceToSquared(actor.home) > 9) return
    // Same determinism requirement as `updateCampfires`: `pickVillagePosition` draws from
    // the shared seeded `event` stream, so it must not be reachable once per frame. A
    // villager standing on its `home` would otherwise re-roll a destination every frame
    // and make the stream's position depend on frame rate. `wanderTimer` is the natural
    // gate — it is exactly the clock that already says "time to go somewhere else", and
    // this runs before the movement block, so `chooseWanderTarget` picks its target
    // around the new `home` on the same frame.
    if (actor.wanderTimer > 0) return
    const anchor = this.generatedWorld.findNearbySite(
      actor.mesh.position.x,
      actor.mesh.position.z,
      CIVILIAN_HOME_RADIUS * 2,
      ['settlement', 'shop', 'recovery'],
    )
    if (!anchor) return
    const next = this.pickVillagePosition(
      new THREE.Vector3(anchor.position.x, anchor.position.y, anchor.position.z),
    )
    if (next) actor.home.copy(next)
  }

  private nearestCampfire(position: THREE.Vector3): Campfire | null {
    let best: Campfire | null = null
    let bestDistance = Number.POSITIVE_INFINITY
    for (const fire of this.campfires) {
      const distance = fire.position.distanceToSquared(position)
      if (distance >= bestDistance) continue
      bestDistance = distance
      best = fire
    }
    return best
  }

  /**
   * §5D — campfires. Props with a light, not actors, so they cost nothing but a draw.
   *
   * Lit from `computeNightFactor(this.elapsed)`, which is the world's night rather than
   * the one being drawn; the *brightness* below follows the rendered `this.nightFactor`,
   * because that one genuinely is a display value. That split is the whole point of
   * `WorldEnvironment` and it is what keeps the villagers gathering at the fire whether
   * or not anybody switched the day/night cycle on.
   */
  private updateCampfires(delta: number): void {
    const lit = civilianRoutine(this.ambientNightFactor) === 'gather'
    if (!lit || this.ended) {
      for (const fire of this.campfires) this.removeAndDisposeObject(fire.group)
      this.campfires.length = 0
      return
    }

    for (let index = this.campfires.length - 1; index >= 0; index -= 1) {
      const fire = this.campfires[index]
      if (fire.position.distanceTo(this.player.position) <= CIVILIAN_SPAWN_RADIUS + 24) {
        continue
      }
      this.removeAndDisposeObject(fire.group)
      this.campfires.splice(index, 1)
    }

    // **The search is throttled, and that is a determinism requirement rather than a
    // performance one.** `pickVillagePosition` draws from the shared seeded `event`
    // stream — the same stream that picks world events — and returns `null` when the
    // ground refuses every attempt. Retrying that every frame would make the number of
    // draws a function of *frame rate*, so two players on one seed doing the same things
    // at 30 and 144 fps would desynchronise and get different world events. Every other
    // ambient spawner is throttled for the same reason; this one was not, and it is the
    // only consumer of that stream in the engine whose rate is not already bounded by a
    // timer or an event.
    this.campfireCooldown -= delta
    if (this.campfireCooldown <= 0) {
      this.campfireCooldown = CAMPFIRE_SEARCH_INTERVAL
      if (this.campfires.length < CAMPFIRE_LIMIT) {
        const site = this.generatedWorld.findNearbySite(
          this.player.position.x,
          this.player.position.z,
          CIVILIAN_SPAWN_RADIUS,
          // Anywhere people gather, which includes a faction camp — the villagers are
          // only at the settlements, but a camp with nobody's fire lit at midnight reads
          // as abandoned rather than as a camp.
          ['settlement', 'shop', 'recovery', 'landmark', 'faction-start'],
        )
        if (
          site &&
          this.isRegionSimulated(String(site.regionId)) &&
          !this.isChronicleSiteRazed(site.id) &&
          !this.campfires.some((fire) => fire.siteId === site.id)
        ) {
          const spot = this.pickVillagePosition(
            new THREE.Vector3(site.position.x, site.position.y, site.position.z),
          )
          if (spot) this.campfires.push(this.createCampfire(site.id, spot))
        }
      }
    }

    for (const fire of this.campfires) {
      // Flicker is unseeded per-frame jitter and is deliberately the only such thing in
      // Layer 5: nothing in the simulation reads a flame's brightness.
      const flicker = 0.82 + Math.sin(this.elapsed * 9.3 + fire.position.x) * 0.12
      fire.light.intensity = 2.2 * flicker * (0.35 + this.nightFactor * 0.65)
      fire.flame.scale.setScalar(0.9 + flicker * 0.16)
      fire.flame.rotation.y += delta * 2.4
      fire.smokeTimer -= delta
      if (fire.smokeTimer <= 0) {
        fire.smokeTimer = CAMPFIRE_SMOKE_INTERVAL
        this.spawnCampfireSmoke(fire.position)
      }
    }
  }

  private createCampfire(siteId: string, position: THREE.Vector3): Campfire {
    const group = new THREE.Group()
    const stoneMaterial = this.artLibrary.createMaterial({
      color: mix(this.palette.borderStrong, this.palette.bg, 0.3),
      surface: 'dark',
    })
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * TWO_PI
      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.3), stoneMaterial)
      stone.position.set(Math.sin(angle) * 0.72, 0.11, Math.cos(angle) * 0.72)
      stone.rotation.y = angle
      stone.castShadow = true
      group.add(stone)
    }
    const logMaterial = this.artLibrary.createMaterial({
      color: mix(this.palette.warning, this.palette.bg, 0.62),
      surface: 'cloth',
    })
    for (const tilt of [0.6, -0.6]) {
      const log = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1.25), logMaterial)
      log.position.y = 0.22
      log.rotation.set(0.28, tilt, 0)
      log.castShadow = true
      group.add(log)
    }
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.4, 1.05, 6),
      new THREE.MeshStandardMaterial({
        color: this.palette.warning,
        emissive: this.palette.warning,
        emissiveIntensity: 2.1,
        transparent: true,
        opacity: 0.9,
      }),
    )
    flame.position.y = 0.72
    group.add(flame)
    const light = new THREE.PointLight(this.palette.warning, 2.2, 14, 2)
    light.position.y = 1.1
    group.add(light)
    group.position.copy(position)
    this.scene.add(group)
    return {
      group,
      light,
      flame,
      position: position.clone(),
      siteId,
      smokeTimer: CAMPFIRE_SMOKE_INTERVAL,
    }
  }

  private spawnCampfireSmoke(position: THREE.Vector3): void {
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.2 + this.eventRng() * 0.12, 0),
      new THREE.MeshBasicMaterial({
        color: mix(this.palette.borderStrong, this.palette.bg, 0.5),
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
    )
    mesh.position.copy(position).add(new THREE.Vector3(0, 1.3, 0))
    this.scene.add(mesh)
    this.particles.push({
      mesh,
      velocity: new THREE.Vector3(
        (this.eventRng() - 0.5) * 0.25,
        0.85 + this.eventRng() * 0.35,
        (this.eventRng() - 0.5) * 0.25,
      ),
      life: 1.6 + this.eventRng() * 0.6,
      eventId: 'campfire',
      mode: 'smoke',
    })
  }

  /**
   * §5D — deer and birds. **Props, not actors.**
   *
   * This is the part of Layer 5 that pays for itself twice: it costs no slot out of
   * `MAX_ACTORS`, so it can never crowd out a raid, and it needs none of the actor
   * pipeline — no health bar, no morale, no threat score, no navmesh. What it needs is a
   * mesh and a reason to run, and "non-combat wildlife" is exactly the brief that makes
   * that legal.
   */
  private updateWildlife(delta: number): void {
    for (let index = this.wildlife.length - 1; index >= 0; index -= 1) {
      const prop = this.wildlife[index]
      const perch = prop.perchActorId
        ? this.actors.find((actor) => actor.id === prop.perchActorId)
        : undefined
      const strayed =
        prop.strayed ||
        prop.mesh.position.distanceTo(this.player.position) > WILDLIFE_DESPAWN_RADIUS ||
        !this.isRegionSimulated(prop.regionId) ||
        (prop.perchActorId !== null && (!perch || perch.alive))
      if (strayed || this.ended) {
        this.removeAndDisposeObject(prop.mesh)
        this.wildlife.splice(index, 1)
        continue
      }
      this.updateWildlifeProp(prop, delta)
    }
    if (this.ended) return

    this.ambientWildlifeCooldown -= delta
    if (this.ambientWildlifeCooldown > 0) return
    this.ambientWildlifeCooldown = WILDLIFE_INTERVAL

    // A body draws crows before anything else does. It reads as the aftermath of a fight
    // rather than as wildlife, which is why it gets first refusal on the bird budget.
    const corpse = this.actors.find(
      (actor) =>
        !actor.alive &&
        actor.deathAt !== null &&
        this.elapsed - actor.deathAt >= CROW_CORPSE_DELAY &&
        !this.wildlife.some((prop) => prop.perchActorId === actor.id) &&
        actor.mesh.position.distanceTo(this.player.position) < WILDLIFE_SPAWN_MAX_RADIUS,
    )
    if (corpse && this.countWildlife('bird') < WILDLIFE_BIRD_LIMIT) {
      const spot = corpse.mesh.position
        .clone()
        .add(
          new THREE.Vector3(
            (this.eventRng() - 0.5) * CROW_CORPSE_RADIUS * 2,
            0,
            (this.eventRng() - 0.5) * CROW_CORPSE_RADIUS * 2,
          ),
        )
      if (this.isWalkablePosition(spot.x, spot.z, 0.4)) {
        spot.y = this.groundHeightAt(spot.x, spot.z)
        // The crow's region comes from where the crow *is*, not from the body it came
        // for. `Actor.generatedRegionId` is `null` for whole classes of actor — the
        // starting squad, companions, `defendHome` attackers — and the per-frame despawn
        // tests `isRegionSimulated(prop.regionId)`, which is false for `null`. Inheriting
        // it built and destroyed a bird every four seconds over any such corpse while
        // suppressing the ordinary wildlife spawn.
        this.spawnWildlife('bird', spot, this.generatedRegionIdAt(spot.x, spot.z), corpse.id)
        return
      }
    }

    const biome = this.zoneAtPosition(this.player.position.x, this.player.position.z)
    const kind = planWildlife(
      this.generatedRngStreams.event,
      biome === 'forest' || biome === 'neutral',
    )
    const limit = kind === 'deer' ? WILDLIFE_DEER_LIMIT : WILDLIFE_BIRD_LIMIT
    if (this.countWildlife(kind) >= limit) return
    const spot = this.pickWildlifePosition()
    if (!spot) return
    this.spawnWildlife(kind, spot, this.generatedRegionIdAt(spot.x, spot.z), null)
  }

  private countWildlife(kind: WildlifeKind): number {
    let count = 0
    for (const prop of this.wildlife) if (prop.kind === kind) count += 1
    return count
  }

  private pickWildlifePosition(): THREE.Vector3 | null {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const angle = this.eventRng() * TWO_PI
      const radius =
        WILDLIFE_SPAWN_MIN_RADIUS +
        this.eventRng() * (WILDLIFE_SPAWN_MAX_RADIUS - WILDLIFE_SPAWN_MIN_RADIUS)
      const position = new THREE.Vector3(
        this.player.position.x + Math.sin(angle) * radius,
        0,
        this.player.position.z + Math.cos(angle) * radius,
      )
      this.clampWorldPosition(position, 3)
      if (!this.isWalkablePosition(position.x, position.z, 0.8)) continue
      const regionId = this.generatedRegionIdAt(position.x, position.z)
      if (!this.isRegionSimulated(regionId)) continue
      position.y = this.groundHeightAt(position.x, position.z)
      return position
    }
    return null
  }

  private spawnWildlife(
    kind: WildlifeKind,
    position: THREE.Vector3,
    regionId: string | null,
    perchActorId: string | null,
  ): void {
    const mesh = kind === 'deer' ? this.createDeer() : this.createBird()
    mesh.position.copy(position)
    mesh.rotation.y = this.eventRng() * TWO_PI
    this.scene.add(mesh)
    this.wildlife.push({
      kind,
      mesh,
      velocity: new THREE.Vector3(),
      panicTimer: 0,
      wanderTimer: 1 + this.eventRng() * 3,
      phase: this.eventRng() * TWO_PI,
      regionId,
      perchActorId,
      strayed: false,
      home: position.clone(),
    })
  }

  /**
   * One prop's frame. Grazing or perched until something comes too close, then a bolt in
   * a straight line away from it — the same `fleeDirection` a panicking villager uses, so
   * "run away" has one implementation in this layer rather than three.
   */
  private updateWildlifeProp(prop: WildlifeProp, delta: number): void {
    const startX = prop.mesh.position.x, startZ = prop.mesh.position.z
    const startle = this.nearestWildlifeThreat(prop)
    const radius = prop.kind === 'deer' ? DEER_STARTLE_RADIUS : BIRD_STARTLE_RADIUS
    const bonus =
      prop.kind === 'deer' ? DEER_SPRINT_STARTLE_BONUS : BIRD_SPRINT_STARTLE_BONUS
    if (
      startle &&
      prop.panicTimer <= 0 &&
      shouldStartle(startle.distance, radius, bonus, this.isSprinting)
    ) {
      prop.panicTimer = prop.kind === 'deer' ? DEER_BOLT_SECONDS : BIRD_FLIGHT_SECONDS
      const away = fleeDirection(
        prop.mesh.position.x,
        prop.mesh.position.z,
        startle.position.x,
        startle.position.z,
        prop.phase,
      )
      prop.velocity.set(
        away.x * (prop.kind === 'deer' ? DEER_BOLT_SPEED : BIRD_CRUISE_SPEED),
        prop.kind === 'deer' ? 0 : BIRD_CLIMB_SPEED,
        away.z * (prop.kind === 'deer' ? DEER_BOLT_SPEED : BIRD_CRUISE_SPEED),
      )
      // A bird that took off has nothing to come back to; it flies out and is collected.
      if (prop.kind === 'bird') prop.perchActorId = null
    }

    if (prop.panicTimer > 0) {
      prop.panicTimer = Math.max(0, prop.panicTimer - delta)
      prop.mesh.position.addScaledVector(prop.velocity, delta)
      if (prop.kind === 'deer') {
        this.clampWorldPosition(prop.mesh.position, 2)
        prop.mesh.position.y = this.groundHeightAt(
          prop.mesh.position.x,
          prop.mesh.position.z,
        )
      }
      if (prop.velocity.lengthSq() > 0.001) {
        prop.mesh.rotation.y = Math.atan2(prop.velocity.x, prop.velocity.z)
      }
      this.animateWildlife(prop, true, delta, Math.hypot(prop.mesh.position.x - startX, prop.mesh.position.z - startZ))
      // A bird that has finished climbing is ~19 m up and 27 m out, which is nowhere near
      // `WILDLIFE_DESPAWN_RADIUS`. Letting it fall through to the landed branch below
      // would hard-assign its `y` to ground height and teleport it straight down in one
      // frame, in plain sight. It is gone instead — which is what "flies off" means.
      if (prop.kind === 'bird' && prop.panicTimer <= 0) prop.strayed = true
      return
    }

    if (prop.kind === 'bird') {
      // Landed: hop about, and do it on the spot rather than wandering off a body.
      prop.mesh.position.y =
        this.groundHeightAt(prop.mesh.position.x, prop.mesh.position.z) +
        Math.max(0, Math.sin(this.elapsed * 6 + prop.phase)) * 0.16
      this.animateWildlife(prop, false, delta, 0)
      return
    }

    prop.wanderTimer -= delta
    if (prop.wanderTimer <= 0) {
      prop.wanderTimer = 2.5 + this.eventRng() * 4
      const angle = this.eventRng() * TWO_PI
      prop.velocity.set(
        Math.sin(angle) * DEER_GRAZE_SPEED,
        0,
        Math.cos(angle) * DEER_GRAZE_SPEED,
      )
    }
    const next = prop.mesh.position.clone().addScaledVector(prop.velocity, delta)
    if (
      next.distanceToSquared(prop.home) < 18 * 18 &&
      this.isWalkablePosition(next.x, next.z, 0.8)
    ) {
      prop.mesh.position.copy(next)
      prop.mesh.position.y = this.groundHeightAt(next.x, next.z)
      if (prop.velocity.lengthSq() > 0.001) {
        prop.mesh.rotation.y = Math.atan2(prop.velocity.x, prop.velocity.z)
      }
    } else {
      prop.wanderTimer = 0
    }
    this.animateWildlife(prop, false, delta, Math.hypot(prop.mesh.position.x - startX, prop.mesh.position.z - startZ))
  }

  /** Closest thing worth running from: the player, or anything on the actor list. */
  private nearestWildlifeThreat(prop: WildlifeProp): {
    position: THREE.Vector3
    distance: number
  } {
    let position = this.player.position
    let best = prop.mesh.position.distanceTo(this.player.position)
    for (const actor of this.actors) {
      if (!actor.alive) continue
      const distance = prop.mesh.position.distanceTo(actor.mesh.position)
      if (distance >= best) continue
      best = distance
      position = actor.mesh.position
    }
    return { position, distance: best }
  }

  private animateWildlife(prop: WildlifeProp, panicking: boolean, delta: number, travelled: number): void {
    const presenter = creaturePresenter(prop.mesh)
    if (presenter) {
      presenter.poseWildlife(this.elapsed + prop.phase, panicking, delta, travelled, this.characterHeightSample)
      return
    }
    if (prop.kind === 'bird') {
      const wings = prop.mesh.getObjectByName('wings')
      if (wings) {
        // Wing flap is per-frame visual jitter with no simulation reader, so the run
        // clock is fine here — nothing replays a wingbeat.
        wings.rotation.z = panicking
          ? Math.sin(this.elapsed * 26 + prop.phase) * 0.95
          : Math.sin(this.elapsed * 3 + prop.phase) * 0.12
      }
      return
    }
    const legs = prop.mesh.getObjectByName('legs')
    if (legs) {
      const cadence = panicking ? 12 : 2.4
      legs.rotation.x =
        Math.sin(this.elapsed * cadence + prop.phase) * (panicking ? 0.6 : 0.16)
    }
    const body = prop.mesh.getObjectByName('deer-body')
    if (body) {
      const cadence = panicking ? 12 : 2.4
      body.position.y =
        0.9 +
        Math.abs(Math.sin(this.elapsed * cadence + prop.phase)) * (panicking ? 0.1 : 0.02)
    }
  }
  /**
   * A deer.
   *
   * The `deer-body` and `legs` group names are what `animateWildlife` drives, so
   * they stay; underneath them the animal now has a curved neck, a wedge skull,
   * branched antlers and legs with hocks instead of nine boxes and six cones.
   */
  private createDeer(): THREE.Group {
    const group = new THREE.Group()
    const enhanced = this.visualPolicy.mode === 'enhanced'
    const coat = enhanced ? new THREE.Color(0x967252) : mix(this.palette.warning, this.palette.text, 0.42)
    const hide = this.artLibrary.acquireMaterial('fauna:deer:hide', {
      color: coat,
      surface: 'cloth',
    })
    const dark = this.artLibrary.acquireMaterial('fauna:deer:dark', {
      color: mix(coat, enhanced ? new THREE.Color(0x302a24) : this.palette.bg, 0.5),
      surface: 'dark',
    })
    const build = (key: string, factory: () => THREE.BufferGeometry) =>
      this.acquireArtGeometry(key, factory)

    const body = new THREE.Group()
    body.name = 'deer-body'
    body.position.y = 0.9
    group.add(body)
    if (enhanced) {
      const torso = new THREE.Mesh(this.acquireArtGeometry('deer:coat', () => animalBody('deer')), hide)
      torso.name = 'torso'
      body.add(torso)
      const head = new THREE.Mesh(this.acquireArtGeometry('deer:head', () => animalHead('deer')), hide)
      head.name = 'deer-neck'
      head.position.set(0, .047, .538)
      body.add(head)
    } else {
      body.add(new THREE.Mesh(build('deer-body', () => buildDeerBody()), hide))
      body.add(new THREE.Mesh(build('deer-crown', () => buildDeerCrown()), dark))
    }

    const legs = new THREE.Group()
    legs.name = 'legs'
    legs.position.y = enhanced ? 0 : 0.9
    if (enhanced) body.add(legs)
    else group.add(legs)
    const articulatedLegs: CreatureLeg[] = []
    for (const [x, z, front] of [
      [-0.19, 0.52, true],
      [0.19, 0.52, true],
      [-0.19, -0.52, false],
      [0.19, -0.52, false],
    ] as const) {
      const articulated = enhanced ? createCreatureLeg('deer', `deer-${front ? 'front' : 'hind'}-${x < 0 ? 'left' : 'right'}`,
        0.9, front, x < 0 ? -1 : 1, dark, build) : null
      const leg = articulated?.upper ?? new THREE.Mesh(
        build(`deer-leg:${front ? 'front' : 'hind'}`, () => buildDeerLeg(front)), dark)
      leg.position.set(x, 0, z)
      legs.add(leg)
      if (articulated) articulatedLegs.push(articulated)
    }

    group.add(this.artLibrary.createContactShadow({ radius: 0.72 }))
    this.markCharacterShadows(group)
    if (enhanced) this.creaturePresenters.add(
      new CreaturePresenter(group, this.artLibrary, this.artGeometry, 'illustrated-deer', articulatedLegs))
    return group
  }

  /** A bird: a tapered body, a fanned tail and one wing bar that flaps. */
  private createBird(): THREE.Group {
    const group = new THREE.Group()
    const enhanced = this.visualPolicy.mode === 'enhanced'
    const feather = this.artLibrary.acquireMaterial('fauna:bird:feather', {
      color: enhanced ? 0x746e62 : mix(this.palette.text, this.palette.bg, 0.24),
      surface: 'dark',
    })
    const beakMaterial = this.artLibrary.acquireMaterial('fauna:bird:beak', {
      color: enhanced ? 0x9a794b : this.palette.warning,
      surface: 'skin',
    })
    const build = (key: string, factory: () => THREE.BufferGeometry) =>
      this.acquireArtGeometry(key, factory)

    const body = new THREE.Mesh(enhanced ? this.acquireArtGeometry('bird:redbreast', songbird)
      : build('bird-body', () => buildBirdBody()), feather)
    body.position.y = 0.2
    group.add(body)
    const beak = new THREE.Mesh(
      build('bird-beak', () => new THREE.ConeGeometry(0.045, 0.15, 4)),
      beakMaterial,
    )
    beak.position.set(0, 0.32, 0.29)
    if (enhanced) {
      beak.position.set(0, .299, .272)
      beak.scale.set(.74, .83, .59)
    }
    beak.rotation.x = Math.PI / 2
    group.add(beak)
    const wings = enhanced ? new THREE.Group() : new THREE.Mesh(build('bird-wing', () => buildBirdWing()), feather)
    wings.name = 'wings'
    wings.position.y = 0.25
    group.add(wings)
    if (enhanced) {
      for (const side of [-1, 1]) {
        const joint = new THREE.Group()
        joint.name = side < 0 ? 'leftWing' : 'rightWing'
        joint.position.x = side * 0.06
        const wing = new THREE.Mesh(this.acquireArtGeometry(`articulated-wing:${side}`, () => flightFeathers(side)), feather)
        joint.add(wing)
        wings.add(joint)
        const foot = new THREE.Group()
        foot.name = side < 0 ? 'leftBirdFoot' : 'rightBirdFoot'
        foot.position.set(side * 0.043, 0, 0.022)
        foot.add(new THREE.Mesh(this.acquireArtGeometry('articulated-bird-foot', buildBirdFoot), beakMaterial))
        group.add(foot)
      }
      const pivot = new THREE.Group()
      pivot.name = 'body-pivot'
      pivot.add(...group.children)
      group.add(pivot)
      this.creaturePresenters.add(new CreaturePresenter(group, this.artLibrary, this.artGeometry, 'illustrated-bird'))
    }
    group.traverse((object) => {
      // Same predicate as `markCharacterShadows`, for the same reason. Every material
      // this builder makes is opaque today, so the guard changes nothing — which is
      // exactly what was true of the caravan beacon's sweep until somebody gave one
      // decoration an opacity.
      if (!(object instanceof THREE.Mesh)) return
      if (!StylizedArtLibrary.isOpaque(object.material)) return
      object.castShadow = true
    })
    return group
  }

  private clearAmbientLife(): void {
    for (const prop of this.wildlife) this.removeAndDisposeObject(prop.mesh)
    this.wildlife.length = 0
    for (const fire of this.campfires) this.removeAndDisposeObject(fire.group)
    this.campfires.length = 0
    if (this.torchLight) {
      this.torchLight.visible = false
      this.torchLight.intensity = 0
    }
  }

  /**
   * §5D — torches after dark.
   *
   * A patrol that walks past at night carrying a light is the cheapest ambient beat in
   * the layer: it is a child mesh on an actor that already exists, so it costs no slot,
   * no draw call worth counting and no update. The **light** is the expensive part, so
   * there is exactly one of them and it follows the nearest torch-bearer; a point light
   * per soldier would put twenty of them in the scene and is the one thing this layer is
   * not allowed to do.
   *
   * Lit from `computeNightFactor(this.elapsed)` — the world's night, not the renderer's —
   * for the same reason the campfires are, so switching the day/night cycle off does not
   * put out every torch in the world.
   */
  private updateTorches(): void {
    const lit = this.ambientNightFactor >= CAMPFIRE_NIGHT_THRESHOLD && !this.ended
    let nearest: Actor | null = null
    let bestDistance = Number.POSITIVE_INFINITY
    for (const actor of this.actors) {
      const wants = lit && actor.alive && carriesTorch(actor.role, actor.allegiance)
      const torch = actor.mesh.getObjectByName('torch')
      if (wants && !torch) this.attachTorch(actor)
      else if (!wants && torch) this.removeAndDisposeObject(torch)
      if (!wants) continue
      const distance = actor.mesh.position.distanceToSquared(this.player.position)
      if (distance >= bestDistance) continue
      bestDistance = distance
      nearest = actor
    }

    if (!this.torchLight) return
    if (!nearest || bestDistance > TORCH_LIGHT_RANGE * TORCH_LIGHT_RANGE) {
      this.torchLight.visible = false
      return
    }
    this.torchLight.visible = true
    this.torchLight.position.copy(nearest.mesh.position).add(TORCH_LIGHT_OFFSET)
    // Unseeded per-frame flicker, like the campfire's: nothing reads a torch's brightness.
    this.torchLight.intensity =
      2.4 * (0.85 + Math.sin(this.elapsed * 11.7 + nearest.phase) * 0.15)
  }

  private attachTorch(actor: Actor): void {
    const hand = actor.mesh.getObjectByName('weapon') ?? actor.mesh
    const torch = new THREE.Group()
    torch.name = 'torch'
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.62, 0.07),
      this.artLibrary.createMaterial({
        color: mix(this.palette.warning, this.palette.bg, 0.68),
        surface: 'cloth',
      }),
    )
    shaft.position.y = 0.31
    torch.add(shaft)
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.34, 5),
      new THREE.MeshStandardMaterial({
        color: this.palette.warning,
        emissive: this.palette.warning,
        emissiveIntensity: 2.4,
        transparent: true,
        opacity: 0.92,
      }),
    )
    flame.position.y = 0.78
    torch.add(flame)
    torch.position.set(0.12, 0.1, 0.1)
    hand.add(torch)
  }

  private updateChronicle(delta: number): void {
    if (this.ended) return
    const commitment = commitChronicleTicks(this.chronicleAccumulator, delta)
    this.chronicleAccumulator = commitment.accumulator
    if (commitment.ticks === 0) return

    const frozenRegionIds = new Set(
      this.generatedWorld.regions.getSimulatedRegionIds().map(String),
    )
    const environment = createChronicleEnvironment(
      this.elapsed,
      this.weatherWeights,
    )
    const ratio = playerObjectiveRatio(this.objectives)
    const events: ChronicleEvent[] = []
    for (let tick = 0; tick < commitment.ticks; tick += 1) {
      // Roadmap 1.3 — the player's square, read fresh each tick, is the whole of what makes
      // a commitment embodied. Everything below reads it and nothing else.
      const playerRegionId = this.generatedRegionIdAt(
        this.player.position.x,
        this.player.position.z,
      )
      const rumourContext = this.rumourContext()
      events.push(
        ...tickChronicle({
          blueprint: this.generatedBlueprint,
          state: this.chronicleState,
          regions: this.chronicleRegions,
          rng: this.generatedRngStreams.chronicle,
          environment,
          playerFaction: this.faction,
          playerObjectiveRatio: ratio,
          protectedRegionIds: this.chronicleProtectedRegionIds,
          frozenRegionIds,
          escort: getRumourEscort(
            this.chronicleCommitments,
            rumourContext,
            playerRegionId,
          ),
        }),
      )
      events.push(...this.advanceChronicleCommitments(rumourContext, playerRegionId))
    }
    this.chronicleContestedRegionIds = getContestedRegionIds(
      this.generatedBlueprint,
      this.chronicleRegions,
    )
    if (events.length > 0) this.handleChronicleEvents(events)
  }

  // ---------------------------------------------------------------------------
  // Roadmap 1.3 — embodied chronicle commitments
  // ---------------------------------------------------------------------------

  private rumourContext(): RumourWorldContext {
    return {
      blueprint: this.generatedBlueprint,
      state: this.chronicleState,
      regions: this.chronicleRegions,
      playerFaction: this.faction,
      reservedRegionIds: this.chronicleRumourReserved,
    }
  }

  /**
   * One tick of the commitment loop, in the order that makes it honest.
   *
   * Progress first, so a player standing in the right square on the tick a deadline falls
   * gets credit for it; then the settlement, which is the only place an outcome is written;
   * then the offer, so a board that just emptied can refill. Everything it produces is
   * folded into the same `ChronicleEvent[]` the tick returned, which is what puts a
   * commitment's consequences in the same feed as the world's own.
   */
  private advanceChronicleCommitments(
    context: RumourWorldContext,
    playerRegionId: string | null,
  ): ChronicleEvent[] {
    advanceRumourProgress(this.chronicleCommitments, context, playerRegionId)
    const settlement = settleDueRumours(
      this.chronicleCommitments,
      context,
      this.generatedRngStreams.rumour,
    )
    for (const verdict of settlement.verdicts) {
      this.announceRumourVerdict(verdict, verdict.outcome === 'kept' ? this.payKeptRumour() : null)
    }
    // W2-3 — only what the player can meet from where they stand, timed along the itinerary
    // the compass would chart, on the legs they have now. Exact rather than the cards' memo,
    // so the offer depends on the player's position and nothing else.
    const from = { x: this.player.position.x, z: this.player.position.z }
    const speed = PLAYER_WALK_SPEED * playerLegMobility(this.body)
    offerRumours(
      this.chronicleCommitments,
      context,
      this.generatedRngStreams.rumour,
      (point) => estimateWalkSeconds(this.generatedBlueprint, from, point, speed),
    )
    return settlement.events
  }

  /**
   * W2-3 — a kept rumour's pay: the guard's commander and the villain's own purse pay gold,
   * the elves' wooden houses a ration. Paid here and nowhere else, in the step that settles
   * the rumour and takes it off the board, so no save and continue can see it twice.
   */
  private payKeptRumour(): ChoicePayoutView {
    const reward = rumourKeptReward(this.faction)
    if (reward.gold > 0) {
      this.gold += reward.gold
      this.achievements.recordGoldEarned(reward.gold)
    }
    this.generatedSupplyCount += reward.supplies
    return reward
  }

  private rumourCopyContext(source: {
    regionId: string
    targetRegionId: string
    siteId: string | null
    faction: Faction | null
  }): RumourCopyContext {
    const site = source.siteId
      ? this.generatedBlueprint.sites.find(
          (candidate) => candidate.id === source.siteId,
        )
      : undefined
    return {
      regionLabel: this.regionGridLabel(source.regionId),
      targetLabel: this.regionGridLabel(source.targetRegionId),
      siteLabel: site ? generatedSiteLabel(site.kind) : null,
      faction: source.faction,
    }
  }

  /**
   * The line the chronicle feed has never said: *this happened because of what you did*.
   *
   * It goes through `onNotice` rather than into the log, because the log is the world's
   * record of events and this is a sentence about a decision. The HUD holds the verdict on
   * the rumour card for a couple of ticks alongside it.
   */
  private announceRumourVerdict(verdict: RumourVerdict, paid: ChoicePayoutView | null): void {
    const line = describeRumourVerdict(
      verdict.kind,
      verdict.outcome,
      verdict.committed,
      this.rumourCopyContext(verdict),
    )
    this.callbacks.onNotice(
      paid ? describeRumourVerdictPaid(line, this.faction, paid) : line,
      verdict.outcome === 'kept' ? 'success' : verdict.committed ? 'danger' : 'warning',
    )
    this.playSound(verdict.outcome === 'kept' ? 'objective' : 'event')
  }

  /**
   * Pins a rumour, or drops the pin. The HUD's only write into the simulation.
   *
   * Consumes nothing from any stream and reads no clock — a button that moved a seeded
   * draw would make the run's history depend on how often the player clicked.
   */
  pinRumour(rumourId: string | null): void {
    if (this.ended) return
    const previous = getPinnedRumour(this.chronicleCommitments)
    if (!pinRumour(this.chronicleCommitments, rumourId)) return
    const pinned = getPinnedRumour(this.chronicleCommitments)
    if (pinned) this.callbacks.onNotice(describeRumourPinned(pinned.kind), 'info')
    else if (previous) {
      this.callbacks.onNotice(describeRumourDropped(previous.kind), 'warning')
    }
    this.playSound('command')
    this.emitView(true)
  }

  /** The pinned sabotage the player is currently standing at, if any. */
  private pendingSabotageAt(siteId: string): ChronicleRumour | null {
    const pinned = getPinnedRumour(this.chronicleCommitments)
    if (!pinned || pinned.kind !== 'sabotage' || pinned.actioned) return null
    return pinned.siteId === siteId ? pinned : null
  }

  private buildRumourViews(
    knowledge: Pick<ExpeditionInput, 'faction' | 'discoveredRegionIds' | 'chronicleRegions' | 'contestedRegionIds'>,
    player: { x: number; z: number },
    walkSpeed: number,
  ): ChronicleRumourView[] {
    // W2-3 — the cards quote the compass's walk and whether it still fits the clock.
    return buildChronicleRumourViews(this.generatedBlueprint, this.chronicleCommitments, this.chronicleState.tick, {
      faction: this.faction,
      travel: (point) => this.expeditionPlanner.measureTravel(knowledge, player, point, walkSpeed),
      chronicle: this.chronicleState,
      sinceTick: this.chronicleAccumulator,
      meeting: (rumour) => this.takenEscortMeeting(rumour, player, walkSpeed),
    })
  }

  /**
   * W2-3 — the square the taken escort's cart is met in, timed like an offer: the exact walk
   * from where the player stands, on the legs they have. Reads no stream and writes nothing
   * but its own memo, which lasts until the next chronicle tick.
   */
  private takenEscortMeeting(
    rumour: ChronicleRumour,
    player: { x: number; z: number },
    walkSpeed: number,
  ): string | null {
    const tick = this.chronicleState.tick
    const remembered = this.escortMeeting
    if (remembered && remembered.rumourId === rumour.id && remembered.tick === tick) {
      return remembered.regionId
    }
    const regionId = findEscortMeeting(
      rumour,
      { blueprint: this.generatedBlueprint, state: this.chronicleState },
      (point) => estimateWalkSeconds(this.generatedBlueprint, player, point, walkSpeed),
      tick,
      this.chronicleAccumulator,
    )
    this.escortMeeting = { rumourId: rumour.id, tick, regionId }
    return regionId
  }

  private handleChronicleEvents(events: readonly ChronicleEvent[]): void {
    const discovered = new Set(
      this.generatedWorld.discoveredRegionIds.map(String),
    )
    // The world's own bookkeeping runs for every event, discovered or not: fog of war
    // hides what happened, it does not stop it happening.
    for (const event of events) {
      if (event.kind === 'regionCaptured') {
        this.refreshChronicleEncounterPlans(String(event.regionId))
      }
      if (event.kind === 'settlementBurned') {
        this.refreshChronicleRazedSites()
      }
    }
    for (const event of selectChronicleAnnouncements(events, discovered)) {
      this.callbacks.onNotice(
        this.describeChronicleEntry(event),
        chronicleEventTone(event.kind),
      )
    }
    this.emitView(true)
  }

  private describeChronicleEntry(event: ChronicleEvent): string {
    const region = this.generatedBlueprint.regions.find(
      (candidate) => String(candidate.id) === String(event.regionId),
    )
    const site = event.siteId
      ? this.generatedBlueprint.sites.find(
          (candidate) => candidate.id === event.siteId,
        )
      : undefined
    return describeChronicleEvent(
      {
        kind: event.kind,
        regionLabel: region
          ? formatRegionGridLabel(region.coordinate.x, region.coordinate.y)
          : '??',
        faction: event.faction,
        siteLabel: site ? generatedSiteLabel(site.kind) : null,
      },
      event.id,
    )
  }

  private buildChronicleFeed(): ChronicleEntryView[] {
    const discovered = new Set(
      this.generatedWorld.discoveredRegionIds.map(String),
    )
    const log = this.chronicleState.log
    const signature = buildChronicleFeedSignature(
      this.chronicleState.tick,
      discovered.size,
      log,
    )
    if (signature === this.chronicleFeedSignature) return this.chronicleFeed
    this.chronicleFeedSignature = signature
    this.chronicleFeed = selectChronicleFeedEvents(log, discovered).map((event) => {
      const region = this.generatedBlueprint.regions.find(
        (candidate) => String(candidate.id) === String(event.regionId),
      )
      return {
        id: event.id,
        tick: event.tick,
        regionLabel: region
          ? formatRegionGridLabel(region.coordinate.x, region.coordinate.y)
          : '??',
        text: this.describeChronicleEntry(event),
        tone: chronicleEventTone(event.kind),
      }
    })
    return this.chronicleFeed
  }

  private refreshChronicleEncounterPlans(regionId: string): void {
    const control = this.chronicleRegions.get(regionId)?.control ?? 'neutral'
    if (this.chronicleEncounterPlanControl.get(regionId) === control) return
    this.chronicleEncounterPlanControl.set(regionId, control)
    const slots = this.generatedBlueprint.encounters.filter(
      (slot) => String(slot.regionId) === regionId,
    )
    if (slots.length === 0) return
    const overlay = this.createChronicleBlueprintOverlay(regionId, control)
    const plans = slots.map((slot) =>
      createGeneratedEncounterPlan(overlay, slot, this.faction),
    )
    this.generatedEncounterPlans.set(regionId, plans)
    this.encounterCompositions ??= createEncounterCompositions()
    this.stagedEncounterPlans ??= new Map()
    for (const plan of plans) {
      this.stagedEncounterPlans.delete(plan.encounterId)
      const restored = applyStoredEncounterComposition(
        this.encounterCompositions,
        plan,
        this.generatedBlueprint.seed,
        this.faction,
      )
      if (restored) {
        this.stagedEncounterPlans.set(plan.encounterId, restored)
      }
    }
  }

  private createChronicleBlueprintOverlay(
    regionId: string,
    control: Territory,
  ): WorldBlueprint {
    return {
      ...this.generatedBlueprint,
      regions: this.generatedBlueprint.regions.map((region) =>
        String(region.id) === regionId ? { ...region, territory: control } : region,
      ),
      sites: this.generatedBlueprint.sites.map((site) =>
        String(site.regionId) === regionId && !isProtectedSite(site)
          ? { ...site, owner: control }
          : site,
      ),
    }
  }

  private refreshChronicleRazedSites(): void {
    this.chronicleRazedSiteIds.clear()
    for (const site of this.generatedBlueprint.sites) {
      if (!isSettlementSite(site)) continue
      if (isRegionRazed(this.chronicleRegions.get(String(site.regionId)))) {
        this.chronicleRazedSiteIds.add(site.id)
      }
    }
    this.applyChronicleRazedVisuals()
  }

  private isChronicleSiteRazed(siteId: string): boolean {
    return this.chronicleRazedSiteIds.has(siteId)
  }

  private applyChronicleRazedVisuals(): void {
    if (!this.scorchedMaterialAdopted) {
      // Lazily adopted: the field initialiser runs before `artLibrary` exists, and a
      // razed site that still shades like plain PBR reads as a different game.
      this.artLibrary.adoptMaterial(this.scorchedMaterial, { surface: 'dark' })
      this.scorchedMaterialAdopted = true
    }
    for (const siteId of this.chronicleRazedSiteIds) {
      this.generatedWorld.setLegacySightRazedSite(siteId, this.scorchedMaterial.side)
      const group = this.scene.getObjectByName(`site:${siteId}`)
      if (!group || group.userData.chronicleRazed === true) continue
      group.userData.chronicleRazed = true
      group.scale.set(1, 0.68, 1)
      group.traverse((child) => {
        // A shell shares its source's geometry and transform, so overwriting its
        // outline material leaves an invisible duplicate draw and the site loses the
        // silhouette that makes a razed village read through fog. Nothing ever
        // reassigns a shell's material, so that loss would survive every ink toggle.
        if (!(child instanceof THREE.Mesh) || StylizedArtLibrary.isOutlineShell(child)) return
        child.material = this.scorchedMaterial
      })
    }
  }

  private syncChronicleToRegionDeltas(): void {
    for (const [regionId, chronicle] of this.chronicleRegions) {
      this.generatedWorld.regions.setRegionChronicle(regionId, chronicle)
    }
  }

  private eventCooldownRange(): { min: number; max: number } {
    return eventCooldownRange(this.threatTier)
  }

  // W2-1 — enemy stats follow the clock's tier only; `this.threatTier` is pacing.
  private enemyHealthMultiplier(allegiance: Allegiance): number {
    return enemyHealthMultiplier(this.enemyScalingTier(), hostile(this.faction, allegiance))
  }

  private enemyDamageMultiplier(actor: Actor): number {
    return enemyDamageMultiplier(this.enemyScalingTier(), actor.hostileToPlayer)
  }

  private spawnThreatWave(scheduledAt: number): number {
    const requested = Math.min(4, this.threatTier)
    const count = this.reserveActorSlotsUpTo('campaign', requested)
    if (count === 0) return 0

    const enemyFaction: Faction = this.faction === 'guard' ? 'villain' : 'guard'
    let spawned = 0
    const baseAngle = this.generatedWorld
      ? this.directorRng() * TWO_PI
      : scheduledAt * 0.037 + this.threatTier * 1.7
    const generatedRegionId = this.generatedRegionIdAt(
      this.player.position.x,
      this.player.position.z,
    )
    for (let index = 0; index < count; index += 1) {
      const role: ActorRole =
        this.threatTier >= 4 && index === count - 1
          ? 'brute'
          : index % 3 === 2
            ? 'archer'
            : enemyFaction === 'villain'
              ? 'minion'
              : 'soldier'
      const radius = 13 + index * 1.2
      let spawnPosition: THREE.Vector3 | null = null
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const angle = baseAngle + index * 1.8 + attempt * 0.73
        const candidate = new THREE.Vector3(
          this.player.position.x + Math.sin(angle) * radius,
          0,
          this.player.position.z + Math.cos(angle) * radius,
        )
        this.clampWorldPosition(
          candidate,
          this.actorColliderRadiusForRole(role) + 1,
        )
        const { x, z } = candidate
        if (!this.isWalkablePosition(x, z, this.actorColliderRadiusForRole(role))) continue
        spawnPosition = new THREE.Vector3(x, 0, z)
        break
      }
      if (!spawnPosition) continue

      const actor = this.spawnActor(
        enemyFaction,
        role,
        spawnPosition.x,
        spawnPosition.z,
        this.actors.length + index,
        {
          budget: 'campaign',
          objectiveEligible: false,
          squadEligible: false,
          generatedRegionId,
        },
      )
      actor.playerAggro = true
      actor.aggroMemory = AGGRO_MEMORY_DURATION
      actor.lastKnownTargetPos = this.player.position.clone()
      spawned += 1
    }
    return spawned
  }

  private actorUsageByCategory(): ActorBudgetUsage {
    const usage = createActorBudgetUsage()
    for (const actor of this.actors) usage[actor.budgetCategory] += 1
    return usage
  }

  /**
   * §5.1 — the one reservation seam. The ledger is re-derived from the live actors on
   * every call, so it can never drift away from the scene the way the old scattered
   * `actors.length + n <= MAX_ACTORS` checks did.
   */
  private reserveActorSlots(category: ActorBudgetCategory, count: number): boolean {
    this.actorBudget.sync(this.actorUsageByCategory())
    return this.actorBudget.reserve(category, count)
  }

  private reserveActorSlotsUpTo(
    category: ActorBudgetCategory,
    count: number,
  ): number {
    this.actorBudget.sync(this.actorUsageByCategory())
    return this.actorBudget.reserveUpTo(category, count)
  }

  /**
   * W1-6 — a reservation out of the category's own share alone: nothing borrowed from the
   * categories below it, and nobody made to yield. For a summons that can wait.
   */
  private reserveOwnActorSlots(category: ActorBudgetCategory, count: number): boolean {
    this.actorBudget.sync(this.actorUsageByCategory())
    return this.actorBudget.reserveOwn(category, count)
  }

  /** Frees room for a higher-priority category. Ambient is asked first, by design. */
  private yieldActorSlots(category: ActorBudgetCategory, count: number): number {
    let freed = 0
    if (category === 'chronicle') {
      // Half a raid is worse than no raid: hand whole located events back to the
      // chronicle before plucking individual fighters out of one.
      for (const event of this.locatedEventsByDistance()) {
        if (freed >= count) break
        // W1-1 — the player's contract is never the slot another spawn is paid for with.
        // Whoever asked — the bridge ambush, an encounter, a wave — retries instead.
        if (event.contractNodeId) continue
        const owned = event.ownedActorIds.filter((actorId) =>
          this.actors.some((actor) => actor.id === actorId),
        ).length
        if (owned === 0) continue
        this.dematerializeEvent(event)
        freed += owned
      }
    }
    for (const actor of this.yieldOrderedActors(category)) {
      if (freed >= count) break
      if (this.isContractOwnedActor(actor.id)) continue
      this.removeActorById(actor.id)
      freed += 1
    }
    return freed
  }

  /** W1-1 — alive or dead, since a contract may count its own corpses. */
  private isContractOwnedActor(actorId: string): boolean {
    return this.activeEvents.some(
      (event) => Boolean(event.contractNodeId) && event.ownedActorIds.includes(actorId),
    )
  }

  private yieldOrderedActors(category: ActorBudgetCategory): Actor[] {
    return this.actors
      .filter((actor) => actor.budgetCategory === category)
      .sort((left, right) => this.actorYieldRank(left) - this.actorYieldRank(right))
  }

  /** Lower ranks are given up first: corpses, then bystanders, then the far away. */
  private actorYieldRank(actor: Actor): number {
    if (!actor.alive) return -1_000_000
    return (
      (actor.objectiveEligible ? 400 : 0) +
      (actor.generatedUnique ? 400 : 0) +
      (actor.generatedObjectiveId ? 800 : 0) -
      actor.mesh.position.distanceTo(this.player.position)
    )
  }

  /**
   * Charges one slot to `category`. Callers reserve up front, but this is the hard
   * gate: nothing reaches the scene without a slot, so `this.actors.length` can never
   * pass `MAX_ACTORS` no matter which spawn path is taken.
   */
  private claimActorSlot(category: ActorBudgetCategory): void {
    if (this.reserveActorSlots(category, 1)) return
    while (this.actors.length >= MAX_ACTORS) {
      const victim = this.pickEvictableActor(category)
      if (!victim) break
      this.removeActorById(victim.id)
    }
  }

  private pickEvictableActor(category: ActorBudgetCategory): Actor | null {
    const claimant = ACTOR_BUDGET_PRIORITY.indexOf(category)
    let victim: Actor | null = null
    let bestScore = Number.POSITIVE_INFINITY
    for (const actor of this.actors) {
      const priority = ACTOR_BUDGET_PRIORITY.indexOf(actor.budgetCategory)
      if (priority < claimant) continue
      const score = -priority * 10_000_000 + this.actorYieldRank(actor)
      if (score >= bestScore) continue
      bestScore = score
      victim = actor
    }
    return victim
  }

  private cleanupDeadActors(): void {
    for (let index = this.actors.length - 1; index >= 0; index -= 1) {
      const actor = this.actors[index]
      if (this.isEventOwnedActor(actor.id)) continue
      if (actor.deathAt !== null && this.elapsed - actor.deathAt >= CORPSE_LIFETIME) {
        this.removeActorById(actor.id)
      }
    }
  }

  private isEventOwnedActor(actorId: string): boolean {
    return this.activeEvents.some((event) => event.ownedActorIds.includes(actorId))
  }

  /** The event the HUD banner shows: the player's own, else the nearest located one. */
  private get primaryEvent(): WorldEvent | null {
    const anchored = this.playerAnchoredEvent
    if (anchored) return anchored
    let best: WorldEvent | null = null
    let bestDistance = Number.POSITIVE_INFINITY
    for (const event of this.activeEvents) {
      const distance = event.markerPos.distanceToSquared(this.player.position)
      if (distance >= bestDistance) continue
      bestDistance = distance
      best = event
    }
    return best
  }

  private get playerAnchoredEvent(): WorldEvent | null {
    return this.activeEvents.find((event) => event.anchor === 'player') ?? null
  }

  private get locatedEvents(): WorldEvent[] {
    return this.activeEvents.filter((event) => event.anchor === 'located')
  }

  /** Farthest first: the event the player cares least about gives up its slots first. */
  private locatedEventsByDistance(): WorldEvent[] {
    return this.locatedEvents.sort(
      (left, right) =>
        right.markerPos.distanceToSquared(this.player.position) -
        left.markerPos.distanceToSquared(this.player.position),
    )
  }

  /**
   * W1-1 — true while the event director must not roll a new player-anchored event: a
   * contract is on the ground, or the objective the player is heading for is a contract
   * that has not started and its site is within `CONTRACT_QUIET_RADIUS` of them.
   */
  private contractHoldsRandomEvents(): boolean {
    if (this.activeContractNodeId !== null) return true
    if (this.activeEvents.some((event) => event.contractNodeId)) return true
    const node = this.getActiveGeneratedObjective()
    if (!node || getContractStatus(this.campaignContracts, node) !== 'offered') return false
    const site = this.generatedWorld.getSitePosition(node.siteId)
    return (
      site !== undefined &&
      Math.hypot(site.x - this.player.position.x, site.z - this.player.position.z) <=
        CONTRACT_QUIET_RADIUS
    )
  }

  private isRegionSimulated(regionId: string | null): boolean {
    return regionId !== null && this.simulatedGeneratedRegions.has(regionId)
  }

  /**
   * W2-2 — W1-1's quiet rule for caravans: no random event is rolled while a beat is being
   * fought, secured or walked, or while one that has not started is within
   * `CONTRACT_QUIET_RADIUS`, because an event rolled there would still be running when the
   * player reached the cart.
   */
  private caravanBeatHoldsRandomEvents(): boolean {
    const plans = this.caravanBeatPlans ?? []
    // PR B — the run's first decision is between two caravans, not between a caravan and
    // whatever the director rolled at the camp.
    if (caravanSpineHoldsCamp(plans, this.caravanBeats ?? null)) return true
    for (const { plan, state, runtime } of this.caravanBeatEntries()) {
      if (isCaravanBeatEngaged(state)) return true
      if (state.phase !== 'approach' || !runtime) continue
      if (isCaravanBeatDormant(plan, plans, this.caravanBeats ?? null)) continue
      if (this.player.position.distanceTo(runtime.cart.position) <= CONTRACT_QUIET_RADIUS) return true
    }
    return false
  }

  /** W2-2 — the square of a caravan being fought takes no chronicle fight on top of it. */
  private caravanBeatOccupiesRegion(regionId: string): boolean {
    return this.caravanBeatEntries().some(({ plan, state }) =>
      plan.regionId === regionId && isCaravanBeatEngaged(state))
  }

  private updateEvents(delta: number): void {
    if (this.ended) {
      this.cancelActiveEvents()
      return
    }

    for (const event of [...this.activeEvents]) {
      if (event.state === 'active') {
        // Layer 2: a located event whose region streamed out is not cancelled — it is
        // handed back to the chronicle, which resolves it and records who won.
        if (
          shouldHandBackForStreaming(event, (regionId) =>
            this.isRegionSimulated(regionId),
          )
        ) {
          this.dematerializeEvent(event)
          continue
        }
        event.update?.(delta)
        if (event.state === 'active') {
          const direction = advanceEventTimer(event, delta)
          if (direction) {
            event.timer = direction.timer
            if (direction.kind === 'handBack') {
              this.dematerializeEvent(event)
              continue
            }
            if (direction.kind === 'expired') event.state = 'failed'
          }
        }
      }
      if (event.state !== 'active') this.finishEvent(event, event.state === 'succeeded')
    }

    this.updateMaterialization(delta)

    if (this.playerAnchoredEvent) return
    this.eventCooldown = Math.max(0, this.eventCooldown - delta)
    if (this.eventCooldown > 0) return
    // W1-1 — the director keeps out of the player's contract. It waits the way it waits
    // when it can afford nothing, and draws nothing from the event stream while it does.
    // W2-2 — and out of the player's caravans, by the same rule.
    if (this.contractHoldsRandomEvents() || this.caravanBeatHoldsRandomEvents()) {
      this.eventCooldown = EVENT_RETRY
      return
    }
    if (!this.startRandomEvent()) this.eventCooldown = EVENT_RETRY
  }

  /**
   * §5.2 — turns what the chronicle is holding back in simulated regions into a real
   * fight. One per interval, so the world stays legible instead of erupting at once.
   */
  private updateMaterialization(delta: number): void {
    this.materializeCooldown -= delta
    if (this.materializeCooldown > 0) return
    this.materializeCooldown = MATERIALIZE_INTERVAL
    if (this.locatedEvents.length >= MAX_LOCATED_EVENTS) return

    const pending = findPendingMaterializations({
      blueprint: this.generatedBlueprint,
      regions: this.chronicleRegions,
      chronicle: this.chronicleState,
      simulatedRegionIds: this.simulatedGeneratedRegions,
      protectedRegionIds: this.chronicleProtectedRegionIds,
      playerFaction: this.faction,
      seenAftermathRegionIds: this.seenAftermathRegionIds,
    })
    for (const situation of pending) {
      if (this.materializedSituationIds.has(situation.id)) continue
      if (this.activeEvents.some((event) => event.regionId === situation.regionId)) {
        continue
      }
      if (this.caravanBeatOccupiesRegion(situation.regionId)) continue
      const event = this.materializeSituation(situation)
      if (!event) continue
      this.activeEvents.push(event)
      this.materializedSituationIds.add(situation.id)
      if (situation.kind === 'aftermath') {
        this.seenAftermathRegionIds.add(situation.regionId)
      }
      const copyContext = this.locatedCopyContext(situation)
      this.callbacks.onNotice(
        event.lootSite?.defend === true
          ? describeCaravanAmbushDefenceStart(copyContext)
          : describeLocatedEventStart(situation.kind, copyContext),
        'warning',
      )
      this.playSound('event')
      this.emitView(true)
      return
    }
  }

  private materializeSituation(
    situation: PendingMaterialization,
  ): WorldEvent | null {
    switch (situation.kind) {
      case 'factionRaid':
        return this.startFactionRaidEvent(situation)
      case 'caravanAmbush':
        return this.startCaravanAmbushEvent(situation)
      case 'warband':
        return this.startWarbandEvent(situation)
      case 'aftermath':
        return this.startAftermathEvent(situation)
      case 'beastRaid':
        return this.startBeastRaidEvent(situation)
    }
  }

  private locatedCopyContext(
    situation: PendingMaterialization,
  ): LocatedEventCopyContext {
    const region = this.generatedBlueprint.regions.find(
      (candidate) => String(candidate.id) === situation.regionId,
    )
    const site = situation.siteId
      ? this.generatedBlueprint.sites.find(
          (candidate) => candidate.id === situation.siteId,
        )
      : undefined
    return {
      regionLabel: region
        ? formatRegionGridLabel(region.coordinate.x, region.coordinate.y)
        : '??',
      siteLabel: site ? generatedSiteLabel(site.kind) : null,
      faction: situation.faction,
      defender:
        situation.defender === null || situation.defender === 'neutral'
          ? null
          : situation.defender,
    }
  }

  private regionGridLabel(regionId: string | null): string {
    const region = this.generatedBlueprint.regions.find(
      (candidate) => String(candidate.id) === regionId,
    )
    return region
      ? formatRegionGridLabel(region.coordinate.x, region.coordinate.y)
      : '??'
  }

  /**
   * Hands a live fight back to the chronicle rather than deleting it. `notice` replaces
   * the walked-away line when the player did not walk away (W1-1: a contract needed room).
   */
  private dematerializeEvent(event: WorldEvent, notice?: string): void {
    if (!this.activeEvents.includes(event)) return
    const chronicleEvents = event.handBack?.() ?? []
    this.releaseEvent(event)
    this.callbacks.onNotice(
      notice ?? describeEventHandback(this.regionGridLabel(event.regionId)),
      'info',
    )
    if (chronicleEvents.length > 0) this.handleChronicleEvents(chronicleEvents)
    else this.emitView(true)
  }

  private releaseEvent(event: WorldEvent): void {
    event.cleanup()
    const index = this.activeEvents.indexOf(event)
    if (index >= 0) this.activeEvents.splice(index, 1)
    if (event.situationId) this.materializedSituationIds.delete(event.situationId)
    this.locatedEventCopy.delete(event.id)
  }

  /** True while a fight the player can actually see is running. */
  private hasNearbyEvent(radius: number): boolean {
    return this.activeEvents.some(
      (event) =>
        event.anchor === 'player' ||
        event.markerPos.distanceTo(this.player.position) <= radius,
    )
  }

  private countAliveActors(actorIds: readonly string[]): number {
    return actorIds.reduce((count, actorId) => {
      const actor = this.actors.find((candidate) => candidate.id === actorId)
      return count + (actor && actor.alive ? 1 : 0)
    }, 0)
  }


  private startRandomEvent(): boolean {
    const eligibleKinds = this.getEligibleEventKinds()
    const selected = selectWeightedEventKind(
      eligibleKinds,
      (kind) => EVENT_WEIGHTS[this.faction][kind],
      // Drawn only when there is something to pick, matching the engine's early return.
      eligibleKinds.length === 0 ? 0 : this.eventRng(),
    )
    if (!selected) return false

    const event =
      selected === 'richCaravan'
        ? this.startRichCaravanEvent()
        : selected === 'defendHome'
          ? this.startDefendHomeEvent()
          : selected === 'champion'
            ? this.startChampionEvent()
            : selected === 'rescue'
              ? this.startRescueEvent()
              : this.startBountyEvent()
    if (!event) return false

    this.activeEvents.push(event)
    this.callbacks.onNotice(describeEventStarted(event.title, event.description), event.tone)
    this.playSound('event')
    this.emitView(true)
    return true
  }

  private getEligibleEventKinds(): RandomWorldEventKind[] {
    return RANDOM_WORLD_EVENT_KINDS.filter((kind) => {
      if (!this.canAffordEvent(kind)) return false
      if (kind === 'defendHome') return this.pickDefendHomePosition() !== null
      return true
    })
  }

  private canAffordEvent(kind: WorldEventKind): boolean {
    this.actorBudget.sync(this.actorUsageByCategory())
    return this.actorBudget.availableFor('chronicle') >= EVENT_REQUIRED_SLOTS[kind]
  }

  private finishEvent(event: WorldEvent, succeeded: boolean): void {
    if (!this.activeEvents.includes(event)) return
    const elfDefenseReinforcement = succeeded &&
      this.faction === 'elf' &&
      event.kind === 'defendHome'
      ? {
          id: `${event.id}:partisan`,
          position: { x: event.markerPos.x, z: event.markerPos.z },
        }
      : null
    this.achievements.recordWorldEvent(event.kind, succeeded)
    const contributed = this.eventHasPlayerContribution(event)
    const message = isRandomWorldEventKind(event.kind)
      ? this.resolveRandomEventOutcome(event, succeeded, contributed)
      : this.resolveLocatedEventOutcome(event, succeeded, contributed)
    if (succeeded) {
      this.spawnEventLoot(event)
      this.callbacks.onNotice(
        message,
        !contributed && WORLD_EVENT_REWARDS[event.kind].gold > 0 ? 'warning' : 'success',
        WORLD_EVENT_REWARDS[event.kind].gold > 0 ||
          (event.kind === 'rescue' && event.companionJoined === true)
          ? 'outcome'
          : undefined,
      )
      this.playSound('eventWin')
    } else {
      this.callbacks.onNotice(message, 'danger')
      this.playSound('eventFail')
    }

    // Roadmap 1.4 — the campaign half of the same ending. A contract that was won closes
    // its node and pays; one that was lost fails forward, so the node stops asking for the
    // contract and starts asking only that the player be there.
    if (event.contractNodeId) this.resolveContractEvent(event, succeeded, contributed)

    clearFightContribution(this.getSquadResourceState(), this.eventContributionKey(event))
    this.releaseEvent(event)
    if (elfDefenseReinforcement) {
      this.earnSquadReinforcement({
        id: elfDefenseReinforcement.id,
        source: 'elfDefense',
        role: 'scout',
        position: elfDefenseReinforcement.position,
      })
    }
    if (event.anchor === 'player') {
      this.eventCooldown = rollEventCooldown(this.threatTier, this.eventRng())
    }
    this.emitView(true)
  }

  private resolveContractEvent(
    event: WorldEvent,
    succeeded: boolean,
    contributed: boolean,
  ): void {
    const nodeId = event.contractNodeId
    if (!nodeId) return
    if (this.activeContractNodeId === nodeId) this.activeContractNodeId = null
    const node = this.generatedBlueprint.objectives[this.faction].nodes.find(
      (candidate) => candidate.id === nodeId,
    )
    if (!node) return
    const template = findContractTemplate(node.contract)
    if (!template) return
    if (!succeeded) {
      this.failContractForward(
        node,
        template,
        describeContractFailed(template.id, this.contractCopyContext(node)),
      )
      return
    }
    if (!resolveContract(this.campaignContracts, nodeId, 'kept')) return
    const credit = this.awardFightGold(template.reward, contributed)
    this.callbacks.onNotice(
      this.describeFightReward(describeContractKept(template.id, credit.gold), credit),
      credit.reduced ? 'warning' : 'success',
      'outcome',
    )
    this.completeGeneratedObjective(node)
  }

  private resolveRandomEventOutcome(
    event: WorldEvent,
    succeeded: boolean,
    contributed: boolean,
  ): string {
    const kind = event.kind as RandomWorldEventKind
    if (!succeeded) return WORLD_EVENT_FAILURE_MESSAGES[kind]
    // W2-3 — every amount comes from the table the contract cards price from.
    const reward = WORLD_EVENT_REWARDS[kind]
    const credit = this.awardFightGold(reward.gold, contributed)
    if (kind === 'richCaravan') this.achievements.recordCaravanRobbed(true)
    if (reward.heal > 0) this.health = Math.min(this.maxHealth, this.health + reward.heal)
    if (kind === 'champion') {
      const damageBonus = eventDamageGain(reward, this.championDamageBonus)
      this.championDamageBonus += damageBonus
      this.damage += damageBonus
      return this.describeFightReward(
        describeChampionDefeated(credit.gold, damageBonus),
        credit,
      )
    }
    // W2-2 — the guard never robs a cart; it confiscates one for the palace, for the same pay.
    if (kind === 'richCaravan' && this.faction === 'guard') {
      return this.describeFightReward(
        describeRichCaravanConfiscated(credit.gold),
        credit,
      )
    }
    return this.describeFightReward(
      describeRandomEventSuccess(
        kind,
        { ...reward, gold: credit.gold },
        kind !== 'rescue' || event.companionJoined === true,
      ),
      credit,
    )
  }

  /**
   * A materialized event that ends with the player present still folds its result into
   * the chronicle — the difference is only that they were there to see it.
   */
  private resolveLocatedEventOutcome(
    event: WorldEvent,
    succeeded: boolean,
    contributed: boolean,
  ): string {
    const chronicleEvents = event.handBack?.() ?? []
    // W1-2 backlog — a defended cart of one's own side pays the owners' thanks, not loot.
    const defended = event.kind === 'caravanAmbush' && event.lootSite?.defend === true
    if (succeeded) {
      const fullReward = defended
        ? CARAVAN_AMBUSH_DEFENDED_REWARD
        : WORLD_EVENT_REWARDS[event.kind].gold
      this.awardFightGold(fullReward, contributed)
      // W1-2 — taking a chronicle cart's cargo is robbing a caravan. Counted here, where an
      // event settles exactly once, so «Грабить корованы» and the run's tally see it once.
      if (event.kind === 'caravanAmbush' && !defended) this.achievements.recordCaravanRobbed(false)
    }
    const context = this.locatedEventCopy.get(event.id) ?? {
      regionLabel: this.regionGridLabel(event.regionId),
      siteLabel: null,
      faction: null,
      defender: null,
    }
    if (chronicleEvents.length > 0) this.handleChronicleEvents(chronicleEvents)
    const fullReward = defended
      ? CARAVAN_AMBUSH_DEFENDED_REWARD
      : WORLD_EVENT_REWARDS[event.kind].gold
    const credit = squadRewardCredit(fullReward, contributed)
    if (defended && succeeded) {
      return this.describeFightReward(
        describeCaravanAmbushDefended(credit.gold),
        credit,
      )
    }
    // W2-2 — the guard raids an enemy's cart for the palace; it does not rob one.
    if (event.kind === 'caravanAmbush' && succeeded && this.faction === 'guard') {
      return this.describeFightReward(CARAVAN_AMBUSH_CONFISCATED_OUTCOME, credit)
    }
    return this.describeFightReward(
      describeLocatedEventOutcome(
        event.kind as ChronicleWorldEventKind,
        succeeded,
        context,
      ),
      succeeded ? credit : { ...credit, reduced: false },
    )
  }

  private awardFightGold(fullGold: number, contributed: boolean): SquadRewardCredit {
    const credit = squadRewardCredit(fullGold, contributed)
    if (credit.gold > 0) {
      this.gold += credit.gold
      this.achievements.recordGoldEarned(credit.gold)
    }
    return credit
  }

  private describeFightReward(message: string, credit: SquadRewardCredit): string {
    return credit.reduced && credit.fullGold > 0
      ? `${message} ${describeReducedPersonalGold(credit.fullGold, credit.gold)}`
      : message
  }

  private buildEventPayout(event: WorldEvent): ChoicePayoutView {
    const reward = WORLD_EVENT_REWARDS[event.kind]
    const defended = event.kind === 'caravanAmbush' && event.lootSite?.defend === true
    const gold = defended ? CARAVAN_AMBUSH_DEFENDED_REWARD : reward.gold
    return {
      gold,
      ...(gold > 0 ? { withoutPlayerGold: Math.floor(gold * 0.5) } : {}),
      supplies: 0,
      heal: reward.heal,
      damage: event.kind === 'champion'
        ? eventDamageGain(reward, this.championDamageBonus)
        : 0,
      companion: event.kind === 'rescue' &&
        this.faction === 'elf' &&
        availableSquadCapacity(this.getSquadResourceState(), this.livingSquadCount()) > 0,
      loot: reward.loot,
    }
  }


  private cancelActiveEvents(): void {
    for (const event of [...this.activeEvents]) {
      event.cleanup()
      if (event.situationId) this.materializedSituationIds.delete(event.situationId)
      this.locatedEventCopy.delete(event.id)
    }
    this.activeEvents.length = 0
  }

  private createWorldEvent(config: WorldEventConfig): WorldEvent {
    let cleaned = false
    const event: WorldEvent = {
      anchor: 'player',
      regionId: null,
      situationId: null,
      slots: EVENT_REQUIRED_SLOTS[config.kind],
      ...config,
      cleanup: () => {
        if (cleaned) return
        cleaned = true
        for (const [targetId, target] of this.eventPropTargets) {
          if (target.ownerId === event.id) this.eventPropTargets.delete(targetId)
        }
        this.removeEventParticles(event.id)
        for (const actorId of [...event.ownedActorIds]) this.removeActorById(actorId)
        event.ownedActorIds.length = 0
        for (const prop of event.ownedProps) this.removeAndDisposeObject(prop)
        event.ownedProps.length = 0
      },
    }
    if (hasFightContribution(this.getSquadResourceState(), this.eventContributionKey(event))) {
      event.playerContributed = true
    }
    return event
  }

  /**
   * Roadmap 1.4 — `origin` is the one change this builder needed to become a contract.
   *
   * Absent, it behaves exactly as it always has: a fat cart in a ring around the player,
   * position drawn from the event stream. Given, the cart is where the campaign says it is.
   * Nothing else about the event moved.
   */
  private startRichCaravanEvent(origin?: THREE.Vector3): WorldEvent | null {
    if (!this.reserveActorSlots('chronicle', EVENT_REQUIRED_SLOTS.richCaravan)) {
      return null
    }

    const id = this.nextEventId('richCaravan')
    const caravan = this.createCaravan(true)
    const position = origin ?? this.pickEventPosition()
    caravan.position.copy(position)
    caravan.position.y = this.groundHeightAt(caravan.position.x, caravan.position.z)
    this.scene.add(caravan)
    this.registerNamedInteractableOutline(caravan, 'cargo')

    const enemyFaction = this.pickEventEnemyFaction()
    const ownedActorIds: string[] = []
    const generatedRegionId = this.generatedRegionIdAt(
      caravan.position.x,
      caravan.position.z,
    )
    const escortOffsets: Array<[number, number]> = [
      [-4.5, -4],
      [0, 4.5],
      [4.5, -4],
    ]
    escortOffsets.forEach(([x, z], index) => {
      const escortPosition = new THREE.Vector3(
        caravan.position.x + x,
        0,
        caravan.position.z + z,
      )
      this.clampWorldPosition(escortPosition, 3)
      const escort = this.spawnActor(
        enemyFaction,
        index === 1 ? 'brute' : 'soldier',
        escortPosition.x,
        escortPosition.z,
        this.actors.length + index,
        {
          objectiveEligible: false,
          squadEligible: false,
          budget: 'chronicle',
          eventOwnerId: id,
          generatedRegionId,
        },
      )
      ownedActorIds.push(escort.id)
    })

    let robbed = false
    let robberyPoint: THREE.Vector3 | null = null
    let direction = caravan.position.x > 0 ? -1 : 1
    const travelDirection = this.generatedCaravanTravelDirection
    let event: WorldEvent
    event = this.createWorldEvent({
      id,
      kind: 'richCaravan',
      state: 'active',
      title: 'Богатый корован',
      description: this.faction === 'guard'
        ? RICH_CARAVAN_CONFISCATE_DESCRIPTION
        : 'Ограбь обоз и отойди от места налёта на 18 метров.',
      tone: 'warning',
      timer: 25,
      progress: 0,
      target: 18,
      markerId: `${id}-marker`,
      markerPos: caravan.position.clone(),
      ownedActorIds,
      ownedProps: [caravan],
      update: (delta) => {
        if (!robbed) {
          const previousX = caravan.position.x
          const previousZ = caravan.position.z
          caravan.position.x += travelDirection.x * direction * delta * 2.8
          caravan.position.z += travelDirection.y * direction * delta * 2.8
          this.clampWorldPosition(caravan.position, 3)
          if (
            Math.abs(caravan.position.x - previousX) < 0.0001 &&
            Math.abs(caravan.position.z - previousZ) < 0.0001
          ) {
            direction *= -1
          }
          caravan.position.y = this.groundHeightAt(
            caravan.position.x,
            caravan.position.z,
          )
          caravan.rotation.y = Math.atan2(
            -travelDirection.y * direction,
            travelDirection.x * direction,
          )
          const wagon = wagonPresenter(caravan)
          if (wagon) wagon.update(delta,
            Math.hypot(caravan.position.x - previousX, caravan.position.z - previousZ), this.characterHeightSample)
          else for (const wheel of caravan.getObjectsByProperty('name', 'wheel')) {
            wheel.rotation.z -= (delta * 2.8) / wheelRadiusOf(wheel)
          }
          event.markerPos.copy(caravan.position)
        }
        escortOffsets.forEach(([x, z], index) => {
          const escort = this.actors.find(
            (actor) => actor.id === ownedActorIds[index] && actor.alive,
          )
          if (!escort) return
          escort.home.set(
            caravan.position.x + x,
            this.groundHeightAt(caravan.position.x + x, caravan.position.z + z),
            caravan.position.z + z,
          )
          if (
            !escort.targetId &&
            escort.mesh.position.distanceTo(this.player.position) >= 15
          ) {
            escort.wanderTarget.copy(escort.home)
          }
        })
        if (robbed) wagonPresenter(caravan)?.update(delta, 0, this.characterHeightSample)
        if (!robbed) return
        if (!robberyPoint) return
        event.progress = Math.min(event.target, this.player.position.distanceTo(robberyPoint))
        event.markerPos.copy(robberyPoint)
        if (event.progress >= event.target) event.state = 'succeeded'
      },
      onInteract: () => {
        if (this.player.position.distanceTo(caravan.position) >= 7) return false
        if (!robbed) {
          robbed = true
          robberyPoint = this.player.position.clone()
          event.description = 'Отойди от места налёта на 18 метров, пока идёт отсчёт.'
          event.markerPos.copy(robberyPoint)
          const cargo = caravan.getObjectByName('cargo')
          if (cargo instanceof THREE.Mesh) cargo.scale.y = 0.38
          this.callbacks.onNotice(
            this.faction === 'guard' ? RICH_CARAVAN_CONFISCATED_NOTICE : RICH_CARAVAN_LOOT_TAKEN_NOTICE,
            'warning',
          )
          this.playSound('coin')
        }
        return true
      },
      getPrompt: () =>
        !robbed && this.player.position.distanceTo(caravan.position) < 7
          ? this.faction === 'guard' ? CARAVAN_CONFISCATE_PROMPT : '[E] Ограбить богатый корован'
          : null,
    })
    return event
  }

  private pickDefendHomePosition(): THREE.Vector3 | null {
    let best: THREE.Vector3 | null = null
    let bestDistance = Number.POSITIVE_INFINITY
    for (const site of this.generatedBlueprint.sites) {
      if (site.kind !== 'settlement') continue
      const position = this.generatedWorld.getSitePosition(site.id)
      if (!position) continue
      const distance = Math.hypot(
        position.x - this.player.position.x,
        position.z - this.player.position.z,
      )
      if (distance > DEFEND_HOME_MAX_DISTANCE || distance >= bestDistance) continue
      bestDistance = distance
      best = new THREE.Vector3(position.x, position.y, position.z)
    }
    return best
  }

  /** Roadmap 1.4 — `home` sites the fire at the contract's own place instead of the nearest
   * settlement to the player. Same four raiders, same 45 s of house. */
  private startDefendHomeEvent(home?: THREE.Vector3): WorldEvent | null {
    if (!this.reserveActorSlots('chronicle', EVENT_REQUIRED_SLOTS.defendHome)) {
      return null
    }
    const homePosition = home ?? this.pickDefendHomePosition()
    if (!homePosition) return null

    const id = this.nextEventId('defendHome')
    const fire = this.createHouseFireEffect(homePosition)
    this.scene.add(fire)
    const target: EventPropTarget = {
      id: `${id}-home`,
      ownerId: id,
      object: fire,
      hp: 100,
      maxHp: 100,
      position: homePosition.clone(),
      attackRange: 5.2,
    }
    this.eventPropTargets.set(target.id, target)
    this.spawnDecal(target.position, 'scorch', 4.8)

    const enemyFaction = this.pickEventEnemyFaction()
    const ownedActorIds: string[] = []
    for (let index = 0; index < 4; index += 1) {
      const angle = (index / 4) * Math.PI * 2 + this.eventRng() * 0.45
      const radius = 17 + this.eventRng() * 4
      const spawnPosition = new THREE.Vector3(
        target.position.x + Math.sin(angle) * radius,
        0,
        target.position.z + Math.cos(angle) * radius,
      )
      this.clampWorldPosition(spawnPosition, 3)
      const attacker = this.spawnActor(
        enemyFaction,
        index === 3 ? 'brute' : 'soldier',
        spawnPosition.x,
        spawnPosition.z,
        this.actors.length + index,
        {
          objectiveEligible: false,
          squadEligible: false,
          aiMode: 'attackEventProp',
          budget: 'chronicle',
          eventOwnerId: id,
          eventPropTargetId: target.id,
        },
      )
      ownedActorIds.push(attacker.id)
    }

    let smokeCooldown = 0
    let event: WorldEvent
    event = this.createWorldEvent({
      id,
      kind: 'defendHome',
      state: 'active',
      title: 'Дом в огне',
      description: 'Победи четверых налётчиков, пока дом не сгорел дотла.',
      tone: 'danger',
      timer: 45,
      progress: 0,
      target: 4,
      markerId: `${id}-marker`,
      markerPos: target.position.clone(),
      ownedActorIds,
      ownedProps: [fire],
      update: (delta) => {
        event.markerPos.copy(target.position)
        event.description = `Останови налётчиков. Прочность дома: ${Math.ceil(target.hp)}/${target.maxHp}.`
        smokeCooldown -= delta
        if (smokeCooldown <= 0) {
          smokeCooldown = 0.22 + this.eventRng() * 0.18
          this.spawnSmokeParticle(target.position, id)
        }
        fire.children.forEach((child, index) => {
          if (!(child instanceof THREE.Mesh)) return
          const pulse = 1 + Math.sin(this.elapsed * 9 + index * 1.8) * 0.18
          child.scale.setScalar(pulse)
        })
        if (target.hp <= 0) event.state = 'failed'
      },
      onKill: (actor) => {
        if (!ownedActorIds.includes(actor.id)) return
        event.progress = ownedActorIds.reduce((count, actorId) => {
          const ownedActor = this.actors.find((candidate) => candidate.id === actorId)
          return count + (ownedActor && !ownedActor.alive ? 1 : 0)
        }, 0)
        if (event.progress >= event.target && target.hp > 0) event.state = 'succeeded'
      },
    })
    return event
  }

  /** Roadmap 2.1 — `origin` puts the champion at the contract's site rather than in a ring
   * around the player. Same one champion, same one thing to do about him. */
  private startChampionEvent(origin?: THREE.Vector3): WorldEvent | null {
    if (!this.reserveActorSlots('chronicle', EVENT_REQUIRED_SLOTS.champion)) {
      return null
    }

    const id = this.nextEventId('champion')
    const position = origin ?? this.pickEventPosition()
    const champion = this.spawnActor(
      this.pickEventEnemyFaction(),
      'champion',
      position.x,
      position.z,
      this.actors.length,
      {
        objectiveEligible: false,
        squadEligible: false,
        budget: 'chronicle',
        eventOwnerId: id,
        generatedRegionId: this.generatedRegionIdAt(position.x, position.z),
      },
    )
    let event: WorldEvent
    event = this.createWorldEvent({
      id,
      kind: 'champion',
      state: 'active',
      title: 'Заезжий чемпион',
      description: 'Найди странствующего чемпиона и победи его.',
      tone: 'warning',
      timer: null,
      progress: 0,
      target: 1,
      markerId: `${id}-marker`,
      markerPos: champion.mesh.position.clone(),
      ownedActorIds: [champion.id],
      ownedProps: [],
      update: () => {
        event.markerPos.copy(champion.mesh.position)
        event.progress = champion.alive ? 0 : 1
      },
      onKill: (actor) => {
        if (actor.id !== champion.id) return
        event.progress = 1
        event.state = 'succeeded'
      },
    })
    return event
  }

  /** Roadmap 1.4 — `origin` puts the ropes at the contract's site. Same captive, same two. */
  private startRescueEvent(origin?: THREE.Vector3): WorldEvent | null {
    if (!this.reserveActorSlots('chronicle', EVENT_REQUIRED_SLOTS.rescue)) return null

    const id = this.nextEventId('rescue')
    const position = origin ?? this.pickEventPosition()
    const captive = this.spawnActor(
      this.faction,
      'captive',
      position.x,
      position.z,
      this.actors.length,
      {
        objectiveEligible: false,
        squadEligible: false,
        aiMode: 'captive',
        budget: 'chronicle',
        eventOwnerId: id,
        // The event id is deterministic, so the prisoner you walked away from is
        // the prisoner you come back to rather than a different person in the
        // same ropes.
        appearanceId: `${id}:captive`,
        generatedRegionId: this.generatedRegionIdAt(position.x, position.z),
      },
    )
    const enemyFaction = this.pickEventEnemyFaction()
    const guards = [
      this.spawnActor(
        enemyFaction,
        'soldier',
        position.x - 3.6,
        position.z - 2.5,
        this.actors.length,
        {
          objectiveEligible: false,
          squadEligible: false,
          budget: 'chronicle',
          eventOwnerId: id,
          ignoredTargetId: captive.id,
          appearanceId: `${id}:guard:0`,
          generatedRegionId: this.generatedRegionIdAt(position.x, position.z),
        },
      ),
      this.spawnActor(
        enemyFaction,
        'soldier',
        position.x + 3.6,
        position.z + 2.5,
        this.actors.length + 1,
        {
          objectiveEligible: false,
          squadEligible: false,
          budget: 'chronicle',
          eventOwnerId: id,
          ignoredTargetId: captive.id,
          appearanceId: `${id}:guard:1`,
          generatedRegionId: this.generatedRegionIdAt(position.x, position.z),
        },
      ),
    ]
    const guardIds = guards.map((guard) => guard.id)
    const ownedActorIds = [captive.id, ...guardIds]
    let event: WorldEvent
    const rescueCaptive = (): void => {
      if (!captive.alive || event.state !== 'active') return
      const joins = this.faction === 'elf' &&
        availableSquadCapacity(this.getSquadResourceState(), this.livingSquadCount()) > 0
      event.companionJoined = joins
      if (joins) {
        const ownedIndex = ownedActorIds.indexOf(captive.id)
        if (ownedIndex >= 0) ownedActorIds.splice(ownedIndex, 1)
        captive.eventOwnerId = null
        captive.generatedRegionId = null
        captive.aiMode = 'normal'
        captive.squadEligible = true
        // They belong to the player now, not to the event that produced them: without
        // this the freed captive would keep eating a chronicle slot for the whole run.
        captive.budgetCategory = 'squad'
        this.assignSquadSlot(captive)
        captive.home.copy(captive.mesh.position)
        captive.wanderTarget.copy(captive.mesh.position)
        const weapon = captive.mesh.getObjectByName('weapon')
        if (weapon) weapon.visible = true
        this.unbindActorArms(captive)
        recordImmediateSquadReinforcement(this.getSquadResourceState(), 'elfRescue')
      }
      event.state = 'succeeded'
    }
    event = this.createWorldEvent({
      id,
      kind: 'rescue',
      state: 'active',
      title: 'Пленник у дороги',
      description: 'Победи охрану или лично освободи пленника.',
      tone: 'warning',
      timer: null,
      progress: 0,
      target: 2,
      markerId: `${id}-marker`,
      markerPos: captive.mesh.position.clone(),
      ownedActorIds,
      ownedProps: [],
      update: () => {
        event.markerPos.copy(captive.mesh.position)
      },
      onKill: (actor) => {
        if (event.state !== 'active') return
        if (actor.id === captive.id) {
          event.state = 'failed'
          return
        }
        if (!guardIds.includes(actor.id)) return
        event.progress = guardIds.reduce((count, guardId) => {
          const guard = this.actors.find((candidate) => candidate.id === guardId)
          return count + (guard && !guard.alive ? 1 : 0)
        }, 0)
        if (event.progress >= event.target) rescueCaptive()
      },
      onInteract: () => {
        if (this.player.position.distanceTo(captive.mesh.position) >= 5.5) return false
        rescueCaptive()
        return true
      },
      getPrompt: () =>
        captive.alive && this.player.position.distanceTo(captive.mesh.position) < 5.5
          ? '[E] Освободить пленника'
          : null,
    })
    return event
  }

  /** Roadmap 2.1 — `origin` puts the marked head at the contract's site. Same 40 s clock. */
  private startBountyEvent(origin?: THREE.Vector3): WorldEvent | null {
    if (!this.reserveActorSlots('chronicle', EVENT_REQUIRED_SLOTS.bounty)) return null

    const id = this.nextEventId('bounty')
    const position = origin ?? this.pickEventPosition()
    const bountyTarget = this.spawnActor(
      this.pickEventEnemyFaction(),
      'soldier',
      position.x,
      position.z,
      this.actors.length,
      {
        objectiveEligible: false,
        squadEligible: false,
        budget: 'chronicle',
        eventOwnerId: id,
        generatedRegionId: this.generatedRegionIdAt(position.x, position.z),
      },
    )

    let event: WorldEvent
    event = this.createWorldEvent({
      id,
      kind: 'bounty',
      state: 'active',
      title: 'Награда за голову',
      description: 'Победи отмеченную цель за 40 секунд.',
      tone: 'info',
      timer: 40,
      progress: 0,
      target: 1,
      markerId: `${id}-marker`,
      markerPos: bountyTarget.mesh.position.clone(),
      ownedActorIds: [bountyTarget.id],
      ownedProps: [],
      update: () => {
        event.markerPos.copy(bountyTarget.mesh.position)
        event.progress = bountyTarget.alive ? 0 : 1
      },
      onKill: (actor) => {
        if (actor.id !== bountyTarget.id) return
        event.progress = 1
        event.state = 'succeeded'
      },
    })
    return event
  }

  private nextEventId(kind: WorldEventKind): string {
    this.eventSequence += 1
    return `event-${kind}-${this.eventSequence}`
  }

  private pickEventEnemyFaction(): Faction {
    const enemies = (['elf', 'guard', 'villain'] as Faction[]).filter(
      (faction) => faction !== this.faction,
    )
    return enemies[Math.floor(this.eventRng() * enemies.length)]
  }

  private pickEventPosition(): THREE.Vector3 {
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const angle = this.eventRng() * TWO_PI
      const radius = 22 + this.eventRng() * 16
      const position = new THREE.Vector3(
        this.player.position.x + Math.sin(angle) * radius,
        0,
        this.player.position.z + Math.cos(angle) * radius,
      )
      this.clampWorldPosition(position, 3)
      if (!this.isWalkablePosition(position.x, position.z, 1)) continue
      position.y = this.groundHeightAt(position.x, position.z)
      return position
    }
    const fallback = this.player.position
      .clone()
      .add(new THREE.Vector3(12, 0, 12))
    this.clampWorldPosition(fallback, 3)
    fallback.y = this.groundHeightAt(fallback.x, fallback.z)
    return fallback
  }

  /**
   * §5.2 — the located variant of `pickEventPosition`. The player-ring version above
   * stays: `champion`, `rescue`, `bounty`, and `richCaravan` are still meant to happen
   * wherever the player is standing. This one puts an event where the world says it
   * belongs — at a site, or failing that, in the middle of its region.
   */
  private pickLocatedEventPosition(
    siteId: string | null,
    regionId: string,
  ): THREE.Vector3 | null {
    const anchor = this.locatedEventAnchor(siteId, regionId)
    if (!anchor) return null
    if (anchor.distanceTo(this.player.position) > LOCATED_EVENT_MAX_DISTANCE) return null
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const angle = this.eventRng() * TWO_PI
      const radius = this.eventRng() * LOCATED_EVENT_SCATTER
      const position = new THREE.Vector3(
        anchor.x + Math.sin(angle) * radius,
        0,
        anchor.z + Math.cos(angle) * radius,
      )
      this.clampWorldPosition(position, 3)
      if (!this.isWalkablePosition(position.x, position.z, 1)) continue
      // Keep the first attempts away from the player so the world visibly acts on its
      // own; if the site really is underfoot, the fight simply comes to them.
      if (
        attempt < 12 &&
        position.distanceTo(this.player.position) < LOCATED_EVENT_MIN_DISTANCE
      ) {
        continue
      }
      position.y = this.groundHeightAt(position.x, position.z)
      return position
    }
    return null
  }

  private locatedEventAnchor(
    siteId: string | null,
    regionId: string,
  ): THREE.Vector3 | null {
    const site = siteId ? this.generatedWorld.getSitePosition(siteId) : undefined
    const anchor = site ?? this.generatedWorld.getRegionCenter(regionId)
    return anchor ? new THREE.Vector3(anchor.x, anchor.y, anchor.z) : null
  }

  private spawnLocatedActor(
    situation: PendingMaterialization,
    eventId: string,
    allegiance: Allegiance,
    role: ActorRole,
    position: THREE.Vector3,
    offsetX: number,
    offsetZ: number,
    extra: Pick<
      ActorSpawnOptions,
      'packId' | 'packKinSize' | 'aiMode' | 'eventPropTargetId'
    > = {},
  ): Actor {
    const spawn = new THREE.Vector3(position.x + offsetX, 0, position.z + offsetZ)
    this.clampWorldPosition(spawn, 3)
    const actor = this.spawnActor(allegiance, role, spawn.x, spawn.z, this.actorSequence++, {
      budget: 'chronicle',
      objectiveEligible: false,
      squadEligible: false,
      eventOwnerId: eventId,
      generatedRegionId: situation.regionId,
      ...extra,
    })
    actor.home.copy(actor.mesh.position)
    actor.wanderTarget.copy(actor.mesh.position)
    return actor
  }

  /** The side holding the ground. A neutral square is defended by the player's own. */
  private locatedDefenderFaction(attacker: Faction, defender: Territory | null): Faction {
    if (defender && defender !== 'neutral' && defender !== attacker) return defender
    if (this.faction !== attacker) return this.faction
    const options = (['elf', 'guard', 'villain'] as Faction[]).filter(
      (faction) => faction !== attacker,
    )
    return options[Math.floor(this.eventRng() * options.length)]
  }

  /**
   * Who turns out to defend a settlement when there is no attacking faction to react to.
   * A beast raid has no attacker, so `locatedDefenderFaction` has nothing to work with.
   */
  private settlementGarrisonFaction(defender: Territory | null): Faction {
    return defender && defender !== 'neutral' ? defender : this.faction
  }

  private startFactionRaidEvent(
    situation: PendingMaterialization,
  ): WorldEvent | null {
    const attacker = situation.faction
    if (!attacker) return null
    const position = this.pickLocatedEventPosition(situation.siteId, situation.regionId)
    if (!position) return null
    if (!this.reserveActorSlots('chronicle', EVENT_REQUIRED_SLOTS.factionRaid)) {
      return null
    }

    const id = this.nextEventId('factionRaid')
    const defenderFaction = this.locatedDefenderFaction(attacker, situation.defender)
    const attackerIds: string[] = []
    const defenderIds: string[] = []
    const attackerOffsets: Array<[number, number, ActorRole]> = [
      [-8.5, -7, 'soldier'],
      [8.5, -6, 'soldier'],
      [0, 9.5, 'brute'],
    ]
    for (const [offsetX, offsetZ, role] of attackerOffsets) {
      const raider = this.spawnLocatedActor(
        situation,
        id,
        attacker,
        role,
        position,
        offsetX,
        offsetZ,
      )
      raider.playerAggro = raider.hostileToPlayer
      attackerIds.push(raider.id)
    }
    for (const [offsetX, offsetZ] of [
      [-2.6, 1.8],
      [2.6, -1.8],
    ] as const) {
      defenderIds.push(
        this.spawnLocatedActor(
          situation,
          id,
          defenderFaction,
          'soldier',
          position,
          offsetX,
          offsetZ,
        ).id,
      )
    }

    const copyContext = this.locatedCopyContext(situation)
    this.locatedEventCopy.set(id, copyContext)
    const copy = describeLocatedEvent('factionRaid', copyContext)
    let event: WorldEvent
    event = this.createWorldEvent({
      id,
      kind: 'factionRaid',
      anchor: 'located',
      regionId: situation.regionId,
      situationId: situation.id,
      state: 'active',
      title: copy.title,
      description: copy.description,
      tone: 'danger',
      timer: LOCATED_EVENT_TIMEOUT,
      progress: 0,
      target: attackerIds.length,
      markerId: `${id}-marker`,
      markerPos: position.clone(),
      ownedActorIds: [...attackerIds, ...defenderIds],
      ownedProps: [],
      update: () => {
        const attackersAlive = this.countAliveActors(attackerIds)
        event.progress = attackerIds.length - attackersAlive
        if (attackersAlive === 0) {
          event.state = 'succeeded'
          return
        }
        if (this.countAliveActors(defenderIds) === 0) event.state = 'failed'
      },
      handBack: () =>
        this.handBackRaid(
          situation,
          attacker,
          this.countAliveActors(attackerIds) / Math.max(1, attackerIds.length),
          this.countAliveActors(defenderIds) / Math.max(1, defenderIds.length),
        ),
    })
    return event
  }

  private handBackRaid(
    situation: PendingMaterialization,
    attacker: Faction,
    attackerStrength: number,
    defenderStrength: number,
  ): ChronicleEvent[] {
    const resolution = resolveMaterializedRaid({
      state: this.chronicleState,
      regions: this.chronicleRegions,
      rng: this.generatedRngStreams.event,
      protectedRegionIds: this.chronicleProtectedRegionIds,
      idPrefix: `handback-${situation.id}-${this.chronicleState.tick}-${this.eventSequence}`,
      outcome: {
        regionId: situation.regionId,
        sourceRegionId: situation.sourceRegionId,
        siteId: situation.siteId,
        attacker,
        attackerStrength,
        defenderStrength,
      },
    })
    return resolution.events
  }

  private startCaravanAmbushEvent(
    situation: PendingMaterialization,
  ): WorldEvent | null {
    const owner = situation.faction
    if (!owner || !situation.caravanId) return null
    const position = this.pickLocatedEventPosition(null, situation.regionId)
    if (!position) return null
    if (!this.reserveActorSlots('chronicle', EVENT_REQUIRED_SLOTS.caravanAmbush)) {
      return null
    }

    const id = this.nextEventId('caravanAmbush')
    const raiderFaction = this.locatedDefenderFaction(owner, situation.defender)
    const cart = this.createCaravan(false)
    cart.position.copy(position)
    cart.position.y = this.groundHeightAt(cart.position.x, cart.position.z)
    this.scene.add(cart)
    this.registerNamedInteractableOutline(cart, 'cargo')

    const escortIds: string[] = []
    const raiderIds: string[] = []
    for (const [offsetX, offsetZ] of [
      [-3.4, 2.2],
      [3.4, -2.2],
    ] as const) {
      escortIds.push(
        this.spawnLocatedActor(situation, id, owner, 'soldier', position, offsetX, offsetZ)
          .id,
      )
    }
    for (const [offsetX, offsetZ] of [
      [-7.5, -6.5],
      [7.5, 6.5],
    ] as const) {
      const raider = this.spawnLocatedActor(
        situation,
        id,
        raiderFaction,
        'soldier',
        position,
        offsetX,
        offsetZ,
      )
      raider.playerAggro = raider.hostileToPlayer
      raiderIds.push(raider.id)
    }

    const copyContext = this.locatedCopyContext(situation)
    this.locatedEventCopy.set(id, copyContext)
    // W1-2 backlog — a cart of the player's own side is defended, never robbed: the guard
    // does not pocket a guard cart's cargo, and the same holds for every side's own carts.
    const defend = !hostile(this.faction, owner)
    const copy = defend
      ? describeCaravanAmbushDefence(copyContext)
      : describeLocatedEvent('caravanAmbush', copyContext)
    let robbed = false
    // W1-2 — the raiders take the cargo only by loading it at the cart, and a player who
    // won the escort fight keeps it for a moment. Companions are never on `raiderIds`.
    let plundered = false
    let escortsStanding = escortIds.length
    const lootSite: CaravanLootSite = {
      claim: createCaravanClaimState(),
      cart,
      defend,
      isEscort: (actorId) => escortIds.includes(actorId),
      sparkle: 0,
    }
    let event: WorldEvent
    event = this.createWorldEvent({
      id,
      kind: 'caravanAmbush',
      anchor: 'located',
      regionId: situation.regionId,
      situationId: situation.id,
      state: 'active',
      title: copy.title,
      description: copy.description,
      tone: 'warning',
      timer: LOCATED_EVENT_TIMEOUT,
      progress: 0,
      target: defend ? raiderIds.length : 1,
      markerId: `${id}-marker`,
      markerPos: cart.position.clone(),
      ownedActorIds: [...escortIds, ...raiderIds],
      ownedProps: [cart],
      lootSite,
      update: (delta) => {
        event.markerPos.copy(cart.position)
        wagonPresenter(cart)?.update(delta, 0, this.characterHeightSample)
        if (robbed || plundered) return
        // A caravan whose escort is gone is a caravan somebody else is taking — at the
        // cart, over a channel the player can see and break, not the instant it happens.
        const standing = this.countAliveActors(escortIds)
        const guarded = this.actors.some((actor) =>
          actor.alive && actor.routTimer <= 0 && escortIds.includes(actor.id))
        const step = this.advanceCaravanLoot(lootSite, delta, {
          guarded,
          escortFell: escortsStanding > 0 && standing === 0,
          empty: false,
          mayLoot: (actor) => raiderIds.includes(actor.id),
        })
        escortsStanding = standing
        this.directCaravanRaiders(raiderIds, lootSite, !guarded && lootSite.claim.claim <= 0)
        const cargo = cart.getObjectByName('cargo')
        if (cargo instanceof THREE.Mesh) {
          const loading = caravanLootProgress(lootSite.claim)
          this.presentCaravanCargo(cargo, 1 - loading * CARAVAN_LOOT_CARGO_SHARE,
            lootSite.claim.looterId !== null, 0, delta)
        }
        if (step.plundered) {
          plundered = true
          event.state = 'failed'
          return
        }
        if (defend) {
          // Defended once every raider is down with the cargo still on the cart.
          const raidersStanding = this.countAliveActors(raiderIds)
          event.progress = raiderIds.length - raidersStanding
          if (raidersStanding === 0) event.state = 'succeeded'
        }
      },
      onInteract: () => {
        if (defend || robbed || plundered) return false
        if (this.player.position.distanceTo(cart.position) >= 7) return false
        robbed = true
        cancelCaravanLoot(lootSite.claim)
        event.progress = 1
        const cargo = cart.getObjectByName('cargo')
        if (cargo instanceof THREE.Mesh) cargo.scale.y = 0.38
        this.playSound('coin')
        event.state = 'succeeded'
        return true
      },
      getPrompt: () => {
        if (robbed || plundered) return null
        const near = this.player.position.distanceTo(cart.position)
        if (defend) {
          return near < 12 && this.countAliveActors(raiderIds) > 0 ? CARAVAN_AMBUSH_DEFENCE_PROMPT : null
        }
        return near < 7
          ? this.faction === 'guard' ? CARAVAN_CONFISCATE_PROMPT : '[E] Забрать груз корована'
          : null
      },
      handBack: () =>
        resolveMaterializedCaravan({
          state: this.chronicleState,
          regions: this.chronicleRegions,
          idPrefix: `handback-${situation.id}-${this.chronicleState.tick}-${this.eventSequence}`,
          outcome: {
            caravanId: situation.caravanId ?? '',
            regionId: situation.regionId,
            // A defended cart goes on if it was not loaded and either its escort or the
            // player saw the raiders off; a robbed one goes on only if nobody took it.
            intact: defend
              ? !plundered && (this.countAliveActors(raiderIds) === 0 ||
                this.countAliveActors(escortIds) > 0)
              : !robbed && !plundered && this.countAliveActors(escortIds) > 0,
          },
        }),
    })
    return event
  }

  private startWarbandEvent(situation: PendingMaterialization): WorldEvent | null {
    const faction = situation.faction
    if (!faction) return null
    const position = this.pickLocatedEventPosition(situation.siteId, situation.regionId)
    if (!position) return null
    if (!this.reserveActorSlots('chronicle', EVENT_REQUIRED_SLOTS.warband)) return null

    const id = this.nextEventId('warband')
    const memberIds: string[] = []
    const offsets: Array<[number, number, ActorRole]> = [
      [-3.2, -2.4, 'soldier'],
      [3.2, -1.6, 'archer'],
      [0, 3.4, 'brute'],
    ]
    for (const [offsetX, offsetZ, role] of offsets) {
      const member = this.spawnLocatedActor(
        situation,
        id,
        faction,
        role,
        position,
        offsetX,
        offsetZ,
      )
      member.playerAggro = member.hostileToPlayer
      memberIds.push(member.id)
    }

    const copyContext = this.locatedCopyContext(situation)
    this.locatedEventCopy.set(id, copyContext)
    const copy = describeLocatedEvent('warband', copyContext)
    let event: WorldEvent
    event = this.createWorldEvent({
      id,
      kind: 'warband',
      anchor: 'located',
      regionId: situation.regionId,
      situationId: situation.id,
      state: 'active',
      title: copy.title,
      description: copy.description,
      tone: 'warning',
      timer: LOCATED_EVENT_TIMEOUT,
      progress: 0,
      target: memberIds.length,
      markerId: `${id}-marker`,
      markerPos: position.clone(),
      ownedActorIds: memberIds,
      ownedProps: [],
      update: () => {
        const alive = this.countAliveActors(memberIds)
        event.progress = memberIds.length - alive
        if (alive === 0) event.state = 'succeeded'
      },
      handBack: () => {
        resolveMaterializedWarband({
          regions: this.chronicleRegions,
          outcome: {
            regionId: situation.regionId,
            faction,
            survivorShare:
              this.countAliveActors(memberIds) / Math.max(1, memberIds.length),
          },
        })
        return []
      },
    })
    return event
  }

  /**
   * Layer 3 — `beastRaid`, the situation Layer 2 deliberately refused to fake. The pack
   * comes for the settlement itself: the wrecker is pointed at a prop, the escorts at
   * whoever is standing in front of it. Nobody's territory changes hands, because beasts
   * do not hold ground.
   */
  private startBeastRaidEvent(
    situation: PendingMaterialization,
  ): WorldEvent | null {
    const position = this.pickLocatedEventPosition(situation.siteId, situation.regionId)
    if (!position) return null
    if (!this.reserveActorSlots('chronicle', EVENT_REQUIRED_SLOTS.beastRaid)) return null

    const region = this.generatedBlueprint.regions.find(
      (candidate) => String(candidate.id) === situation.regionId,
    )
    const pack = planBeastPack({
      beastPressure: situation.beastPressure,
      biome: region?.biome ?? 'forest',
      rng: this.generatedRngStreams.event,
      maxCount: EVENT_REQUIRED_SLOTS.beastRaid - BEAST_RAID_DEFENDERS,
    })
    if (pack.roles.length === 0) return null

    const id = this.nextEventId('beastRaid')
    const lair = this.createBeastLairEffect(position)
    this.scene.add(lair)
    const prop: EventPropTarget = {
      id: `${id}-homestead`,
      ownerId: id,
      object: lair,
      hp: 100,
      maxHp: 100,
      position: position.clone(),
      attackRange: 5,
    }
    this.eventPropTargets.set(prop.id, prop)

    const packId = `${id}-pack`
    const beastIds: string[] = []
    // Morale is measured against a beast's own kind, so each one needs to know how many
    // of its kind set out — not how big the pack was. A lone wolf escorting a bear has
    // nobody to lose its nerve over.
    const kinSize = new Map<BeastRole, number>()
    for (const role of pack.roles) kinSize.set(role, (kinSize.get(role) ?? 0) + 1)
    pack.roles.forEach((role, index) => {
      const angle = (index / pack.roles.length) * TWO_PI + 0.4
      const radius = 11 + index * 1.6
      const beast = this.spawnLocatedActor(
        situation,
        id,
        'beast',
        role,
        position,
        Math.sin(angle) * radius,
        Math.cos(angle) * radius,
        {
          packId,
          packKinSize: kinSize.get(role) ?? 1,
          // Only the wrecker is here for the buildings; the rest hunt whatever moves.
          // A pure wolf pack has no wrecker, so every one of them hunts.
          aiMode: index === 0 && role !== 'wolf' ? 'attackEventProp' : 'normal',
          eventPropTargetId: index === 0 && role !== 'wolf' ? prop.id : null,
        },
      )
      beast.playerAggro = beast.hostileToPlayer && !(index === 0 && role !== 'wolf')
      beastIds.push(beast.id)
    })

    // The garrison: whoever holds the square, or the player's own side on neutral ground.
    const defenderFaction = this.settlementGarrisonFaction(situation.defender)
    const defenderIds: string[] = []
    for (const [offsetX, offsetZ] of [
      [-2.8, 1.9],
      [2.8, -1.9],
    ] as const) {
      defenderIds.push(
        this.spawnLocatedActor(
          situation,
          id,
          defenderFaction,
          'soldier',
          position,
          offsetX,
          offsetZ,
        ).id,
      )
    }

    const copyContext = this.locatedCopyContext(situation)
    this.locatedEventCopy.set(id, copyContext)
    const copy = describeLocatedEvent('beastRaid', copyContext)
    let event: WorldEvent
    event = this.createWorldEvent({
      id,
      kind: 'beastRaid',
      anchor: 'located',
      regionId: situation.regionId,
      situationId: situation.id,
      state: 'active',
      title: copy.title,
      description: copy.description,
      tone: 'danger',
      timer: LOCATED_EVENT_TIMEOUT,
      progress: 0,
      target: beastIds.length,
      markerId: `${id}-marker`,
      markerPos: position.clone(),
      ownedActorIds: [...beastIds, ...defenderIds],
      ownedProps: [lair],
      update: () => {
        const beastsAlive = this.countAliveActors(beastIds)
        event.progress = beastIds.length - beastsAlive
        event.description = `${copy.description} Прочность домиков: ${Math.ceil(prop.hp)}/${prop.maxHp}.`
        if (beastsAlive === 0) {
          event.state = 'succeeded'
          return
        }
        if (prop.hp <= 0) event.state = 'failed'
      },
      handBack: () => {
        // The stake of a beast raid is the settlement, not the garrison's lives. Once
        // the homestead is down the defenders have lost however many of them are still
        // upright, so the hand-back must not re-roll a fight the player just watched
        // end — unlike `factionRaid`, whose failure condition already implies a wiped
        // defence, this one can fail with soldiers standing.
        const settlementLost = prop.hp <= 0
        return this.handBackBeastRaid(
          situation,
          this.countAliveActors(beastIds) / Math.max(1, beastIds.length),
          settlementLost
            ? 0
            : this.countAliveActors(defenderIds) / Math.max(1, defenderIds.length),
        )
      },
    })
    return event
  }

  private handBackBeastRaid(
    situation: PendingMaterialization,
    beastStrength: number,
    defenderStrength: number,
  ): ChronicleEvent[] {
    return resolveMaterializedBeastRaid({
      state: this.chronicleState,
      regions: this.chronicleRegions,
      rng: this.generatedRngStreams.event,
      idPrefix: `handback-${situation.id}-${this.chronicleState.tick}-${this.eventSequence}`,
      outcome: {
        regionId: situation.regionId,
        siteId: situation.siteId,
        beastStrength,
        defenderStrength,
      },
    }).events
  }

  /** Torn fencing and a churned-up yard: what a pack leaves before it gets inside. */
  private createBeastLairEffect(position: THREE.Vector3): THREE.Group {
    const group = new THREE.Group()
    const timber = this.artLibrary.createMaterial({
      color: mix(this.palette.warning, this.palette.bg, 0.55),
      surface: 'cloth',
    })
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * TWO_PI
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.9, 0.24), timber)
      plank.position.set(Math.sin(angle) * 3.1, 0.95, Math.cos(angle) * 3.1)
      plank.rotation.z = Math.sin(angle * 2.3) * 0.42
      plank.castShadow = true
      group.add(plank)
    }
    const trough = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 1.5), timber)
    trough.position.y = 0.35
    trough.castShadow = true
    group.add(trough)
    group.position.copy(position)
    return group
  }

  private startAftermathEvent(    situation: PendingMaterialization,
  ): WorldEvent | null {
    const position = this.pickLocatedEventPosition(situation.siteId, situation.regionId)
    if (!position) return null
    if (!this.reserveActorSlots('chronicle', EVENT_REQUIRED_SLOTS.aftermath)) return null

    const id = this.nextEventId('aftermath')
    const looterFaction =
      situation.faction ?? this.locatedDefenderFaction(this.faction, null)
    this.spawnDecal(position, 'scorch', 5.4)
    const looterIds: string[] = []
    for (const [offsetX, offsetZ] of [
      [-2.2, 1.4],
      [2.2, -1.4],
    ] as const) {
      const looter = this.spawnLocatedActor(
        situation,
        id,
        looterFaction,
        'minion',
        position,
        offsetX,
        offsetZ,
      )
      looter.playerAggro = looter.hostileToPlayer
      looterIds.push(looter.id)
    }

    const copyContext = this.locatedCopyContext(situation)
    this.locatedEventCopy.set(id, copyContext)
    const copy = describeLocatedEvent('aftermath', copyContext)
    let smokeCooldown = 0
    let event: WorldEvent
    event = this.createWorldEvent({
      id,
      kind: 'aftermath',
      anchor: 'located',
      regionId: situation.regionId,
      situationId: situation.id,
      state: 'active',
      title: copy.title,
      description: copy.description,
      tone: 'info',
      timer: LOCATED_EVENT_TIMEOUT,
      progress: 0,
      target: looterIds.length,
      markerId: `${id}-marker`,
      markerPos: position.clone(),
      ownedActorIds: looterIds,
      ownedProps: [],
      update: (delta) => {
        smokeCooldown -= delta
        if (smokeCooldown <= 0) {
          smokeCooldown = 0.7 + this.eventRng() * 0.6
          this.spawnSmokeParticle(position, id)
        }
        const alive = this.countAliveActors(looterIds)
        event.progress = looterIds.length - alive
        if (alive === 0) event.state = 'succeeded'
      },
    })
    return event
  }

  private createHouseFireEffect(position: THREE.Vector3): THREE.Group {
    const group = new THREE.Group()
    const offsets: Array<[number, number, number]> = [
      [-1.8, 4.8, -0.8],
      [0.3, 5.7, 0.9],
      [1.7, 4.5, -0.2],
    ]
    offsets.forEach(([x, y, z], index) => {
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.45 + index * 0.08, 1.7 + index * 0.25, 7),
        new THREE.MeshStandardMaterial({
          color: index === 1 ? this.palette.danger : this.palette.warning,
          emissive: this.palette.warning,
          emissiveIntensity: 1.5,
          transparent: true,
          opacity: 0.88,
        }),
      )
      flame.position.set(x, y, z)
      group.add(flame)
    })
    const light = new THREE.PointLight(this.palette.warning, 3.2, 16, 2)
    light.position.y = 5
    group.add(light)
    group.position.copy(position)
    return group
  }

  private spawnSmokeParticle(position: THREE.Vector3, eventId: string): void {
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.48 + this.eventRng() * 0.28, 0),
      new THREE.MeshBasicMaterial({
        color: mix(this.palette.borderStrong, this.palette.bg, 0.42),
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      }),
    )
    mesh.position
      .copy(position)
      .add(
        new THREE.Vector3(
          (this.eventRng() - 0.5) * 3.8,
          5 + this.eventRng() * 1.5,
          (this.eventRng() - 0.5) * 2.8,
        ),
      )
    mesh.scale.setScalar(0.55)
    this.scene.add(mesh)
    this.particles.push({
      mesh,
      velocity: new THREE.Vector3(
        (this.eventRng() - 0.5) * 0.5,
        0.75 + this.eventRng() * 0.45,
        (this.eventRng() - 0.5) * 0.5,
      ),
      life: 1.8 + this.eventRng() * 0.8,
      eventId,
      mode: 'smoke',
    })
  }

  private removeEventParticles(eventId: string): void {
    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      if (this.particles[index].eventId === eventId) this.removeParticle(index)
    }
  }

  private removeActorById(actorId: string): void {
    const index = this.actors.findIndex((actor) => actor.id === actorId)
    if (index < 0) return
    this.captureCaravanBeatActor(this.actors[index])
    this.captureFinaleActor(this.actors[index])
    this.captureEncounterRemnant(this.actors[index])
    if (this.actors[index].generatedSpawnId === this.finale.identity.bossId) {
      suspendFinale(this.finale)
      this.clearFinaleThreats()
    }
    this.releaseActorTelegraph(actorId)
    if (this.updatingProjectiles && finaleOwnsActor(this.finale.identity, this.actors[index])) {
      this.projectileSourcesToClear.add(actorId)
    } else {
      for (let projectileIndex = this.projectiles.length - 1; projectileIndex >= 0; projectileIndex -= 1) {
        if (this.projectiles[projectileIndex].sourceActorId === actorId) {
          this.removeProjectile(projectileIndex)
        }
      }
      this.projectileSourcesToClear.delete(actorId)
    }
    for (const other of this.actors) {
      if (other.targetId === actorId) other.targetId = null
    }
    const [actor] = this.actors.splice(index, 1)
    this.squadNavigation.delete(actorId)
    this.squadBlockedSeconds.delete(actorId)
    this.squadIntents.delete(actorId)
    this.removeAndDisposeObject(actor.healthBar)
    actor.healthBarTexture.dispose()
    this.removeAndDisposeObject(actor.mesh)
  }

  private removeAndDisposeObject(object: THREE.Object3D): void {
    this.unregisterOutlineRoot(object)
    const wagon = wagonPresenter(object)
    if (wagon) {
      this.wagonPresenters.delete(wagon)
      wagon.dispose()
    }
    const presenter = characterPresenter(object)
    if (presenter) {
      this.characterPresenters.delete(presenter)
      presenter.dispose()
    }
    const creatures: CreaturePresenter[] = []
    object.traverse((node) => {
      const creature = creaturePresenter(node)
      if (creature) creatures.push(creature)
    })
    for (const creature of creatures) {
      this.creaturePresenters.delete(creature)
      creature.dispose()
    }
    object.removeFromParent()
    const geometries = new Set<THREE.BufferGeometry>()
    const materials = new Set<THREE.Material>()
    object.traverse((child) => {
      if (!(child instanceof THREE.Mesh) && !(child instanceof THREE.Sprite)) return
      // Shells are already detached by the release above, so anything instanced
      // still here owns its matrix buffer and its vertex array object outright.
      // `dispose()` is the only call that returns either, and it leaves the shared
      // geometry and material alone for the two sweeps below to judge.
      if (child instanceof THREE.InstancedMesh) child.dispose()
      if (child instanceof THREE.Mesh) geometries.add(child.geometry)
      const material = child.material
      if (Array.isArray(material)) material.forEach((entry) => materials.add(entry))
      else materials.add(material)
    })
    geometries.forEach((geometry) => {
      if (!StylizedArtLibrary.isLibraryOwned(geometry)) geometry.dispose()
    })
    materials.forEach((material) => {
      if (!StylizedArtLibrary.isLibraryOwned(material)) material.dispose()
    })
  }

  private actorAttackPlayer(actor: Actor): void {
    const incomingDirection = actor.mesh.position.clone().sub(this.player.position)
    incomingDirection.y = 0
    this.damagePlayer(
      () => this.actorDamageWithAura(actor, rollMeleeDamage(actor.role, 'player', this.combatRng)) *
        this.enemyDamageMultiplier(actor),
      incomingDirection,
      true,
      {
        attackKind: 'allyMelee',
        sourceActorId: actor.id,
        source: { role: actor.role, allegiance: actor.allegiance },
      },
    )
  }

  private actorAttackActor(attacker: Actor, target: Actor): void {
    const baseDamage = rollMeleeDamage(attacker.role, 'actor', this.combatRng)
    this.damageActor(
      target,
      this.actorDamageWithAura(attacker, baseDamage),
      attacker.mesh.position,
      attacker.allegiance,
      false,
      { attackKind: 'allyMelee', sourceActorId: attacker.id },
    )
  }

  private actorAttackEventProp(actor: Actor, target: EventPropTarget): void {
    const before = target.hp
    const bite = rollPropBite(actor.role, this.eventRng())
    target.hp = Math.max(0, target.hp - bite)
    if (this.visualPolicy?.mode === 'enhanced') {
      if (before > 0 && bite > 0 && !this.paused && !this.ended) {
        const incoming = this.contactNormal.copy(target.position).sub(actor.mesh.position)
        const contact = this.getContactPresentation().event(target.object, target.position, incoming, target.presentationSurface)
        this.presentPhysicalContact(contact, false, 'normal', true)
      }
    } else this.createHitParticles(target.position, actor.allegiance)
    if (target.position.distanceTo(this.player.position) < 25) {
      this.playSound('hitLight', {
        position: target.position,
        intensity: 0.35,
        variantSeed: this.eventSequence,
      })
    }
  }

  private damagePlayer(
    baseDamage: number | (() => number),
    incomingDirection: THREE.Vector3,
    canInjure: boolean,
    options: DamagePlayerOptions,
  ): DamageResult {
    // W1-1 — a blow at the player, landed or not, keeps them in the middle of its event.
    if (options.sourceActorId) this.notePlayerExchange(options.sourceActorId)
    const fallbackDirection = new THREE.Vector3(0, 0, 1)
    const normalizedIncoming = incomingDirection.clone()
    normalizedIncoming.y = 0
    const hasIncomingDirection = normalizedIncoming.lengthSq() > 0.0001
    if (hasIncomingDirection) normalizedIncoming.normalize()
    const outcome = resolveCombatMasteryContact({
      state: this.combatMastery,
      baseDamage,
      health: this.paused || this.ended ? 0 : this.health,
      stamina: this.stamina,
      attackKind: options.attackKind,
      shieldActive: this.shieldActive,
      hasIncomingDirection,
      incomingDotAim: hasIncomingDirection
        ? normalizedIncoming.dot(this.getAimDirection())
        : 0,
      armor: playerArmor(this.faction),
    })
    let presentationContact: PresentationContact | null | undefined
    if (this.visualPolicy?.mode === 'enhanced' &&
        (outcome.defense === 'perfectGuard' || (outcome.applied && outcome.blocked))) {
      const admitted = this.secondaryContactPoint.copy(this.player.position).addScaledVector(normalizedIncoming, 0.72)
      admitted.y += 1.35
      const source = options.sourceActorId ? this.actors.find((actor) => actor.id === options.sourceActorId)?.mesh : undefined
      // The confirmed contact belongs to the raised shield, even when this payment will lower it.
      presentationContact = copyPresentationContact(this.getContactPresentation().confirmedShield(
        this.player, admitted, this.contactNormal.copy(normalizedIncoming).negate(),
        options.presentationPoint, source, options.presentationNormal,
      ))
    }
    if (outcome.defense !== 'none') {
      this.stamina = Math.max(0, this.stamina - outcome.staminaSpent)
      if (this.stamina === 0) this.dropShield()
      if (outcome.defense === 'perfectGuard') {
        if (presentationContact) this.presentPhysicalContact(presentationContact, true, 'blocked', true)
        this.playSound('block', { intensity: 1, variantSeed: 11 })
        if (outcome.interruptMelee && options.sourceActorId) {
          const attacker = this.actors.find((actor) => actor.id === options.sourceActorId)
          if (attacker && applyPerfectGuardOpening(attacker)) {
            attacker.action = null
            attacker.chargeTimer = 0
            attacker.velocity.set(0, 0, 0)
            this.releaseActorTelegraph(attacker.id)
            this.interruptFinaleAttack(attacker.id)
          }
        }
      }
      this.emitView(true)
    }
    if (!outcome.applied) {
      return {
        ...outcome,
        position: this.player.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
        direction: fallbackDirection,
        ...(presentationContact ? { presentationContact } : {}),
      }
    }
    const { dealt, impact, blocked: frontalBlock } = outcome
    this.health = Math.max(0, this.health - dealt)
    if (options.source && dealt > 0) {
      this.lastPlayerDamageRole = options.source.role ?? null
      this.lastPlayerDamageAllegiance = options.source.allegiance
      this.bledOut = false
    }
    this.achievements.recordPlayerDamage(dealt, frontalBlock)
    const contact = this.player.position.clone().add(new THREE.Vector3(0, 1.3, 0))
    if (frontalBlock) {
      this.addTrauma(TRAUMA_BLOCK)
      this.damageFlash = Math.max(
        this.damageFlash,
        Math.min(FLASH_BLOCK_MAX, dealt / 20),
      )
      contact.y += 0.05
      contact.addScaledVector(normalizedIncoming, 0.72)
      if (this.visualPolicy?.mode !== 'enhanced') this.createSparks(contact, normalizedIncoming, SPARK_COUNT_BLOCK)
    } else {
      this.addTrauma(THREE.MathUtils.lerp(0.12, 0.35, impact))
      this.damageFlash = Math.max(
        this.damageFlash,
        THREE.MathUtils.lerp(FLASH_MIN, FLASH_MAX, impact),
      )
      const sprayDirection = hasIncomingDirection
        ? normalizedIncoming.clone().multiplyScalar(-1)
        : new THREE.Vector3(0, 0, 1)
      if (this.visualPolicy?.mode !== 'enhanced') this.createBloodBurst(
        this.player.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
        sprayDirection,
        Math.round(THREE.MathUtils.lerp(GORE_PLAYER_HIT_MIN, GORE_PLAYER_HIT_MAX, impact)),
        THREE.MathUtils.lerp(0.9, 2.25, impact),
      )
    }
    if (this.visualPolicy?.mode === 'enhanced') {
      if (!frontalBlock) {
        const source = options.sourceActorId ? this.actors.find((actor) => actor.id === options.sourceActorId)?.mesh : undefined
        const sampled = this.getContactPresentation().actor(this.player, 'torso',
          contact, this.contactNormal.copy(normalizedIncoming).negate(), options.presentationPoint, source, options.presentationNormal)
        presentationContact = sampled ? copyPresentationContact(sampled) : null
      }
      if (presentationContact && (dealt > 0 || frontalBlock)) this.presentPhysicalContact(presentationContact, frontalBlock, outcome.weight, true)
    } else this.createHitParticles(this.player.position, this.faction)
    // The `canInjure && !frontalBlock` gate stays out here on purpose: it is what keeps
    // the injury roll off the combat stream on a blocked hit.
    if (canInjure && !frontalBlock && shouldInjurePlayer(this.combatRng(), this.health)) {
      this.injurePlayer()
    }
    const result: DamageResult = {
      ...outcome,
      position: contact,
      direction: hasIncomingDirection
        ? normalizedIncoming.clone().multiplyScalar(-1)
        : fallbackDirection,
      presentationContact,
    }
    this.presentCombatFeedback({
      ...result,
      attackKind: options.attackKind,
      targetId: 'player',
      directPlayerAction: false,
    })
    this.emitView(true)
    return result
  }

  private damageActor(
    target: Actor,
    baseDamage: number,
    sourcePosition: THREE.Vector3,
    killerAllegiance: Allegiance,
    directPlayerKill: boolean,
    options: DamageActorOptions,
  ): DamageResult {
    const position = target.mesh.position.clone().add(new THREE.Vector3(0, 1.3, 0))
    const direction = target.mesh.position.clone().sub(sourcePosition)
    direction.y = 0
    if (direction.lengthSq() > 0.0001) direction.normalize()
    else direction.set(0, 0, 1)
    if (!target.alive || this.isInactiveFinaleActor(target)) {
      return {
        applied: false,
        dealt: 0,
        killed: false,
        weight: 'normal',
        blocked: false,
        impact: 0,
        position,
        direction,
      }
    }
    if (directPlayerKill) this.notePlayerExchange(target.id)
    if (
      directPlayerKill &&
      target.aiMode !== 'captive' &&
      // Roadmap 1.6 — the truce is broken by the first swing, and by nothing else. The
      // whole pack answers, because a wolf that took a blade and its brother that watched
      // are not going to reach different conclusions.
      this.doctrineEffects.beastTruce &&
      isBeastRole(target.role) &&
      !target.hostileToPlayer
    ) {
      for (const actor of this.actors) {
        if (actor.alive && isBeastRole(actor.role)) actor.hostileToPlayer = true
      }
    }
    if (
      directPlayerKill &&
      target.aiMode !== 'captive' &&
      target.hostileToPlayer
    ) {
      target.playerAggro = true
      target.aggroMemory = AGGRO_MEMORY_DURATION
      target.rageTimer = RAGE_DURATION
      if (target.lastKnownTargetPos) target.lastKnownTargetPos.copy(this.player.position)
      else target.lastKnownTargetPos = this.player.position.clone()
      this.alertNearbyAllies(target, this.player.position)
    } else if (options.sourceActorId && target.aiMode !== 'captive') {
      const sourceActor = this.actors.find((actor) => actor.id === options.sourceActorId)
      if (
        sourceActor?.alive &&
        sourceActor !== target &&
        // §5D — a bystander does not swing back. `isPacifistRole` is the same gate
        // `selectThreat` uses, so "who starts a fight" has one answer rather than two
        // that can drift: without it a villager bitten by a wolf turns round and
        // charges it, which is the opposite of the behaviour this layer is for.
        !isPacifistRole(target.role) &&
        hostile(target.allegiance, sourceActor.allegiance)
      ) {
        target.targetId = sourceActor.id
        target.retaliationTimer = NPC_RETALIATION_DURATION
      }
    }
    // Only a brute reads the facing, so only a brute pays for computing it.
    let facingDotToSource: number | null = null
    if (target.role === 'brute') {
      const facing = new THREE.Vector3(
        Math.sin(target.mesh.rotation.y),
        0,
        Math.cos(target.mesh.rotation.y),
      )
      const toSource = sourcePosition.clone().sub(target.mesh.position)
      toSource.y = 0
      if (toSource.lengthSq() > 0.0001) {
        facingDotToSource = facing.dot(toSource.normalize())
      }
    }
    const outcome = resolveActorDamage({
      target,
      baseDamage,
      attackKind: options.attackKind,
      facingDotToSource,
    })
    const { dealt, impact, killed } = outcome

    let presentationContact: PresentationContact | null | undefined
    if (this.visualPolicy?.mode === 'enhanced') {
      const source = directPlayerKill ? this.player :
        options.sourceActorId ? this.actors.find((actor) => actor.id === options.sourceActorId)?.mesh : undefined
      const sampled = this.getContactPresentation().actor(target.mesh, 'torso', position, direction,
        options.presentationPoint, source, options.presentationNormal)
      presentationContact = sampled ? copyPresentationContact(sampled) : null
      if (sampled && dealt > 0) this.presentPhysicalContact(sampled, false, outcome.weight, directPlayerKill)
    } else this.createBloodBurst(
      position,
      direction,
      Math.round(THREE.MathUtils.lerp(GORE_HIT_MIN, GORE_HIT_MAX, impact)),
      THREE.MathUtils.lerp(0.85, 2.35, impact),
    )
    target.hp = Math.max(0, target.hp - dealt)
    target.healthBarVisibleUntil = this.elapsed + 3.4
    this.drawActorHealthBar(target)
    if (this.visualPolicy?.mode !== 'enhanced') this.createHitParticles(target.mesh.position, target.allegiance)
    if (
      outcome.applied && !outcome.blocked && dealt > 0 && !this.paused && !this.ended &&
      target.role !== 'brute' &&
      options.detachChance &&
      this.generatedRngStreams.injury.next() < options.detachChance
    ) {
      this.detachActorLimb(target)
    }
    const result: DamageResult = { ...outcome, position, direction, presentationContact }
    this.applyActorDamageReaction(
      target,
      result,
      options.attackKind,
      options.knockback ?? 0,
    )
    this.noteCaravanLootHit(target, result, directPlayerKill)
    if (killed) {
      this.killActor(
        target,
        killerAllegiance,
        directPlayerKill,
        result,
        options.attackKind,
        options.knockback ?? 0,
      )
    }
    if (directPlayerKill && !options.deferFeedback) {
      this.presentCombatFeedback({
        ...result,
        attackKind: options.attackKind,
        targetId: target.id,
        directPlayerAction: true,
      })
    }
    return result
  }

  private alertNearbyAllies(source: Actor, targetPosition: THREE.Vector3): void {
    if (source.alertCooldown > 0) return
    source.alertCooldown = ALERT_COOLDOWN
    const alertRadiusSq = ALERT_RADIUS * ALERT_RADIUS

    for (const actor of this.actors) {
      if (
        actor === source ||
        !actor.alive ||
        actor.aiMode !== 'normal' ||
        allegianceRelation(actor.allegiance, source.allegiance) !== 'friendly' ||
        !actor.hostileToPlayer ||
        actor.mesh.position.distanceToSquared(source.mesh.position) > alertRadiusSq
      ) {
        continue
      }

      actor.playerAggro = true
      actor.aggroMemory = Math.max(actor.aggroMemory, AGGRO_MEMORY_DURATION)
      if (actor.lastKnownTargetPos) actor.lastKnownTargetPos.copy(targetPosition)
      else actor.lastKnownTargetPos = targetPosition.clone()
    }
  }

  /**
   * §5C.3 — alert propagation for a sighting of *anything*, not just the player.
   *
   * `alertCooldown` and `alertNearbyAllies` above have been on `Actor` since long before
   * this layer, and only ever carried "the player just hit me" — which is why a wolf
   * walking into a garrison woke exactly the soldier it walked into. This shares any
   * first sighting with the allies in earshot, and `ActorAi.acceptsAlert` decides who
   * takes it: notably **not** an ally already holding a target of its own, or one shout
   * re-aims a whole square onto one wolf.
   *
   * The alert hands over the sighted position rather than the target id, because the
   * recipient re-runs its own threat scoring when it gets there; being told where to look
   * is realistic, being told what to attack is not.
   */
  private announceSighting(
    source: Actor,
    hostileId: string | null,
    position: THREE.Vector3,
  ): void {
    if (source.alertCooldown > 0 || source.aiMode !== 'normal') return
    source.alertCooldown = ALERT_COOLDOWN
    const alert: AiAlert = {
      sourceId: source.id,
      allegiance: source.allegiance,
      origin: source.mesh.position,
      target: position,
      hostileId,
    }
    for (const actor of this.actors) {
      if (actor.aiMode !== 'normal' || actor.routTimer > 0) continue
      if (!acceptsAlert(actor, alert, ALERT_SIGHTING_RADIUS, actorPosition)) continue
      // Its own field, on purpose: `lastKnownTargetPos` belongs to player pursuit and is
      // cleared every frame an actor is not chasing the player, which is precisely the
      // state a bystander being shouted at is in.
      if (actor.alertPos) actor.alertPos.copy(position)
      else actor.alertPos = position.clone()
      actor.alertTimer = ALERT_INVESTIGATE_SECONDS
      if (hostileId === null && actor.hostileToPlayer) {
        actor.playerAggro = true
        actor.aggroMemory = Math.max(actor.aggroMemory, AGGRO_MEMORY_DURATION)
        if (actor.lastKnownTargetPos) actor.lastKnownTargetPos.copy(position)
        else actor.lastKnownTargetPos = position.clone()
      }
      // An idling ally stops idling: being told there is something out there is the
      // whole point of the shout.
      actor.idleTimer = 0
      actor.wanderTimer = 0
    }
  }

  /**
   * §5C.5 — how far off the direct line this attacker comes in, in radians.
   *
   * The rank and the angle are decisions and live in `ActorAi`; the blend is geometry
   * and lives here. **This is the one Layer 4 mechanic the headless harness cannot
   * measure** — it has no steering, no collision and no separation, so it can tell you
   * which slot an attacker claimed but nothing about whether the approach reads well.
   */
  private flankApproachOffset(
    actor: Actor,
    target: Actor | null,
    targetsPlayer: boolean,
    distance: number,
    stopDistance: number,
  ): number {
    if (actor.role === 'archer' || actor.retreatTimer > 0) return 0
    // An event prop is neither: nothing queues on a barricade, and falling through to
    // the player's queue ranked a raider against allies fighting something else entirely.
    const rank = target
      ? engagementRank(actor, target.id, this.actors)
      : targetsPlayer
        ? playerEngagementRank(actor, this.actors)
        : 0
    if (rank <= 0) return 0
    return flankApproachAngle(rank) * flankBlend(distance, stopDistance)
  }

  /**
   * §5C.4 — walk back to the post the commander put this actor on. Returns the distance
   * still to cover, or `0` when it has nowhere to be, so the caller can both cap the
   * step and fall through to wandering.
   */
  private moveToOrderPost(
    actor: Actor,
    direction: THREE.Vector3,
    colliderRadius: number,
  ): number {
    const order = actor.order
    if (!order) return 0
    const toPost = order.position.clone().sub(actor.mesh.position)
    toPost.y = 0
    if (toPost.length() <= COMMANDER_ORDER_TOLERANCE) return 0
    const navigationTarget = this.getNavigationWaypoint(
      actor.mesh.position,
      order.position,
      colliderRadius,
    )
    if (navigationTarget) {
      toPost.copy(navigationTarget).sub(actor.mesh.position)
      toPost.y = 0
    }
    const distance = toPost.length()
    if (distance < 0.005) return 0
    direction.copy(toPost).multiplyScalar(1 / distance)
    return distance
  }

  private dropShield(): void {
    this.combatMastery.guardWindow = 0
    if (!this.shieldActive) return
    this.shieldActive = false
    this.abilityCooldown = Math.max(
      this.abilityCooldown,
      ABILITY_INFO.guard.cooldownMax,
    )
    this.updateShieldPose()
    if (this.player.userData.rig) {
      this.animateCharacter(this.player, this.samplePlayerPose(0))
    }
  }

  private updateShieldPose(): void {
    const shield = this.player.getObjectByName('shield')
    if (!shield) return
    // `shield` hangs off `torso-pivot`, which sits at the waist, and these heights are
    // authored above the feet — the same conversion `createCharacter` does for the
    // rest pose, through the same two constants so the two cannot disagree.
    const rig = this.player.userData.rig as CharacterRig | undefined
    if (rig && this.shieldActive) {
      const arm = rig.mainHand > 0 ? rig.leftArm : rig.rightArm
      const elbow = rig.mainHand > 0 ? rig.leftElbow : rig.rightElbow
      const yaw = rig.mainHand * GUARD_ARM_YAW
      const roll = rig.mainHand * GUARD_ARM_ROLL
      const elbowX = elbowRotation(GUARD_ELBOW_FLEX)
      if (arm) arm.rotation.set(GUARD_ARM_PITCH, yaw, roll)
      if (elbow) elbow.rotation.x = elbowX
      const hand = solveHandOffset(this.handOffset, rig.upperArm, rig.forearm,
        GUARD_ARM_PITCH, roll, elbowX, yaw)
      shield.position.set(
        (arm?.position.x ?? -rig.mainHand * 0.6) + hand.x,
        (arm?.position.y ?? rig.shoulderY) + hand.y,
        hand.z + 0.06,
      )
      shield.rotation.set(-0.08, 0, 0)
      return
    }
    const waistY = rig?.waistY ?? 0
    shield.position.set(
      this.shieldActive ? 0 : -0.82,
      (this.shieldActive ? SHIELD_GUARD_Y : SHIELD_REST_Y) - waistY,
      this.shieldActive ? 0.58 : 0.08,
    )
    shield.rotation.set(this.shieldActive ? -0.08 : 0, 0, this.shieldActive ? 0 : 0.12)
  }

  private killActor(
    actor: Actor,
    killerAllegiance: Allegiance,
    directPlayerKill: boolean,
    result: DamageResult,
    attackKind: AttackKind,
    requestedKnockback: number,
  ): void {
    if (!actor.alive) return
    const wasSquadMember = isSquadMember(actor, this.faction)
    const deathPosition = actor.mesh.position.clone()
    const largeBody = isLargeBody(actor.role)
    const deathDirection = result.direction.clone()
    this.createBloodBurst(
      deathPosition.clone().add(new THREE.Vector3(0, 1.25, 0)),
      deathDirection,
      largeBody ? GORE_LARGE_DEATH_COUNT : GORE_DEATH_COUNT,
      largeBody ? 3.15 : 2.65,
      largeBody ? 10 : 6,
    )
    this.spawnDecal(deathPosition, 'blood', largeBody ? 2.8 : 2.1)
    const satelliteSplats = largeBody ? 8 : 5
    for (let index = 0; index < satelliteSplats; index += 1) {
      const angle = Math.random() * TWO_PI
      const distance = 0.7 + Math.random() * (largeBody ? 3.6 : 2.8)
      this.spawnDecal(
        deathPosition
          .clone()
          .add(new THREE.Vector3(Math.cos(angle) * distance, 0, Math.sin(angle) * distance)),
        'blood',
        0.38 + Math.random() * (largeBody ? 0.95 : 0.72),
      )
    }
    for (let index = 0; index < (largeBody ? 3 : 2); index += 1) {
      this.detachActorLimb(actor)
    }
    if (directPlayerKill) {
      const distance = deathPosition.distanceTo(this.player.position)
      if (distance < TRAUMA_DEATH_RANGE) {
        this.addTrauma(TRAUMA_DEATH_MAX * (1 - distance / TRAUMA_DEATH_RANGE))
      }
    }
    actor.alive = false
    if (wasSquadMember) {
      recordSquadCasualty(this.getSquadResourceState())
      this.materializePendingSquadReinforcements()
    }
    actor.action = null
    actor.reaction = 'none'
    actor.reactionRemaining = 0
    actor.poiseRecoveryDelay = 0
    actor.staggerImmunity = 0
    actor.attackCooldown = 0
    actor.retreatTimer = 0
    actor.velocity.set(0, 0, 0)
    actor.knockbackVelocity.set(0, 0, 0)
    this.releaseActorTelegraph(actor.id)
    const forward = new THREE.Vector3(
      Math.sin(actor.mesh.rotation.y),
      0,
      Math.cos(actor.mesh.rotation.y),
    )
    const right = new THREE.Vector3(forward.z, 0, -forward.x)
    actor.deathStyle = selectDeathStyle({
      attackKind,
      requestedKnockback,
      lateralStrength: Math.abs(right.dot(actor.lastHitDirection)),
      sourceInFront: forward.dot(actor.lastHitDirection.clone().negate()) > 0.2,
    })
    actor.deathAge = 0
    actor.deathStartPosition.copy(actor.mesh.position)
    actor.deathStartRotation.copy(actor.mesh.rotation)
    actor.deathTravelled = 0
    actor.outlineUntil = this.elapsed + OUTLINE_CORPSE_SECONDS
    actor.deathAt = this.elapsed
    actor.healthBar.visible = false
    const ring = actor.mesh.getObjectByName('faction-ring')
    if (ring) ring.visible = false
    characterPresenter(actor.mesh)?.setStatusPresentation(false, false)
    this.projectileSourcesToClear.add(actor.id)
    if (
      directPlayerKill &&
      this.faction === 'guard' &&
      hostile(actor.allegiance, CARAVAN_ALLEGIANCE) &&
      actor.mesh.position.distanceTo(this.caravan.position) <= CARAVAN_DEFENSE_CREDIT_RANGE &&
      this.caravanCooldown <= 0
    ) {
      this.caravanDefenseCredit = true
    }
    this.captureCaravanBeatActor(actor)
    this.recordGeneratedActorDeath(actor)
    // §5C.2 — losing the commander is a morale event for everyone who watched it, and
    // it must land before any of them takes their next check.
    if (actor.role === 'commander') this.applyCommanderLossShock(actor)
    if (!directPlayerKill) {
      this.playSound('down', {
        position: deathPosition,
        intensity: largeBody ? 1 : 0.65,
        variantSeed: this.stableSeed(`${actor.id}:down`),
      })
    }

    for (const event of this.activeEvents) {
      event.onKill?.(actor, { killerAllegiance, directPlayerKill })
    }
    // §5D — a villager going down is worth a line whoever did it, and worth nothing
    // else: no gold, no loot, no kill on the counter, and `recordKill` is never reached
    // so it cannot be tallied against one of the three sides. The line is the reward.
    if (actor.allegiance === 'civilian') {
      if (directPlayerKill) {
        this.callbacks.onNotice(describeCivilianDeath(true), 'warning')
        this.emitView(true)
      } else {
        this.announceMoraleEvent(actor, describeCivilianDeath(false))
      }
      return
    }
    if (!directPlayerKill) return

    this.kills += 1
    this.achievements.recordKill(
      actor.role,
      isFactionAllegiance(actor.allegiance) ? actor.allegiance : null,
    )
    if (actor.eventOwnerId) {
      this.emitView(true)
      return
    }
    const reward = killReward(actor.role)
    this.gold += reward
    this.achievements.recordGoldEarned(reward)
    this.trySpawnKillLoot(actor, deathPosition)
    this.callbacks.onNotice(
      describeKillReward(
        actor.allegiance === 'beast'
          ? 'beast'
          : actor.role === 'commander'
            ? 'commander'
            : 'soldier',
        reward,
      ),
      'success',
    )
    this.emitView(true)
  }

  private updateActorDeathMotion(actor: Actor, delta: number): void {
    if (!actor.deathStyle || actor.deathAge >= DEATH_POSE_TIME) return
    characterPresenter(actor.mesh)?.setBowRelease(true)
    actor.deathAge = Math.min(DEATH_POSE_TIME, actor.deathAge + delta)
    const progress = actor.deathAge / DEATH_POSE_TIME
    const eased = 1 - Math.pow(1 - progress, 3)
    const motionScale =
      !this.screenShakeEnabled || this.reducedMotion ? REDUCED_MOTION_COMBAT_SCALE : 1
    const side =
      Math.cos(actor.deathStartRotation.y) * actor.lastHitDirection.x -
        Math.sin(actor.deathStartRotation.y) * actor.lastHitDirection.z >=
      0
        ? 1
        : -1
    const travel =
      actor.deathStyle === 'launchFall'
        ? 1.15 * motionScale
        : actor.deathStyle === 'spinFall'
          ? 0.35 * motionScale
          : 0.2 * motionScale
    const desiredTravel = travel * eased
    const travelStep = desiredTravel - actor.deathTravelled
    if (travelStep > 0.0001) {
      this.moveCharacter(
        actor.mesh.position,
        actor.lastHitDirection.x * travelStep,
        actor.lastHitDirection.z * travelStep,
        this.actorColliderRadiusForRole(actor.role),
      )
      actor.deathTravelled = desiredTravel
    }
    actor.mesh.position.y = THREE.MathUtils.lerp(
      actor.deathStartPosition.y,
      this.groundHeightAt(actor.mesh.position.x, actor.mesh.position.z) + 0.62,
      eased,
    )
    actor.mesh.rotation.x = actor.deathStartRotation.x
    actor.mesh.rotation.y = actor.deathStartRotation.y
    actor.mesh.rotation.z = actor.deathStartRotation.z
    if (actor.deathStyle === 'backFall') {
      actor.mesh.rotation.x -= (Math.PI / 2) * eased
    } else if (actor.deathStyle === 'sideFall') {
      actor.mesh.rotation.z -= side * (Math.PI / 2) * eased
    } else if (actor.deathStyle === 'spinFall') {
      actor.mesh.rotation.y += side * Math.PI * motionScale * eased
      actor.mesh.rotation.z -= side * 1.08 * eased
    } else {
      actor.mesh.rotation.x -= 1.18 * eased
      actor.mesh.rotation.z -= side * 0.44 * motionScale * eased
    }
    // A body collapses; it does not tip over like a plank. The limbs go slack from
    // the shoulders and hips down, which is what the elbows and knees are for.
    const rig = actor.mesh.userData.rig as CharacterRig | undefined
    const weapon = rig?.weapon ?? actor.mesh.getObjectByName('weapon')
    const leftArm = rig?.leftArm ?? actor.mesh.getObjectByName('leftArm')
    const rightArm = rig?.rightArm ?? actor.mesh.getObjectByName('rightArm')
    const head = actor.mesh.getObjectByName('head-pivot')
    if (weapon) weapon.rotation.x = THREE.MathUtils.lerp(weapon.rotation.x, 1.4, eased)
    if (leftArm) {
      applyLimbPose(
        leftArm,
        THREE.MathUtils.lerp(leftArm.rotation.x, 0.34 * side, eased),
        -0.72 * eased,
      )
    }
    if (rightArm) {
      applyLimbPose(
        rightArm,
        THREE.MathUtils.lerp(rightArm.rotation.x, -0.34 * side, eased),
        0.72 * eased,
      )
    }
    if (rig) {
      // Slack arms still bend forward at the elbow; a corpse is not double-jointed.
      const slack = elbowRotation(0.9)
      const leftElbowX = rig.leftElbow
        ? THREE.MathUtils.lerp(rig.leftElbow.rotation.x, slack, eased)
        : 0
      const rightElbowX = rig.rightElbow
        ? THREE.MathUtils.lerp(rig.rightElbow.rotation.x, slack, eased)
        : 0
      if (rig.leftElbow) rig.leftElbow.rotation.x = leftElbowX
      if (rig.rightElbow) rig.rightElbow.rotation.x = rightElbowX
      if (rig.leftLeg) applyLimbPose(rig.leftLeg, -0.5 * eased, rig.leftLeg.rotation.z)
      if (rig.rightLeg) applyLimbPose(rig.rightLeg, -0.16 * eased, rig.rightLeg.rotation.z)
      if (rig.leftKnee) rig.leftKnee.rotation.x = 1.15 * eased
      if (rig.rightKnee) rig.rightKnee.rotation.x = 0.42 * eased
      if (rig.cloak) rig.cloak.rotation.x = THREE.MathUtils.lerp(rig.cloak.rotation.x, 0.3, eased)
      // `weapon` is a sibling of the arms, not a child, so slackening the shoulder
      // and elbow moves the fist out from under a grip that would otherwise hang in
      // the air where the hand used to be. Re-solve the chain, exactly as the living
      // pose does, and keep the authored blade angle.
      if (weapon) {
        const mainArm = rig.mainHand > 0 ? rightArm : leftArm
        const mainX = mainArm ? mainArm.rotation.x : 0
        const mainZ = mainArm ? mainArm.rotation.z : 0
        this.placeWeaponInHand(
          rig,
          mainArm ?? null,
          mainX,
          mainZ,
          rig.mainHand > 0 ? rightElbowX : leftElbowX,
          weapon.rotation.x,
          weapon.rotation.z,
        )
      }
    }
    if (head) head.rotation.z = side * 0.28 * eased
    characterPresenter(actor.mesh)?.syncAttachments()
  }

  private injurePlayer(): void {
    const candidates: BodyPart[] = [
      'leftArm',
      'rightArm',
      'leftLeg',
      'rightLeg',
      'leftEye',
      'rightEye',
    ]
    const available = candidates.filter((part) => this.body[part] === 'healthy' || this.body[part] === 'wounded')
    if (available.length === 0) return
    const part = available[Math.floor(this.combatRng() * available.length)]
    const wasWounded = this.body[part] === 'wounded'
    const severe = wasWounded || this.combatRng() < 0.4
    if (severe) {
      this.body[part] = 'missing'
      if (this.body.leftArm === 'missing' && this.body.rightArm === 'missing') this.cancelBowAim()
      this.achievements.recordInjury(part, true)
      if (!part.includes('Eye')) {
        this.body.bleeding = Math.min(2.1, this.body.bleeding + (part.includes('Leg') ? 0.48 : 0.34))
        this.hidePlayerLimb(part)
      }
      this.callbacks.onNotice(describeLimbLost(part), 'danger')
    } else {
      this.body[part] = 'wounded'
      if (!part.includes('Eye')) characterPresenter(this.player)?.setAppearance({ [part]: 'wounded' })
      this.achievements.recordInjury(part, false)
      this.body.bleeding = Math.min(1.2, this.body.bleeding + 0.12)
      this.callbacks.onNotice(describeWound(part), 'warning')
    }
    this.emitView(true)
  }

  private hidePlayerLimb(part: BodyPart): void {
    const limb = this.player.getObjectByName(part)
    if (!limb) return
    limb.visible = false
    if (!part.includes('Eye')) characterPresenter(this.player)?.setAppearance({ [part]: 'missing' })
    this.createBloodBurst(
      this.player.position.clone().add(new THREE.Vector3(part.startsWith('left') ? -0.4 : 0.4, 1.2, 0)),
      new THREE.Vector3(part.startsWith('left') ? -1 : 1, 0, 0.25),
      32,
      2.4,
      4,
    )
    const detached = new THREE.Mesh(
      new THREE.BoxGeometry(part.includes('Leg') ? 0.32 : 0.25, part.includes('Leg') ? 0.95 : 0.78, 0.3),
      this.artLibrary.createMaterial({
        color: this.factionColor(this.faction),
        surface: 'cloth',
      }),
    )
    detached.position.copy(this.player.position).add(new THREE.Vector3(part.startsWith('left') ? -0.6 : 0.6, 1.2, 0))
    detached.rotation.z = Math.PI / 2
    detached.castShadow = true
    this.scene.add(detached)
    this.particles.push({
      mesh: detached,
      velocity: new THREE.Vector3(part.startsWith('left') ? -2 : 2, 3.5, 0.8),
      life: 1.4,
    })
  }

  private restorePlayerLimb(part: BodyPart): void {
    const limb = this.player.getObjectByName(part)
    if (!limb) return
    const presenter = characterPresenter(this.player)
    if (presenter && !part.includes('Eye')) {
      presenter.setAppearance({ [part]: 'prosthetic' })
      return
    }
    limb.visible = true
    limb.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || StylizedArtLibrary.isOutlineShell(object)) return
      object.material = this.artLibrary.createMaterial({
        color: this.palette.borderStrong,
        surface: 'metal',
        emissive: this.palette.borderStrong,
        emissiveIntensity: 0.08,
      })
    })
  }

  private applySavedBodyAppearance(): void {
    const presenter = characterPresenter(this.player)
    if (presenter) {
      presenter.setAppearance(this.body)
      return
    }
    const limbs: BodyPart[] = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg']
    for (const part of limbs) {
      const limb = this.player.getObjectByName(part)
      if (!limb) continue
      if (this.body[part] === 'missing') limb.visible = false
      if (this.body[part] === 'prosthetic') this.restorePlayerLimb(part)
    }
  }

  private detachActorLimb(actor: Actor): void {
    const names: BodyPart[] = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg']
    const visible = names
      .map((name) => actor.mesh.getObjectByName(name))
      .filter((part): part is THREE.Object3D => Boolean(part?.visible))
    if (visible.length === 0) return
    const limb = visible[Math.floor(this.generatedRngStreams.injury.next() * visible.length)]
    limb.visible = false
    characterPresenter(actor.mesh)?.setAppearance({ [limb.name as CharacterLimb]: 'missing' })
    creaturePresenter(actor.mesh)?.hideLimb(limb.name)
    this.createBloodBurst(
      actor.mesh.position.clone().add(new THREE.Vector3(0, 1.35, 0)),
      new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2),
      20,
      2,
      3,
    )
    const detached = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, limb.name.includes('Leg') ? 0.92 : 0.72, 0.28),
      this.artLibrary.createMaterial({
        color: this.allegianceColor(actor.allegiance),
        surface: 'cloth',
      }),
    )
    detached.position.copy(actor.mesh.position).add(new THREE.Vector3(0, 1.4, 0))
    detached.castShadow = true
    this.scene.add(detached)
    this.particles.push({
      mesh: detached,
      velocity: new THREE.Vector3((Math.random() - 0.5) * 4, 4.5, (Math.random() - 0.5) * 4),
      life: 1.3,
    })
  }

  private firstPartWithStatus<T extends BodyPart>(parts: T[], status: BodyState[T]): T | null {
    return parts.find((part) => this.body[part] === status) ?? null
  }

  private hasWounds(): boolean {
    const parts: BodyPart[] = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg', 'leftEye', 'rightEye']
    return parts.some((part) => this.body[part] === 'wounded')
  }

  private healWounds(): void {
    const parts: BodyPart[] = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg', 'leftEye', 'rightEye']
    for (const part of parts) {
      if (this.body[part] === 'wounded') this.body[part] = 'healthy'
    }
    characterPresenter(this.player)?.setAppearance(this.body)
  }

  private completeObjective(id: string): boolean {
    if (id === this.finale.identity.objectiveId && !isFinaleDefeated(this.finale.identity, this.finaleAuthority())) return false
    const objective = completeObjectiveEntry(this.objectives, id)
    if (!objective) return false
    this.callbacks.onNotice(describeObjectiveCompleted(objective.text), 'success')
    this.achievements.recordObjectiveCompleted()
    this.playSound('objective')
    // **Roadmap 2.1 — the road closing behind the choice.** Every other arm of this node's
    // fork is skipped here, which is the single write that turns 1.4's ordering into an
    // exclusive route. It happens *after* the completion and *before* the win check, so a
    // finale whose last outstanding prerequisite was the arm nobody took opens on the same
    // frame rather than a frame later.
    this.settleSkippedObjectives(id)
    if (this.doctrineEffects.threatWavesOnObjective && this.threatTier >= 2 && !this.ended) {
      // Roadmap 1.6 — «Устав дозора». The wave the clock is no longer throwing arrives here
      // instead, so the run's pressure is paced by what the player finishes rather than by how
      // long they have been out. Tier 1 is left alone for the same reason the scheduler leaves
      // it alone: a run that has neither closed a step nor been out three minutes is not a
      // wave's business. W2-1 — the wave is sized by the tier the run had *before* this
      // closure; the tier the closure earns arrives on the next frame, with its own line.
      const spawned = this.spawnThreatWave(this.elapsed)
      if (spawned > 0) {
        this.callbacks.onNotice(describeThreatWave(spawned, this.threatTier), 'warning')
        this.playSound('event')
      }
    }
    this.emitView(true)
    return true
  }

  /**
   * Roadmap 2.1 — closes the arms the player did not take, and cleans up after them.
   *
   * Three things have to happen together, or the skip is only half a decision: the
   * objective is marked, a contract already on the ground is taken off it, and the pin is
   * dropped if it was pointing at a road that no longer exists.
   */
  private settleSkippedObjectives(completedNodeId: string): void {
    const skipped = skipExclusiveAlternatives(
      this.generatedBlueprint.objectives[this.faction],
      this.objectives,
      completedNodeId,
    )
    for (const objective of skipped) {
      // A contract whose node was skipped is not failed — the player did not lose it, they
      // chose past it — but it must stop being live or its clock would announce a failure
      // for a road that is gone.
      const progress = getContractProgress(this.campaignContracts, objective.id)
      if (progress && isContractLive(progress.status)) {
        resolveContract(this.campaignContracts, objective.id, 'failed')
      }
      if (this.activeContractNodeId === objective.id) {
        const live = this.activeEvents.find(
          (event) => event.contractNodeId === objective.id,
        )
        if (live && live.state === 'active') live.state = 'failed'
        this.activeContractNodeId = null
      }
      if (this.campaignContracts.pinnedNodeId === objective.id) {
        this.campaignContracts.pinnedNodeId = null
      }
      this.callbacks.onNotice(describeObjectiveSkipped(objective.text), 'info')
    }
  }


  private endGame(result: 'victory' | 'defeat'): void {
    if (this.ended) return
    suspendFinale(this.finale)
    this.clearFinaleThreats()
    this.dropShield()
    this.cancelActiveEvents()
    this.clearTransientCombatFeedback()
    if (result === 'victory') this.settleActiveLoot('victory')
    else this.clearLootRuntime()
    this.generatedRunStatus = result
    this.runEnding = this.resolveRunEnding(result)
    this.campaignCompleted = result === 'victory'
    this.ended = true
    this.achievements.recordCampaignEnd(result, this.elapsed, Math.max(0, this.health))
    this.keys.clear()
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock()
    this.callbacks.onEnd(result)
    this.playSound(result === 'victory' ? 'victory' : 'defeat', {
      category: 'ui',
      intensity: 1,
    })
    this.musicOutcome = result
    this.audio.setMusicOutcome(result)
    this.audio.setEnded(true)
    this.emitView(true)
  }

  /**
   * The cause of death, from what the fight already recorded.
   *
   * `unknown` is a real answer: a defeat with no attributable last blow — a bleed started by
   * something long dead, a save from a build that recorded nothing — must say so rather than
   * pick a plausible killer.
   */
  private resolveRunEnding(result: 'victory' | 'defeat'): RunEndingState {
    if (result === 'victory') return { cause: 'objectives' }
    const role = this.lastPlayerDamageRole
    if (this.bledOut) return role ? { cause: 'bleeding', role } : { cause: 'bleeding' }
    if (!this.lastPlayerDamageAllegiance) return { cause: 'unknown' }
    const cause = this.lastPlayerDamageAllegiance === 'beast' ? 'beast' : 'faction'
    return role ? { cause, role } : { cause }
  }

  private emitView(force: boolean): void {
    const now = performance.now()
    if (!force && now - this.lastViewAt < 90) return
    this.lastViewAt = now
    const activeNode = this.getActiveGeneratedObjective()
    const activeSite = activeNode
      ? this.generatedWorld.getSitePosition(activeNode.siteId)
      : undefined
    const generatedCurrentRegionId = this.generatedWorld.getRegionIdAt(
      this.player.position.x,
      this.player.position.z,
    )
    const primary = this.primaryEvent
    const expeditionInput = this.buildExpeditionInput()
    const expedition = this.expeditionPlanner.buildView(expeditionInput)
    const caravanBeats = this.buildCaravanBeatsView(expedition)
    const view = buildGameView({
      faction: this.faction,
      blueprint: this.generatedBlueprint,
      bounds: this.generatedWorld.bounds,
      health: this.health,
      maxHealth: this.maxHealth,
      damageFlash: this.damageFlash,
      stamina: this.stamina,
      maxStamina: this.maxStamina,
      gold: this.gold,
      kills: this.kills,
      damage: this.damage,
      zone: this.zoneAtPosition(this.player.position.x, this.player.position.z),
      body: this.body,
      objectives: this.objectives,
      prompt: this.prompt,
      playerX: this.player.position.x,
      playerZ: this.player.position.z,
      playerHeading: this.cameraYaw,
      caravanX: this.caravan.position.x,
      caravanZ: this.caravan.position.z,
      worldMarkers: this.generatedWorld.getMarkers(),
      activeObjectiveSiteId: activeNode?.siteId ?? null,
      activeObjectiveSiteX: activeSite?.x ?? null,
      activeObjectiveSiteZ: activeSite?.z ?? null,
      activeObjectiveId: activeNode?.id ?? null,
      events: this.activeEvents.map((event) => ({
        markerId: event.markerId,
        markerX: event.markerPos.x,
        markerZ: event.markerPos.z,
        title: event.title,
      })),
      actors: this.doctrineEffects.scoutedHorizon
        ? // Roadmap 1.6 — «Устав следопыта» buys the horizon with the bodies. The list is
          // emptied here rather than filtered inside `buildMapMarkers`, so the marker
          // builder keeps one rule and the doctrine keeps one place to be true.
          []
        : this.actors
            .filter((actor) => actor.alive)
            .map((actor) => ({
              id: actor.id,
              x: actor.mesh.position.x,
              z: actor.mesh.position.z,
              // §5.3 — the matrix decides the colour. Beasts get their own so a pack never
              // reads as somebody's soldiers, and anything we have no quarrel with is neutral.
              kind:
                actor.allegiance === 'beast'
                  ? ('beast' as const)
                  : this.playerRelationTo(actor) === 'hostile'
                    ? ('enemy' as const)
                    : this.playerRelationTo(actor) === 'friendly'
                      ? ('ally' as const)
                      : ('neutral' as const),
            })),
      chronicleRegions: this.chronicleRegions,
      discoveredRegionIds: new Set(
        this.generatedWorld.discoveredRegionIds.map(String),
      ),
      contestedRegionIds: this.chronicleContestedRegionIds,
      currentRegionId:
        generatedCurrentRegionId === undefined
          ? undefined
          : String(generatedCurrentRegionId),
      chronicle: this.buildChronicleFeed(),
      rumours: expeditionInput.rumours,
      contracts: expeditionInput.contracts,
      doctrines: buildDoctrineView(this.doctrines, this.generatedBlueprint.seed),
      expedition,
      caravanBeats,
      caravanLoot: this.buildCaravanLootCue(),
      finale: buildFinaleView(this.finale, this.finaleRelevant()),
      shopPriceMultiplier: this.activeShopPriceMultiplier,
      squad: this.actors.filter((actor) => isSquadMember(actor, this.faction)).length,
      squadCommand: this.buildLiveSquadCommandView(),
      squadResource: this.buildLiveSquadResourceView(),
      elapsed: this.elapsed,
      pointerLocked: document.pointerLockElement === this.renderer.domElement,
      paused: this.paused,
      ended: this.ended,
      caravanCooldown: this.caravanCooldown,
      shieldActive: this.shieldActive,
      abilityCooldown: this.abilityCooldown,
      bowAiming: this.bowAiming,
      melee: this.melee,
      combatMastery: this.combatMastery,
      cameraMode: document.pointerLockElement === this.renderer.domElement
        ? 'locked' : this.pointerFallback ? 'drag' : 'capture',
      inputBlocked: isEditableGameplayTarget(document.activeElement),
      campaignCompleted: this.campaignCompleted,
      threatTier: this.threatTier,
      upgrades: this.upgrades,
      lootToast: this.lootToast,
      activeEvent: primary
        ? {
            id: primary.id,
            kind: primary.kind,
            title: primary.title,
            description: primary.description,
            tone: primary.tone,
            progress: primary.progress,
            target: primary.target,
            payout: this.buildEventPayout(primary),
            ...(primary.timer === null
              ? {}
              : { timeRemaining: Math.max(0, primary.timer) }),
          }
        : null,
    })
    this.callbacks.onView(view)
    const expeditionNotice = this.expeditionPlanner.takeNotice()
    if (expeditionNotice) this.callbacks.onNotice(describeExpeditionNotice(expeditionNotice), 'warning')
    // After the HUD has the frame, so a hint can never describe a state the player has not
    // been shown yet. Skipped once the run is over: the end screen owns that moment.
    if (!this.ended) this.hints.observe(view)
  }

  private stableSeed(value: string): number {
    let seed = 104729
    for (const character of value) {
      seed = (seed * 31 + character.charCodeAt(0)) % 2147483647
    }
    return Math.max(1, seed)
  }

  private createLootMaterials(): Record<LootRarity, LootRarityMaterials> {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    const context = canvas.getContext('2d')
    if (context) {
      context.translate(32, 32)
      context.fillStyle = '#ffffff'
      context.beginPath()
      for (let point = 0; point < 16; point += 1) {
        const angle = -Math.PI / 2 + (point * Math.PI) / 8
        const radius = point % 2 === 0 ? 29 : 11
        const x = Math.cos(angle) * radius
        const y = Math.sin(angle) * radius
        if (point === 0) context.moveTo(x, y)
        else context.lineTo(x, y)
      }
      context.closePath()
      context.fill()
    }
    const starTexture = new THREE.CanvasTexture(canvas)
    starTexture.colorSpace = THREE.SRGBColorSpace
    this.generatedTextures.set('loot-starburst', starTexture)

    const colors: Record<LootRarity, THREE.Color> = {
      common: this.palette.text.clone(),
      uncommon: this.palette.success.clone(),
      rare: this.palette.link.clone(),
      legendary: this.palette.warning.clone(),
    }
    const create = (rarity: LootRarity): LootRarityMaterials => ({
      token: new THREE.MeshBasicMaterial({
        color: colors[rarity],
        toneMapped: false,
      }),
      beam: new THREE.MeshBasicMaterial({
        color: colors[rarity],
        transparent: true,
        opacity: 1,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
      ring: new THREE.MeshBasicMaterial({
        color: colors[rarity],
        transparent: true,
        opacity: 1,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
      star: new THREE.SpriteMaterial({
        color: colors[rarity],
        map: starTexture,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        toneMapped: false,
      }),
    })
    return {
      common: create('common'),
      uncommon: create('uncommon'),
      rare: create('rare'),
      legendary: create('legendary'),
    }
  }

  private initializeLootPool(): void {
    const coinGeometry = new THREE.CylinderGeometry(0.28, 0.28, 0.12, 8)
    const medicineGeometry = new THREE.OctahedronGeometry(0.34, 0)
    const medicineCrossGeometry = new THREE.BoxGeometry(0.12, 0.5, 0.08)
    const whetstoneGeometry = new THREE.DodecahedronGeometry(0.3, 0)
    const beamGeometry = new THREE.PlaneGeometry(0.34, 1)
    const ringGeometry = new THREE.RingGeometry(0.62, 0.78, 32)
    const outerRingGeometry = new THREE.RingGeometry(0.94, 1.05, 32)
    const ringSegmentGeometry = new THREE.BoxGeometry(0.46, 0.035, 0.11)
    const burstGeometry = new THREE.OctahedronGeometry(0.09, 0)
    const placeholderReward: LootReward = {
      kind: 'coins',
      rarity: 'common',
      amount: 0,
      label: 'Звонкая мелочь',
    }

    for (let index = 0; index < LOOT_MAX_ACTIVE; index += 1) {
      const root = new THREE.Group()
      root.name = `loot-pickup-${index}`
      root.visible = false
      const display = new THREE.Group()
      const tokenRoot = new THREE.Group()
      tokenRoot.position.y = 0.24
      display.add(tokenRoot)
      root.add(display)

      const coins = new THREE.Group()
      const coin = new THREE.Mesh(coinGeometry, this.lootMaterials.common.token)
      coin.rotation.z = Math.PI / 2
      coins.add(coin)

      const medicine = new THREE.Group()
      const vial = new THREE.Mesh(medicineGeometry, this.lootMaterials.common.token)
      const crossVertical = new THREE.Mesh(
        medicineCrossGeometry,
        this.lootMaterials.common.token,
      )
      const crossHorizontal = new THREE.Mesh(
        medicineCrossGeometry,
        this.lootMaterials.common.token,
      )
      crossVertical.position.z = 0.25
      crossHorizontal.position.z = 0.25
      crossHorizontal.rotation.z = Math.PI / 2
      medicine.add(vial, crossVertical, crossHorizontal)

      const whetstone = new THREE.Group()
      const stone = new THREE.Mesh(whetstoneGeometry, this.lootMaterials.common.token)
      stone.scale.set(1.65, 0.72, 0.72)
      stone.rotation.z = -0.2
      whetstone.add(stone)

      const tokens: Record<LootRewardKind, THREE.Group> = {
        coins,
        medicine,
        whetstone,
      }
      tokenRoot.add(coins, medicine, whetstone)

      const beamA = new THREE.Mesh(beamGeometry, this.lootMaterials.common.beam)
      const beamB = new THREE.Mesh(beamGeometry, this.lootMaterials.common.beam)
      beamB.rotation.y = Math.PI / 2
      this.bindLootOpacity(beamA)
      this.bindLootOpacity(beamB)
      display.add(beamA, beamB)

      const smoothRing = new THREE.Mesh(
        ringGeometry,
        this.lootMaterials.common.ring,
      )
      smoothRing.rotation.x = -Math.PI / 2
      smoothRing.position.y = -LOOT_Y + 0.04
      this.bindLootOpacity(smoothRing)
      display.add(smoothRing)

      const segmentedRing = new THREE.Group()
      segmentedRing.position.y = -LOOT_Y + 0.04
      for (let segment = 0; segment < 8; segment += 1) {
        const angle = (segment / 8) * TWO_PI
        const mesh = new THREE.Mesh(
          ringSegmentGeometry,
          this.lootMaterials.common.ring,
        )
        mesh.position.set(Math.cos(angle) * 0.72, 0, Math.sin(angle) * 0.72)
        mesh.rotation.y = -angle
        this.bindLootOpacity(mesh)
        segmentedRing.add(mesh)
      }
      display.add(segmentedRing)

      const outerRing = new THREE.Mesh(
        outerRingGeometry,
        this.lootMaterials.common.ring,
      )
      outerRing.rotation.x = -Math.PI / 2
      outerRing.position.y = -LOOT_Y + 0.045
      this.bindLootOpacity(outerRing)
      display.add(outerRing)

      const starburst = new THREE.Sprite(this.lootMaterials.common.star)
      this.bindLootOpacity(starburst)
      display.add(starburst)

      this.scene.add(root)
      this.lootPickups.push({
        root,
        display,
        tokenRoot,
        tokens,
        beams: [beamA, beamB],
        smoothRing,
        segmentedRing,
        outerRing,
        starburst,
        reward: placeholderReward,
        state: 'burst',
        velocity: new THREE.Vector3(),
        age: 0,
        idleAge: 0,
        active: false,
        serial: 0,
      })
    }

    for (let index = 0; index < LOOT_COLLECTION_BURST_COUNT; index += 1) {
      const root = new THREE.Group()
      root.name = `loot-collection-burst-${index}`
      root.visible = false
      const shards: THREE.Mesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial>[] = []
      const directions: THREE.Vector3[] = []
      for (let shardIndex = 0; shardIndex < 7; shardIndex += 1) {
        const angle = (shardIndex / 7) * TWO_PI
        const shard = new THREE.Mesh(
          burstGeometry,
          this.lootMaterials.common.ring,
        )
        this.bindLootOpacity(shard)
        shards.push(shard)
        directions.push(
          new THREE.Vector3(
            Math.cos(angle),
            0.45 + (shardIndex % 2) * 0.28,
            Math.sin(angle),
          ).normalize(),
        )
        root.add(shard)
      }
      this.scene.add(root)
      this.lootCollectionBursts.push({
        root,
        shards,
        directions,
        active: false,
        age: 0,
        serial: 0,
      })
    }
  }

  private bindLootOpacity(object: THREE.Object3D): void {
    object.userData.lootOpacity = 1
    object.onBeforeRender = (
      _renderer,
      _scene,
      _camera,
      _geometry,
      material,
    ) => {
      if (
        material instanceof THREE.MeshBasicMaterial ||
        material instanceof THREE.SpriteMaterial
      ) {
        material.opacity = object.userData.lootOpacity as number
      }
    }
  }

  private trySpawnKillLoot(actor: Actor, deathPosition: THREE.Vector3): void {
    if (actor.role !== 'commander' && this.lootRng() >= LOOT_DROP_CHANCE) return
    const minimumRarity: LootRarity =
      actor.role === 'commander' ? 'rare' : 'common'
    this.spawnLoot(this.rollLootReward(minimumRarity), deathPosition)
  }

  private spawnEventLoot(event: WorldEvent): void {
    const tier = WORLD_EVENT_REWARDS[event.kind].loot
    // A located event was won where it stood, so its spoils stay there.
    const position =
      tier === 'legendary' || event.anchor === 'located' ? event.markerPos : this.player.position
    this.spawnLoot(this.rollLootReward(tier), position)
  }

  private rollLootReward(minimumRarity: LootRarity): LootReward {
    const rarity = this.rollLootRarity(minimumRarity)
    let kinds: LootRewardKind[]
    if (rarity === 'common') {
      kinds = ['coins']
    } else if (rarity === 'uncommon') {
      kinds = ['coins', 'medicine']
    } else {
      kinds =
        this.damage >= LOOT_DAMAGE_CAP
          ? ['coins', 'medicine']
          : ['coins', 'medicine', 'whetstone']
    }
    const kind = kinds[Math.floor(this.lootRng() * kinds.length)]
    let amount: number
    if (rarity === 'legendary') {
      amount = kind === 'coins' ? 70 : kind === 'medicine' ? 45 : 2
    } else if (rarity === 'rare') {
      amount =
        kind === 'coins'
          ? this.rollLootInteger(28, 42)
          : kind === 'medicine'
            ? this.rollLootInteger(24, 32)
            : 1
    } else if (rarity === 'uncommon') {
      amount =
        kind === 'coins'
          ? this.rollLootInteger(12, 20)
          : this.rollLootInteger(12, 18)
    } else {
      amount = this.rollLootInteger(5, 10)
    }
    const labels: Record<LootRewardKind, string> = {
      coins: 'Звонкая мелочь',
      medicine: 'Пузырёк знахаря',
      whetstone: 'Точильный камень',
    }
    return { kind, rarity, amount, label: labels[kind] }
  }

  private rollLootRarity(minimumRarity: LootRarity): LootRarity {
    const roll = this.lootRng()
    const rolled: LootRarity =
      roll < 0.62
        ? 'common'
        : roll < 0.89
          ? 'uncommon'
          : roll < 0.98
            ? 'rare'
            : 'legendary'
    return LOOT_RARITY_RANK[rolled] < LOOT_RARITY_RANK[minimumRarity]
      ? minimumRarity
      : rolled
  }

  private rollLootInteger(min: number, max: number): number {
    return min + Math.floor(this.lootRng() * (max - min + 1))
  }

  private spawnLoot(reward: LootReward, position: THREE.Vector3): void {
    const pickup = this.acquireLootPickup()
    pickup.reward = reward
    pickup.state = 'burst'
    pickup.age = 0
    pickup.idleAge = 0
    pickup.active = true
    pickup.serial = ++this.lootSequence
    pickup.root.position.set(
      position.x,
      Math.max(
        this.groundHeightAt(position.x, position.z) + LOOT_Y,
        position.y + 0.4,
      ),
      position.z,
    )
    const angle = this.lootRng() * TWO_PI
    const radialSpeed = 0.8 + this.lootRng() * 1.25
    pickup.velocity.set(
      Math.cos(angle) * radialSpeed,
      2.4 + this.lootRng() * 1.2,
      Math.sin(angle) * radialSpeed,
    )
    pickup.root.visible = true
    this.configureLootVisual(pickup)
    this.playSound('lootReveal', {
      position: pickup.root.position,
      intensity: (LOOT_RARITY_RANK[reward.rarity] + 1) / 4,
      variantSeed: pickup.serial,
    })
  }

  private acquireLootPickup(): LootPickup {
    const inactive = this.lootPickups.find((pickup) => !pickup.active)
    if (inactive) return inactive

    let candidate: LootPickup | null = null
    for (const pickup of this.lootPickups) {
      if (
        pickup.reward.rarity === 'common' &&
        (!candidate ||
          candidate.reward.rarity !== 'common' ||
          pickup.serial < candidate.serial)
      ) {
        candidate = pickup
      }
    }
    if (!candidate) {
      for (const pickup of this.lootPickups) {
        if (
          !candidate ||
          LOOT_RARITY_RANK[pickup.reward.rarity] <
            LOOT_RARITY_RANK[candidate.reward.rarity] ||
          (pickup.reward.rarity === candidate.reward.rarity &&
            pickup.serial < candidate.serial)
        ) {
          candidate = pickup
        }
      }
    }
    if (!candidate) throw new Error('Korovany: loot pool is unexpectedly empty.')
    this.collectLoot(candidate, 'pool')
    return candidate
  }

  private configureLootVisual(pickup: LootPickup): void {
    const { rarity, kind } = pickup.reward
    const materials = this.lootMaterials[rarity]
    const beamHeight = LOOT_BEAM_HEIGHT[rarity]
    pickup.root.scale.setScalar(1)
    pickup.display.scale.setScalar(1)
    pickup.tokenRoot.position.y = 0.24
    pickup.tokenRoot.rotation.set(0, 0, 0)
    pickup.tokenRoot.scale.setScalar(0.2)
    for (const [tokenKind, token] of Object.entries(pickup.tokens)) {
      token.visible = tokenKind === kind
      token.traverse((object) => {
        if (!(object instanceof THREE.Mesh) || StylizedArtLibrary.isOutlineShell(object)) return
        object.material = materials.token
      })
    }
    for (const beam of pickup.beams) {
      beam.material = materials.beam
      beam.position.y = beamHeight * 0.5
      beam.scale.set(1, beamHeight, 1)
      beam.userData.lootOpacity = 0
      beam.visible = true
    }
    pickup.smoothRing.material = materials.ring
    pickup.outerRing.material = materials.ring
    pickup.segmentedRing.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || StylizedArtLibrary.isOutlineShell(object)) return
      object.material = materials.ring
    })
    pickup.smoothRing.visible = rarity !== 'uncommon'
    pickup.segmentedRing.visible = rarity === 'uncommon'
    pickup.outerRing.visible = rarity === 'rare' || rarity === 'legendary'
    pickup.smoothRing.scale.setScalar(1)
    pickup.segmentedRing.scale.setScalar(1)
    pickup.outerRing.scale.setScalar(1)
    this.setLootRingOpacity(pickup, 0)
    pickup.starburst.material = materials.star
    pickup.starburst.position.set(0, beamHeight + 0.45, 0)
    pickup.starburst.scale.setScalar(rarity === 'legendary' ? 0.95 : 0)
    pickup.starburst.visible = rarity === 'legendary'
    pickup.starburst.userData.lootOpacity = 0
  }

  private updateLoot(delta: number): void {
    if (this.lootToast && this.elapsed >= this.lootToastExpiresAt) {
      this.lootToast = null
      this.lootToastExpiresAt = 0
      this.emitView(true)
    }
    this.updateLootCollectionBursts(delta)

    for (const pickup of this.lootPickups) {
      if (!pickup.active) continue
      pickup.age += delta
      const phase = pickup.serial * 2.399963229728653
      const motion = this.reducedMotion ? 0 : Math.sin(this.elapsed * 2.7 + phase)
      pickup.tokenRoot.position.y = 0.24 + motion * 0.07
      if (!this.reducedMotion) pickup.tokenRoot.rotation.y += delta * 1.7

      if (pickup.state === 'burst') {
        pickup.velocity.y -= 9.5 * delta
        pickup.root.position.addScaledVector(pickup.velocity, delta)
        const burstProgress = THREE.MathUtils.clamp(
          pickup.age / LOOT_BURST_TIME,
          0,
          1,
        )
        pickup.tokenRoot.scale.setScalar(
          THREE.MathUtils.lerp(0.2, 1, smoothstep(0, 1, burstProgress)),
        )
        const lootGround =
          this.groundHeightAt(
            pickup.root.position.x,
            pickup.root.position.z,
          ) + LOOT_Y
        if (pickup.root.position.y <= lootGround || pickup.age >= LOOT_BURST_TIME) {
          pickup.root.position.y = lootGround
          pickup.velocity.set(0, 0, 0)
          pickup.state = 'idle'
          pickup.idleAge = 0
          pickup.tokenRoot.scale.setScalar(1)
        }
      } else {
        pickup.tokenRoot.scale.setScalar(1)
        pickup.idleAge += delta
      }

      const reveal =
        pickup.state === 'burst'
          ? 0
          : THREE.MathUtils.clamp(pickup.idleAge / 0.12, 0, 1)
      for (const beam of pickup.beams) beam.userData.lootOpacity = reveal * 0.32
      this.setLootRingOpacity(pickup, reveal * 0.82)
      pickup.starburst.userData.lootOpacity = reveal * 0.95
      this.updateLootPulse(pickup, phase)

      if (pickup.state === 'idle') {
        const dx = pickup.root.position.x - this.player.position.x
        const dz = pickup.root.position.z - this.player.position.z
        if (
          dx * dx + dz * dz <= LOOT_MAGNET_RADIUS * LOOT_MAGNET_RADIUS ||
          pickup.age >= LOOT_FORCE_MAGNET_AGE
        ) {
          pickup.state = 'magnet'
        }
      }
      if (pickup.state !== 'magnet' || this.health <= 0) continue

      this.lootTarget.copy(this.player.position)
      this.lootTarget.y += 1.25
      this.lootDirection.copy(this.lootTarget).sub(pickup.root.position)
      let distance = this.lootDirection.length()
      if (distance <= LOOT_COLLECT_RADIUS) {
        this.collectLoot(pickup, 'magnet')
        continue
      }
      this.lootDirection.multiplyScalar(1 / Math.max(distance, 0.0001))
      pickup.velocity.addScaledVector(
        this.lootDirection,
        LOOT_MAGNET_ACCEL * delta,
      )
      pickup.velocity.multiplyScalar(Math.exp(-3.2 * delta))
      pickup.velocity.clampLength(0, LOOT_MAGNET_MAX_SPEED)
      pickup.root.position.addScaledVector(pickup.velocity, delta)
      this.lootDirection.copy(this.lootTarget).sub(pickup.root.position)
      distance = this.lootDirection.length()
      if (distance <= LOOT_COLLECT_RADIUS) this.collectLoot(pickup, 'magnet')
    }
  }

  private updateLootPulse(pickup: LootPickup, phase: number): void {
    pickup.display.scale.setScalar(1)
    pickup.smoothRing.scale.setScalar(1)
    pickup.segmentedRing.scale.setScalar(1)
    pickup.outerRing.scale.setScalar(1)
    for (const beam of pickup.beams) beam.scale.x = 1
    if (this.reducedMotion || pickup.reward.rarity === 'common') return

    const pulse = Math.sin(this.elapsed * 2.3 + phase)
    if (pickup.reward.rarity === 'uncommon') {
      pickup.segmentedRing.scale.setScalar(1 + pulse * 0.055)
    } else if (pickup.reward.rarity === 'rare') {
      pickup.smoothRing.scale.setScalar(1 + pulse * 0.07)
      pickup.outerRing.scale.setScalar(1 - pulse * 0.07)
    } else {
      const strongPulse = 1 + Math.max(0, pulse) * 0.12
      pickup.smoothRing.scale.setScalar(strongPulse)
      pickup.outerRing.scale.setScalar(2 - strongPulse)
      for (const beam of pickup.beams) beam.scale.x = strongPulse
    }
  }

  private setLootRingOpacity(pickup: LootPickup, opacity: number): void {
    pickup.smoothRing.userData.lootOpacity = opacity
    pickup.outerRing.userData.lootOpacity = opacity
    pickup.segmentedRing.traverse((object) => {
      if (object instanceof THREE.Mesh) object.userData.lootOpacity = opacity
    })
  }

  private collectLoot(
    pickup: LootPickup,
    reason: LootCollectionReason,
  ): void {
    if (!pickup.active) return
    void reason
    const reward = pickup.reward
    pickup.active = false
    this.spawnLootCollectionBurst(pickup.root.position, reward.rarity)
    pickup.root.visible = false
    pickup.velocity.set(0, 0, 0)
    pickup.age = 0
    pickup.idleAge = 0
    const detail = this.applyLootReward(reward)
    this.playSound('lootCollect', {
      position: pickup.root.position,
      intensity: (LOOT_RARITY_RANK[reward.rarity] + 1) / 4,
      variantSeed: pickup.serial,
    })
    this.lootToast = {
      id: ++this.lootToastSequence,
      rarity: reward.rarity,
      title: reward.label,
      detail,
    }
    this.lootToastExpiresAt = this.elapsed + LOOT_TOAST_TIME
    this.emitView(true)
  }

  private applyLootReward(reward: LootReward): string {
    if (reward.kind === 'coins') {
      this.gold += reward.amount
      this.achievements.recordGoldEarned(reward.amount)
      return `+${reward.amount} золота`
    }
    if (reward.kind === 'medicine') {
      if (this.health >= this.maxHealth) {
        const convertedGold = Math.ceil(reward.amount / 2)
        this.gold += convertedGold
        this.achievements.recordGoldEarned(convertedGold)
        return `Полное здоровье: +${convertedGold} золота`
      }
      const before = Math.ceil(this.health)
      this.health = Math.min(this.maxHealth, this.health + reward.amount)
      return `Здоровье ${before} -> ${Math.ceil(this.health)}`
    }

    const before = this.damage
    const usable = Math.min(
      reward.amount,
      Math.max(0, LOOT_DAMAGE_CAP - this.damage),
    )
    const unused = reward.amount - usable
    this.damage += usable
    const convertedGold = unused * 25
    if (convertedGold > 0) {
      this.gold += convertedGold
      this.achievements.recordGoldEarned(convertedGold)
    }
    if (usable > 0 && convertedGold > 0) {
      return `Урон ${before} -> ${this.damage}; излишек +${convertedGold} золота`
    }
    if (usable > 0) return `Урон ${before} -> ${this.damage}`
    return `Предел урона ${this.damage}: +${convertedGold} золота`
  }

  private spawnLootCollectionBurst(
    position: THREE.Vector3,
    rarity: LootRarity,
  ): void {
    let burst = this.lootCollectionBursts.find((entry) => !entry.active)
    if (!burst) {
      burst = this.lootCollectionBursts.reduce((oldest, entry) =>
        entry.serial < oldest.serial ? entry : oldest,
      )
    }
    burst.active = true
    burst.age = 0
    burst.serial = ++this.lootBurstSequence
    burst.root.position.copy(position)
    burst.root.visible = true
    const material = this.lootMaterials[rarity].ring
    for (const shard of burst.shards) {
      shard.material = material
      shard.position.set(0, 0, 0)
      shard.scale.setScalar(1)
      shard.userData.lootOpacity = 1
    }
  }

  private updateLootCollectionBursts(delta: number): void {
    for (const burst of this.lootCollectionBursts) {
      if (!burst.active) continue
      burst.age += delta
      if (burst.age >= LOOT_COLLECTION_BURST_TIME) {
        burst.active = false
        burst.root.visible = false
        continue
      }
      const progress = burst.age / LOOT_COLLECTION_BURST_TIME
      const distance = progress * 1.65
      const scale = 1 - progress * 0.65
      for (let index = 0; index < burst.shards.length; index += 1) {
        const shard = burst.shards[index]
        shard.position.copy(burst.directions[index]).multiplyScalar(distance)
        shard.position.y -= progress * progress * 0.7
        shard.rotation.x += delta * 5
        shard.rotation.y += delta * 7
        shard.scale.setScalar(scale)
        shard.userData.lootOpacity = 1 - progress
      }
    }
  }

  private settleActiveLoot(reason: Extract<LootCollectionReason, 'save' | 'victory'>): void {
    while (true) {
      let oldest: LootPickup | null = null
      for (const pickup of this.lootPickups) {
        if (pickup.active && (!oldest || pickup.serial < oldest.serial)) {
          oldest = pickup
        }
      }
      if (!oldest) return
      this.collectLoot(oldest, reason)
    }
  }

  private clearLootRuntime(): void {
    for (const pickup of this.lootPickups) {
      pickup.active = false
      pickup.root.visible = false
      pickup.velocity.set(0, 0, 0)
      pickup.age = 0
      pickup.idleAge = 0
    }
    for (const burst of this.lootCollectionBursts) {
      burst.active = false
      burst.root.visible = false
      burst.age = 0
    }
    this.lootToast = null
    this.lootToastExpiresAt = 0
  }

  private setupLights(): void {
    this.hemisphere = new THREE.HemisphereLight(
      this.palette.worldSky,
      this.palette.worldAmbientGround,
      1.65,
    )
    this.scene.add(this.hemisphere)
    this.sun = new THREE.DirectionalLight(this.palette.worldSun, 2.65)
    this.sun.position.set(
      this.player.position.x - 35,
      58,
      this.player.position.z + 24,
    )
    this.sun.castShadow = true
    const mapSize = this.visualPolicy.mode === 'enhanced' ? this.visualPolicy.shadows.mapSize : SHADOW_MAP_SIZE
    this.sun.shadow.mapSize.set(mapSize, mapSize)
    // The old frustum was +/-85 at the same map size. Nothing outside the streamed
    // neighbourhood ever needed a shadow, and halving the extent roughly triples the
    // texel density on the things that do.
    this.sun.shadow.camera.left = -SHADOW_FRUSTUM_HALF_EXTENT
    this.sun.shadow.camera.right = SHADOW_FRUSTUM_HALF_EXTENT
    this.sun.shadow.camera.top = SHADOW_FRUSTUM_HALF_EXTENT
    this.sun.shadow.camera.bottom = -SHADOW_FRUSTUM_HALF_EXTENT
    this.sun.shadow.camera.near = 1
    this.sun.shadow.camera.far = 160
    // Tighter texels expose acne; a normal-space bias fixes it without the peter
    // panning a large constant depth bias would cause.
    this.sun.shadow.bias = -0.0006
    this.sun.shadow.normalBias = 0.028
    this.sun.shadow.radius = SHADOW_SOFTNESS_RADIUS
    this.sun.target.position.set(
      this.player.position.x,
      0,
      this.player.position.z,
    )
    this.scene.add(this.sun, this.sun.target)

    // A back-rim light is what separates a silhouette from the sky it stands
    // against. It never casts shadows and it never moves independently: it is the
    // sun's opposite, cooled towards the sky, so the day/night keyframes stay the
    // single authority over what time it is.
    this.rimLight = new THREE.DirectionalLight(this.palette.worldSky, RIM_LIGHT_BASE)
    this.rimLight.castShadow = false
    this.rimLight.position.set(
      this.player.position.x + 30,
      34,
      this.player.position.z - 26,
    )
    this.rimLight.target.position.set(
      this.player.position.x,
      0,
      this.player.position.z,
    )
    this.scene.add(this.rimLight, this.rimLight.target)

    // §5D — one light for every torch in the world, which is the whole reason torches
    // are affordable. It follows the nearest bearer; see `updateTorches`.
    this.torchLight = new THREE.PointLight(this.palette.warning, 0, TORCH_LIGHT_RANGE, 2)
    this.torchLight.visible = false
    this.scene.add(this.torchLight)
  }

  private createDecalTexture(kind: DecalKind): THREE.CanvasTexture {
    const key = `decal-${kind}`
    const cached = this.generatedTextures.get(key)
    if (cached) return cached

    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    const context = canvas.getContext('2d')
    if (!context) throw new Error(`Could not create procedural decal texture: ${kind}`)
    const random = seededRandom(kind === 'blood' ? 2701 : 4903)

    if (kind === 'blood') {
      context.fillStyle = '#820018'
      context.globalAlpha = 0.92
      context.beginPath()
      context.ellipse(32, 32, 19, 16, 0.3, 0, TWO_PI)
      context.fill()
      for (let index = 0; index < 30; index += 1) {
        const angle = random() * TWO_PI
        const distance = random() * 23
        context.fillStyle = index % 4 === 0 ? '#ff3158' : index % 3 === 0 ? '#b00020' : '#780016'
        context.globalAlpha = 0.42 + random() * 0.5
        context.beginPath()
        context.ellipse(
          32 + Math.cos(angle) * distance,
          32 + Math.sin(angle) * distance,
          3 + random() * 11,
          2 + random() * 8,
          angle,
          0,
          TWO_PI,
        )
        context.fill()
      }
      for (let index = 0; index < 18; index += 1) {
        context.fillStyle = index % 3 === 0 ? '#ff5f7a' : '#8f001b'
        context.globalAlpha = 0.5 + random() * 0.42
        context.beginPath()
        context.arc(
          3 + random() * 58,
          3 + random() * 58,
          0.9 + random() * 2.8,
          0,
          TWO_PI,
        )
        context.fill()
      }
    } else {
      const gradient = context.createRadialGradient(32, 32, 5, 32, 32, 30)
      gradient.addColorStop(0, 'rgba(12, 10, 8, 0.16)')
      gradient.addColorStop(0.48, 'rgba(18, 14, 10, 0.54)')
      gradient.addColorStop(0.72, 'rgba(6, 5, 4, 0.72)')
      gradient.addColorStop(1, 'rgba(6, 5, 4, 0)')
      context.fillStyle = gradient
      context.fillRect(0, 0, 64, 64)
      context.fillStyle = '#080706'
      for (let index = 0; index < 28; index += 1) {
        const angle = random() * TWO_PI
        const distance = 12 + random() * 18
        context.globalAlpha = 0.08 + random() * 0.18
        context.beginPath()
        context.arc(
          32 + Math.cos(angle) * distance,
          32 + Math.sin(angle) * distance,
          1 + random() * 3.5,
          0,
          TWO_PI,
        )
        context.fill()
      }
    }
    context.globalAlpha = 1

    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.magFilter = THREE.LinearFilter
    texture.minFilter = THREE.LinearMipmapLinearFilter
    this.generatedTextures.set(key, texture)
    return texture
  }


  private createLegacySky(): THREE.MeshBasicMaterial {
    const canvas = document.createElement('canvas')
    canvas.width = 8
    canvas.height = 256
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not create sky texture')
    const gradient = context.createLinearGradient(0, 0, 0, canvas.height)
    // Four stops instead of three: zenith, upper sky, a horizon glow that carries the
    // sun colour, and the fog band the world dissolves into. The glow stop is what
    // makes the sky read as painted rather than as a flat vertical wash.
    const zenith = mix(this.palette.worldSky, this.palette.bg, 0.24)
    const horizonGlow = mix(this.palette.worldHorizon, this.palette.worldSun, 0.34)
    gradient.addColorStop(0, zenith.getStyle())
    gradient.addColorStop(0.42, this.palette.worldSky.getStyle())
    gradient.addColorStop(0.7, this.palette.worldHorizon.getStyle())
    gradient.addColorStop(0.86, horizonGlow.getStyle())
    gradient.addColorStop(1, this.palette.worldFog.getStyle())
    context.fillStyle = gradient
    context.fillRect(0, 0, canvas.width, canvas.height)
    // A one-value dither across the 256-pixel ramp. Without it a smooth sky bands
    // into visible stripes on a wide display, which no amount of tone mapping hides.
    const skyDither = seededRandom(4177)
    context.globalAlpha = 0.05
    for (let row = 0; row < canvas.height; row += 1) {
      context.fillStyle = skyDither() > 0.5 ? '#ffffff' : '#000000'
      context.fillRect(0, row, canvas.width, 1)
    }
    context.globalAlpha = 1
    const skyTexture = new THREE.CanvasTexture(canvas)
    skyTexture.colorSpace = THREE.SRGBColorSpace
    skyTexture.minFilter = THREE.LinearFilter
    skyTexture.magFilter = THREE.LinearFilter
    this.generatedTextures.set('sky-gradient', skyTexture)

    return new THREE.MeshBasicMaterial({
      map: skyTexture,
      color: this.dayNightKeyframes.day.skyTint,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  }

  private createAtmosphere(): void {
    this.atmosphereRoot = new THREE.Group()
    this.atmosphereRoot.name = 'atmosphere'
    this.atmosphereRoot.position.set(this.player.position.x, 0, this.player.position.z)
    this.scene.add(this.atmosphereRoot)
    const enhanced = this.visualPolicy.mode === 'enhanced'
    this.skyMaterial = enhanced ? new PaintedSky() : this.createLegacySky()
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(178, 32, 18),
      this.skyMaterial,
    )
    sky.name = 'atmosphere-sky'
    if (enhanced) sky.renderOrder = 100
    this.atmosphereRoot.add(sky)

    this.sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(6, 16, 12),
      new THREE.MeshBasicMaterial({
        color: this.palette.worldSun,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    )
    this.sunDisc.position.set(-88, 74, -112)
    this.sunDisc.name = 'atmosphere-sun'
    this.atmosphereRoot.add(this.sunDisc)

    this.moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 16, 12),
      new THREE.MeshBasicMaterial({
        color: enhanced ? new THREE.Color(0xe4f4ff).multiplyScalar(1.65) : mix(this.palette.worldSun, this.palette.worldSky, 0.58),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      }),
    )
    this.atmosphereRoot.add(this.moonDisc)
    this.moonDisc.name = 'atmosphere-moon'

    const starPositions = new Float32Array(STAR_COUNT * 3)
    const starRandom = seededRandom(1947)
    for (let index = 0; index < STAR_COUNT; index += 1) {
      const azimuth = starRandom() * TWO_PI
      const altitude = 0.12 + starRandom() * 1.25
      const radius = 158 + starRandom() * 10
      const horizontalRadius = Math.cos(altitude) * radius
      const offset = index * 3
      starPositions[offset] = Math.cos(azimuth) * horizontalRadius
      starPositions[offset + 1] = Math.sin(altitude) * radius
      starPositions[offset + 2] = Math.sin(azimuth) * horizontalRadius
    }
    const starGeometry = new THREE.BufferGeometry()
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
    this.stars = new THREE.Points(
      starGeometry,
      new THREE.PointsMaterial({
        color: mix(this.palette.worldSun, this.palette.worldSky, 0.35),
        size: 0.85,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      }),
    )
    this.stars.frustumCulled = false
    this.stars.name = 'atmosphere-stars'
    this.atmosphereRoot.add(this.stars)

    if (enhanced) {
      if (!this.reducedMotion && this.visualPolicy.quality !== 'low') {
        this.meadowLights = new MeadowLights()
        this.scene.add(this.meadowLights)
      }
      return
    }
    const random = seededRandom(731)
    const cloudGeometry = new THREE.DodecahedronGeometry(3.4, 1)
    this.cloudMaterial = new THREE.MeshBasicMaterial({
      color: mix(this.palette.worldSun, this.palette.worldHorizon, 0.6),
      transparent: true,
      opacity: BASE_CLOUD_OPACITY,
      depthWrite: false,
      fog: true,
    })
    this.cloudBaseColor.copy(this.cloudMaterial.color)
    for (let index = 0; index < 10; index += 1) {
      const group = new THREE.Group()
      for (let puff = 0; puff < 4; puff += 1) {
        const cloud = new THREE.Mesh(cloudGeometry, this.cloudMaterial)
        cloud.name = `atmosphere-cloud:${index}:${puff}`
        cloud.position.set((puff - 1.5) * 3.6, Math.sin(puff) * 1.1, (random() - 0.5) * 2.4)
        cloud.scale.set(1 + random() * 0.8, 0.45 + random() * 0.35, 0.7 + random() * 0.5)
        group.add(cloud)
      }
      group.position.set(-105 + random() * 210, 30 + random() * 18, -90 + random() * 180)
      group.userData.baseY = group.position.y
      this.clouds.push({ group, speed: 0.7 + random() * 0.75 })
      this.atmosphereRoot.add(group)
    }
  }

  private setupWeather(): void {
    const rainRandom = this.graphicsClock?.createRandom('rain') ?? seededRandom(7879)
    for (let index = 0; index < RAIN_DROP_COUNT; index += 1) {
      const offset = index * 6
      const x =
        this.player.position.x +
        (rainRandom() * 2 - 1) * PRECIPITATION_HALF_WIDTH
      const y =
        PRECIPITATION_GROUND +
        rainRandom() * (PRECIPITATION_TOP - PRECIPITATION_GROUND)
      const z =
        this.player.position.z +
        (rainRandom() * 2 - 1) * PRECIPITATION_HALF_DEPTH
      this.rainPositions[offset] = x
      this.rainPositions[offset + 1] = y
      this.rainPositions[offset + 2] = z
      this.rainPositions[offset + 3] = x
      this.rainPositions[offset + 4] = y + RAIN_STREAK_LENGTH
      this.rainPositions[offset + 5] = z
    }
    const rainAttribute = new THREE.BufferAttribute(this.rainPositions, 3)
    rainAttribute.setUsage(THREE.DynamicDrawUsage)
    const rainGeometry = new THREE.BufferGeometry()
    rainGeometry.setAttribute('position', rainAttribute)
    this.rain = new THREE.LineSegments(
      rainGeometry,
      new THREE.LineBasicMaterial({
        color: mix(this.palette.worldFog, this.palette.worldSky, 0.35),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: true,
      }),
    )
    this.rain.frustumCulled = false
    this.rain.visible = false
    this.scene.add(this.rain)

    const snowRandom = this.graphicsClock?.createRandom('snow') ?? seededRandom(7919)
    for (let index = 0; index < SNOW_FLAKE_COUNT; index += 1) {
      const offset = index * 3
      this.snowPositions[offset] =
        this.player.position.x +
        (snowRandom() * 2 - 1) * PRECIPITATION_HALF_WIDTH
      this.snowPositions[offset + 1] =
        PRECIPITATION_GROUND +
        snowRandom() * (PRECIPITATION_TOP - PRECIPITATION_GROUND)
      this.snowPositions[offset + 2] =
        this.player.position.z +
        (snowRandom() * 2 - 1) * PRECIPITATION_HALF_DEPTH
      this.snowDriftPhases[index] = snowRandom() * TWO_PI
    }
    const snowAttribute = new THREE.BufferAttribute(this.snowPositions, 3)
    snowAttribute.setUsage(THREE.DynamicDrawUsage)
    const snowGeometry = new THREE.BufferGeometry()
    snowGeometry.setAttribute('position', snowAttribute)
    this.snow = new THREE.Points(
      snowGeometry,
      new THREE.PointsMaterial({
        map: this.createSnowTexture(),
        color: mix(this.palette.worldSun, this.palette.worldFog, 0.42),
        size: 0.46,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0,
        alphaTest: 0.025,
        depthWrite: false,
        fog: true,
      }),
    )
    this.snow.frustumCulled = false
    this.snow.visible = false
    this.scene.add(this.snow)

    this.lightningLight = new THREE.HemisphereLight(
      mix(this.palette.worldSun, this.palette.worldSky, 0.25),
      this.palette.worldAmbientGround,
      0,
    )
    this.scene.add(this.lightningLight)
    this.lightningCooldown = this.randomWeatherRange(
      LIGHTNING_MIN_INTERVAL,
      LIGHTNING_MAX_INTERVAL,
    )
  }

  private createSnowTexture(): THREE.CanvasTexture {
    const cached = this.generatedTextures.get('weather-snowflake')
    if (cached) return cached

    const canvas = document.createElement('canvas')
    canvas.width = 32
    canvas.height = 32
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not create procedural snow texture')
    const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 15)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
    gradient.addColorStop(0.42, 'rgba(255, 255, 255, 0.88)')
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, canvas.width, canvas.height)

    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    this.generatedTextures.set('weather-snowflake', texture)
    return texture
  }

  private setWeatherTarget(kind: WeatherKind, immediate = false): void {
    this.weatherTarget = kind
    this.renderer.domElement.dataset.weather = this.weatherEnabled ? kind : 'disabled'
    if (!immediate) return
    snapWeatherMix(this.weatherWeights, kind)
  }

  private updateWeather(delta: number): void {
    // The weather the world *has* is simulation state: it tracks the biome under the
    // player whether or not it is being drawn, so switching weather off for performance
    // cannot change chronicle outcomes.
    if (delta > 0) {
      const nextZone = this.resolveWeatherZone()
      if (nextZone !== this.weatherZone) {
        this.weatherZone = nextZone
        this.setWeatherTarget(WEATHER_BY_ZONE[nextZone])
      }
      this.updateWeatherWeights(delta)
    }

    if (!this.weatherEnabled) {
      this.restoreWeatherVisuals()
      this.updateStylizedLighting()
      return
    }

    this.applyWeatherEnvironment()
    this.updateStylizedLighting()
    this.updatePrecipitation(delta)
    if (delta > 0) this.updateLightning(delta)
  }

  private resolveWeatherZone(): ZoneId {
    return this.zoneAtPosition(this.player.position.x, this.player.position.z)
  }

  private updateWeatherWeights(delta: number): void {
    advanceWeatherMix(this.weatherWeights, this.weatherTarget, delta)
  }

  private weightedWeatherValue(key: keyof WeatherProfile): number {
    let value = 0
    for (const kind of WEATHER_KINDS) {
      value += WEATHER_PROFILES[kind][key] * (this.graphicsClock?.weather ?? this.weatherWeights)[kind]
    }
    return value
  }

  private applyWeatherEnvironment(): void {
    const skyBrightness = this.weightedWeatherValue('skyBrightness')
    const desaturation = this.weightedWeatherValue('desaturation')
    const celestialScale = this.weightedWeatherValue('celestialScale')

    this.fog.near = this.weightedWeatherValue('fogNear')
    this.fog.far = this.weightedWeatherValue('fogFar')
    const enhanced = this.visualPolicy.mode === 'enhanced'
    this.sun.intensity *= THREE.MathUtils.lerp(1, this.weightedWeatherValue('sunScale'), enhanced ? 0.53 : 1)
    this.hemisphere.intensity *= THREE.MathUtils.lerp(1, this.weightedWeatherValue('hemisphereScale'), enhanced ? 0.36 : 1)
    this.sunDisc.material.opacity *= celestialScale
    this.moonDisc.material.opacity *= celestialScale
    this.stars.material.opacity *= celestialScale
    this.applyWeatherColor(this.backgroundColor, desaturation, skyBrightness)
    this.applyWeatherColor(this.fog.color, desaturation * 0.72, skyBrightness)
    this.applyWeatherColor(this.skyMaterial.color, desaturation * 0.5, skyBrightness)

    if (this.cloudMaterial) {
      this.cloudMaterial.opacity = this.weightedWeatherValue('cloudOpacity')
      this.cloudMaterial.color.copy(this.cloudBaseColor)
      this.applyWeatherColor(
        this.cloudMaterial.color,
        desaturation * 0.5,
        Math.min(1, skyBrightness + 0.08),
      )
    }
    this.wind.strength = Math.min(
      MAX_WIND_STRENGTH,
      this.weightedWeatherValue('windStrength'),
    )
  }

  /**
   * Reused across frames: this runs once per frame from the weather pass, and the
   * library only ever reads and copies out of it.
   */
  private readonly stylizedLightingRef: {
    keyIntensity: number
    rimColor: THREE.Color | undefined
    shadowTint: THREE.Color | undefined
  } = { keyIntensity: 0, rimColor: undefined, shadowTint: undefined }
  private readonly readableSky = new THREE.Color(0xbcdfff)
  private readonly readableGround = new THREE.Color(0xb8a6ac)
  private readonly artEnvironment = {
    timeSeconds: 0, windX: 0, windZ: 0, windStrength: 0, rain: 0, snow: 0, wetness: 0,
    skyColor: new THREE.Color(), horizonColor: new THREE.Color(),
    atmosphere: createAtmospherePresentation(),
  }
  private readonly atmosphereReference = { environment: this.artEnvironment }
  private readonly enhancedLightingRef = {
    keyIntensity: 0, rimColor: new THREE.Color(), shadowTint: new THREE.Color(),
    environment: this.artEnvironment,
  }

  /**
   * Anchors the lighting ramp to the light rig as it actually ends up.
   *
   * This has to run *after* weather, which multiplies the sun down to 22% in rain,
   * and it has to run on the weather-disabled path too. Reading the pre-weather
   * intensity puts every surface in the lowest band the moment it starts raining;
   * skipping the call entirely leaves the ramp anchored to whatever the last storm
   * left behind. Either way the world goes black, which is exactly what happened
   * the first time round.
   */
  private updateStylizedLighting(): void {
    if (this.visualPolicy.mode === 'enhanced') {
      this.hemisphere.color.lerp(this.readableSky, 0.27)
      this.hemisphere.groundColor.lerp(this.readableGround, 0.4)
      this.hemisphere.intensity *= 1.42
      const environment = this.artEnvironment
      environment.timeSeconds = this.reducedMotion ? 0 : this.visualElapsed
      environment.windX = this.wind.direction.x
      environment.windZ = this.wind.direction.y
      environment.windStrength = this.reducedMotion ? 0 : this.wind.strength
      environment.rain = this.weatherEnabled ? (this.graphicsClock?.weather ?? this.weatherWeights).rain : 0
      environment.snow = this.weatherEnabled ? (this.graphicsClock?.weather ?? this.weatherWeights).snow : 0
      environment.wetness = environment.rain
      environment.skyColor.copy(this.hemisphere.color)
      environment.horizonColor.copy(this.fog.color)
      writeAtmospherePresentation(environment.atmosphere, this.fog.color, this.fog.near, this.fog.far)
      this.enhancedLightingRef.keyIntensity = this.sun.intensity + this.rimLight.intensity * 0.4
      this.enhancedLightingRef.rimColor.copy(this.rimLight.color)
      this.enhancedLightingRef.shadowTint.copy(this.hemisphere.groundColor)
      this.artLibrary.setLightingReference(this.enhancedLightingRef)
      this.postProcessor.setGradeTints(this.fog.color, this.sun.color)
      this.enhancedTarget.copy(this.player.position).y += 1.5
      stabilizeKeyLight(this.sun, this.enhancedTarget, Math.max(24, this.visualPolicy.shadows.worldDistance + 6))
      return
    }
    const reference = this.stylizedLightingRef
    reference.keyIntensity = this.sun.intensity + this.rimLight.intensity * 0.4
    reference.rimColor = this.rimLight.color
    reference.shadowTint = this.hemisphere.groundColor
    this.artLibrary.setLightingReference(reference)
    // Shadows drift towards the fog, highlights towards the sun. Only the hue is
    // taken; the post processor keeps the grade's own strength.
    this.postProcessor.setGradeTints(this.fog.color, this.sun.color)
  }

  private applyWeatherColor(
    color: THREE.Color,
    desaturation: number,
    brightness: number,
  ): void {
    const luminance = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722
    this.weatherGray.setRGB(luminance, luminance, luminance)
    color.lerp(this.weatherGray, desaturation).multiplyScalar(brightness)
  }

  private restoreWeatherVisuals(): void {
    this.fog.near = WEATHER_PROFILES.clear.fogNear
    this.fog.far = WEATHER_PROFILES.clear.fogFar
    if (this.cloudMaterial) {
      this.cloudMaterial.opacity = BASE_CLOUD_OPACITY
      this.cloudMaterial.color.copy(this.cloudBaseColor)
    }
    this.wind.strength = DEFAULT_WIND_STRENGTH
    this.rain.visible = false
    this.rain.material.opacity = 0
    this.snow.visible = false
    this.snow.material.opacity = 0
    this.lightningLight.intensity = 0
  }

  private applyGroundWeather(): void {
    for (const [zone, surface] of this.groundSurfaces) {
      surface.material.color.copy(surface.baseColor)
      surface.material.roughness = surface.baseRoughness
      if (!this.weatherEnabled) continue

      if (zone === 'forest') {
        surface.material.color.multiplyScalar(GROUND_WET_DARKEN)
        surface.material.roughness = GROUND_WET_ROUGHNESS
      } else if (zone === 'fort') {
        surface.material.color.lerp(this.weatherFrostColor, GROUND_FROST_BLEND)
      }
    }
  }

  private updatePrecipitation(delta: number): void {
    const rainWeight = (this.graphicsClock?.weather ?? this.weatherWeights).rain
    const snowWeight = (this.graphicsClock?.weather ?? this.weatherWeights).snow
    if (this.visualPolicy.mode === 'enhanced') {
      const density = this.visualPolicy.density.weather
      const reduced = this.visualPolicy.reducedMotion
      const rainCount = precipitationCount(RAIN_DROP_COUNT, density, rainWeight, reduced)
      const snowCount = precipitationCount(SNOW_FLAKE_COUNT, density, snowWeight, reduced)
      this.rain.geometry.setDrawRange(0, rainCount * 2)
      this.snow.geometry.setDrawRange(0, snowCount)
      this.rain.material.opacity = reduced ? 0.24 : 0.38
      this.snow.material.opacity = reduced ? 0.38 : 0.58
      this.snow.material.size = reduced ? 0.22 : 0.3
      this.rain.visible = rainCount > 0
      this.snow.visible = snowCount > 0
      const frame = this.precipitationFrame
      frame.delta = delta
      frame.time = this.visualElapsed
      frame.cameraX = this.camera.position.x
      frame.cameraY = this.camera.position.y
      frame.cameraZ = this.camera.position.z
      frame.windX = this.wind.direction.x
      frame.windZ = this.wind.direction.y
      frame.windStrength = this.wind.strength
      frame.reducedMotion = reduced
      if (rainCount > 0) {
        updatePrecipitationBuffer('rain', this.rainPositions, this.snowDriftPhases, rainCount, frame, this.precipitationHeight)
        this.rain.geometry.getAttribute('position').needsUpdate = true
      }
      if (snowCount > 0) {
        updatePrecipitationBuffer('snow', this.snowPositions, this.snowDriftPhases, snowCount, frame, this.precipitationHeight)
        this.snow.geometry.getAttribute('position').needsUpdate = true
      }
      return
    }
    this.rain.material.opacity = rainWeight * 0.72
    this.snow.material.opacity = snowWeight * 0.92
    this.rain.visible = rainWeight > 0.015
    this.snow.visible = snowWeight > 0.015

    if (this.rain.visible) this.updateRain(delta)
    if (this.snow.visible) this.updateSnow(delta)
  }

  private updateRain(delta: number): void {
    const wind = this.wind.direction
    const windStrength = this.wind.strength
    const centerX = this.camera.position.x
    const centerZ = this.camera.position.z
    for (let index = 0; index < RAIN_DROP_COUNT; index += 1) {
      const offset = index * 6
      let x =
        this.rainPositions[offset] +
        wind.x * RAIN_WIND_SPEED * windStrength * delta
      let y = this.rainPositions[offset + 1] - RAIN_FALL_SPEED * delta
      let z =
        this.rainPositions[offset + 2] +
        wind.y * RAIN_WIND_SPEED * windStrength * delta
      if (y < PRECIPITATION_GROUND) {
        y += PRECIPITATION_TOP - PRECIPITATION_GROUND
      }
      x = this.wrapWeatherCoordinate(
        x,
        centerX,
        PRECIPITATION_HALF_WIDTH,
      )
      z = this.wrapWeatherCoordinate(
        z,
        centerZ,
        PRECIPITATION_HALF_DEPTH,
      )
      this.rainPositions[offset] = x
      this.rainPositions[offset + 1] = y
      this.rainPositions[offset + 2] = z
      this.rainPositions[offset + 3] =
        x - wind.x * RAIN_STREAK_LENGTH * windStrength * 0.32
      this.rainPositions[offset + 4] = y + RAIN_STREAK_LENGTH
      this.rainPositions[offset + 5] =
        z - wind.y * RAIN_STREAK_LENGTH * windStrength * 0.32
    }
    const attribute = this.rain.geometry.getAttribute('position')
    attribute.needsUpdate = true
  }

  private updateSnow(delta: number): void {
    const wind = this.wind.direction
    const windStrength = this.wind.strength
    const centerX = this.camera.position.x
    const centerZ = this.camera.position.z
    for (let index = 0; index < SNOW_FLAKE_COUNT; index += 1) {
      const offset = index * 3
      const phase = this.visualElapsed * 1.3 + this.snowDriftPhases[index]
      let x =
        this.snowPositions[offset] +
        (wind.x * SNOW_WIND_SPEED * windStrength +
          Math.sin(phase) * SNOW_DRIFT_SPEED) *
          delta
      let y = this.snowPositions[offset + 1] - SNOW_FALL_SPEED * delta
      let z =
        this.snowPositions[offset + 2] +
        (wind.y * SNOW_WIND_SPEED * windStrength +
          Math.cos(phase * 0.83) * SNOW_DRIFT_SPEED) *
          delta
      if (y < PRECIPITATION_GROUND) {
        y += PRECIPITATION_TOP - PRECIPITATION_GROUND
      }
      x = this.wrapWeatherCoordinate(
        x,
        centerX,
        PRECIPITATION_HALF_WIDTH,
      )
      z = this.wrapWeatherCoordinate(
        z,
        centerZ,
        PRECIPITATION_HALF_DEPTH,
      )
      this.snowPositions[offset] = x
      this.snowPositions[offset + 1] = y
      this.snowPositions[offset + 2] = z
    }
    const attribute = this.snow.geometry.getAttribute('position')
    attribute.needsUpdate = true
  }

  private wrapWeatherCoordinate(
    value: number,
    center: number,
    halfExtent: number,
  ): number {
    const min = center - halfExtent
    const max = center + halfExtent
    if (value >= min && value <= max) return value
    const span = halfExtent * 2
    return min + ((((value - min) % span) + span) % span)
  }

  private updateLightning(delta: number): void {
    if (this.thunderDelay >= 0) {
      this.thunderDelay -= delta
      if (this.thunderDelay <= 0) {
        this.thunderDelay = -1
        this.playSound('thunder')
      }
    }

    const rainWeight = (this.graphicsClock?.weather ?? this.weatherWeights).rain
    if (rainWeight >= 0.72 && delta > 0) {
      this.lightningCooldown -= delta
      if (this.lightningCooldown <= 0) {
        this.lightningFlash = LIGHTNING_FLASH_DURATION
        this.thunderDelay = this.randomWeatherRange(
          THUNDER_MIN_DELAY,
          THUNDER_MAX_DELAY,
        )
        this.lightningCooldown = this.randomWeatherRange(
          LIGHTNING_MIN_INTERVAL,
          LIGHTNING_MAX_INTERVAL,
        )
      }
    }

    if (this.lightningFlash <= 0) {
      this.lightningLight.intensity = 0
      return
    }
    const progress = 1 - this.lightningFlash / LIGHTNING_FLASH_DURATION
    const pulse =
      (1 - progress) * (0.72 + Math.sin(progress * Math.PI * 6) ** 2 * 0.28)
    this.lightningLight.intensity =
      this.reducedMotion ? 0 : LIGHTNING_INTENSITY * pulse * Math.max(0.35, rainWeight)
    this.lightningFlash = Math.max(0, this.lightningFlash - delta)
  }

  private randomWeatherRange(min: number, max: number): number {
    return min + (max - min) * (this.graphicsClock?.randomWeather() ?? this.weatherRng())
  }

  private updateAtmosphere(delta: number): void {
    this.atmosphereRoot.position.set(
      this.player.position.x,
      0,
      this.player.position.z,
    )
    this.updateZoneTint(delta)
    if (this.visualPolicy.mode === 'enhanced') {
      // Zone tint is the final fog color; do not repeat the light-rig adjustment.
      this.artEnvironment.horizonColor.copy(this.fog.color)
      writeAtmospherePresentation(this.artEnvironment.atmosphere, this.fog.color, this.fog.near, this.fog.far)
      this.artLibrary.setLightingReference(this.atmosphereReference)
      this.postProcessor.setGradeTints(this.fog.color, this.sun.color)
      if (this.skyMaterial instanceof PaintedSky) {
        this.skyMaterial.update(this.fog.color, this.sunDisc.position,
          this.weatherEnabled ? this.weightedWeatherValue('cloudOpacity') : WEATHER_PROFILES.clear.cloudOpacity,
          this.artEnvironment.timeSeconds)
      }
    }
    for (let index = 0; index < this.clouds.length; index += 1) {
      const { group, speed } = this.clouds[index]
      group.position.x += speed * delta
      if (group.position.x > 112) group.position.x = -112
      group.position.y = Number(group.userData.baseY) + Math.sin(this.visualElapsed * 0.22 + index) * 0.65
    }
    for (let index = 0; index < this.flames.length; index += 1) {
      const flame = this.flames[index]
      const pulse = 1 + Math.sin(this.visualElapsed * 9 + index * 1.7) * 0.16
      const baseScale = Number(flame.userData.baseScale)
      flame.scale.setScalar(baseScale * pulse)
      const material = flame.material
      if (material instanceof THREE.MeshStandardMaterial) {
        const baseIntensity = this.dynamicDayNight
          ? THREE.MathUtils.lerp(0.9, 2.15, this.nightFactor)
          : 1.3
        const pulseIntensity = this.dynamicDayNight
          ? THREE.MathUtils.lerp(0.16, 0.34, this.nightFactor)
          : 0.25
        material.emissiveIntensity =
          baseIntensity + Math.sin(this.visualElapsed * 11 + index) * pulseIntensity
      }
    }
  }

  private updateZoneTint(delta: number): void {
    const currentZone = this.zoneAtPosition(
      this.player.position.x,
      this.player.position.z,
    )
    for (const zoneId of ZONE_ART_IDS) {
      this.zoneVisualWeights[zoneId] = zoneId === currentZone ? 1 : 0
    }
    this.zoneTintTarget.setRGB(0, 0, 0)
    let targetWeight = 0
    for (let index = 0; index < ZONE_ART_IDS.length; index += 1) {
      const zone = ZONE_ART_IDS[index]
      const weight = this.zoneVisualWeights[zone]
      const profile = this.zoneArtProfiles[zone]
      this.zoneTintTarget.r += profile.fogTint.r * weight
      this.zoneTintTarget.g += profile.fogTint.g * weight
      this.zoneTintTarget.b += profile.fogTint.b * weight
      targetWeight += profile.fogWeight * weight
    }

    if (delta <= 0) {
      this.zoneTintColor.copy(this.zoneTintTarget)
      this.zoneTintWeight = targetWeight
    } else {
      const response = 1 - Math.exp(-ZONE_TINT_DAMPING * delta)
      this.zoneTintColor.lerp(this.zoneTintTarget, response)
      this.zoneTintWeight += (targetWeight - this.zoneTintWeight) * response
    }

    this.backgroundColor.lerp(this.zoneTintColor, this.zoneTintWeight * 0.62)
    this.fog.color.lerp(this.zoneTintColor, this.zoneTintWeight)
    this.skyMaterial.color.lerp(this.zoneTintColor, this.zoneTintWeight * 0.28)
  }

  private updateDayNight(): void {
    if (!this.dynamicDayNight) {
      // Static lighting is a rendering choice only — `computeNightFactor(elapsed)` still
      // drives the chronicle, so the world keeps its nights either way.
      this.nightFactor = 0
      this.sun.position.set(
        this.player.position.x - 35,
        58,
        this.player.position.z + 24,
      )
      this.sun.target.position.set(
        this.player.position.x,
        0,
        this.player.position.z,
      )
      const { day } = this.dayNightKeyframes
      this.sun.color.copy(day.sun)
      this.sun.intensity = day.sunIntensity
      this.hemisphere.color.copy(day.hemisphereSky)
      this.hemisphere.groundColor.copy(day.hemisphereGround)
      this.hemisphere.intensity = day.hemisphereIntensity
      this.updateRimLight(day.hemisphereSky, RIM_LIGHT_BASE)
      this.backgroundColor.copy(day.sky)
      this.fog.color.copy(day.fog)
      this.skyMaterial.color.copy(day.skyTint)
      if (this.skyMaterial instanceof PaintedSky) {
        this.sunDisc.position.set(-35, 58, 24).setLength(CELESTIAL_DISC_DISTANCE)
      } else this.sunDisc.position.set(-88, 74, -112)
      this.sunDisc.material.color.copy(day.sun)
      this.sunDisc.material.opacity = 1
      this.moonDisc.material.opacity = 0
      this.stars.material.opacity = 0
      for (let index = 0; index < this.torchLights.length; index += 1) {
        this.torchLights[index].intensity = 1.4
      }
      for (let index = 0; index < this.buildingWindowGlows.length; index += 1) {
        const glow = this.buildingWindowGlows[index]
        glow.material.emissiveIntensity = glow.legacyIntensity
      }
      return
    }

    const sunAngle = computeSunAngle(this.visualElapsed)
    const elevation = Math.sin(sunAngle)
    const enhanced = this.visualPolicy.mode === 'enhanced'
    const orbitalX = Math.cos(sunAngle) * SUN_ARC_RADIUS
    // The shared clock lingers around noon. Open the visual arc out there so
    // morning rays still graze the hilltops and the noon sun clears the canopy.
    const orbitalY = elevation * (enhanced ? 15 + 32 * smoothstep(.974, 1, elevation) : SUN_ARC_HEIGHT)
    const orbitalZ = elevation * (enhanced ? 65 : SUN_ARC_DEPTH)
    const nightToTwilight = smoothstep(-0.18, 0.08, elevation)
    const twilightToDay = smoothstep(0.08, 0.6, elevation)
    this.nightFactor = computeNightFactor(this.visualElapsed)

    this.sun.position.set(
      this.player.position.x + orbitalX,
      Math.max(MIN_SHADOW_LIGHT_HEIGHT, orbitalY),
      this.player.position.z + orbitalZ,
    )
    this.sun.target.position.set(
      this.player.position.x,
      0,
      this.player.position.z,
    )
    this.sunDisc.position
      .set(orbitalX, orbitalY, orbitalZ)
      .normalize()
      .multiplyScalar(CELESTIAL_DISC_DISTANCE)
    this.moonDisc.position.copy(this.sunDisc.position).multiplyScalar(-1)

    const { night, twilight, day } = this.dayNightKeyframes
    this.sun.color
      .copy(night.sun)
      .lerp(twilight.sun, nightToTwilight)
      .lerp(day.sun, twilightToDay)
    this.sun.intensity = interpolateKeyframes(
      night.sunIntensity,
      twilight.sunIntensity,
      day.sunIntensity,
      nightToTwilight,
      twilightToDay,
    )
    this.hemisphere.color
      .copy(night.hemisphereSky)
      .lerp(twilight.hemisphereSky, nightToTwilight)
      .lerp(day.hemisphereSky, twilightToDay)
    this.hemisphere.groundColor
      .copy(night.hemisphereGround)
      .lerp(twilight.hemisphereGround, nightToTwilight)
      .lerp(day.hemisphereGround, twilightToDay)
    this.hemisphere.intensity = interpolateKeyframes(
      night.hemisphereIntensity,
      twilight.hemisphereIntensity,
      day.hemisphereIntensity,
      nightToTwilight,
      twilightToDay,
    )
    this.backgroundColor
      .copy(night.sky)
      .lerp(twilight.sky, nightToTwilight)
      .lerp(day.sky, twilightToDay)
    this.updateRimLight(
      this.hemisphere.color,
      RIM_LIGHT_BASE *
        interpolateKeyframes(0.55, 1.15, 1, nightToTwilight, twilightToDay),
    )
    this.fog.color
      .copy(night.fog)
      .lerp(twilight.fog, nightToTwilight)
      .lerp(day.fog, twilightToDay)
    this.skyMaterial.color
      .copy(night.skyTint)
      .lerp(twilight.skyTint, nightToTwilight)
      .lerp(day.skyTint, twilightToDay)
    this.sunDisc.material.color.copy(this.sun.color)
    this.sunDisc.material.opacity = smoothstep(-0.18, 0.04, elevation)
    this.moonDisc.material.opacity = smoothstep(-0.18, 0.08, -elevation)
    this.stars.material.opacity = this.nightFactor * this.nightFactor * 0.88
    if (enhanced) {
      this.sunDisc.material.color.multiplyScalar(2.6)
      this.sunDisc.material.opacity *= smoothstep(.08, .21, this.sunDisc.position.y / CELESTIAL_DISC_DISTANCE)
      this.moonDisc.material.opacity *= smoothstep(.08, .23, this.moonDisc.position.y / CELESTIAL_DISC_DISTANCE)
    }

    for (let index = 0; index < this.torchLights.length; index += 1) {
      this.torchLights[index].intensity = THREE.MathUtils.lerp(1.4, 2.6, this.nightFactor)
    }
    for (let index = 0; index < this.buildingWindowGlows.length; index += 1) {
      const glow = this.buildingWindowGlows[index]
      glow.material.emissiveIntensity = THREE.MathUtils.lerp(
        glow.legacyIntensity * 0.22,
        glow.legacyIntensity * 2.25,
        this.nightFactor,
      )
    }
  }

  /**
   * Points the back-rim at the player from the sun's opposite side.
   *
   * The ramp anchor is not set here: weather scales the sun after the day/night
   * pass, so `updateStylizedLighting()` runs later and reads the final rig.
   */
  private updateRimLight(color: THREE.Color, intensity: number): void {
    this.rimLight.color.copy(color)
    this.rimLight.intensity = intensity
    const toSunX = this.sun.position.x - this.player.position.x
    const toSunZ = this.sun.position.z - this.player.position.z
    this.rimLight.position.set(
      this.player.position.x - toSunX * 0.85,
      Math.max(14, this.sun.position.y * 0.55),
      this.player.position.z - toSunZ * 0.85,
    )
    this.rimLight.target.position.set(
      this.player.position.x,
      0,
      this.player.position.z,
    )
  }

  /**
   * Builds one person.
   *
   * The rig — every pivot and mesh name marked below — is load-bearing. Animation,
   * dismemberment, prosthetics, gore, the torch and the weapon trail all address it
   * by name, so `body-pivot`, `torso-pivot`, `neck-pivot`, `head-pivot`,
   * `pelvis-pivot`, `torso`, `head`, `leftArm`, `rightArm`, `leftLeg`, `rightLeg`,
   * `weapon`, `shield` and `faction-ring` are frozen. `neck-pivot` is newer than the
   * rest and is not bold in docs/09's tree, but it is just as load-bearing:
   * `applyActorVisualVariation` finds it by name to divide the chest's shoulder width
   * back out, and a rename makes that silently stop. Elbows, knees, cloak, trim,
   * face, hair and headgear are new children of those, which is additive and safe:
   * hiding a limb still hides its whole chain, and a prosthetic still recolours all
   * of it.
   *
   * Shape comes from `resolveCharacterPlan`, which turns a faction, a role and one
   * integer into a complete description of a person. Geometry is cached per plan
   * part and shared by every actor that resolves to the same part, so twenty-five
   * actors still build a few dozen buffers rather than a few hundred.
   *
   * The pivots themselves come from `buildCharacterSkeleton`, which owns the fact
   * that `head-pivot` is a joint on the spine rather than a second root at the
   * feet. Read that docblock before moving a head mesh: `headY` here is measured
   * from the neck, not from the ground.
   */
  private createCharacter(
    faction: Faction,
    player: boolean,
    role: ActorRole = 'soldier',
    variant = 0,
    finaleProfile?: FinaleProfileId,
  ): THREE.Group {
    const ordinaryPlan = resolveCharacterPlan(faction, player ? 'player' : role, variant, player)
    const plan: CharacterPlan = finaleProfile === 'huntsmaster'
      ? { ...ordinaryPlan, weapon: 'bow', mainHand: 'left', offhand: 'none', trim: 'quiver', headgear: 'hood' }
      : finaleProfile === 'warlord'
        ? { ...ordinaryPlan, weapon: 'maul', mainHand: 'right', offhand: 'none', headgear: 'hornedHelm' }
        : finaleProfile === 'marshal'
          ? { ...ordinaryPlan, weapon: 'glaive', mainHand: 'right', offhand: 'heater', headgear: 'crested' }
          : ordinaryPlan
    if (this.visualPolicy.mode === 'enhanced') {
      const presenter = createCharacterPresenter(illustratedCharacterPlan(plan), this.artLibrary, this.artGeometry, player, this.visualPolicy.quality)
      this.characterPresenters.add(presenter)
      const group = presenter.root
      if (!player) {
        const ring = new THREE.Mesh(
          this.acquireArtGeometry('faction-ring', () => new THREE.RingGeometry(0.72, 0.9, 24)),
          new THREE.MeshBasicMaterial({
            color: this.factionColor(faction), transparent: true, opacity: 0.48,
            depthWrite: false, side: THREE.DoubleSide, toneMapped: false, forceSinglePass: true,
          }),
        )
        ring.name = 'faction-ring'
        ring.position.y = 0.05
        ring.rotation.x = -Math.PI / 2
        ring.renderOrder = 2
        presenter.attachFactionRing(ring)
      }
      presenter.attachContactShadow(this.artLibrary.createContactShadow({ radius: player ? 1.03 : .88, opacity: .57 }))
      return group
    }
    const keys = characterPartKeys(plan)
    const p = plan.proportions
    const build = (key: string, factory: () => THREE.BufferGeometry) =>
      this.acquireArtGeometry(key, factory)

    const {
      root: group,
      torsoPivot,
      headPivot,
      pelvisPivot,
      waistY,
      torsoY: chestTorsoY,
      shoulderY: chestShoulderY,
      headY,
    } = buildCharacterSkeleton(p)

    const bodyMaterial = this.characterBodyMaterial(plan)
    const limbMaterial = this.characterLimbMaterial(plan)
    const skinMaterial = this.characterSkinMaterial(plan.skinTone)
    const leatherMaterial = this.characterSharedMaterial('leather')
    const darkMaterial = this.characterSharedMaterial('dark')
    const steelMaterial = this.characterSharedMaterial('steel')

    const torso = new THREE.Mesh(build(keys.torso, () => buildTorso(plan)), bodyMaterial)
    torso.name = 'torso'
    torso.position.y = chestTorsoY
    torsoPivot.add(torso)

    if (keys.trim) {
      const trimKind = plan.trim
      const trim = new THREE.Mesh(
        build(keys.trim, () => buildTorsoTrim(trimKind)),
        leatherMaterial,
      )
      trim.name = 'torso-trim'
      trim.position.y = chestTorsoY
      this.attachCharacterDetail(torsoPivot, trim)
    }

    let cloakPivot: THREE.Object3D | null = null
    if (keys.cloak) {
      const cloakKind = plan.cloak
      cloakPivot = new THREE.Group()
      cloakPivot.name = 'cloak-pivot'
      cloakPivot.position.set(0, chestShoulderY + 0.06, 0)
      const cloak = new THREE.Mesh(
        build(keys.cloak, () => buildCloak(plan.faction, cloakKind)),
        this.characterCloakMaterial(plan),
      )
      cloak.name = 'cloak'
      cloakPivot.add(cloak)
      torsoPivot.add(cloakPivot)
    }

    const head = new THREE.Mesh(build(keys.head, () => buildHead(plan.faction)), skinMaterial)
    head.name = 'head'
    head.position.y = headY
    head.scale.setScalar(p.headScale)
    headPivot.add(head)

    const face = new THREE.Mesh(build(keys.face, () => buildFace(plan.faction)), darkMaterial)
    face.name = 'face'
    face.position.y = headY
    face.scale.setScalar(p.headScale)
    this.attachCharacterDetail(headPivot, face)

    if (keys.hair) {
      const hairKind = plan.hair
      const hair = new THREE.Mesh(
        build(keys.hair, () => buildHair(hairKind)),
        this.characterHairMaterial(plan.hairTone),
      )
      hair.name = 'hair'
      hair.position.y = headY
      hair.scale.setScalar(p.headScale)
      this.attachCharacterDetail(headPivot, hair)
    }

    if (keys.headgear) {
      const headgearKind = plan.headgear
      // Cloth headgear takes the wearer's own cloth, a strap takes leather, a bone
      // mask takes bone, and everything else is a helmet. `boneMask` used to fall
      // through to steel, which rendered a villain's trophy skull as polished metal
      // and left the bone surface as dead code.
      const headgearMaterial =
        headgearKind === 'hood' || headgearKind === 'ragHood' || headgearKind === 'cap'
          ? bodyMaterial
          : headgearKind === 'strap'
            ? leatherMaterial
            : headgearKind === 'boneMask'
              ? this.characterSharedMaterial('bone')
              : steelMaterial
      const headgear = new THREE.Mesh(
        build(keys.headgear, () => buildHeadgear(headgearKind)),
        headgearMaterial,
      )
      headgear.name = 'headgear'
      headgear.position.y = headY
      headgear.scale.setScalar(p.headScale)
      headPivot.add(headgear)
    }

    for (const [name, side] of [
      ['leftArm', -1],
      ['rightArm', 1],
    ] as const) {
      const pivot = new THREE.Group()
      pivot.name = name
      pivot.position.set(side * p.shoulderX, chestShoulderY, 0)
      pivot.rotation.z = side * p.armSplay
      const upper = new THREE.Mesh(
        build(keys.upperArm, () => buildUpperArm(plan.faction, plan.armour, p.upperArm)),
        limbMaterial,
      )
      upper.name = `${name}-upper`
      pivot.add(upper)

      const elbow = new THREE.Group()
      elbow.name = name === 'leftArm' ? 'leftElbow' : 'rightElbow'
      elbow.position.y = -p.upperArm
      elbow.rotation.x = elbowRotation(p.elbowRest)
      const forearm = new THREE.Mesh(
        build(keys.forearm, () =>
          buildForearm(plan.faction, plan.armour, plan.gloved, p.forearm),
        ),
        limbMaterial,
      )
      forearm.name = `${name}-forearm`
      elbow.add(forearm)
      if (keys.hand) {
        const hand = new THREE.Mesh(build(keys.hand, () => buildHand()), skinMaterial)
        hand.name = `${name}-hand`
        hand.position.y = -p.forearm
        this.attachCharacterDetail(elbow, hand)
      }
      pivot.add(elbow)
      torsoPivot.add(pivot)
    }

    for (const [name, side] of [
      ['leftLeg', -1],
      ['rightLeg', 1],
    ] as const) {
      const pivot = new THREE.Group()
      pivot.name = name
      pivot.position.set(side * p.hipX, p.hipY, 0)
      pivot.rotation.z = side * p.legSplay
      const thigh = new THREE.Mesh(
        build(keys.thigh, () => buildThigh(plan.faction, plan.armour, p.thigh)),
        plan.armour === 'none' ? bodyMaterial : darkMaterial,
      )
      thigh.name = `${name}-thigh`
      pivot.add(thigh)
      const knee = new THREE.Group()
      knee.name = name === 'leftLeg' ? 'leftKnee' : 'rightKnee'
      knee.position.y = -p.thigh
      const shin = new THREE.Mesh(
        build(keys.shin, () => buildShin(plan.faction, plan.armour, p.shin)),
        darkMaterial,
      )
      shin.name = `${name}-shin`
      knee.add(shin)
      pivot.add(knee)
      pelvisPivot.add(pivot)
    }

    if (plan.boundArms) {
      // §4 — a captive has to read as tied from behind as well as in front, and the
      // waist loop alone does not do that. The cord spans both wrists; it is scaled
      // to the wearer rather than rebuilt per body type, and `unbindActorArms` hides
      // it the moment the ropes come off.
      const rope = new THREE.Mesh(build('wrist-rope', () => buildWristRope()), leatherMaterial)
      rope.name = 'wrist-rope'
      rope.position.set(0, chestShoulderY - p.upperArm - p.forearm, 0.2)
      rope.scale.x = p.shoulderX / 0.5
      torsoPivot.add(rope)
    }

    // `weapon` stays a direct child of `torso-pivot` whose origin is the hand:
    // `attachTorch` parents a torch to it and the player's weapon trail is one of
    // its children, and both expect hand height in torso space. The animation
    // writes its position from the arm chain so the grip never leaves the fist.
    const weaponPivot = new THREE.Group()
    weaponPivot.name = 'weapon'
    const mainHand = plan.mainHand === 'right' ? 1 : -1
    weaponPivot.position.set(
      mainHand * p.shoulderX,
      chestShoulderY - p.upperArm - p.forearm,
      0,
    )
    if (keys.weaponHead) {
      const weaponKind = plan.weapon
      const head2 = new THREE.Mesh(
        build(keys.weaponHead, () => buildWeaponHead(weaponKind)),
        weaponKind === 'bow' ? leatherMaterial : steelMaterial,
      )
      head2.name = 'weapon-head'
      weaponPivot.add(head2)
      if (keys.weaponGrip) {
        const grip = new THREE.Mesh(
          build(keys.weaponGrip, () => buildWeaponGrip(weaponKind)),
          leatherMaterial,
        )
        grip.name = 'weapon-grip'
        // A grip is a hand's width of leather. Past the detail distance it is one
        // draw call for something nobody can resolve, so it goes with the face.
        this.attachCharacterDetail(weaponPivot, grip)
      }
    }
    torsoPivot.add(weaponPivot)

    if (keys.offhand) {
      const offhandKind = plan.offhand
      // `shield` keeps its rest transform because `updateShieldPose` writes absolute
      // local coordinates into it when the player raises guard. Both heights are
      // authored above the *feet* and land on `torso-pivot`, which is the waist, so
      // both are converted through the wearer's own waist rather than by hand.
      const shield = new THREE.Mesh(
        build(keys.offhand, () => buildOffhand(offhandKind)),
        offhandKind === 'bundle' ? leatherMaterial : this.characterShieldMaterial(plan),
      )
      shield.name = 'shield'
      shield.position.set(-0.82, SHIELD_REST_Y - waistY, 0.08)
      shield.rotation.z = 0.12
      torsoPivot.add(shield)
    }

    if (!player) {
      const ring = new THREE.Mesh(
        build('faction-ring', () => new THREE.RingGeometry(0.72, 0.9, 24)),
        new THREE.MeshBasicMaterial({
          color: this.factionColor(faction),
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false,
        }),
      )
      ring.name = 'faction-ring'
      ring.position.y = 0.05
      ring.rotation.x = -Math.PI / 2
      ring.renderOrder = 2
      group.add(ring)
    }

    // Real shadow maps are tight and can be switched off; a soft ink pool costs one
    // shared geometry and one shared material for the whole game and is the
    // difference between standing on the ground and hovering above it.
    const contactShadow = this.artLibrary.createContactShadow({
      radius: player ? 0.66 : 0.58,
    })
    group.add(contactShadow)

    this.markCharacterShadows(group)
    const rig: CharacterRig = {
      torsoPivot,
      leftArm: group.getObjectByName('leftArm') ?? null,
      rightArm: group.getObjectByName('rightArm') ?? null,
      leftElbow: group.getObjectByName('leftElbow') ?? null,
      rightElbow: group.getObjectByName('rightElbow') ?? null,
      leftLeg: group.getObjectByName('leftLeg') ?? null,
      rightLeg: group.getObjectByName('rightLeg') ?? null,
      leftKnee: group.getObjectByName('leftKnee') ?? null,
      rightKnee: group.getObjectByName('rightKnee') ?? null,
      weapon: weaponPivot,
      cloak: cloakPivot,
      waistY,
      shoulderY: chestShoulderY,
      upperArm: p.upperArm,
      forearm: p.forearm,
      elbowRest: p.elbowRest,
      armSplay: p.armSplay,
      legSplay: p.legSplay,
      mainHand,
      beast: null,
      boundArms: plan.boundArms,
      lean: p.lean,
    }
    group.userData.rig = rig
    group.userData.characterPlan = plan
    return group
  }

  /**
   * Detail that only reads up close: face, hair, trim and bare hands.
   *
   * A `THREE.LOD` with the mesh at zero and an empty node past the detail distance
   * costs no engine code — the renderer's own scene walk updates it — and takes the
   * mesh's ink shell with it, so a distant actor draws fewer calls than it did
   * before this pass while a near one draws more.
   */
  private attachCharacterDetail(parent: THREE.Object3D, mesh: THREE.Mesh): void {
    const lod = new THREE.LOD()
    lod.name = `${mesh.name}-detail`
    lod.addLevel(mesh, 0)
    lod.addLevel(new THREE.Object3D(), CHARACTER_DETAIL_DISTANCE)
    parent.add(lod)
  }

  /**
   * Frees a bound actor: drops the rope and lets the arms swing again.
   *
   * Both halves matter. `boundArms` is what zeroes the stride in `animateCharacter`,
   * and `wrist-rope` is the mesh that says why. Rescue and companion restoration
   * both go through here so the two can never disagree.
   *
   * The rope is hidden rather than removed. Its geometry is cache-owned, so taking
   * it out of the scene would free nothing, and its ink shell is parented to it —
   * hiding the source hides the shell for free and leaves the outline binding it is
   * registered under intact for teardown.
   */
  private unbindActorArms(actor: Actor): void {
    const rig = actor.mesh.userData.rig as CharacterRig | undefined
    if (rig) rig.boundArms = false
    const rope = actor.mesh.getObjectByName('wrist-rope')
    if (rope) rope.visible = false
  }

  /**
   * Gives a freshly built actor, animal or cart its shadow flags.
   *
   * The opacity test is not a refinement of the two above it — it is a different
   * question that used to be answered by accident. `noComicOutline` is an *ink*
   * marker, and it covered every transparent decoration these constructors made right
   * up until one of them was not also ink-excluded: the gilded caravan's beacon, a
   * 62%-opaque torus, which three.js then rendered into the shadow map as a solid
   * ring on the ground. `transparent: true` does not exempt an object from the depth
   * pass; only `castShadow` does.
   *
   * So it asks the same question the ink pass asks, through the same predicate, rather
   * than a nearby one that happens to agree.
   */
  private markCharacterShadows(root: THREE.Object3D): void {
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      if (object.name === 'faction-ring') return
      if (object.userData.noComicOutline === true) return
      // A thing you can see through has no silhouette to cast.
      if (!StylizedArtLibrary.isOpaque(object.material)) return
      object.castShadow = true
      object.receiveShadow = true
    })
  }

  /**
   * Character materials are shared, not per-actor.
   *
   * Twenty-five actors used to build seventy-five materials between them. They now
   * draw from a couple of dozen library-owned entries, which is why per-actor tint
   * variation is *selected* from four pre-mixed cloths rather than applied with
   * `offsetHSL` — mutating one of these would recolour every actor wearing it.
   */
  private characterBodyMaterial(plan: CharacterPlan): THREE.MeshStandardMaterial {
    const tint = plan.tint
    const colors = resolveCharacterMaterialPalette(plan)
    if (plan.armour === 'none') {
      return this.artLibrary.acquireMaterial(`char:civil:${String(tint)}`, {
        color: colors.body,
        surface: 'cloth',
      })
    }
    if (plan.faction === 'guard') {
      return this.artLibrary.acquireMaterial(`char:armour:guard:${String(tint)}`, {
        color: colors.body,
        surface: 'metal',
      })
    }
    return this.artLibrary.acquireMaterial(`char:cloth:${plan.faction}:${String(tint)}`, {
      color: colors.body,
      surface: plan.faction === 'villain' ? 'leather' : 'cloth',
    })
  }

  private characterLimbMaterial(plan: CharacterPlan): THREE.MeshStandardMaterial {
    if (plan.armour === 'none') return this.characterBodyMaterial(plan)
    // Sleeves have to sit a step darker than the chest or the whole figure reads as
    // one flat slab of faction colour — which is exactly what the elves and the
    // villains looked like when limbs shared the torso material.
    if (plan.faction === 'guard') {
      return this.artLibrary.acquireMaterial('char:limb:guard', {
        color: resolveCharacterMaterialPalette(plan).limb,
        surface: 'metal',
      })
    }
    if (plan.faction === 'villain') {
      return this.artLibrary.acquireMaterial('char:limb:villain', {
        color: resolveCharacterMaterialPalette(plan).limb,
        surface: 'metal',
      })
    }
    return this.artLibrary.acquireMaterial('char:limb:elf', {
      color: resolveCharacterMaterialPalette(plan).limb,
      surface: 'leather',
    })
  }

  /**
   * A shield is a painted board, not more of the same coat.
   *
   * Sharing `bodyMaterial` made the elf's leaf shield disappear into the tabard it
   * was held in front of, so the face sits a step *lighter* than the chest while the
   * limbs sit a step darker. Three values across one silhouette is what makes the
   * offhand read at thirty metres.
   */
  private characterShieldMaterial(plan: CharacterPlan): THREE.MeshStandardMaterial {
    if (plan.armour === 'none') return this.characterBodyMaterial(plan)
    return this.artLibrary.acquireMaterial(`char:shield:${plan.faction}`, {
      color: resolveCharacterMaterialPalette(plan).shield,
      surface: plan.faction === 'elf' ? 'bark' : 'metal',
    })
  }

  private characterCloakMaterial(plan: CharacterPlan): THREE.MeshStandardMaterial {
    return this.artLibrary.acquireMaterial(`char:cloak:${plan.faction}`, {
      color: resolveCharacterMaterialPalette(plan).cloak,
      surface: 'cloth',
    })
  }

  private characterSkinMaterial(tone: number): THREE.MeshStandardMaterial {
    if (this.visualPolicy.mode === 'enhanced') {
      const skin = [0xdab08e, 0xc59471, 0xad7755, 0x895c43]
      return this.artLibrary.acquireMaterial(`char:skin:${tone}`, { color: skin[tone % skin.length], surface: 'skin' })
    }
    // Skin has to stay light enough that a brow, a nose and a jaw still separate
    // under a helmet's shadow at night, which is where faces are lost first.
    return this.artLibrary.acquireMaterial(`char:skin:${String(tone)}`, {
      color: characterSkinColor(tone),
      surface: 'skin',
    })
  }

  private characterHairMaterial(tone: number): THREE.MeshStandardMaterial {
    return this.artLibrary.acquireMaterial(`char:hair:${String(tone)}`, {
      color: characterHairColor(tone),
      surface: 'cloth',
    })
  }

  private characterSharedMaterial(
    kind: 'leather' | 'dark' | 'steel' | 'bone',
  ): THREE.MeshStandardMaterial {
    if (kind === 'leather') {
      return this.artLibrary.acquireMaterial('char:leather', {
        color: CHARACTER_SHARED_COLORS.leather,
        surface: 'leather',
      })
    }
    if (kind === 'steel') {
      return this.artLibrary.acquireMaterial('char:steel', {
        color: CHARACTER_SHARED_COLORS.steel,
        surface: 'metal',
      })
    }
    if (kind === 'bone') {
      return this.artLibrary.acquireMaterial('char:bone', {
        color: CHARACTER_SHARED_COLORS.bone,
        surface: 'skin',
      })
    }
    return this.artLibrary.acquireMaterial('char:dark', {
      color: CHARACTER_SHARED_COLORS.dark,
      surface: 'dark',
    })
  }

  /**
   * Shared, engine-owned geometry.
   *
   * Marked library-owned so neither `destroy()` nor `removeAndDisposeObject()`
   * frees a buffer that twenty other actors are still drawing from; the cache
   * releases everything exactly once at teardown.
   */
  private acquireArtGeometry(
    key: string,
    factory: () => THREE.BufferGeometry,
  ): THREE.BufferGeometry {
    return this.artGeometry.acquire(key, () => {
      const geometry = factory()
      StylizedArtLibrary.markLibraryOwned(geometry)
      return geometry
    })
  }

  /**
   * Makes twelve soldiers twelve people without building a second geometry.
   *
   * The old version scaled `body-pivot` by a hash and pushed the torso's hue, which
   * made every actor the same doll seen through a lens — and, now that character
   * materials are shared, would recolour the whole faction at once. This one moves
   * the *pivots*: height, shoulder width, limb length, bulk, stance and head. Scale
   * on a pivot lengthens a bone without thickening it, which is the whole trick.
   *
   * Deterministic by construction: an `art:`-namespaced stream derived from the
   * world seed and this actor's durable identity — a generated spawn slot or a
   * persisted companion id where one exists, not the spawn counter. Never
   * `Math.random()`, never a gameplay stream, so the same actor is the same person
   * after a region reload and after a save.
   */
  private applyActorVisualVariation(
    mesh: THREE.Group,
    allegiance: Allegiance,
    role: ActorRole,
    identity: string,
  ): void {
    const variation = artVariation(
      this.generatedBlueprint.seed,
      `npc:actor:${allegiance}:${role}:${identity}`,
    )
    const height = variation.around(1, 0.055)
    const bulk = variation.around(1, 0.05)
    const shoulders = variation.around(1, 0.07)
    const limb = variation.around(1, 0.06)
    const stance = variation.signed(0.055)

    const bodyPivot = mesh.getObjectByName('body-pivot')
    if (bodyPivot) bodyPivot.scale.set(bulk, height, bulk * variation.around(1, 0.03))
    const torsoPivot = mesh.getObjectByName('torso-pivot')
    const pelvisPivot = mesh.getObjectByName('pelvis-pivot')
    if (pelvisPivot) pelvisPivot.rotation.z = stance * 0.4

    const presenter = characterPresenter(mesh)
    const rig = mesh.userData.rig as CharacterRig | undefined
    if (rig) {
      const armLength = variation.around(1, 0.05)
      for (const leg of [rig.leftLeg, rig.rightLeg]) {
        if (leg) leg.scale.set(1, limb, 1)
      }
      for (const arm of [rig.leftArm, rig.rightArm]) {
        if (arm) arm.scale.set(1, armLength, 1)
      }
      if (rig.leftLeg) rig.leftLeg.rotation.z = -rig.legSplay - stance
      if (rig.rightLeg) rig.rightLeg.rotation.z = rig.legSplay + stance
      if (presenter) rig.legSplay += stance
      // The hand moved, so the rest pose of the weapon has to move with it.
      rig.upperArm *= armLength
      rig.forearm *= armLength
    }

    const headScale = variation.around(1, 0.06)
    for (const name of ['head', 'face', 'hair', 'headgear']) {
      const part = mesh.getObjectByName(name)
      if (part instanceof THREE.Mesh || part instanceof THREE.Bone) part.scale.multiplyScalar(headScale)
    }
    const headPivot = mesh.getObjectByName('head-pivot')
    if (headPivot) headPivot.rotation.y = variation.signed(0.12)
    // Both halves of the shoulder width — put it on the chest, take it off the neck —
    // live in one place in `CharacterKit` so a Node test can drive the real code
    // instead of a copy of its arithmetic. See `setCharacterShoulderWidth`.
    setCharacterShoulderWidth(torsoPivot, mesh.getObjectByName('neck-pivot'), shoulders)
    if (presenter) {
      presenter.syncAttachments()
      presenter.poseSupport(0)
    }
  }

  private createActorHealthBar(allegiance: Allegiance): {
    sprite: THREE.Sprite
    canvas: HTMLCanvasElement
    texture: THREE.CanvasTexture
  } {
    const canvas = document.createElement('canvas')
    canvas.width = 128
    canvas.height = 18
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    sprite.scale.set(1.85, 0.26, 1)
    sprite.visible = false
    sprite.renderOrder = 12
    sprite.userData.visualSubsystem = 'dynamicArt'

    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not create actor health bar')
    context.fillStyle = 'rgba(24, 24, 24, 0.82)'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = this.allegianceColor(allegiance).getStyle()
    context.fillRect(3, 3, canvas.width - 6, canvas.height - 6)
    texture.needsUpdate = true
    return { sprite, canvas, texture }
  }

  private drawActorHealthBar(actor: Actor): void {
    const context = actor.healthBarCanvas.getContext('2d')
    if (!context) return
    const ratio = THREE.MathUtils.clamp(actor.hp / actor.maxHp, 0, 1)
    const innerWidth = actor.healthBarCanvas.width - 6
    context.clearRect(0, 0, actor.healthBarCanvas.width, actor.healthBarCanvas.height)
    context.fillStyle = 'rgba(24, 24, 24, 0.82)'
    context.fillRect(0, 0, actor.healthBarCanvas.width, actor.healthBarCanvas.height)
    context.fillStyle = 'rgba(255, 255, 255, 0.22)'
    context.fillRect(3, 3, innerWidth, actor.healthBarCanvas.height - 6)
    context.fillStyle = this.allegianceColor(actor.allegiance).getStyle()
    context.fillRect(3, 3, innerWidth * ratio, actor.healthBarCanvas.height - 6)
    actor.healthBarTexture.needsUpdate = true
  }

  /**
   * The caravan — the thing the game is named after — built like a cart.
   *
   * A ladder frame, a swivelling front axle, four spoked wheels with the rear pair
   * larger than the front, a plank bed with a driver's bench, a load lashed down
   * under a tilt on five bows, and a team of oxen in harness. Length runs along +X,
   * which is the direction it travels, and each wheel group keeps the name `wheel`
   * so the existing rolling animation still finds it. `cargo` keeps its name and
   * its caller-owned material, because the robbery code squashes it and flashes
   * its emissive — neither of which a shared material may suffer.
   */
  private createCaravan(gilded = false): THREE.Group {
    const group = new THREE.Group()
    const enhanced = this.visualPolicy.mode === 'enhanced'
    const key = gilded ? 'gilded' : 'plain'
    const timber = this.artLibrary.acquireMaterial(`caravan:timber:${key}`, {
      color: enhanced ? gilded ? 0x85633c : 0x69503b : gilded
        ? mix(this.palette.warning, this.palette.surface, 0.3)
        : mix(this.palette.warning, this.palette.bg, 0.52),
      surface: 'bark',
    })
    const ironwork = this.artLibrary.acquireMaterial(`caravan:iron:${key}`, {
      color: enhanced ? gilded ? 0xb29a60 : 0x5b6265 : gilded ? this.palette.warning : this.palette.borderStrong,
      surface: 'metal',
      metalness: gilded ? 0.76 : 0.45,
      roughness: 0.55,
    })
    const canvas = this.artLibrary.acquireMaterial(`caravan:canvas:${key}`, {
      color: enhanced ? gilded ? 0xf5b447 : 0xe48a53 : gilded
        ? mix(this.palette.warning, this.palette.surface, 0.62)
        : mix(this.palette.surface, this.palette.warning, 0.22),
      surface: 'cloth',
    })
    const hide = this.artLibrary.acquireMaterial('caravan:hide', {
      color: enhanced ? 0xa99475 : mix(this.palette.warning, this.palette.text, 0.56),
      surface: 'cloth',
      roughness: enhanced ? .98 : undefined,
    })
    const leather = this.artLibrary.acquireMaterial('caravan:leather', {
      color: enhanced ? 0x4f382a : mix(this.palette.warning, this.palette.bg, 0.7),
      surface: 'leather',
    })

    const build = (k: string, factory: () => THREE.BufferGeometry) =>
      this.acquireArtGeometry(k, factory)

    group.add(new THREE.Mesh(build('wagon-frame', () => buildWagonFrame()), timber))
    group.add(new THREE.Mesh(build('wagon-bed', () => buildWagonBed()), timber))
    group.add(new THREE.Mesh(build('wagon-tilt', () => buildWagonTilt()), canvas))

    const cargo = new THREE.Mesh(
      build(`wagon-cargo:${key}`, () => buildWagonCargo(gilded)),
      // Caller-owned on purpose: `updateCaravan` writes this material's emissive
      // when the load is robbed, and there are at most three carts in a run.
      this.artLibrary.createMaterial({
        color: gilded
          ? mix(this.palette.warning, this.palette.surface, 0.16)
          : mix(this.palette.warning, this.palette.text, 0.28),
        surface: 'bark',
        emissive: gilded ? this.palette.warning : this.palette.bg,
        emissiveIntensity: gilded ? 0.32 : 0,
      }),
    )
    cargo.name = 'cargo'
    cargo.position.y = 2.45
    group.add(cargo)

    const frontAxle = enhanced ? new THREE.Group() : null
    if (frontAxle) {
      frontAxle.name = 'front-axle-pivot'
      frontAxle.position.x = WAGON_RIG.frontAxleX
      group.add(frontAxle)
    }
    for (const [x, radius] of [
      [WAGON_RIG.rearAxleX, WAGON_RIG.rearWheelRadius],
      [WAGON_RIG.frontAxleX, WAGON_RIG.frontWheelRadius],
    ] as const) {
      const axle = new THREE.Mesh(
        build('wagon-axle', () => buildWagonAxle(WAGON_RIG.axleWidth)),
        ironwork,
      )
      const axleParent = x === WAGON_RIG.frontAxleX && frontAxle ? frontAxle : group
      axle.position.set(axleParent === frontAxle ? 0 : x, radius, 0)
      axleParent.add(axle)
      for (const side of [-1, 1]) {
        const wheel = new THREE.Group()
        wheel.name = 'wheel'
        wheel.position.set(axleParent === frontAxle ? 0 : x, radius, side * WAGON_RIG.wheelZ)
        // The two axles carry different wheels, so they cannot share one rolling
        // constant: a rear wheel turns 0.78/1.02 as fast as a front one over the
        // same ground. Carrying the radius on the object is what stops the animation
        // from having to guess.
        wheel.userData.wheelRadius = radius
        wheel.userData.axleX = x
        const tyre = new THREE.Mesh(
          build(`wagon-wheel:${radius.toFixed(2)}`, () => buildWagonWheel(radius)),
          ironwork,
        )
        wheel.add(tyre)
        axleParent.add(wheel)
      }
    }

    if (enhanced) {
      const yoke = new THREE.Mesh(this.acquireArtGeometry('draft-yoke', buildDraftYoke), timber)
      yoke.name = 'draft-yoke'
      yoke.position.set(5.5, 2.02, 0)
      group.add(yoke)
      for (const side of [-1, 1]) {
        const trace = new THREE.Mesh(this.acquireArtGeometry('draft-trace', () =>
          taperedBox({ width: 1, height: 0.045, depth: 0.045 })), leather)
        trace.name = side < 0 ? 'left-trace' : 'right-trace'
        trace.position.set(3.7, 1.65, side * 0.65)
        trace.scale.x = 3.2
        group.add(trace)
      }
    } else group.add(new THREE.Mesh(build('wagon-harness', () => buildHarness()), leather))
    for (const side of [-1, 1]) {
      const ox = new THREE.Group()
      ox.name = 'draft-ox'
      ox.position.set(WAGON_RIG.oxX, 0, side * WAGON_RIG.oxZ)
      const body = new THREE.Mesh(enhanced
        ? this.acquireArtGeometry('articulated-ox-body', () => animalBody('ox'))
        : build('ox-body', () => buildOxBody()), hide)
      if (enhanced) body.name = 'torso'
      ox.add(body)
      const head = new THREE.Mesh(enhanced ? this.acquireArtGeometry('articulated-ox-head', () => animalHead('ox'))
        : build('ox-head', () => buildOxHead()), hide)
      head.name = 'ox-head'
      head.position.set(0, WAGON_RIG.oxHeadY, WAGON_RIG.oxHeadZ)
      head.rotation.x = 0.22
      ox.add(head)
      // The team faces the way the cart travels, which is +X.
      ox.rotation.y = Math.PI / 2
      group.add(ox)
      if (enhanced) {
        const legs: CreatureLeg[] = []
        for (const front of [true, false]) for (const side of [-1, 1]) {
          const leg = createCreatureLeg('ox', `ox-${front ? 'front' : 'hind'}-${side < 0 ? 'left' : 'right'}`,
            1.2, front, side, leather, build)
          leg.upper.position.set(side * 0.34, 1.2, front ? 0.6 : -0.6)
          ox.add(leg.upper)
          legs.push(leg)
        }
        const pivot = new THREE.Group()
        pivot.name = 'body-pivot'
        pivot.add(...ox.children)
        ox.add(pivot)
        this.creaturePresenters.add(new CreaturePresenter(ox, this.artLibrary, this.artGeometry, 'illustrated-ox', legs))
      }
      const shadow = this.artLibrary.createContactShadow({ radius: 1.05 })
      shadow.position.set(WAGON_RIG.oxX, 0, side * WAGON_RIG.oxZ)
      group.add(shadow)
    }

    if (gilded) {
      const beacon = new THREE.Mesh(
        new THREE.TorusGeometry(2.4, 0.12, 8, 28),
        new THREE.MeshBasicMaterial({
          color: this.palette.warning,
          transparent: true,
          opacity: 0.62,
        }),
      )
      beacon.position.y = 0.18
      beacon.rotation.x = Math.PI / 2
      group.add(beacon)
    }

    this.markCharacterShadows(group)
    if (enhanced) {
      const frame = new THREE.Group()
      frame.name = 'wagon-frame-pivot'
      for (const child of [...group.children]) {
        if (child.name === 'draft-ox' || child.name === 'draft-yoke' ||
            child.name.endsWith('-trace') || child.userData.noComicOutline === true) continue
        frame.add(child)
      }
      group.add(frame)
      const facing = new THREE.Group()
      facing.name = 'wagon-turn-pivot'
      facing.add(...group.children)
      group.add(facing)
      this.creaturePresenters.add(new CreaturePresenter(group, this.artLibrary, this.artGeometry,
        `illustrated-wagon:${key}`, [], ['cargo']))
      this.wagonPresenters.add(new WagonPresenter(group))
    }
    group.position.set(-54, 0, -23)
    return group
  }

  /**
   * Layer 3 — the four things that come out of the forest.
   *
   * They keep the humanoid pivot names on purpose: `animateCharacter`, the death
   * motion, the outline pass and the health bar all keep working with no beast
   * branch, and the stride that swings a soldier's arms swings a wolf's front legs
   * in diagonal pairs instead. What changed is that each animal now has its own
   * body, skull, limbs and tail rather than four scalars over a shared box, and its
   * own joint table in `BEAST_RIG` so the legs start where the ribs end.
   *
   * The pivots come from `buildBeastSkeleton`, which owns the fact that `head-pivot`
   * is a joint at the front shoulder rather than a second root at the animal's feet.
   * Read that docblock before moving a head mesh: `headY` and `headZ` here are
   * measured **from the neck**, not from the ground, and `BEAST_RIG`'s are not.
   */
  private createBeast(role: BeastRole): THREE.Group {
    const kind = role as BeastKind
    const enhanced = this.visualPolicy.mode === 'enhanced'
    const rig = BEAST_RIG[kind]
    const {
      root: group,
      torsoPivot,
      headPivot,
      pelvisPivot,
      headY,
      headZ,
    } = buildBeastSkeleton(rig)

    const pelt = this.beastPeltColor(role)
    const hideMaterial = this.artLibrary.acquireMaterial(`beast:hide:${role}`, {
      color: pelt,
      surface: 'cloth',
    })
    const darkMaterial = this.artLibrary.acquireMaterial(`beast:dark:${role}`, {
      color: mix(pelt, this.visualPolicy.mode === 'enhanced' ? new THREE.Color(0x26231f) : this.palette.bg, 0.55),
      surface: 'dark',
    })
    const build = (key: string, factory: () => THREE.BufferGeometry) =>
      this.acquireArtGeometry(key, factory)

    const torso = new THREE.Mesh(
      enhanced ? this.acquireArtGeometry(`animal-body:${role}`, () => animalBody(kind))
        : build(`beast-body:${role}`, () => buildBeastBody(kind)),
      hideMaterial,
    )
    torso.name = 'torso'
    torso.position.y = rig.backHeight
    torsoPivot.add(torso)

    const head = new THREE.Mesh(
      enhanced ? this.acquireArtGeometry(`animal-head:${role}`, () => animalHead(kind))
        : build(`beast-head:${role}`, () => buildBeastHead(kind)),
      hideMaterial,
    )
    head.name = 'head'
    head.position.set(0, headY, headZ)
    headPivot.add(head)

    const articulatedLegs: CreatureLeg[] = []
    // Front limbs answer to `leftArm` / `rightArm`, hind limbs to `leftLeg` /
    // `rightLeg`, so the shared stride already produces a diagonal gait.
    for (const [name, side, front] of [
      ['leftArm', -1, true],
      ['rightArm', 1, true],
      ['leftLeg', -1, false],
      ['rightLeg', 1, false],
    ] as const) {
      const length = front ? rig.frontLimb : rig.hindLimb
      const articulated = this.visualPolicy.mode === 'enhanced'
        ? createCreatureLeg(kind, name, length, front, side, darkMaterial, build) : null
      const pivot = articulated?.upper ?? new THREE.Group()
      pivot.name = name
      pivot.position.set(
        side * (front ? rig.frontX : rig.hindX),
        front ? rig.frontJointY : rig.hindJointY,
        front ? rig.frontZ : rig.hindZ,
      )
      if (articulated) articulatedLegs.push(articulated)
      else {
        const limb = new THREE.Mesh(
          build(`beast-limb:${role}:${front ? 'front' : 'hind'}`, () =>
            buildBeastLimb(kind, front, length),
          ),
          darkMaterial,
        )
        pivot.add(limb)
      }
      ;(front ? torsoPivot : pelvisPivot).add(pivot)
    }

    const tailPivot = new THREE.Group()
    tailPivot.name = 'tail-pivot'
    tailPivot.position.set(0, rig.tailY, rig.tailZ)
    const tail = new THREE.Mesh(
      enhanced && kind === 'wolf' ? this.acquireArtGeometry('animal:wolf-brush', wolfBrush)
        : build(`beast-tail:${role}`, () => buildBeastTail(kind)),
      darkMaterial,
    )
    tailPivot.add(tail)
    pelvisPivot.add(tailPivot)

    const ring = new THREE.Mesh(
      build('faction-ring', () => new THREE.RingGeometry(0.72, 0.9, 24)),
      new THREE.MeshBasicMaterial({
        color: this.allegianceColor('beast'),
        transparent: true,
        opacity: 0.48,
        forceSinglePass: this.visualPolicy.mode === 'enhanced',
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    )
    ring.name = 'faction-ring'
    ring.position.y = 0.05
    ring.rotation.x = -Math.PI / 2
    ring.renderOrder = 2
    group.add(ring)
    group.add(this.artLibrary.createContactShadow({ radius: rig.footprint }))

    this.markCharacterShadows(group)
    const beastRig: CharacterRig = {
      torsoPivot,
      leftArm: group.getObjectByName('leftArm') ?? null,
      rightArm: group.getObjectByName('rightArm') ?? null,
      leftElbow: group.getObjectByName('leftElbow') ?? null,
      rightElbow: group.getObjectByName('rightElbow') ?? null,
      leftLeg: group.getObjectByName('leftLeg') ?? null,
      rightLeg: group.getObjectByName('rightLeg') ?? null,
      leftKnee: group.getObjectByName('leftKnee') ?? null,
      rightKnee: group.getObjectByName('rightKnee') ?? null,
      weapon: null,
      cloak: tailPivot,
      // A quadruped's chest sits at its own origin — `buildBeastSkeleton` puts no
      // waist under it — so its chest space and its body space are the same frame.
      waistY: 0,
      shoulderY: rig.frontJointY,
      upperArm: rig.frontLimb * 0.5,
      forearm: rig.frontLimb * 0.5,
      elbowRest: 0,
      armSplay: 0,
      legSplay: 0,
      mainHand: 1,
      beast: kind,
      boundArms: false,
      lean: 0,
    }
    group.userData.rig = beastRig
    if (this.visualPolicy.mode === 'enhanced') {
      this.creaturePresenters.add(new CreaturePresenter(group, this.artLibrary, this.artGeometry,
        `illustrated-beast:${role}`, articulatedLegs))
    }
    return group
  }

  private beastPeltColor(role: BeastRole): THREE.Color {
    if (this.visualPolicy.mode === 'enhanced') {
      return new THREE.Color(role === 'wolf' ? 0x837d6e : role === 'boar' ? 0x695443 : role === 'bear' ? 0x594733 : 0x78816b)
    }
    const base = this.allegianceColor('beast')
    if (role === 'wolf') return mix(base, this.palette.borderStrong, 0.42)
    if (role === 'boar') return mix(base, this.palette.text, 0.3)
    if (role === 'bear') return mix(base, this.palette.bg, 0.22)
    return mix(base, this.palette.success, 0.32)
  }

  private spawnActor(
    allegiance: Allegiance,
    role: ActorRole,
    x: number,
    z: number,
    index: number,
    options: ActorSpawnOptions,
  ): Actor {
    this.claimActorSlot(options.budget)
    const beast = isBeastRole(role) ? BEAST_PROFILES[role] : null
    // Appearance hangs off the most durable identity the caller can offer, falling
    // back to the spawn counter only for actors that genuinely have no other name.
    // Anything keyed on the counter alone changes face after a reload.
    const identity =
      options.appearanceId ?? options.generatedSpawnId ?? `seq:${String(index)}`
    // The variant picks headgear, hair, weapon and cloth tint out of the kit's own
    // sets. It is an integer rather than a float so every person the game can build
    // stays enumerable, which is what keeps the geometry cache bounded.
    const variant = artVariation(
      this.generatedBlueprint.seed,
      `npc:variant:${allegiance}:${role}:${identity}`,
    ).integer(0, CHARACTER_VARIANTS)
    const mesh = beast
      ? this.createBeast(role as BeastRole)
      : this.createCharacter(
          isFactionAllegiance(allegiance) ? allegiance : 'guard',
          false,
          role,
          variant,
          options.finaleProfile,
        )
    // Scale stays here rather than in the geometry because
    // `actorColliderRadiusForRole` and `actorHealthBarHeight` are calibrated against
    // it. Shape differences live in the plan; size differences live where the
    // collision code can see them.
    if (beast) mesh.scale.setScalar(beast.scale)
    if (role === 'brute') mesh.scale.set(1.28, 1.12, 1.28)
    if (role === 'champion') {
      mesh.scale.set(1.3, 1.18, 1.3)
      const aura = new THREE.Mesh(
        new THREE.TorusGeometry(1.05, 0.12, 8, 24),
        new THREE.MeshBasicMaterial({
          color: this.palette.warning,
          transparent: true,
          opacity: 0.68,
        }),
      )
      aura.name = 'champion-aura'
      aura.position.y = 0.12
      aura.rotation.x = Math.PI / 2
      mesh.add(aura)
      const auraLight = new THREE.PointLight(this.palette.warning, 1.8, 9, 2)
      auraLight.position.y = 1.4
      mesh.add(auraLight)
    }
    if (role === 'archer') mesh.scale.setScalar(0.94)
    // §5D — a villager is smaller and unarmed, and a captive is roped. Both come
    // out of `resolveCharacterPlan` that way now: a peasant has no weapon geometry
    // at all rather than one built and then hidden, and the civil kit already wears
    // nobody's colours. A captive keeps a hidden dagger, because rescuing one hands
    // it back at `adoptCompanion`.
    if (role === 'captive') {
      mesh.scale.setScalar(0.94)
      const weapon = mesh.getObjectByName('weapon')
      if (weapon) weapon.visible = false
    }
    if (role === 'peasant') mesh.scale.setScalar(0.9)
    this.applyActorVisualVariation(mesh, allegiance, role, identity)
    const outlineBinding = this.registerOutline(mesh, this.visualPolicy.mode === 'enhanced' ? 'structural' : 'enemy')
    mesh.position.set(x, this.groundHeightAt(x, z), z)
    this.resolveCharacterOverlaps(mesh.position, this.actorColliderRadiusForRole(role))
    mesh.position.y = this.groundHeightAt(mesh.position.x, mesh.position.z)
    this.scene.add(mesh)
    const healthBar = this.createActorHealthBar(allegiance)
    healthBar.sprite.position.set(
      mesh.position.x,
      mesh.position.y + this.actorHealthBarHeight(role) * mesh.scale.y,
      mesh.position.z,
    )
    this.scene.add(healthBar.sprite)
    const phase = index * 0.73
    const home = mesh.position.clone()
    const initialAngle = phase * 4.7
    const baseHp = actorBaseHealth(role)
    const hp = Math.round(
      baseHp *
        this.enemyHealthMultiplier(allegiance) *
        Math.max(0.1, options.healthScale ?? 1),
    )
    const speed = beast?.speed ?? actorSpeedForRole(role)
    const actor: Actor = {
      id: options.generatedSpawnId
        ? `generated:${options.generatedSpawnId}`
        : `${allegiance}-${role}-${this.actorSequence++}`,
      allegiance,
      role,
      mesh,
      hp,
      maxHp: hp,
      speed,
      alive: true,
      attackCooldown: 0,
      home,
      wanderTarget: home
        .clone()
        .add(new THREE.Vector3(Math.sin(initialAngle) * 4.5, 0, Math.cos(initialAngle) * 4.5)),
      wanderTimer: 3.5 + (index % 4),
      targetId: null,
      stride: 0,
      phase,
      velocity: new THREE.Vector3(),
      gaitPhase: phase,
      visualSpeed: 0,
      motionBlend: 0,
      turnLean: 0,
      headYaw: 0,
      idleTimer: 0.2 + (index % 3) * 0.25,
      wanderPace: 0.82 + (Math.sin(phase * 2.7) + 1) * 0.08,
      retreatTimer: 0,
      reinforcementTimer: COMMANDER_REINFORCEMENT_INTERVAL,
      reinforcementsCalled: 0,
      objectiveEligible: options.objectiveEligible ?? true,
      squadEligible: options.squadEligible ?? true,
      squadSlot: null,
      aiMode: options.aiMode ?? 'normal',
      eventOwnerId: options.eventOwnerId ?? null,
      eventPropTargetId: options.eventPropTargetId ?? null,
      ignoredTargetId: options.ignoredTargetId ?? null,
      playerAggro: false,
      aggroMemory: 0,
      lastKnownTargetPos: null,
      rageTimer: 0,
      alertCooldown: 0,
      retaliationTimer: 0,
      healthBar: healthBar.sprite,
      healthBarCanvas: healthBar.canvas,
      healthBarTexture: healthBar.texture,
      healthBarVisibleUntil: 0,
      outlineBinding,
      outlineUntil: Number.POSITIVE_INFINITY,
      action: null,
      reaction: 'none',
      reactionRemaining: 0,
      poise: actorMaxPoise(role),
      maxPoise: actorMaxPoise(role),
      poiseRecoveryDelay: 0,
      staggerImmunity: 0,
      knockbackVelocity: new THREE.Vector3(),
      lastHitDirection: new THREE.Vector3(0, 0, 1),
      deathStyle: null,
      deathAge: 0,
      deathStartPosition: new THREE.Vector3(),
      deathStartRotation: new THREE.Euler(),
      deathTravelled: 0,
      deathAt: null,
      generatedRegionId: options.generatedRegionId ?? null,
      generatedEncounterId: options.generatedEncounterId ?? null,
      generatedSpawnId: options.generatedSpawnId ?? null,
      generatedObjectiveId: options.generatedObjectiveId ?? null,
      generatedUnique: options.generatedUnique ?? false,
      hostileToPlayer:
        // Roadmap 1.6 — «Устав звериного перемирия». The truce is a spawn-time rule, not a
        // damage-time one: a wolf under it simply is not the player's enemy, so morale,
        // threat selection and the minimap colour all agree without a special case each.
        // `damageActor` breaks it the moment the player swings first.
        this.doctrineEffects.beastTruce && isBeastRole(role)
          ? false
          : (options.hostileToPlayer ?? hostile(allegiance, this.faction)),
      budgetCategory: options.budget,
      packId: options.packId ?? null,
      packKinSize: Math.max(1, options.packKinSize ?? 1),
      routTimer: 0,
      routReason: 'none',
      rallyTimer: 0,
      commanderLostTimer: 0,
      // Staggered by spawn index so a whole squad does not check morale on one frame.
      moraleTimer: (index % 7) * (MORALE_CHECK_INTERVAL / 7),
      order: null,
      alertPos: null,
      alertTimer: 0,
      alarmPos: null,
      chargeWindup: 0,
      chargeTimer: 0,
      chargeCooldown: 0,
      chargeDirection: new THREE.Vector3(0, 0, 1),
    }
    if (
      !this.isWalkablePosition(
        actor.wanderTarget.x,
        actor.wanderTarget.z,
        this.actorColliderRadiusForRole(role),
      )
    ) {
      this.chooseWanderTarget(actor)
    }
    this.actors.push(actor)
    this.updateActorOutlineVisibility(actor)
    return actor
  }

  private spawnAmbush(): void {
    const x = this.caravan.position.x
    const z = this.caravan.position.z
    const availableSlots = this.reserveActorSlotsUpTo('campaign', 2)
    const generatedOptions: ActorSpawnOptions = {
      budget: 'campaign',
      objectiveEligible: false,
      squadEligible: false,
      generatedRegionId: this.generatedRegionIdAt(x, z),
    }
    if (availableSlots >= 1) {
      this.spawnActor(
        'guard',
        'soldier',
        x - 5,
        z - 4,
        this.actors.length + 1,
        generatedOptions,
      )
    }
    if (availableSlots >= 2) {
      this.spawnActor(
        'guard',
        'soldier',
        x + 5,
        z + 4,
        this.actors.length + 2,
        generatedOptions,
      )
    }
    if (availableSlots > 0) {
      this.callbacks.onNotice(CARAVAN_AMBUSH_NOTICE, 'warning')
    }
  }

  private addTrauma(amount: number): void {
    if (!this.screenShakeEnabled || this.paused || this.ended || amount <= 0) return
    this.trauma = Math.min(1, this.trauma + amount)
  }

  private queueCameraAccent(
    kind: CameraAccentKind,
    magnitude: number,
    duration: number,
  ): void {
    if (!this.screenShakeEnabled || this.reducedMotion || this.paused || this.ended) return
    enqueueCameraAccent(this.cameraAccents, kind, magnitude, duration)
  }

  private presentCameraFeedback(event: CombatFeedbackEvent): void {
    if (event.targetId === 'player' && event.weight === 'blocked') {
      this.queueCameraAccent('block', -0.8, 0.12)
      return
    }
    if (!event.directPlayerAction || !event.killed || event.targetId === 'player') return

    const distance = Math.hypot(
      event.position.x - this.player.position.x,
      event.position.z - this.player.position.z,
    )
    const strength = 1 - Math.min(1, distance / KILL_ACCENT_RANGE)
    if (strength > 0) this.queueCameraAccent('kill', -2.4 * strength, 0.2)
  }

  private updateCameraEffects(delta: number): void {
    if (!this.screenShakeEnabled || this.reducedMotion) {
      this.resetCameraMotion()
      return
    }
    this.sprintFovBlend = dampValue(
      this.sprintFovBlend,
      this.isSprinting ? 1 : 0,
      SPRINT_BLEND_DAMPING,
      delta,
    )
    this.cameraAccentOffset = advanceCameraAccents(this.cameraAccents, delta)
  }

  private resetCameraMotion(): void {
    this.trauma = 0
    this.cameraAccents.length = 0
    this.sprintFovBlend = 0
    this.cameraAccentOffset = 0
    this.isSprinting = false
    this.currentFov = CAMERA_BASE_FOV
    if (this.camera.fov === CAMERA_BASE_FOV) return
    this.camera.fov = CAMERA_BASE_FOV
    this.camera.updateProjectionMatrix()
  }

  private updateCameraFov(delta: number, immediate: boolean): void {
    if (
      immediate ||
      !this.screenShakeEnabled ||
      this.reducedMotion ||
      this.paused ||
      this.ended
    ) {
      this.resetCameraMotion()
      return
    }

    const targetFov = composeCameraFov(this.sprintFovBlend, this.cameraAccentOffset)
    this.currentFov = dampValue(this.currentFov, targetFov, CAMERA_FOV_DAMPING, delta)
    if (Math.abs(this.camera.fov - this.currentFov) < 0.01) return
    this.camera.fov = this.currentFov
    this.camera.updateProjectionMatrix()
  }

  private clearTransientCombatFeedback(): void {
    this.secondaryEffects?.clear()
    this.hideFinaleTelegraphs()
    this.resetCameraMotion()
    this.damageFlash = 0
    this.hitStopRemaining = 0
    this.pendingCleaveHitStop = 0
    this.calloutCooldown = 0
    this.attackAnimation = 0
    this.activePlayerAttackKind = 'melee'
    settleCombatMastery(this.combatMastery, this.melee)
    this.damageNumberFx.forEach((entry) => this.releaseDamageNumberFx(entry))
    this.comicCalloutFx.forEach((entry) => this.releaseComicCalloutFx(entry))
    this.impactRayFx.forEach((entry) => this.releaseImpactRayFx(entry))
    this.weaponTrail.visible = false
    this.weaponTrail.material.opacity = 0
    this.releaseAllTelegraphs()
  }

  private presentCombatFeedback(
    event: CombatFeedbackEvent,
    channels: CombatFeedbackChannels = {},
  ): void {
    if (!event.applied) return
    if (channels.number ?? true) this.spawnDamageNumber(event)
    if ((channels.ray ?? true) && event.presentationContact === undefined) this.spawnImpactRay(event)
    if (channels.callout ?? true) this.spawnComicCallout(event)
    if (channels.hitStop ?? true) this.requestHitStop(this.hitStopForEvent(event))
    if (channels.camera ?? true) this.presentCameraFeedback(event)
    if (channels.sound ?? true) this.presentCombatAudio(event)
  }

  private presentCombatAudio(event: CombatFeedbackEvent): void {
    const intensity = THREE.MathUtils.clamp(
      event.dealt / (event.targetId === 'player' ? 24 : 36),
      0,
      1,
    )
    const variantSeed = this.stableSeed(
      `${event.targetId}:${event.attackKind}:${event.weight}`,
    )
    const impactCue: Extract<SoundCue, 'hitLight' | 'hitHeavy' | 'block'> =
      event.weight === 'blocked'
        ? 'block'
        : event.weight === 'heavy' || event.weight === 'lethal'
          ? 'hitHeavy'
          : 'hitLight'
    this.playSound(impactCue, {
      position: event.position,
      intensity,
      variantSeed,
    })
    if (!event.killed) return
    this.playSound('gore', {
      position: event.position,
      intensity,
      variantSeed: variantSeed + 1,
    })
    this.playSound('down', {
      position: event.position,
      intensity,
      variantSeed: variantSeed + 2,
    })
  }

  private presentCleaveFeedback(events: CombatFeedbackEvent[]): void {
    if (events.length === 0) return
    const heaviest = events.reduce((best, event) =>
      HIT_WEIGHT_PRIORITY[event.weight] > HIT_WEIGHT_PRIORITY[best.weight] ? event : best,
    )
    const position = events
      .reduce((centroid, event) => centroid.add(event.position), new THREE.Vector3())
      .multiplyScalar(1 / events.length)
    const direction = events.reduce(
      (average, event) => average.add(event.direction),
      new THREE.Vector3(),
    )
    if (direction.lengthSq() > 0.0001) direction.normalize()
    else direction.copy(heaviest.direction)
    const summary: CombatFeedbackEvent = {
      ...heaviest,
      dealt: events.reduce((total, event) => total + event.dealt, 0),
      killed: events.some((event) => event.killed),
      position,
      direction,
    }
    this.presentCombatFeedback(summary, {
      number: false,
      ray: false,
      hitStop: false,
      camera: false,
    })
    this.pendingCleaveHitStop = events.reduce(
      (duration, event) =>
        Math.max(duration, event.weight === 'lethal' ? HIT_STOP_LETHAL : HIT_STOP_CLEAVE),
      0,
    )
    this.requestHitStop(this.pendingCleaveHitStop)
    this.pendingCleaveHitStop = 0
  }

  private hitStopForEvent(event: CombatFeedbackEvent): number {
    if (event.targetId === 'player' && event.weight === 'blocked') return HIT_STOP_BLOCK
    if (!event.directPlayerAction) return 0
    if (event.attackKind === 'cleave') {
      return event.weight === 'lethal' ? HIT_STOP_LETHAL : HIT_STOP_CLEAVE
    }
    if (event.weight === 'lethal') return HIT_STOP_LETHAL
    if (event.weight === 'heavy') return HIT_STOP_HEAVY
    return HIT_STOP_NORMAL
  }

  private requestHitStop(seconds: number): void {
    if (seconds <= 0 || this.paused || this.ended) return
    const requested =
      !this.screenShakeEnabled || this.reducedMotion
        ? Math.min(seconds, HIT_STOP_REDUCED_MAX)
        : seconds
    this.hitStopRemaining = Math.max(this.hitStopRemaining, requested)
  }

  private updateComicHitFx(delta: number): void {
    this.calloutCooldown = Math.max(0, this.calloutCooldown - delta)
    this.updateDamageNumberFx(delta)
    this.updateComicCalloutFx(delta)
    this.updateImpactRayFx(delta)
    this.updateWeaponTrail()
  }

  private spawnDamageNumber(event: CombatFeedbackEvent): void {
    if (
      (!event.directPlayerAction && event.targetId !== 'player') ||
      (event.targetId !== 'player' &&
        event.position.distanceToSquared(this.player.position) > DAMAGE_NUMBER_DISTANCE_SQ)
    ) {
      return
    }
    const value = event.dealt > 0 ? Math.max(1, Math.round(event.dealt)) : 0
    if (value === 0) return
    const priority = HIT_WEIGHT_PRIORITY[event.weight]
    const merged = this.damageNumberFx.find(
      (entry) =>
        entry.active &&
        entry.targetId === event.targetId &&
        entry.attackKind === event.attackKind &&
        entry.mergeAge <= NUMBER_MERGE_WINDOW,
    )
    if (merged) {
      merged.value += value
      merged.mergeAge = 0
      merged.age = Math.min(merged.age, merged.lifetime * 0.3)
      if (priority > merged.priority) {
        merged.priority = priority
        merged.weight = event.weight
      }
      this.drawDamageNumber(merged, event.targetId === 'player')
      return
    }

    const entry = this.acquireDamageNumberFx(priority)
    entry.targetId = event.targetId
    entry.attackKind = event.attackKind
    entry.value = value
    entry.weight = event.weight
    entry.age = 0
    entry.mergeAge = 0
    entry.lifetime = DAMAGE_NUMBER_LIFE
    entry.active = true
    entry.priority = priority
    entry.sprite.visible = true
    entry.material.opacity = 1
    entry.sprite.position.copy(this.damageNumberSpawnPosition(event))

    const lateral = new THREE.Vector3(-event.direction.z, 0, event.direction.x)
    if (lateral.lengthSq() <= 0.0001) {
      lateral.set(Math.cos(this.cameraYaw), 0, Math.sin(this.cameraYaw))
    } else {
      lateral.normalize()
    }
    const side = this.damageNumberSequence % 2 === 0 ? -1 : 1
    const offset = 0.22 + (Math.floor(this.damageNumberSequence / 2) % 3) * 0.08
    this.damageNumberSequence += 1
    entry.sprite.position.addScaledVector(lateral, side * offset)
    entry.velocity.set(0, 0, 0)
    if (!this.reducedMotion) {
      entry.velocity.copy(event.direction).multiplyScalar(0.26)
      entry.velocity.y = 0.82
    }
    this.drawDamageNumber(entry, event.targetId === 'player')
    const [width, height] = this.damageNumberScale(entry.weight)
    entry.sprite.scale.set(width * 0.56, height * 0.56, 1)
  }

  private damageNumberSpawnPosition(event: CombatFeedbackEvent): THREE.Vector3 {
    if (event.targetId === 'player') {
      return this.player.position.clone().add(new THREE.Vector3(0, 3.18, 0))
    }
    const target = this.actors.find((actor) => actor.id === event.targetId)
    if (target) {
      return target.mesh.position
        .clone()
        .add(new THREE.Vector3(0, 3.2 * target.mesh.scale.y, 0))
    }
    return event.position.clone().add(new THREE.Vector3(0, 1.6, 0))
  }

  private acquireDamageNumberFx(priority: number): DamageNumberFx {
    const inactive = this.damageNumberFx.find((entry) => !entry.active)
    if (inactive) return inactive
    if (this.damageNumberFx.length < DAMAGE_NUMBER_MAX) {
      const entry = this.createDamageNumberFx()
      this.damageNumberFx.push(entry)
      return entry
    }
    const recycled = this.damageNumberFx.reduce((candidate, entry) => {
      if (entry.priority !== candidate.priority) {
        return entry.priority < candidate.priority ? entry : candidate
      }
      return entry.age > candidate.age ? entry : candidate
    })
    this.releaseDamageNumberFx(recycled)
    recycled.priority = priority
    return recycled
  }

  private createDamageNumberFx(): DamageNumberFx {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 128
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.generateMipmaps = false
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    })
    const sprite = new THREE.Sprite(material)
    sprite.visible = false
    sprite.renderOrder = 10
    this.scene.add(sprite)
    return {
      sprite,
      canvas,
      texture,
      material,
      targetId: null,
      attackKind: null,
      value: 0,
      weight: 'normal',
      age: 0,
      mergeAge: 0,
      lifetime: DAMAGE_NUMBER_LIFE,
      velocity: new THREE.Vector3(),
      active: false,
      priority: 0,
    }
  }

  private drawDamageNumber(entry: DamageNumberFx, incomingPlayerDamage: boolean): void {
    const context = entry.canvas.getContext('2d')
    if (!context) throw new Error('Comic damage-number canvas context is unavailable.')
    context.clearRect(0, 0, entry.canvas.width, entry.canvas.height)
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.lineJoin = 'round'
    context.font = '900 82px "Segoe UI", Aptos, Calibri, sans-serif'
    context.lineWidth = 18
    context.strokeStyle = this.palette.bg.getStyle()
    context.fillStyle = this.damageNumberColor(entry.weight, incomingPlayerDamage).getStyle()
    const text = String(entry.value)
    context.strokeText(text, 128, 70)
    context.fillText(text, 128, 70)
    entry.texture.needsUpdate = true
  }

  private damageNumberColor(weight: HitWeight, incomingPlayerDamage: boolean): THREE.Color {
    if (weight === 'blocked') return this.palette.link
    if (weight === 'lethal') return this.palette.danger
    if (weight === 'heavy') return this.palette.warning
    return incomingPlayerDamage ? this.palette.danger : this.palette.text
  }

  private damageNumberScale(weight: HitWeight): readonly [number, number] {
    if (weight === 'lethal') return [2.35, 1.18]
    if (weight === 'blocked') return [2.05, 1.03]
    if (weight === 'heavy') return [2.15, 1.08]
    return [1.85, 0.93]
  }

  private updateDamageNumberFx(delta: number): void {
    for (const entry of this.damageNumberFx) {
      if (!entry.active) continue
      entry.age += delta
      entry.mergeAge += delta
      if (entry.age >= entry.lifetime) {
        this.releaseDamageNumberFx(entry)
        continue
      }
      if (!this.reducedMotion) entry.sprite.position.addScaledVector(entry.velocity, delta)
      const pop = THREE.MathUtils.clamp(entry.age / 0.08, 0, 1)
      const fade = THREE.MathUtils.clamp((entry.lifetime - entry.age) / 0.18, 0, 1)
      const settle = entry.age < 0.08 ? THREE.MathUtils.lerp(0.56, 1.08, pop) : 1
      const [width, height] = this.damageNumberScale(entry.weight)
      entry.sprite.scale.set(width * settle, height * settle, 1)
      entry.material.opacity = fade
    }
  }

  private releaseDamageNumberFx(entry: DamageNumberFx): void {
    entry.active = false
    entry.sprite.visible = false
    entry.material.opacity = 0
    entry.targetId = null
    entry.attackKind = null
    entry.value = 0
    entry.weight = 'normal'
    entry.age = 0
    entry.mergeAge = 0
    entry.priority = 0
    entry.velocity.set(0, 0, 0)
    const context = entry.canvas.getContext('2d')
    if (context) {
      context.clearRect(0, 0, entry.canvas.width, entry.canvas.height)
      entry.texture.needsUpdate = true
    }
  }

  private spawnComicCallout(event: CombatFeedbackEvent): void {
    if (
      this.calloutCooldown > 0 ||
      (!event.directPlayerAction && !(event.targetId === 'player' && event.weight === 'blocked'))
    ) {
      return
    }
    const chance =
      event.weight === 'lethal'
        ? 1
        : event.weight === 'heavy'
          ? 0.7
          : event.weight === 'blocked'
            ? 0.45
            : event.attackKind === 'melee'
              ? 0.22
              : 0
    if (Math.random() > chance) return
    const word = this.chooseComicCallout(event)
    const priority = HIT_WEIGHT_PRIORITY[event.weight]
    const entry = this.acquireComicCalloutFx(priority)
    entry.word = word
    entry.age = 0
    entry.lifetime = CALLOUT_LIFE
    entry.active = true
    entry.priority = priority
    entry.material.map = this.getComicCalloutTexture(word)
    entry.material.opacity = 1
    entry.material.needsUpdate = true
    entry.sprite.visible = true
    entry.sprite.position.copy(event.position)
    entry.sprite.position.y += 0.34
    entry.material.rotation = (Math.random() - 0.5) * 0.22
    entry.velocity.set(0, 0, 0)
    if (!this.reducedMotion) entry.velocity.set(0, 0.48, 0)
    const scale = 1.72 + priority * 0.18
    entry.sprite.scale.set(scale * 0.62, scale * 0.47, 1)
    this.calloutCooldown = CALLOUT_COOLDOWN
  }

  private chooseComicCallout(event: CombatFeedbackEvent): ComicCallout {
    if (event.weight === 'blocked') return 'БЛОК!'
    const candidates: readonly ComicCallout[] =
      event.attackKind === 'cleave'
        ? ['ХРЯСЬ!', 'БУМ!']
        : event.attackKind === 'arrow' || event.attackKind === 'actorArrow'
          ? ['БАЦ!', 'БУМ!']
          : event.weight === 'lethal'
            ? ['ХРЯСЬ!', 'БУМ!']
            : ['БАЦ!', 'ХРЯСЬ!']
    return candidates[Math.floor(Math.random() * candidates.length)]
  }

  private acquireComicCalloutFx(priority: number): ComicCalloutFx {
    const inactive = this.comicCalloutFx.find((entry) => !entry.active)
    if (inactive) return inactive
    if (this.comicCalloutFx.length < CALLOUT_MAX) {
      const entry = this.createComicCalloutFx()
      this.comicCalloutFx.push(entry)
      return entry
    }
    const recycled = this.comicCalloutFx.reduce((candidate, entry) => {
      if (entry.priority !== candidate.priority) {
        return entry.priority < candidate.priority ? entry : candidate
      }
      return entry.age > candidate.age ? entry : candidate
    })
    this.releaseComicCalloutFx(recycled)
    recycled.priority = priority
    return recycled
  }

  private createComicCalloutFx(): ComicCalloutFx {
    const material = new THREE.SpriteMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    })
    const sprite = new THREE.Sprite(material)
    sprite.visible = false
    sprite.renderOrder = 11
    this.scene.add(sprite)
    return {
      sprite,
      material,
      word: null,
      age: 0,
      lifetime: CALLOUT_LIFE,
      velocity: new THREE.Vector3(),
      active: false,
      priority: 0,
    }
  }

  private getComicCalloutTexture(word: ComicCallout): THREE.CanvasTexture {
    const key = `comic-callout-${word}`
    const cached = this.generatedTextures.get(key)
    if (cached) return cached
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 192
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Comic callout canvas context is unavailable.')
    const style = COMIC_CALLOUTS[word]
    const fill =
      word === 'БЛОК!'
        ? this.palette.link
        : word === 'ХРЯСЬ!'
          ? this.palette.danger
          : word === 'БУМ!'
            ? this.palette.accent
            : this.palette.warning
    context.save()
    context.translate(128, 96)
    context.beginPath()
    for (let index = 0; index < style.points * 2; index += 1) {
      const angle = style.rotation + (index * Math.PI) / style.points
      const radius = index % 2 === 0 ? 86 : 86 * style.innerRadius
      const x = Math.cos(angle) * radius
      const y = Math.sin(angle) * radius * (word === 'БЛОК!' ? 0.72 : 0.88)
      if (index === 0) context.moveTo(x, y)
      else context.lineTo(x, y)
    }
    context.closePath()
    context.lineJoin = 'round'
    context.lineWidth = 12
    context.strokeStyle = this.palette.bg.getStyle()
    context.fillStyle = fill.getStyle()
    context.stroke()
    context.fill()
    context.restore()
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.lineJoin = 'round'
    context.font = `900 ${word === 'ХРЯСЬ!' ? 44 : 52}px "Segoe UI", Aptos, Calibri, sans-serif`
    context.lineWidth = 11
    context.strokeStyle = this.palette.bg.getStyle()
    context.fillStyle = this.palette.accentFg.getStyle()
    context.strokeText(word, 128, 98)
    context.fillText(word, 128, 98)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.generateMipmaps = false
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    this.generatedTextures.set(key, texture)
    return texture
  }

  private updateComicCalloutFx(delta: number): void {
    for (const entry of this.comicCalloutFx) {
      if (!entry.active) continue
      entry.age += delta
      if (entry.age >= entry.lifetime) {
        this.releaseComicCalloutFx(entry)
        continue
      }
      if (!this.reducedMotion) entry.sprite.position.addScaledVector(entry.velocity, delta)
      const progress = entry.age / entry.lifetime
      const pop = THREE.MathUtils.clamp(entry.age / 0.07, 0, 1)
      const fade = THREE.MathUtils.clamp((1 - progress) / 0.32, 0, 1)
      const scale = (1.72 + entry.priority * 0.18) * THREE.MathUtils.lerp(0.62, 1, pop)
      entry.sprite.scale.set(scale, scale * 0.75, 1)
      entry.material.opacity = fade
    }
  }

  private releaseComicCalloutFx(entry: ComicCalloutFx): void {
    entry.active = false
    entry.sprite.visible = false
    entry.material.opacity = 0
    entry.word = null
    entry.age = 0
    entry.priority = 0
    entry.velocity.set(0, 0, 0)
  }

  private spawnImpactRay(event: Pick<CombatFeedbackEvent, 'position' | 'direction' | 'weight' | 'targetId' | 'directPlayerAction' | 'presentationContact'>): void {
    if (!event.directPlayerAction && event.targetId !== 'player') return
    const priority = HIT_WEIGHT_PRIORITY[event.weight]
    const entry = this.acquireImpactRayFx(priority)
    if (!entry) return
    entry.age = 0
    entry.lifetime = IMPACT_RAY_LIFE
    entry.active = true
    entry.priority = priority
    entry.weight = event.weight
    entry.physical = event.presentationContact != null
    entry.sprite.visible = true
    entry.sprite.position.copy(event.position)
    entry.sprite.scale.setScalar(0.4)
    entry.material.opacity = 1
    if (event.presentationContact) {
      this.contactNormal.copy(event.presentationContact.direction).transformDirection(this.camera.matrixWorldInverse)
      entry.material.rotation = Math.atan2(this.contactNormal.y, this.contactNormal.x)
      entry.material.color.setHex(contactResponse(event.presentationContact.surface, event.weight === 'blocked', event.presentationContact.sourceSurface).color)
      entry.material.depthTest = true
    } else {
      entry.material.rotation = Math.random() * Math.PI
      entry.material.color.copy(this.impactRayColor(event.weight))
      entry.material.depthTest = false
    }
  }

  private acquireImpactRayFx(priority: number): ImpactRayFx | null {
    const inactive = this.impactRayFx.find((entry) => !entry.active)
    if (inactive) return inactive
    if (this.impactRayFx.length < IMPACT_RAY_MAX) {
      const entry = this.createImpactRayFx()
      this.impactRayFx.push(entry)
      return entry
    }
    if (priority < HIT_WEIGHT_PRIORITY.heavy) return null
    const recycled = this.impactRayFx
      .filter((entry) => entry.priority === HIT_WEIGHT_PRIORITY.normal)
      .sort((left, right) => right.age - left.age)[0]
    if (!recycled) return null
    this.releaseImpactRayFx(recycled)
    return recycled
  }

  private createImpactRayFx(): ImpactRayFx {
    const material = new THREE.SpriteMaterial({
      map: this.getImpactRayTexture(),
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    })
    const sprite = new THREE.Sprite(material)
    sprite.visible = false
    sprite.renderOrder = 9
    this.scene.add(sprite)
    return {
      sprite,
      material,
      age: 0,
      lifetime: IMPACT_RAY_LIFE,
      active: false,
      priority: 0,
      weight: 'normal',
    }
  }

  private getImpactRayTexture(): THREE.CanvasTexture {
    const key = 'comic-impact-rays'
    const cached = this.generatedTextures.get(key)
    if (cached) return cached
    const canvas = document.createElement('canvas')
    canvas.width = 128
    canvas.height = 128
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Comic impact-ray canvas context is unavailable.')
    context.translate(64, 64)
    context.lineCap = 'round'
    for (let index = 0; index < 16; index += 1) {
      const angle = (index / 16) * Math.PI * 2
      const inner = index % 2 === 0 ? 17 : 24
      const outer = index % 3 === 0 ? 57 : 48
      context.beginPath()
      context.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner)
      context.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer)
      context.lineWidth = index % 2 === 0 ? 5 : 3
      context.strokeStyle = '#ffffff'
      context.stroke()
    }
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.generateMipmaps = false
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    this.generatedTextures.set(key, texture)
    return texture
  }

  private impactRayColor(weight: HitWeight): THREE.Color {
    if (weight === 'blocked') return this.palette.link
    if (weight === 'lethal') return this.palette.danger
    if (weight === 'heavy') return this.palette.warning
    return this.palette.text
  }

  private updateImpactRayFx(delta: number): void {
    for (const entry of this.impactRayFx) {
      if (!entry.active) continue
      entry.age += delta
      if (entry.age >= entry.lifetime) {
        this.releaseImpactRayFx(entry)
        continue
      }
      const progress = entry.age / entry.lifetime
      entry.sprite.scale.setScalar(entry.physical
        ? this.reducedMotion ? 0.38 : THREE.MathUtils.lerp(0.22, 0.65, progress)
        : THREE.MathUtils.lerp(0.4, 1.8, progress))
      entry.material.opacity = 1 - progress
    }
  }

  private releaseImpactRayFx(entry: ImpactRayFx): void {
    entry.active = false
    entry.sprite.visible = false
    entry.material.opacity = 0
    entry.age = 0
    entry.priority = 0
    entry.weight = 'normal'
  }

  private createWeaponTrail(): THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> {
    const innerRadius = 0.42
    const outerRadius = 1.08
    const geometry = new THREE.RingGeometry(
      innerRadius,
      outerRadius,
      28,
      1,
      -Math.PI * 0.42,
      Math.PI * 0.94,
    )
    const positions = geometry.getAttribute('position')
    const colors: number[] = []
    const pale = this.palette.text.clone().lerp(this.palette.accentFg, 0.35)
    const edge = this.factionColor(this.faction).clone().lerp(this.palette.text, 0.18)
    for (let index = 0; index < positions.count; index += 1) {
      const radius = Math.hypot(positions.getX(index), positions.getY(index))
      const blend = THREE.MathUtils.clamp(
        (radius - innerRadius) / (outerRadius - innerRadius),
        0,
        1,
      )
      const color = pale.clone().lerp(edge, blend)
      colors.push(color.r, color.g, color.b)
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    const material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    })
    const trail = new THREE.Mesh(geometry, material)
    trail.name = 'weapon-trail'
    trail.position.set(0, -0.18, 0.04)
    trail.rotation.z = -0.72
    trail.visible = false
    trail.castShadow = false
    trail.receiveShadow = false
    trail.renderOrder = 7
    trail.userData.noComicOutline = true
    return trail
  }

  private updateWeaponTrail(): void {
    if ((this.honestMelee || this.melee.phase !== 'idle') && this.activePlayerAttackKind !== 'cleave') {
      const envelope = sampleMeleePresentation(this.melee, this.playerPose).trail
      const finisher = this.melee.beat === 3
      this.weaponTrail.visible = envelope > 0.02
      this.weaponTrail.material.opacity = envelope * (finisher ? 0.72 : 0.52)
      this.weaponTrail.scale.set(finisher ? 1.2 : 0.9, finisher ? 1.15 : 0.85, 1)
      this.weaponTrail.rotation.z = this.melee.beat === 2 ? 0.65 : -0.65
      return
    }
    if (
      this.activePlayerAttackKind === 'arrow' ||
      this.attackAnimation <= 0.1 ||
      this.attackAnimation >= 0.96
    ) {
      this.weaponTrail.visible = false
      this.weaponTrail.material.opacity = 0
      return
    }
    const progress = THREE.MathUtils.clamp((0.96 - this.attackAnimation) / 0.86, 0, 1)
    const envelope = Math.sin(progress * Math.PI)
    const cleaveScale = this.activePlayerAttackKind === 'cleave' ? 1.36 : 1
    this.weaponTrail.visible = envelope > 0.02
    this.weaponTrail.material.opacity = envelope * 0.72
    this.weaponTrail.scale.set(
      cleaveScale * (0.82 + progress * 0.3),
      cleaveScale * (0.76 + progress * 0.22),
      1,
    )
    this.weaponTrail.rotation.z = -0.82 + progress * 0.42
  }

  private createSparks(
    position: THREE.Vector3,
    incomingDirection: THREE.Vector3,
    count: number,
  ): void {
    if (this.paused || this.ended) return
    this.getSecondaryEffects().emit('spark', position, incomingDirection, this.palette.warning, count, this.visualPolicy)
  }

  private getContactPresentation(): ContactPresentation {
    this.contactPresentation ??= new ContactPresentation()
    return this.contactPresentation
  }

  private prepareTransientEffects(): void {
    const budget = this.transientBudget
    budget.begin(this.visualPolicy, this.camera)
    budget.reserveEnvironment(this.atmosphereRoot)
    if (this.meadowLights) {
      const density = this.weatherEnabled
        ? this.visualPolicy.density.foliage * (1 - this.artEnvironment.snow) * (1 - .62 * this.artEnvironment.rain) : 0
      const focus = this.meadowLights.position.copy(this.player.position)
      if (!this.onGround) focus.y = this.groundHeightAt(focus.x, focus.z)
      this.meadowLights.update(this.visualElapsed, this.nightFactor, this.wind.direction, density)
      budget.add(this.meadowLights, 'environment', 3)
    }
    for (const flame of this.flames) budget.reserveEnvironment(flame)
    for (const entry of this.telegraphPool) budget.add(entry.mesh, 'tell', 200, true)
    for (const mesh of this.finaleTelegraphs) budget.add(mesh, 'tell', 200, true)
    for (const projectile of this.projectiles) budget.add(projectile.mesh, 'projectile', 190, true)
    for (const pickup of this.lootPickups) if (pickup.active) {
      budget.addTree(pickup.tokenRoot, 'loot', 150, true)
      budget.addTree(pickup.root, 'loot', 20)
    }
    for (const burst of this.lootCollectionBursts) if (burst.active) budget.addTree(burst.root, 'loot', 25)
    if (this.secondaryEffects) budget.add(this.secondaryEffects.mesh, 'contact', 100)
    for (const entry of this.impactRayFx) if (entry.active) budget.add(entry.sprite, 'ray', 90 + entry.priority)
    for (const entry of this.damageNumberFx) if (entry.active) budget.add(entry.sprite, 'number', 70 + entry.priority)
    budget.add(this.weaponTrail, 'trail', 85)
    for (const particle of this.particles) budget.add(particle.mesh,
      particle.mode === 'smoke' ? 'smoke' : particle.mode === 'blood' || particle.mode === 'gib' ? 'gore' : 'debris',
      particle.mode === 'smoke' ? 5 : particle.mode === 'blood' ? 15 : 30)
    for (const entry of this.comicCalloutFx) if (entry.active) budget.add(entry.sprite, 'callout', 35 + entry.priority)
    for (const entry of this.decals) if (entry.active) budget.add(entry.mesh, 'decal', 10)
    budget.add(this.rain, 'weather', 45)
    budget.add(this.snow, 'weather', 45)
  }

  getTransientEffectInventory() {
    const sources: TransientSource[] = [
      this.weaponTrail, this.rain, this.snow,
      ...(this.meadowLights ? [this.meadowLights] : []),
      ...this.particles.map((entry) => entry.mesh), ...this.inactiveGoreParticles.map((entry) => entry.mesh),
      ...this.decals.map((entry) => entry.mesh), ...this.damageNumberFx.map((entry) => entry.sprite),
      ...this.comicCalloutFx.map((entry) => entry.sprite), ...this.impactRayFx.map((entry) => entry.sprite),
      ...this.projectiles.map((entry) => entry.mesh), ...this.telegraphPool.map((entry) => entry.mesh), ...this.finaleTelegraphs,
    ]
    for (const root of [this.atmosphereRoot, ...this.flames,
      ...this.lootPickups.map((entry) => entry.root), ...this.lootCollectionBursts.map((entry) => entry.root)]) {
      root.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Sprite ||
            object instanceof THREE.Points || object instanceof THREE.Line) sources.push(object)
      })
    }
    const receipts = transientAllocationReceipts(sources)
    if (this.secondaryEffects) {
      sources.push(this.secondaryEffects.mesh)
      receipts.push(...this.secondaryEffects.getAllocationReceipts())
    }
    return {
      sources, receipts, resources: sumVisualAllocationReceipts(receipts).postAndEffects,
      budget: this.transientBudget.snapshot(), complete: false,
      missing: ['Actual GPU allocation identities', 'Persistent effects outside known environment roots',
        'Canvas-backed texture storage', 'Shader uniforms, JS object storage and temporary peak allocations', 'Disjoint CPU/submission scopes'],
    }
  }

  private presentPhysicalContact(contact: PresentationContact, defense: boolean, weight: HitWeight, primary: boolean): void {
    if (this.paused || this.ended || contact.point.distanceToSquared(this.player.position) > DAMAGE_NUMBER_DISTANCE_SQ) return
    const response = contactResponse(contact.surface, defense, contact.sourceSurface)
    this.contactColor.setHex(response.color)
    this.getSecondaryEffects().emit(response.kind, contact.point, contact.direction, this.contactColor,
      response.count, this.visualPolicy, contact.normal)
    if (primary) this.spawnImpactRay({
      position: contact.point, direction: contact.direction, weight, targetId: 'player', directPlayerAction: false,
      presentationContact: contact,
    })
  }

  private getSecondaryEffects(): SecondaryEffectPool {
    this.secondaryEffects ??= new SecondaryEffectPool(this.scene, this.generatedBlueprint.seed)
    return this.secondaryEffects
  }

  private acquireGoreParticle(): Particle | null {
    const pooled = this.inactiveGoreParticles.pop()
    if (pooled) return pooled
    if (this.activeGore >= GORE_MAX_ACTIVE) return null

    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1, 0),
      new THREE.MeshBasicMaterial({ color: GORE_COLORS[0], toneMapped: false }),
    )
    mesh.visible = false
    mesh.castShadow = false
    mesh.receiveShadow = false
    this.scene.add(mesh)
    return {
      mesh,
      velocity: new THREE.Vector3(),
      life: 0,
      initialLife: 0,
      baseScale: new THREE.Vector3(1, 1, 1),
      pooled: true,
      mode: 'blood',
    }
  }

  private createBloodBurst(
    position: THREE.Vector3,
    direction: THREE.Vector3,
    count: number,
    force: number,
    chunkCount = 0,
  ): void {
    const available = Math.min(count, GORE_MAX_ACTIVE - this.activeGore)
    if (available <= 0) return

    const outward = direction.clone()
    outward.y = 0
    if (outward.lengthSq() <= 0.0001) {
      outward.set(Math.random() - 0.5, 0, Math.random() - 0.5)
    }
    outward.normalize()
    const tangent = new THREE.Vector3(-outward.z, 0, outward.x)

    for (let index = 0; index < available; index += 1) {
      const particle = this.acquireGoreParticle()
      if (!particle) break
      const isChunk = index < chunkCount
      const radius = isChunk ? 0.14 + Math.random() * 0.15 : 0.045 + Math.random() * 0.07
      const verticalScale = isChunk ? radius : radius * (1.65 + Math.random() * 1.4)
      particle.mode = isChunk ? 'gib' : 'blood'
      particle.mesh.visible = true
      particle.mesh.position
        .copy(position)
        .addScaledVector(tangent, (Math.random() - 0.5) * 0.52)
        .add(new THREE.Vector3(0, (Math.random() - 0.5) * 0.28, 0))
      particle.mesh.rotation.set(
        Math.random() * TWO_PI,
        Math.random() * TWO_PI,
        Math.random() * TWO_PI,
      )
      particle.baseScale ??= new THREE.Vector3()
      particle.baseScale.set(radius, verticalScale, radius)
      particle.mesh.scale.copy(particle.baseScale)
      const material = particle.mesh.material
      if (material instanceof THREE.MeshBasicMaterial) {
        material.color.setHex(GORE_COLORS[index % GORE_COLORS.length])
      }
      particle.velocity
        .copy(outward)
        .multiplyScalar(force * (0.85 + Math.random() * 1.45))
        .addScaledVector(tangent, (Math.random() - 0.5) * force * 2.4)
      particle.velocity.x += (Math.random() - 0.5) * force * 0.7
      particle.velocity.y = force * (1.15 + Math.random() * (isChunk ? 1.8 : 2.8))
      particle.velocity.z += (Math.random() - 0.5) * force * 0.7
      const life = (isChunk ? 1.35 : 0.95) + Math.random() * (isChunk ? 0.75 : 0.85)
      particle.life = life
      particle.initialLife = life
      particle.splatScale =
        isChunk || index % 3 === 0
          ? (isChunk ? 0.42 : 0.16) + Math.random() * (isChunk ? 0.38 : 0.2)
          : undefined
      this.particles.push(particle)
      this.activeGore += 1
    }
  }

  private createDecal(): Decal {
    const material = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 1,
      depthWrite: false,
      alphaTest: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.DoubleSide,
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material)
    mesh.visible = false
    mesh.castShadow = false
    mesh.receiveShadow = false
    this.scene.add(mesh)
    const decal: Decal = {
      mesh,
      age: 0,
      lifetime: 0,
      serial: 0,
      active: false,
    }
    this.decals.push(decal)
    return decal
  }

  private spawnDecal(position: THREE.Vector3, kind: DecalKind, scale = 1): void {
    let decal = this.decals.find((candidate) => !candidate.active)
    if (!decal) {
      decal =
        this.decals.length < DECAL_MAX
          ? this.createDecal()
          : this.decals.reduce((oldest, candidate) =>
              candidate.serial < oldest.serial ? candidate : oldest,
            )
    }

    const texture = this.createDecalTexture(kind)
    if (decal.mesh.material.map !== texture) {
      decal.mesh.material.map = texture
      decal.mesh.material.needsUpdate = true
    }
    decal.mesh.material.opacity = 1
    decal.mesh.position.set(
      position.x,
      this.groundHeightAt(position.x, position.z) + DECAL_Y,
      position.z,
    )
    decal.mesh.rotation.set(-Math.PI / 2, 0, Math.random() * TWO_PI)
    decal.mesh.scale.set(
      scale * (0.82 + Math.random() * 0.36),
      scale * (0.82 + Math.random() * 0.36),
      1,
    )
    decal.mesh.visible = true
    decal.age = 0
    decal.lifetime = kind === 'blood' ? BLOOD_DECAL_LIFE : SCORCH_DECAL_LIFE
    decal.serial = ++this.decalSequence
    decal.active = true
  }

  private updateDecals(delta: number): void {
    for (const decal of this.decals) {
      if (!decal.active) continue
      decal.age += delta
      const remaining = decal.lifetime - decal.age
      if (remaining <= 0) {
        decal.active = false
        decal.mesh.visible = false
        continue
      }
      decal.mesh.material.opacity =
        remaining < DECAL_FADE ? THREE.MathUtils.clamp(remaining / DECAL_FADE, 0, 1) : 1
    }
  }

  private createHitParticles(position: THREE.Vector3, allegiance: Allegiance): void {
    if (this.paused || this.ended) return
    // Stage B supplies posed/material contacts. Keep the current admitted-contact anchor here.
    this.secondaryContactPoint.copy(position).y += 1.6
    this.getSecondaryEffects().emit('shard', this.secondaryContactPoint, null, this.allegianceColor(allegiance), 7, this.visualPolicy)
  }

  private createBleedParticle(): void {
    this.createBloodBurst(
      this.player.position.clone().add(new THREE.Vector3(0, 0.95, 0)),
      new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5),
      3,
      0.55,
    )
  }

  /**
   * Poses a body from one `CharacterPose`.
   *
   * Everything here is a trig expression over the pose and the cached rig, so it
   * allocates nothing and runs the same for the player and for twenty-five actors.
   *
   * The weapon is the interesting part. `weapon` has to stay a direct child of
   * `torso-pivot` — `attachTorch` and the player's weapon trail both parent to it —
   * so instead of reparenting it into the fist, the pose *solves* the arm chain and
   * writes the resulting hand position into the pivot. The grip is therefore in the
   * hand in every frame of every state, and the blade angle stays authored rather
   * than inherited, which is what stops a sword from lying along its owner's arm.
   */
  private animateCharacter(group: THREE.Group, pose: CharacterPose): void {
    const rig = group.userData.rig as CharacterRig | undefined
    if (!rig) return
    if (rig.beast) {
      this.animateBeastRig(rig, pose)
      return
    }
    // `updatePlayer` layers the evade dip on after this pass. Re-establishing the
    // skeletal baseline here makes that offset a pose rather than accumulated state.
    rig.torsoPivot.rotation.x = 0
    const playerAttack = group === this.player ? this.playerPose : null
    const sweep = playerAttack?.sweep ?? 0
    const stride = rig.boundArms ? 0 : pose.stride
    const swing = pose.stride
    const main = rig.mainHand > 0 ? rig.rightArm : rig.leftArm
    const mainElbow = rig.mainHand > 0 ? rig.rightElbow : rig.leftElbow
    const off = rig.mainHand > 0 ? rig.leftArm : rig.rightArm
    const offElbow = rig.mainHand > 0 ? rig.leftElbow : rig.rightElbow

    // The weapon arm drives the attack; the free arm counterbalances it. The windup
    // raises the arm up and out with the elbow folded, so the weapon is drawn back
    // over the shoulder; the strike throws it forward and down and straightens the
    // elbow through the blow.
    const mainX =
      stride * 0.62 -
      pose.attack * 0.95 -
      pose.anticipation * 2.1 -
      pose.recovery * 0.18 -
      pose.flinch * 0.3 +
      pose.stagger * 0.62
    const mainZ =
      rig.mainHand *
        (rig.armSplay + pose.anticipation * 0.42 + pose.flinch * 0.18 + pose.stagger * 0.42) -
      pose.attack * 0.2 + sweep * rig.mainHand * 0.7
    const offX =
      -stride * 0.62 +
      pose.anticipation * 0.32 +
      pose.flinch * 0.3 +
      pose.stagger * 0.62 -
      pose.attack * 0.16
    const offZ = -rig.mainHand * (rig.armSplay + pose.flinch * 0.18 + pose.stagger * 0.42)

    if (main) main.rotation.set(mainX, 0, mainZ)
    if (off) off.rotation.set(offX, 0, offZ)

    // Elbows carry the arm's rest flex, deepen when the arm swings forward, fold
    // through the windup and straighten through the strike. Flex is authored as a
    // positive bend and turned into a joint angle in one place, `elbowRotation`.
    const mainFlex = rig.boundArms
      ? rig.elbowRest
      : Math.max(
          0.04,
          rig.elbowRest +
            Math.max(0, -mainX) * 0.55 +
            pose.anticipation * 0.45 -
            pose.attack * 0.5 +
            pose.recovery * 0.2 +
            pose.stagger * 0.5,
        )
    const offFlex = rig.elbowRest + Math.max(0, -offX) * 0.55 + pose.stagger * 0.5
    const mainElbowX = elbowRotation(mainFlex)
    const offElbowX = elbowRotation(offFlex)
    if (mainElbow) mainElbow.rotation.x = mainElbowX
    if (offElbow) offElbow.rotation.x = offElbowX

    // Legs. A knee only bends one way, and it bends on the leg that is swinging
    // forward, which is the difference between walking and skating.
    const presenter = characterPresenter(group)
    const legStride = presenter ? pose.stride : stride
    const leftX = legStride
    const rightX = -legStride
    if (rig.leftLeg) rig.leftLeg.rotation.set(leftX, 0, presenter ? -rig.legSplay : rig.leftLeg.rotation.z)
    if (rig.rightLeg) rig.rightLeg.rotation.set(rightX, 0, presenter ? rig.legSplay : rig.rightLeg.rotation.z)
    if (rig.leftKnee) {
      rig.leftKnee.rotation.x = 0.04 + Math.max(0, -leftX) * 1.15 + pose.stagger * 0.5
    }
    if (rig.rightKnee) {
      rig.rightKnee.rotation.x = 0.04 + Math.max(0, -rightX) * 1.15 + pose.stagger * 0.5
    }

    if (rig.weapon) {
      // The rest pose points the blade up, forward and away from the body. Held
      // straight up it disappears inside its owner's own arm, which is exactly
      // what the old rig did and exactly why nobody could tell what anyone was
      // carrying.
      this.placeWeaponInHand(
        rig,
        main,
        mainX,
        mainZ,
        mainElbowX,
        0.34 -
          pose.anticipation * 0.6 +
          pose.attack * 1.85 -
          pose.recovery * 0.32 +
          mainX * 0.35,
        -rig.mainHand * (0.44 + pose.attack * 0.22 + sweep * 0.85) + mainZ * 0.4,
      )
    }

    if (rig.cloak) {
      // Cloth lags the body and lifts with speed. One expression, no damping state.
      rig.cloak.rotation.x =
        -0.05 -
        Math.abs(swing) * 0.42 -
        pose.attack * 0.2 +
        Math.sin(this.elapsed * 1.6) * 0.02
      rig.cloak.rotation.z = swing * 0.12
    }
    if (playerAttack) {
      this.animatePlayerPosture(group, rig, playerAttack)
      if (this.faction === 'guard') this.updateShieldPose()
    }
    presenter?.syncAttachments()
  }

  private animatePlayerPosture(
    group: THREE.Group,
    rig: CharacterRig,
    pose: CharacterPose & MeleePresentation,
  ): void {
    const motion = this.reducedMotion ? 0.45 : 1
    const weight = this.bowAiming || this.shieldActive ? 0 : pose.stride * motion
    const twist = pose.twist * rig.mainHand * motion - weight * .105
    const forwardLean = (.039 + (this.isSprinting ? .06 : 0)) * weight * weight
    const roll = weight * .038
    applyChestPose(rig.torsoPivot, rig.lean + forwardLean + pose.drive * motion, twist, roll)
    if (characterPresenter(group)) {
      const breath = this.bowAiming || this.reducedMotion ? 0 : Math.sin(this.elapsed * 1.72)
      rig.torsoPivot.scale.y = 1 + breath * .007
    }
    const pelvis = group.getObjectByName('pelvis-pivot')
    if (pelvis) pelvis.rotation.y = -twist * 0.28 + weight * .058
    const body = group.getObjectByName('body-pivot')
    if (body) body.position.y = -Math.pow(Math.min(1, Math.abs(pose.stride) / 0.62), 2) * 0.065
    const head = group.getObjectByName('head-pivot')
    if (head) {
      applyHeadPose(head, -forwardLean * 0.35,
        solveHeadYaw(rig.torsoPivot.rotation.x, twist, roll, -forwardLean * 0.35, 0), -roll * .65)
    }
  }

  /**
   * Solves the two-bone arm chain and drops the weapon pivot on the hand.
   *
   * Shared by the melee pose and the archer's draw so the two can never disagree
   * about where the fist is. Writes into one reused vector; allocates nothing.
   */
  private placeWeaponInHand(
    rig: CharacterRig,
    arm: THREE.Object3D | null,
    armX: number,
    armZ: number,
    elbowX: number,
    wristX: number,
    wristZ: number,
  ): void {
    if (!rig.weapon) return
    const hand = solveHandOffset(
      this.handOffset,
      rig.upperArm,
      rig.forearm,
      armX,
      armZ,
      elbowX,
    )
    rig.weapon.position.set(
      (arm ? arm.position.x : rig.mainHand * 0.6) + hand.x,
      (arm ? arm.position.y : rig.shoulderY) + hand.y,
      hand.z,
    )
    rig.weapon.rotation.set(wristX, 0, wristZ)
  }

  /** The same pose, remapped for something that walks on four legs. */
  private animateBeastRig(rig: CharacterRig, pose: CharacterPose): void {
    const kind = rig.beast
    if (!kind) return
    const reach =
      kind === 'wolf' ? 1.05 : kind === 'boar' ? 0.9 : kind === 'bear' ? 0.78 : 0.62
    const stride = pose.stride * reach
    const lunge = pose.attack * (kind === 'troll' ? 1.15 : 0.7)
    // A troll's arms are arms: its windup lifts both fists with the elbows folded and
    // the lunge brings them down. Four-legged beasts rear their forelegs back instead.
    const rear = kind === 'troll' ? -pose.anticipation * 1.7 : pose.anticipation * 0.35
    // Diagonal pairs: the front-left limb travels with the hind-right one.
    if (rig.leftArm) {
      rig.leftArm.rotation.set(-stride - lunge + rear + pose.stagger * 0.5, 0, 0)
    }
    if (rig.rightArm) {
      rig.rightArm.rotation.set(stride - lunge + rear + pose.stagger * 0.5, 0, 0)
    }
    if (rig.leftLeg) rig.leftLeg.rotation.set(stride * 0.88 - pose.stagger * 0.3, 0, 0)
    if (rig.rightLeg) rig.rightLeg.rotation.set(-stride * 0.88 - pose.stagger * 0.3, 0, 0)
    if (kind === 'troll') {
      const flex = 0.25 + pose.anticipation * 1.1 - pose.attack * 0.18 + pose.stagger * 0.35
      if (rig.leftElbow) rig.leftElbow.rotation.x = elbowRotation(Math.max(0.03, flex - stride * 0.12))
      if (rig.rightElbow) rig.rightElbow.rotation.x = elbowRotation(Math.max(0.03, flex + stride * 0.12))
    }
    if (rig.cloak) {
      // `cloak` holds the tail on a beast: it lifts with speed and tucks when hit.
      rig.cloak.rotation.x =
        -0.1 - Math.abs(stride) * 0.4 + pose.flinch * 0.9 + pose.stagger * 0.7
      rig.cloak.rotation.z = Math.sin(this.elapsed * 5.5 + stride * 3) * 0.16
    }
  }

  private animateActorCharacter(actor: Actor, delta: number, lookYaw: number): void {
    const pose = this.sampleActorPose(actor)
    this.animateCharacter(actor.mesh, pose)
    const rig = actor.mesh.userData.rig as CharacterRig | undefined
    const bodyPivot = actor.mesh.getObjectByName('body-pivot')
    const torsoPivot = actor.mesh.getObjectByName('torso-pivot')
    const pelvisPivot = actor.mesh.getObjectByName('pelvis-pivot')
    const headPivot = actor.mesh.getObjectByName('head-pivot')
    const breathing = Math.sin(this.elapsed * 1.75 + actor.phase) * 0.018
    const idleWeightShift =
      Math.sin(this.elapsed * 0.7 + actor.phase * 1.9) * 0.035 * (1 - actor.motionBlend)
    const animatedStride = rig?.boundArms ? 0 : pose.stride
    // The planted leg shortens as its joints rotate, so the hips settle rather than
    // rising. Drive this from the posed stride: gait phase can outlive a stopped step.
    const stepWeight = THREE.MathUtils.clamp(Math.abs(animatedStride) / 0.62, 0, 1)
    const stepDrop = -stepWeight * stepWeight * 0.065
    if (bodyPivot) bodyPivot.position.y = stepDrop

    // A quadruped's spine is not a biped's. `torso-pivot` on a beast carries the
    // whole ribcage, `pelvis-pivot` the hindquarters and `head-pivot` a skull that
    // sits a long way forward of its own origin — so the biped pass below, which
    // bends at the shoulders, twists the hips against the ribs and yaws the head
    // about the body centre, pulls the animal apart at every joint. Beasts get
    // their own, much quieter version.
    if (rig?.beast) {
      this.animateBeastPosture(rig, actor, pose, breathing, delta, lookYaw, {
        torsoPivot,
        pelvisPivot,
        headPivot,
      })
      creaturePresenter(actor.mesh)?.poseFeet(delta, actor.gaitPhase, actor.motionBlend, this.characterHeightSample,
        THREE.MathUtils.smoothstep(actor.visualSpeed, 5.5, 10), pose.attack * .7 - pose.anticipation * .35 - pose.stagger * .5)
      return
    }

    const heavy = actor.role === 'brute' || actor.role === 'champion'
    // The dot of the actor's own right vector with the direction it was hit from,
    // written out rather than built from a `Vector3` — this runs 25 times a frame.
    const yaw = actor.mesh.rotation.y
    const hitRight =
      Math.cos(yaw) * actor.lastHitDirection.x - Math.sin(yaw) * actor.lastHitDirection.z
    const forwardLean = this.actorForwardLean(actor.role)
    const restingLean = this.actorRestingLean(rig)

    if (torsoPivot) {
      torsoPivot.position.x = idleWeightShift
      applyChestPose(
        torsoPivot,
        forwardLean * actor.motionBlend -
          pose.anticipation * (heavy ? 0.11 : 0.16) +
          pose.attack * 0.12 +
          pose.stagger * 0.2 +
          restingLean,
        chestGaitYaw(actor.stride, heavy) +
          pose.attack * 0.16 -
          pose.flinch * hitRight * 0.22,
        -actor.turnLean * 0.16 +
          idleWeightShift * 0.55 -
          pose.flinch * hitRight * 0.18,
      )
      torsoPivot.scale.y = 1 + breathing * 0.55
    }
    if (pelvisPivot) {
      pelvisPivot.rotation.y = actor.stride * (heavy ? 0.06 : 0.1)
      pelvisPivot.rotation.z = actor.turnLean * 0.08 - idleWeightShift * 0.3
    }
    if (headPivot) {
      // `lookYaw` is measured from the actor's own facing, but `head-pivot` now hangs
      // off `torso-pivot`, and the chest does not merely yaw — it pitches into the run
      // and the storm and rolls with the turn. Uncorrected the chest's twist is added
      // to the gaze and the head looks past its target by up to 43.6 degrees; the
      // obvious scalar `lookYaw - chestYaw` still leaves 20.3, and in 3.90% of swept
      // states it is worse than doing nothing. `solveHeadYaw` answers it exactly.
      //
      // The head's own pitch goes in as an argument because it is applied after the
      // yaw, in the same Euler, so it moves where the head ends up pointing — leaving
      // it out costs 9.7 degrees over the sweep, 4.952 on a jointly-reachable stagger
      // frame. Its roll does not: a rotation about Z leaves the +Z
      // axis fixed, so it cannot move the gaze. Computed here rather than below so the
      // solve reads the value that will actually be written.
      //
      // The damping is on the *body*-space angle and the conversion is instantaneous,
      // which is what `actor.headYaw` is for. A frame change is not a motion: damping
      // the converted angle leaves the head chasing the chest's gait twist a fraction
      // of a second late, measured as 2.84 degrees of wobble at a soldier's
      // 1.44 Hz cadence.
      const headPitch = -forwardLean * actor.motionBlend * 0.35 + pose.stagger * 0.18
      actor.headYaw = dampAngle(actor.headYaw, lookYaw, 7, delta)
      // Pitch and roll are deliberately *not* corrected the way the yaw is. Unlike the
      // yaw they are authored as partial counter-rotations of the chest — the torso
      // pitches `+forwardLean` and the head `-forwardLean * 0.35`, the torso rolls
      // `-turnLean * 0.16` and the head `+turnLean * 0.06` — which only means anything
      // against a transform the head inherits. The yaw is the odd one out because it
      // tracks a target rather than resisting a posture.
      applyHeadPose(
        headPivot,
        headPitch,
        torsoPivot
          ? solveHeadYaw(
              torsoPivot.rotation.x,
              torsoPivot.rotation.y,
              torsoPivot.rotation.z,
              headPitch,
              actor.headYaw,
            )
          : actor.headYaw,
        actor.turnLean * 0.06 - idleWeightShift * 0.2 - pose.flinch * hitRight * 0.3,
      )
    }

    if (!rig) return
    const huntsmaster = actor.generatedSpawnId === this.finale.identity.bossId &&
      this.finale.identity.profile === 'huntsmaster'
    const archer = actor.role === 'archer' || huntsmaster
    const draw = archer ? pose.anticipation + pose.attack : Math.max(pose.anticipation, pose.attack * .8)
    if (archer) {
      // The bow is in the bow hand and the string hand pulls back past the jaw. The
      // weapon pivot is re-solved afterwards so the riser stays in the fist.
      const released = huntsmaster ? !!this.finale.action && this.finale.action.stage !== 'tell'
        : actor.action?.phase === 'recovery'
      characterPresenter(actor.mesh)?.setBowRelease(released)
      const bowArm = rig.mainHand > 0 ? rig.rightArm : rig.leftArm
      const bowElbow = rig.mainHand > 0 ? rig.rightElbow : rig.leftElbow
      const drawArm = rig.mainHand > 0 ? rig.leftArm : rig.rightArm
      const drawElbow = rig.mainHand > 0 ? rig.leftElbow : rig.rightElbow
      const aimPitch = actor.generatedSpawnId === this.finale.identity.bossId
        ? this.finale.action?.pitch ?? 0 : 0
      const bowX = -1.22 - actor.stride * 0.08 - aimPitch
      const bowZ = rig.mainHand * (0.12 + draw * 0.06)
      const bowElbowX = elbowRotation(0.12)
      if (bowArm) bowArm.rotation.set(bowX, 0, bowZ)
      if (bowElbow) bowElbow.rotation.x = bowElbowX
      // The string arm comes up to shoulder height and folds until the hand is back
      // at the jaw, which with a real elbow is a deep flex, not a backward hinge.
      if (drawArm) drawArm.rotation.set(-1.4 - draw * 0.16 - aimPitch, 0, -rig.mainHand * 0.3)
      if (drawElbow) drawElbow.rotation.x = elbowRotation(0.7 + draw * 1.75)
      this.placeWeaponInHand(
        rig,
        bowArm,
        bowX,
        bowZ,
        bowElbowX,
        this.visualPolicy.mode === 'enhanced' ? 0.06 - aimPitch : 0.06,
        -rig.mainHand * 0.12,
      )
    }
    const presenter = characterPresenter(actor.mesh)
    if (presenter) {
      presenter.faceTravel(delta, false, actor.action !== null)
      presenter.syncAttachments()
      presenter.poseSupport(draw)
      presenter.secondaryMotion(delta, actor.stride, pose.attack, this.reducedMotion)
      presenter.ground(delta, this.characterHeightSample, actor.alive, presenter.anatomy.bodyPivot.position.y,
        actor.gaitPhase, actor.visualSpeed, actor.motionBlend)
    }
  }

  /** The player's pose, in the same reused-buffer style as the actor sampler. */
  private samplePlayerPose(stride: number): CharacterPose {
    const pose = this.playerPose
    sampleMeleePresentation(this.melee, pose)
    pose.stride = stride
    if (this.melee.phase === 'idle' && (!this.honestMelee || this.activePlayerAttackKind === 'cleave')) {
      pose.attack = this.attackAnimation
    }
    pose.flinch = 0
    pose.stagger = 0
    return pose
  }

  private actorForwardLean(role: ActorRole): number {
    if (role === 'scout') return 0.075
    if (role === 'brute' || role === 'champion') return 0.055
    if (role === 'archer') return 0.025
    return 0.04
  }

  /**
   * Blends authored posture toward the storm posture instead of adding two absolute
   * lean angles. At full storm every ordinary body reaches at least the weather hunch,
   * while an already-stooped role does not bend that same amount a second time.
   */
  private actorRestingLean(rig: CharacterRig | undefined): number {
    const authoredLean = rig?.lean ?? 0
    const fullStormLean = weatherHunch(1)
    if (fullStormLean <= 0) return authoredLean
    const storm = THREE.MathUtils.clamp(this.ambientStormHunch / fullStormLean, 0, 1)
    return THREE.MathUtils.lerp(
      authoredLean,
      Math.max(authoredLean, fullStormLean),
      storm,
    )
  }

  /**
   * The secondary pass for something that walks on four legs.
   *
   * Everything here is deliberately an order of magnitude smaller than the biped
   * version. A quadruped reads as one solid animal, so the ribs may pitch a little
   * into a lunge and the flank may breathe, but the hips must stay with the ribs
   * and the skull must not swing on the end of its own neck offset. The head still
   * tracks, just over a narrow arc and about the neck rather than the body centre.
   *
   * The skull hangs off the ribcage now — see `buildBeastSkeleton`. `lookYaw` is
   * measured from the animal's own facing, so it is a *body*-space angle, and
   * `head-pivot` is a chest-space node: writing it raw leaves the gaze wrong by the
   * chest's own contribution, and the obvious `lookYaw - chestYaw` cancels only while
   * the chest's other two axes are zero, which a lunging, rolling animal's are not.
   * `a beast's head tracks its target through its own chest` computes what each rejected
   * rule costs and pins it. Small next to what the same mistake was worth on a person —
   * a beast's chest barely turns — but an error the reparenting *introduces*, so not
   * optional, and `solveHeadYaw` answers it exactly.
   *
   * The damping moved with it, onto `actor.headYaw`, for the reason the biped pass
   * gives: a frame change is not a motion, so the body-space angle is what damps and
   * the conversion is instantaneous. Damped after conversion the head chases the
   * chest's own gait twist a fraction of a second late.
   */
  private animateBeastPosture(
    rig: CharacterRig,
    actor: Actor,
    pose: CharacterPose,
    breathing: number,
    delta: number,
    lookYaw: number,
    pivots: {
      torsoPivot: THREE.Object3D | undefined
      pelvisPivot: THREE.Object3D | undefined
      headPivot: THREE.Object3D | undefined
    },
  ): void {
    // The damping is the only part that needs the actor and the frame, so it is the only
    // part that stays here. Body-space angle in, converted instantaneously by `poseBeast`.
    actor.headYaw = dampAngle(actor.headYaw, beastLookYaw(lookYaw), 5, delta)
    const posture = this.beastPosture
    posture.upright = rig.beast === 'troll'
    posture.anticipation = pose.anticipation
    posture.attack = pose.attack
    posture.stagger = pose.stagger
    posture.flinch = pose.flinch
    posture.stride = actor.stride
    posture.turnLean = actor.turnLean
    posture.breathing = breathing
    posture.headYaw = actor.headYaw
    poseBeast(pivots.torsoPivot, pivots.pelvisPivot, pivots.headPivot, posture)
  }

  /**
   * One reused pose per engine, filled in place.
   *
   * This runs once for the player and once for every living actor, every frame.
   * Returning a fresh literal made twenty-six short-lived objects a frame — about
   * sixteen hundred a second at the twenty-five-actor target — in the one code path
   * spec 09 promises allocates nothing. The value is consumed synchronously by
   * `animateCharacter` and never retained, so a single buffer is safe.
   */
  private sampleActorPose(actor: Actor): CharacterPose {
    const pose = this.scratchPose
    pose.attack = pose.anticipation = pose.recovery = 0
    if (actor.generatedSpawnId === this.finale.identity.bossId && this.finale.action) {
      const action = this.finale.action
      const progress = finaleProgress(this.finale)
      if (action.stage === 'tell') sampleWindup(progress, pose)
      else if (action.stage === 'contact') pose.attack = 1 - .4 * THREE.MathUtils.smoothstep(progress, 0, 1)
      else {
        pose.attack = .6 * (1 - THREE.MathUtils.smoothstep(progress, 0, 1))
        pose.recovery = Math.sin(progress * Math.PI)
      }
    } else if (actor.action) {
      const progress = THREE.MathUtils.clamp(
        actor.action.elapsed / actor.action.duration,
        0,
        1,
      )
      if (actor.action.phase === 'windup') {
        sampleWindup(progress, pose)
      } else {
        pose.attack = 1 - THREE.MathUtils.smoothstep(progress, 0, 1)
        pose.recovery = Math.sin(progress * Math.PI)
      }
    } else if (actor.alive && this.caravanLootCartFor(actor)) {
      // W1-2 — loading is work: a steady heave at the cargo, readable from across the road.
      pose.attack = Math.max(0, Math.sin(this.elapsed * 6.5 + actor.phase)) *
        (this.reducedMotion ? REDUCED_MOTION_COMBAT_SCALE : 1) * 0.7
    }
    pose.stride = actor.reaction === 'stagger' ? 0 : actor.stride
    pose.flinch =
      actor.reaction === 'flinch'
        ? THREE.MathUtils.clamp(actor.reactionRemaining / FLINCH_TIME, 0, 1)
        : 0
    pose.stagger =
      actor.reaction === 'stagger'
        ? THREE.MathUtils.clamp(
            actor.reactionRemaining / actorStaggerDuration(actor.role),
            0,
            1,
          )
        : 0
    return pose
  }

  private updateChampionAura(actor: Actor): void {
    if (actor.role !== 'champion') return
    const aura = actor.mesh.getObjectByName('champion-aura')
    if (!aura) return
    const windupPulse =
      actor.action?.phase === 'windup'
        ? 0.22 * THREE.MathUtils.clamp(actor.action.elapsed / actor.action.duration, 0, 1)
        : 0
    const pulse = 1 + Math.sin(this.elapsed * 5 + actor.phase) * 0.12 + windupPulse
    aura.scale.setScalar(pulse)
  }

  private updateCamera(delta: number, immediate: boolean): void {
    if (this.bowAiming) {
      this.updateBowCamera(delta, immediate)
      return
    }
    if (this.visualPolicy.camera.collision === 'volume') {
      this.updateEnhancedCamera(delta, immediate)
      return
    }

    const forward = this.getAimDirection()
    const target = this.player.position.clone().add(new THREE.Vector3(0, CAMERA_PIVOT_HEIGHT, 0))
    // Looking up rotates the view without orbiting the camera below the player's feet.
    const orbitPitch = Math.max(0, this.cameraPitch)
    const orbitDistance = cameraOrbitDistance(this.camera.aspect)
    const desired = target
      .clone()
      .addScaledVector(forward, -orbitDistance * Math.cos(orbitPitch))
    desired.y += orbitDistance * Math.sin(orbitPitch)
    const resolved = this.resolveCameraPosition(target, desired)
    if (immediate) this.cameraFollowPosition.copy(resolved)
    else this.cameraFollowPosition.lerp(resolved, dampingAlpha(CAMERA_FOLLOW_DAMPING, delta))
    this.cameraFollowPosition.copy(this.resolveCameraPosition(target, this.cameraFollowPosition))

    let cameraPosition = this.cameraFollowPosition
    let roll = 0
    if (
      this.screenShakeEnabled &&
      this.trauma > 0 &&
      !this.paused &&
      !this.ended
    ) {
      const phase = this.shakeClock * SHAKE_FREQUENCY
      const magnitude = this.trauma * this.trauma
      const noiseX = Math.sin(phase) * Math.sin(phase * 0.47 + 1.8)
      const noiseY = Math.sin(phase * 1.31 + 0.7) * Math.sin(phase * 0.61 + 2.4)
      const noiseRoll = Math.sin(phase * 0.83 + 2.1) * Math.sin(phase * 0.37 + 0.4)
      const right = new THREE.Vector3(Math.cos(this.cameraYaw), 0, Math.sin(this.cameraYaw))
      const shakenCandidate = this.cameraFollowPosition
        .clone()
        .addScaledVector(right, noiseX * SHAKE_POSITION * magnitude)
      shakenCandidate.y += noiseY * SHAKE_POSITION * 0.65 * magnitude
      cameraPosition = this.resolveCameraPosition(target, shakenCandidate)
      roll = noiseRoll * SHAKE_ROLL * magnitude
    }

    this.camera.position.copy(cameraPosition)
    this.camera.lookAt(cameraPosition.clone().add(this.getViewDirection()))
    if (roll !== 0) this.camera.rotateZ(roll)
    this.updateCameraFov(delta, immediate)
    this.updatePlayerOutlineVisibility()
    this.updateFoliageOcclusion(target, this.camera.position, immediate)
  }

  private updateBowCamera(delta: number, immediate: boolean): void {
    this.resolveBowAim()
    this.updateCameraFov(delta, immediate)
    const { anchor, eye, target } = this.bowAim
    const presentation = this.generatedWorld.presentation
    if (this.visualPolicy.camera.collision === 'volume') {
      if (!presentation) throw new Error('Enhanced bow camera requires its presentation registry')
      if (this.rendererDevicePixelRatio !== window.devicePixelRatio) this.resize()
      presentation.prepare(this.camera)
      try {
        this.cameraVisibility.resolve(anchor, eye, this.camera, delta, immediate,
          presentation, this.cameraTerrain, this.cameraFollowPosition)
        this.cameraRecoveryFailing = false
      } catch (error) {
        this.holdCameraAfterFailedRecovery(error, anchor, eye, this.cameraFollowPosition)
      }
      for (const binding of this.playerRenderBindings) {
        this.artLibrary.setSourceVisibility(binding, this.cameraVisibility.debug.playerVisibility)
      }
    } else this.cameraFollowPosition.copy(this.resolveCameraPosition(anchor, eye))
    this.camera.position.copy(this.cameraFollowPosition)
    this.cameraPosePresented = true
    this.camera.lookAt(target)
    this.camera.updateMatrixWorld()
    this.updatePlayerOutlineVisibility()
    if (presentation) {
      this.nearSubjects.length = 0
      this.nearSubjects.push(anchor)
      presentation.prepare(this.camera)
      presentation.updateForeground(this.camera.position, this.nearSubjects, delta, immediate)
      presentation.updateShadows(this.player.position, this.visualPolicy.shadows)
    } else this.updateFoliageOcclusion(anchor, this.camera.position, immediate)
  }

  private updateEnhancedCamera(delta: number, immediate: boolean): void {
    const presentation = this.generatedWorld.presentation
    if (!presentation) throw new Error('Enhanced camera requires its presentation registry')
    if (this.rendererDevicePixelRatio !== window.devicePixelRatio) this.resize()
    this.updateCameraFov(delta, immediate)
    // The volume solver's torso/head probes are anchored around this height.
    this.enhancedTarget.copy(this.player.position).y += 1.65
    const orbitPitch = Math.max(0, this.cameraPitch)
    const orbitDistance = cameraOrbitDistance(this.camera.aspect)
    const horizontalDistance = orbitDistance * Math.cos(orbitPitch)
    this.enhancedDesired.set(
      this.enhancedTarget.x - Math.sin(this.cameraYaw) * horizontalDistance,
      this.enhancedTarget.y + orbitDistance * Math.sin(orbitPitch),
      this.enhancedTarget.z + Math.cos(this.cameraYaw) * horizontalDistance,
    )
    const shake = this.visualPolicy.cameraEffects && this.trauma > 0 && !this.paused && !this.ended
    let roll = 0, shakeX = 0, shakeY = 0
    if (shake) {
      const phase = this.shakeClock * SHAKE_FREQUENCY
      const magnitude = this.trauma * this.trauma
      shakeX = Math.sin(phase) * Math.sin(phase * 0.47 + 1.8) * SHAKE_POSITION * magnitude
      shakeY = Math.sin(phase * 1.31 + 0.7) * Math.sin(phase * 0.61 + 2.4) * SHAKE_POSITION * 0.65 * magnitude
      roll = Math.sin(phase * 0.83 + 2.1) * Math.sin(phase * 0.37 + 0.4) * SHAKE_ROLL * magnitude
    }
    presentation.prepare(this.camera)
    try {
      this.cameraVisibility.resolve(this.enhancedTarget, this.enhancedDesired, this.camera,
        delta, immediate, presentation, this.cameraTerrain, this.enhancedPosition,
        this.cameraYaw, this.cameraPitch, roll)
      this.cameraRecoveryFailing = false
    } catch (error) {
      this.holdCameraAfterFailedRecovery(error, this.enhancedTarget, this.enhancedDesired, this.enhancedPosition)
    }
    if (shake) {
      this.enhancedShaken.copy(this.enhancedPosition)
      this.enhancedShaken.x += Math.cos(this.cameraYaw) * shakeX
      this.enhancedShaken.z += Math.sin(this.cameraYaw) * shakeX
      this.enhancedShaken.y += shakeY
      try {
        this.cameraVisibility.constrain(this.enhancedTarget, this.enhancedShaken,
          presentation, this.cameraTerrain, this.enhancedPosition)
      } catch (error) {
        // The unshaken pose resolved above stays in place.
        this.acceptCameraRecoveryFailure(error)
      }
    }
    this.camera.position.copy(this.enhancedPosition)
    this.cameraPosePresented = true
    this.enhancedShaken.copy(this.enhancedPosition).add(this.getViewDirection())
    this.camera.lookAt(this.enhancedShaken)
    if (roll !== 0) this.camera.rotateZ(roll)
    this.camera.updateMatrixWorld()
    this.cameraFollowPosition.copy(this.enhancedPosition)
    this.updatePlayerOutlineVisibility()
    for (const binding of this.playerRenderBindings) {
      this.artLibrary.setSourceVisibility(binding, this.cameraVisibility.debug.playerVisibility)
    }
    this.nearSubjects.length = 0
    this.nearSubjects.push(this.nearSubjectPool[0].copy(this.enhancedTarget))
    for (const actor of this.actors) {
      if (this.nearSubjects.length >= this.nearSubjectPool.length) break
      if (!actor.alive || actor.mesh.position.distanceToSquared(this.player.position) > 7 * 7 ||
          !this.isSquadTargetVisible(actor, false)) continue
      const point = this.nearSubjectPool[this.nearSubjects.length].copy(actor.mesh.position)
      point.y += 1.35
      this.nearSubjects.push(point)
    }
    presentation.prepare(this.camera)
    presentation.updateForeground(this.camera.position, this.nearSubjects, delta, immediate)
    presentation.updateShadows(this.player.position, this.visualPolicy.shadows)
  }

  /**
   * Exhausted camera recovery publishes no overlapping pose. That is a
   * presentation limit, not a simulation fault: hold the last presented camera
   * (or the legacy boom before one exists) rather than stopping the frame loop
   * or refusing to restore a run.
   */
  private holdCameraAfterFailedRecovery(
    error: unknown, target: THREE.Vector3, desired: THREE.Vector3, output: THREE.Vector3,
  ): void {
    this.acceptCameraRecoveryFailure(error)
    if (this.cameraPosePresented) output.copy(this.camera.position)
    else output.copy(this.resolveCameraPosition(target, desired))
  }

  private acceptCameraRecoveryFailure(error: unknown): void {
    if (!(error instanceof CameraRecoveryError)) throw error
    if (this.cameraRecoveryFailing) return
    this.cameraRecoveryFailing = true
    console.warn('Korovany: camera recovery found no clear pose; holding the last camera.', error)
  }

  private resolveCameraPosition(target: THREE.Vector3, desired: THREE.Vector3): THREE.Vector3 {
    const offset = desired.clone().sub(target)
    const distance = offset.length()
    if (distance <= 0.001) return desired

    const direction = offset.multiplyScalar(1 / distance)
    this.cameraRaycaster.set(target, direction)
    this.cameraRaycaster.camera = this.camera
    this.cameraRaycaster.near = 0.1
    this.cameraRaycaster.far = distance
    const collision = this.cameraRaycaster
      .intersectObjects(this.cameraObstacles, false)
      .find(({ object }) => this.blocksCamera(object))
    const clearDistance = collision
      ? Math.max(0.1, collision.distance - CAMERA_CLEARANCE)
      : distance
    const steps = Math.max(1, Math.ceil(clearDistance / 0.5))
    let safeDistance = 0
    for (let step = 1; step <= steps; step += 1) {
      const along = clearDistance * step / steps
      const x = target.x + direction.x * along
      const z = target.z + direction.z * along
      if (target.y + direction.y * along < this.groundHeightAt(x, z) + CAMERA_CLEARANCE) {
        return target.clone().addScaledVector(direction, safeDistance)
      }
      safeDistance = along
    }
    return target.clone().addScaledVector(direction, clearDistance)
  }

  private collectCameraObstacles(roots: THREE.Object3D[]): void {
    for (const root of roots) {
      root.traverse((object) => {
        if (this.blocksCamera(object)) this.cameraObstacles.push(object)
      })
    }
  }

  private blocksCamera(object: THREE.Object3D): boolean {
    if (
      !(object instanceof THREE.Mesh) ||
      object instanceof THREE.InstancedMesh ||
      StylizedArtLibrary.isOutlineShell(object) ||
      object.userData.cameraPassThrough === true ||
      object.geometry instanceof THREE.PlaneGeometry
    ) {
      return false
    }
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    return materials.some((material) => !material.transparent || material.opacity >= 0.65)
  }

  private updateFoliageOcclusion(
    target: THREE.Vector3,
    cameraPosition: THREE.Vector3,
    immediate: boolean,
  ): void {
    const segment = cameraPosition.clone().sub(target)
    const segmentLengthSquared = segment.lengthSq()
    if (segmentLengthSquared <= 0.001) return

    for (const occluder of this.foliageOccluders) {
      const center = occluder.root.position.clone()
      center.y += occluder.centerY
      const alongSegment = THREE.MathUtils.clamp(
        center.clone().sub(target).dot(segment) / segmentLengthSquared,
        0,
        1,
      )
      const closestPoint = target.clone().addScaledVector(segment, alongSegment)
      const blocksView =
        alongSegment > 0.06 && center.distanceTo(closestPoint) < occluder.radius
      const targetOpacity = blocksView ? 0 : 1
      if (!blocksView) occluder.material.visible = true
      occluder.material.opacity = immediate
        ? targetOpacity
        : THREE.MathUtils.lerp(occluder.material.opacity, targetOpacity, 0.18)
      occluder.material.depthWrite = occluder.material.opacity > 0.96
      if (blocksView && occluder.material.opacity < 0.02) occluder.material.visible = false
    }
  }

  private factionColor(faction: Faction): THREE.Color {
    if (faction === 'elf') return this.palette.success
    if (faction === 'guard') return this.palette.link
    return this.palette.accent
  }

  /**
   * §5.3 — brand colour by allegiance, so a wolf never wears a faction's livery on the
   * minimap, in its ring, or in the sparks it throws off when hit.
   */
  private allegianceColor(allegiance: Allegiance): THREE.Color {
    if (allegiance === 'beast') return mix(this.palette.warning, this.palette.bg, 0.42)
    if (allegiance === 'civilian') return this.palette.muted
    return this.factionColor(allegiance)
  }

  /** How the player's own side regards this actor, straight out of the matrix. */
  private playerRelationTo(actor: Actor): ReturnType<typeof allegianceRelation> {
    return allegianceRelation(this.faction, actor.allegiance)
  }

  private resize(): void {
    const width = Math.max(1, this.container.clientWidth)
    const height = Math.max(1, this.container.clientHeight)
    this.renderer.getSize(this.drawingBufferSize)
    const cssChanged = this.drawingBufferSize.x !== width || this.drawingBufferSize.y !== height
    const canvas = this.renderer.domElement
    // Rewriting unchanged canvas dimensions clears a frame already presented
    // before a queued ResizeObserver notification, including held captures.
    if (this.visualPolicy.mode === 'enhanced') {
      const viewport = resolveVisualViewport(this.visualPolicy.render, width, height, window.devicePixelRatio)
      this.rendererDevicePixelRatio = window.devicePixelRatio
      if (cssChanged || this.renderer.getPixelRatio() !== viewport.pixelRatio ||
          canvas.width !== viewport.drawingBufferWidth || canvas.height !== viewport.drawingBufferHeight) {
        this.renderer.setDrawingBufferSize(viewport.cssWidth, viewport.cssHeight, viewport.pixelRatio)
      }
    } else {
      const ratio = this.renderer.getPixelRatio()
      if (cssChanged || canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
        this.renderer.setSize(width, height, false)
      }
    }
    this.postProcessor.setSize(width, height)
    this.renderer.getDrawingBufferSize(this.drawingBufferSize)
    this.artLibrary.setViewport(this.drawingBufferSize.x, this.drawingBufferSize.y,
      this.visualPolicy.ink.minPixels, this.visualPolicy.ink.maxPixels)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (blocksGameplayKey(event)) return
    if (event.code === 'KeyP' || event.code === 'Escape') {
      event.preventDefault()
      if (!event.repeat) this.callbacks.onPauseRequest()
      return
    }
    if (event.code === 'KeyM') {
      event.preventDefault()
      if (!event.repeat && !this.ended) this.callbacks.onAtlasRequest?.()
      return
    }
    if (event.code === 'KeyT') {
      event.preventDefault()
      if (!event.repeat && !this.ended) this.callbacks.onSquadCommandRequest?.()
      return
    }
    if (event.code === 'KeyF' && !this.ended) {
      if (!event.repeat && !this.keys.has(event.code)) {
        this.keys.add(event.code)
        this.callbacks.onSaveRequest()
      }
      return
    }
    if (this.paused || this.ended) return
    if (event.code === 'Space' && event.target instanceof Element &&
        event.target.closest('button, a, [role="button"]')) return
    if (!this.paused && !this.ended) this.resumeAudio()
    if (
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
        event.code,
      )
    ) {
      event.preventDefault()
    }
    if ((event.repeat || this.keys.has(event.code)) &&
        ['KeyC', 'KeyE', 'KeyQ', 'KeyP', 'KeyF', 'KeyR'].includes(event.code)) return
    this.keys.add(event.code)
    if (event.code === 'KeyC') this.evade()
    if (event.code === 'KeyE') this.interact()
    if (event.code === 'KeyQ') this.commandSquad()
    if (event.code === 'KeyR') {
      if (this.faction === 'guard') this.setShield(true)
      else if (this.faction === 'elf') this.setBowAiming(true, 'keyboard')
      else this.useAbility()
    }
  }

  private onKeyUp(event: KeyboardEvent): void {
    this.keys.delete(event.code)
    if (event.code === 'Space') this.jumpAccentArmed = true
    if (event.code === 'KeyR') this.setShield(false)
    if (event.code === 'KeyR') this.setBowAiming(false, 'keyboard')
  }

  private onMouseMove(event: MouseEvent): void {
    if (document.pointerLockElement !== this.renderer.domElement || this.paused || this.ended) return
    this.look(event.movementX, event.movementY)
  }

  private look(x: number, y: number): void {
    this.cameraYaw += x * 0.0028
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + y * 0.0018, -CAMERA_PITCH_LIMIT, CAMERA_PITCH_LIMIT)
  }

  private onWorldPointerDown(event: PointerEvent): void {
    if (this.paused || this.ended || event.ctrlKey || event.altKey || event.metaKey) return
    this.renderer.domElement.focus({ preventScroll: true })
    if (event.pointerType === 'mouse') {
      this.mousePointerId = event.pointerId
      return
    }
    if (event.pointerType !== 'touch' && !this.pointerFallback &&
        document.pointerLockElement !== this.renderer.domElement) {
      this.requestPointerLock()
      return
    }
    event.preventDefault()
    if (event.button === 2) {
      if (this.faction === 'guard') this.setShield(true)
      else if (this.faction === 'elf') this.setBowAiming(true, 'pointer')
      else this.useAbility()
      return
    }
    if (event.button !== 0) return
    if (document.pointerLockElement === this.renderer.domElement) {
      this.attack()
      return
    }
    this.beginWorldLook(event.pointerId, event.clientX, event.clientY)
  }

  private beginWorldLook(pointerId: number, x: number, y: number): void {
    if (this.lookGesture) return
    this.pointerFallback = true
    this.lookGesture = beginLookGesture(pointerId, x, y)
    this.lookGestureBowAiming = this.bowAiming
    try {
      this.renderer.domElement.setPointerCapture(pointerId)
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error
      this.releaseGameplayInput()
    }
    this.emitView(true)
  }

  private onWorldPointerMove(event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.mousePointerId = event.pointerId
    if (!this.lookGesture || this.paused || this.ended ||
        document.pointerLockElement === this.renderer.domElement) return
    const motion = moveLookGesture(this.lookGesture, event.pointerId, event.clientX, event.clientY)
    this.look(motion.x, motion.y)
  }

  private onWorldPointerUp(event: PointerEvent): void {
    if (event.button === 2) this.setShield(false)
    if (event.button === 2 && event.pointerType !== 'mouse') this.setBowAiming(false, 'pointer')
    this.finishWorldLook(event.pointerId, event.clientX, event.clientY)
  }

  private finishWorldLook(pointerId: number, x: number, y: number): void {
    const gesture = this.lookGesture
    if (!gesture || gesture.pointerId !== pointerId) return
    const motion = moveLookGesture(gesture, pointerId, x, y)
    this.look(motion.x, motion.y)
    const attack = finishLookGesture(gesture, pointerId, this.lookGestureBowAiming !== this.bowAiming)
    this.releaseLookGesture()
    if (attack) this.attack()
  }

  // Mouse events retain every button edge in a chord; pointerdown/up only mark first/last.
  private onMouseDown(event: MouseEvent): void {
    if (event.target !== this.renderer.domElement || this.paused || this.ended ||
        event.ctrlKey || event.altKey || event.metaKey) return
    this.renderer.domElement.focus({ preventScroll: true })
    const locked = document.pointerLockElement === this.renderer.domElement
    if (!locked && !this.pointerFallback) {
      if (event.button === 2 && this.faction === 'elf') this.setBowAiming(true, 'mouse')
      this.requestPointerLock()
      if (event.button === 0 && this.bowAiming) this.attack()
      return
    }
    if (event.button === 0) {
      if (locked) this.attack()
      else if (this.mousePointerId !== null) this.beginWorldLook(this.mousePointerId, event.clientX, event.clientY)
    }
    if (event.button === 2) {
      if (this.faction === 'guard') this.setShield(true)
      else if (this.faction === 'elf') this.setBowAiming(true, 'mouse')
      else this.useAbility()
    }
  }

  private onMouseUp(event: MouseEvent): void {
    if (event.button === 2) this.setShield(false)
    if (event.button === 2) this.setBowAiming(false, 'mouse')
    if (event.button === 0 && this.mousePointerId !== null) {
      this.finishWorldLook(this.mousePointerId, event.clientX, event.clientY)
    }
  }

  private onWorldPointerCancel(event: PointerEvent): void {
    // An explicit release can dispatch its loss after the same pointer has already
    // started another drag. That old loss must not cancel the newly owned capture.
    if (event.type === 'lostpointercapture' && this.renderer.domElement.hasPointerCapture(event.pointerId)) return
    if (this.lookGesture?.pointerId === event.pointerId) {
      this.releaseGameplayInput()
      this.emitView(true)
    } else if (event.type === 'pointercancel') {
      this.releaseGameplayInput()
      this.emitView(true)
    }
  }

  private releaseLookGesture(cancelled = false): void {
    const gesture = this.lookGesture
    this.lookGesture = null
    if (gesture && cancelled) this.callbacks.onPointerGestureCancelled?.(gesture.pointerId)
    if (gesture && this.renderer.domElement.hasPointerCapture(gesture.pointerId)) {
      this.renderer.domElement.releasePointerCapture(gesture.pointerId)
    }
  }

  private releaseGameplayInput(): void {
    this.cancelBowAim()
    this.keys.clear()
    this.jumpAccentArmed = true
    this.releaseLookGesture(true)
    this.mousePointerId = null
    settleCombatMastery(this.combatMastery, this.melee)
    this.dropShield()
    this.wasSprinting = false
    this.isSprinting = false
  }

  private onPointerLockFailure(error: unknown): void {
    if (this.inputDisposed || (!this.pointerLockPending && this.pointerFallback)) return
    this.pointerLockPending = false
    this.pointerFallback = true
    const reason = error instanceof Error ? error.name === 'Error' ? error.message : error.name : ''
    this.callbacks.onNotice(describePointerLockFailure(reason), 'warning')
    this.emitView(true)
  }

  private onContextMenu(event: MouseEvent): void {
    if (
      document.pointerLockElement === this.renderer.domElement ||
      (event.target instanceof Node && this.container.contains(event.target))
    ) {
      event.preventDefault()
    }
  }

  private onWindowBlur(): void {
    this.releaseGameplayInput()
    this.clearTransientCombatFeedback()
    this.emitView(true)
  }

  private onPointerLockChange(): void {
    this.pointerLockPending = false
    if (document.pointerLockElement !== this.renderer.domElement) this.releaseGameplayInput()
    else if (this.paused || this.ended || this.inputDisposed) document.exitPointerLock()
    else {
      this.pointerFallback = false
      this.releaseLookGesture(true)
    }
    this.emitView(true)
  }

  private onVisibilityChange(): void {
    if (document.hidden) {
      this.releaseGameplayInput()
      this.clearTransientCombatFeedback()
      this.emitView(true)
    }
    this.audio.setHidden(document.hidden)
  }

  private updateMusicContext(): void {
    if (this.elapsed >= this.nextMusicStateSampleAt) {
      this.nextMusicStateSampleAt = this.elapsed + MUSIC_STATE_SAMPLE_INTERVAL
      const desired = this.desiredMusicIntensity()
      const desiredRank = musicIntensityRank(desired)
      const currentRank = musicIntensityRank(this.musicIntensity)

      if (desiredRank > currentRank || this.elapsed >= this.musicIntensityReleaseAt) {
        this.musicIntensity = desired
      }
      if (desiredRank >= musicIntensityRank(this.musicIntensity)) {
        this.musicIntensityReleaseAt =
          this.elapsed + MUSIC_INTENSITY_HOLD[this.musicIntensity]
      }
    }

    this.audio.setMusicContext({
      faction: this.faction,
      zone: this.zoneAtPosition(this.player.position.x, this.player.position.z),
      intensity: this.musicIntensity,
      threatTier: this.threatTier,
      outcome: this.musicOutcome,
    })
  }

  private desiredMusicIntensity(): MusicIntensity {
    if (this.finale.introduced && !this.finale.suspended && this.finaleWithinArena()) return 'boss'
    let nearbyAggro = 0
    let immediateThreat = false
    let championEngaged = false
    const alertRangeSq = 38 * 38
    const combatRangeSq = 14 * 14

    for (const actor of this.actors) {
      if (!actor.alive || !actor.hostileToPlayer) continue
      const distanceSq = actor.mesh.position.distanceToSquared(this.player.position)
      if (distanceSq > alertRangeSq) continue
      const targetsPlayer = actor.action?.target.kind === 'player'
      const engaged = actor.playerAggro || targetsPlayer
      if (!engaged) continue

      nearbyAggro += 1
      immediateThreat ||= targetsPlayer || actor.rageTimer > 0 || distanceSq <= combatRangeSq
      championEngaged ||= actor.role === 'champion'
    }

    if (championEngaged) return 'boss'
    if (immediateThreat || nearbyAggro >= 2) return 'combat'
    if (nearbyAggro > 0 || this.hasNearbyEvent(THREAT_WAVE_EVENT_RADIUS)) return 'alert'
    return 'explore'
  }

  private resumeAudio(): void {
    this.audio.resume()
  }

  private playSound(
    cue: SoundCue,
    options: Omit<SoundRequest, 'cue'> = {},
  ): void {
    this.audio.play({ cue, ...options })
  }
}
