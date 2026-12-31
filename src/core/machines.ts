/** The 41 machines of the detection prompt, with names people know. */
const NAMES = {
  ab_crunch_machine: 'Ab Crunch Machine',
  ab_roller: 'Ab Roller',
  abdominal_bench: 'Sit-Up Bench',
  arm_curl: 'Arm Curl Machine',
  arm_extension: 'Triceps Extension Machine',
  back_extension_machine: 'Back Extension',
  back_row_machine: 'Chest-Supported Row',
  barbell: 'Barbell',
  bench: 'Bench',
  bench_press: 'Bench Press',
  chest_fly_machine: 'Chest Fly Machine',
  chest_press_machine: 'Chest Press Machine',
  dip_chin_assist_machine: 'Assisted Dip and Chin-Up',
  dumbbell: 'Dumbbells',
  elliptical: 'Elliptical',
  exercise_bike: 'Exercise Bike',
  functional_trainer: 'Functional Trainer',
  ghd_machine: 'GHD Machine',
  hack_squat_machine: 'Hack Squat Machine',
  hip_abduction_adduction_machine: 'Hip Abduction and Adduction',
  kettlebell: 'Kettlebell',
  lat_pulldown_machine: 'Lat Pulldown',
  lateral_raises_machine: 'Lateral Raise Machine',
  leg_curl_machine: 'Leg Curl Machine',
  leg_extension_machine: 'Leg Extension Machine',
  leg_press_machine: 'Leg Press',
  leg_raise_tower: 'Leg Raise Tower',
  lying_down_leg_curl_machine: 'Lying Leg Curl',
  preacher_curl: 'Preacher Curl Bench',
  pulley_machine: 'Cable Tower',
  rowing_machine: 'Rowing Machine',
  seated_dip_machine: 'Seated Dip Machine',
  seated_leg_curl_machine: 'Seated Leg Curl',
  seated_row_machine: 'Seated Cable Row',
  shoulder_press_machine: 'Shoulder Press Machine',
  smith_machine: 'Smith Machine',
  squat_rack: 'Squat Rack',
  stability_ball: 'Stability Ball',
  stepmill: 'Stair Climber',
  torso_rotation_machine: 'Torso Rotation Machine',
  treadmill: 'Treadmill',
} as const;

export type Machine = keyof typeof NAMES;

export const machines = (Object.keys(NAMES) as Machine[]).sort((a, b) => NAMES[a].localeCompare(NAMES[b]));
export const isMachine = (label: string): label is Machine => (machines as string[]).includes(label);
export const machineName = (label: string) => (isMachine(label) ? NAMES[label] : label);

export function searchMachines(text: string) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return machines.filter(m => words.every(word => NAMES[m].toLowerCase().includes(word) || m.includes(word)));
}
