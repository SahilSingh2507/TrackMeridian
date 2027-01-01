export type MediaAssetId =
  | 'launch'
  | 'roadmap'
  | 'skills'
  | 'learning'
  | 'practice'
  | 'coding'
  | 'interview'
  | 'projects'
  | 'placements'
  | 'passport'
  | 'connect'
  | 'developers';

export interface MediaAssetSpec {
  id: MediaAssetId;
  featureName: string;
  desktopMp4: string;
  mobileMp4: string;
  webm: string;
  posterSrc: string | null;
  liveActionAvailable: boolean;
  requiredSubject: string;
  motionGraphicsLayer: string;
}

export const WELCOME_VOICE_ASSET = {
  id: 'welcome-voice-in',
  dialogue: 'Namaste... Welcome to Track Meridian.',
  primaryAudioSrc: '/audio/meridian-welcome-in.wav',
  fallbackM4aSrc: '/audio/meridian-welcome-in.m4a',
  studioRecordingAvailable: false,
  requirements:
    'Warm, calm, fluent Indian female voice recording ("Namaste" in authentic Indian pronunciation, gentle pause, then smooth English "Welcome to Track Meridian.").',
};

/**
 * Centralized MERIDIAN Visual Asset Manifest.
 * Live-action video assets are marked `liveActionAvailable: false` until licensed
 * MP4/WebM recordings are placed at the specified `/public/videos/*` paths.
 * Never substitute AI-generated human imagery for missing live-action footage.
 */
