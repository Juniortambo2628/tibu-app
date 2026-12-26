import {
    Activity,
    Ambulance,
    Baby,
    Bone,
    Brain,
    Ear,
    Eye,
    FlaskConical,
    HeartPulse,
    Microscope,
    Pill,
    Scan,
    Smile,
    Star,
    Stethoscope,
    Syringe,
    UserRound,
    Video,
} from 'lucide-react';

/**
 * The icons a facility's services can show (CMS → Services), by name. Older
 * services carry Font Awesome names (fa-tooth): a leading `fa-` is ignored.
 */
const ICONS = {
    'user-doctor': UserRound,
    'user-md': UserRound,
    stethoscope: Stethoscope,
    microscope: Microscope,
    flask: FlaskConical,
    vial: FlaskConical,
    pills: Pill,
    capsules: Pill,
    'prescription-bottle': Pill,
    'truck-medical': Ambulance,
    ambulance: Ambulance,
    heart: HeartPulse,
    heartbeat: HeartPulse,
    'heart-pulse': HeartPulse,
    tooth: Smile,
    baby: Baby,
    child: Baby,
    eye: Eye,
    brain: Brain,
    bone: Bone,
    'ear-listen': Ear,
    syringe: Syringe,
    'x-ray': Scan,
    video: Video,
    star: Star,
    'chart-line': Activity,
};

export function serviceIcon(name) {
    const key = String(name || '')
        .replace(/^fa[srb]?\s+/, '')
        .replace(/^fa-/, '');
    return ICONS[key] ?? Stethoscope;
}

/** The names the CMS offers, for its icon picker. */
export const SERVICE_ICON_NAMES = Object.keys(ICONS);