export const MEDIA_ASSET_MANIFEST: Record<MediaAssetId, MediaAssetSpec> = {
  launch: {
    id: 'launch',
    featureName: 'Cinematic Graduation Launch',
    desktopMp4: '/videos/launch-graduation.mp4',
    mobileMp4: '/videos/launch-graduation-mobile.mp4',
    webm: '/videos/launch-graduation.webm',
    posterSrc: null,
    liveActionAvailable: false,
    requiredSubject:
      '5–7 real male and female university graduates in black academic gowns and mortarboard caps walking through a sunlit university courtyard and throwing caps skyward (5–6s).',
    motionGraphicsLayer: 'Original MERIDIAN emblem illumination sweep & orbital zenith horizon.',
  },
  roadmap: {
    id: 'roadmap',
    featureName: 'Career Roadmap',
    desktopMp4: '/videos/career-roadmap.mp4',
    mobileMp4: '/videos/career-roadmap-mobile.mp4',
    webm: '/videos/career-roadmap.webm',
    posterSrc: '/images/career-journey.jpg',
    liveActionAvailable: false,
    requiredSubject:
      'Original cartoon student (Meera) opening a career roadmap on her laptop with orbital milestones and stage indicators.',
    motionGraphicsLayer: 'Orbital career milestone progression path and stage indicators.',
  },
  skills: {
    id: 'skills',
    featureName: 'Skill Intelligence',
    desktopMp4: '/videos/skill-intelligence.mp4',
    mobileMp4: '/videos/skill-intelligence-mobile.mp4',
    webm: '/videos/skill-intelligence.webm',
    posterSrc: '/images/skill-intelligence.jpg',
    liveActionAvailable: false,
    requiredSubject:
      'Original cartoon student (Aarav) interacting with an animated skill-analysis dashboard.',
    motionGraphicsLayer: 'Interconnected competency nodes, proficiency bars, and improvement indicators.',
  },
  learning: {
    id: 'learning',
    featureName: 'Learning Resource Hub',
    desktopMp4: '/videos/learning-hub.mp4',
    mobileMp4: '/videos/learning-hub-mobile.mp4',
    webm: '/videos/learning-hub.webm',
    posterSrc: '/images/learning-library.jpg',
    liveActionAvailable: false,
    requiredSubject:
      'Original cartoon student (Ananya) studying in an animated library with turning pages and laptop courses.',
    motionGraphicsLayer: 'Knowledge-flow vectors, topic connections, and progress cadence.',
  },
  practice: {
    id: 'practice',
    featureName: 'Practice Arena',
    desktopMp4: '/videos/practice-arena.mp4',
    mobileMp4: '/videos/practice-arena-mobile.mp4',
    webm: '/videos/practice-arena.webm',
    posterSrc: '/images/practice-arena-redesigned.jpg',
    liveActionAvailable: false,
    requiredSubject:
      'Original cartoon engineering students solving coding, electronics, and mechanical challenges.',
    motionGraphicsLayer: 'Technical coordinate grid, waveforms, and assessment progress.',
  },
  coding: {
    id: 'coding',
    featureName: 'Coding Arena',
    desktopMp4: '/videos/coding-arena.mp4',
    mobileMp4: '/videos/coding-arena-mobile.mp4',
    webm: '/videos/coding-arena.webm',
    posterSrc: '/images/coding-arena.jpg',
    liveActionAvailable: false,
    requiredSubject:
      'Original cartoon developer (Kabir) writing code, debugging an error, and passing test suites.',
    motionGraphicsLayer: 'Terminal execution, test pass matrix, and latency telemetry.',
  },
  interview: {
    id: 'interview',
    featureName: 'AI Interview Studio',
    desktopMp4: '/videos/ai-interview-studio.mp4',
    mobileMp4: '/videos/ai-interview-studio-mobile.mp4',
    webm: '/videos/ai-interview-studio.webm',
    posterSrc: '/images/interview-studio.jpg',
    liveActionAvailable: false,
    requiredSubject:
      'Original cartoon candidate (Diya) answering an AI interviewer software prompt with live waveform and rubric feedback.',
    motionGraphicsLayer: 'Authentic interview UI prompt flow, vocal waveform, and rubric scoring.',
  },
  projects: {
    id: 'projects',
    featureName: 'Project Intelligence Lab',
    desktopMp4: '/videos/project-intelligence-lab.mp4',
    mobileMp4: '/videos/project-intelligence-lab-mobile.mp4',
    webm: '/videos/project-intelligence-lab.webm',
    posterSrc: '/images/project-lab.jpg',
    liveActionAvailable: false,
    requiredSubject:
      'Original cartoon engineering student (Rohan) building, testing, and deploying a project.',
    motionGraphicsLayer: 'Repository commit stream, architecture topology, and build/deploy pipeline.',
  },
  placements: {
    id: 'placements',
    featureName: 'Internship and Placement Hub',
    desktopMp4: '/videos/placement-hub.mp4',
    mobileMp4: '/videos/placement-hub-mobile.mp4',
    webm: '/videos/placement-hub.webm',
    posterSrc: '/images/workplace-hub.jpg',
    liveActionAvailable: false,
    requiredSubject:
      'Original cartoon student (Meera) reviewing opportunities, interviewing, and advancing application stages.',
    motionGraphicsLayer: 'Application pipeline stages (Applied -> Screen -> Offer).',
  },
  passport: {
    id: 'passport',
    featureName: 'Career Passport',
    desktopMp4: '/videos/career-passport.mp4',
    mobileMp4: '/videos/career-passport-mobile.mp4',
    webm: '/videos/career-passport.webm',
    posterSrc: '/images/passport-crest.jpg',
    liveActionAvailable: false,
    requiredSubject:
      'Original cartoon student (Aarav) assembling verified skills, projects, and Career Passport crest.',
    motionGraphicsLayer: 'Verified credential seal sweep, identity crest, and milestone verification.',
  },
  connect: {
    id: 'connect',
    featureName: 'MERIDIAN CONNECT',
    desktopMp4: '/videos/meridian-connect.mp4',
    mobileMp4: '/videos/meridian-connect-mobile.mp4',
    webm: '/videos/meridian-connect.webm',
    posterSrc: '/images/connect-network.jpg',
    liveActionAvailable: false,
    requiredSubject:
      'Original cartoon student (Diya) connecting and collaborating with mentor (Meera).',
    motionGraphicsLayer: 'Mentor discovery cards, connection pathways, and outreach timeline.',
  },
  developers: {
    id: 'developers',
    featureName: 'MERIDIAN DEVELOPERS',
    desktopMp4: '/videos/meridian-developers.mp4',
    mobileMp4: '/videos/meridian-developers-mobile.mp4',
    webm: '/videos/meridian-developers.webm',
    posterSrc: '/images/developer-workspace.jpg',
    liveActionAvailable: false,
    requiredSubject:
      'Original cartoon developer squad collaborating across frontend, backend, AI/ML, and database engineering.',
    motionGraphicsLayer: 'Sprint repository activity, PR checks, and team contribution matrix.',
  },
};
