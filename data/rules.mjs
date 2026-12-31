/**
 * Best guesses for `level` and `avoid_if`. They lean towards caution and are always marked,
 * so a trainer can find and correct them. Corrections go into data/source/reviewed.json.
 */

export const BODY_PARTS = ['knee', 'shoulder', 'lower_back', 'neck', 'wrist', 'ankle', 'hip', 'elbow'];
export const LEVELS = ['beginner', 'intermediate', 'advanced'];

/** Turns notes like "back of the thigh" into the body parts that the app asks about. */
export function bodyParts(notes) {
  const words = { knee: /knee|thigh/, hip: /hip|thigh/, lower_back: /lower back|spine/, ankle: /ankle|balance/ };
  return BODY_PARTS.filter(part => notes.some(note => (words[part] ?? new RegExp(part)).test(note)));
}

/**
 * Levels of MoveKit that make no sense next to the others: a pause squat is not easier than a squat.
 * Not checked by a trainer, so reviewed.json still wins.
 */
export const LEVEL_FIXES = {
  'pause-squat': 'intermediate',
  'barbell-rack-pull': 'intermediate',
  'sumo-deadlift': 'intermediate',
  'good-mornings': 'intermediate',
  'smith-machine-front-squat': 'intermediate',
  'kettlebell-push-press': 'intermediate',
  'kettlebell-assisted-bulgarian-split-squat': 'intermediate',
  'single-legged-romanian-deadlifts': 'intermediate',
  'jump-squats': 'intermediate',
  'stair-climber': 'beginner',
};

export function guessLevel({ name }) {
  if (/snatch|clean|jerk|dragon flag|low box|turkish|pistol|muscle.?up/i.test(name)) return 'advanced';
  if (
    /barbell|single|deficit|alternating|b-stance|kettlebell|bulgarian|diamond|chop|incline row|stability ball|roman chair/i.test(
      name,
    )
  ) {
    return 'intermediate';
  }
  return 'beginner';
}

/** What one set is counted in. */
export function measure({ id, name, set }, bodyweight) {
  if (id === 'skip-a-step-stair-climb') return 'minutes';
  // Holds inside a repetition, and pull-ups with straight legs, are still counted in repetitions.
  if (/with (2.second )?hold|l-sit pull/i.test(name)) return 'reps';
  if (/plank|hold|isometric|l-sit|hollow|carry|\bhang$|wall sit|battle rope|\bsled\b|foam roll/i.test(name)) return 'seconds';
  if (set !== 'r_cardio') return 'reps';
  return bodyweight || id === 'burpee' ? 'seconds' : 'minutes';
}

export function guessAvoid({ id, name, muscles, set }) {
  const works = (muscle, least) => muscles.some(m => m.name === muscle && m.share >= least);
  const named = pattern => pattern.test(name);
  const from = (...sets) => sets.includes(set);

  const supported = named(/machine|chest.supported|seal|lever|hammer strength|selectorized|pec deck|smith|bench supported/i);
  const standingLegs =
    from('a_squat', 'b_lunge', 'n_power') || named(/squat|lunge|step.?up|thruster|burpee|man maker|devil press/i);
  const hinge = from('d_hinge') || named(/deadlift|good.?morning|swing|hinge|pull.through|jefferson/i);
  const impact = named(/\b(jump|jack|run|sprint|burpee|stair|treadmill|mountain|interval)|high knees|jumping/i);
  const handsOnFloor = named(
    /push-?up|plank|mountain|burpee|bird|renegade|man maker|devil press|fire hydrant|quadruped|crawl|side plank/i,
  );
  const straps = from('p_straps');
  // Straps are short on support: the trunk holds the body, and the hands carry it in these.
  const onStraps = straps && named(/press|fly|push|plank|saw|pike|tuck|rollout|climber|extension/i);
  const hanging = named(/hanging|toes to bar|\bhang$|muscle.?up/i);
  const pushOrPull = named(/\bsled\b|battle rope|versaclimber/i);
  const overhead =
    from('h_press') || named(/overhead|military|snatch|jerk|thruster|halo|windmill|get.?up|z.press|bradford|cuban|arnold/i);
  const barOnBack = named(/barbell.*(squat|lunge|step)|good.?morning|pause squat|zercher|front squat|smith.*squat/i);

  const avoid = {
    knee:
      standingLegs ||
      impact ||
      from('c_legs') ||
      works('Quads', 0.4) ||
      (straps && named(/hip press/i)) ||
      named(
        /glute kickback machine|leg (press|curl|extension)|bike|cycling|ride|rowing|elliptical|arc trainer|hamstring curl|kneeling|quadruped|fire hydrant|bird|bridge|thrust|knee push/i,
      ),
    hip:
      standingLegs ||
      hinge ||
      impact ||
      from('e_glutes') ||
      works('Glutes', 0.4) ||
      works('Hip Flexors', 0.3) ||
      works('Adductors', 0.4) ||
      works('Abductors', 0.4) ||
      named(/leg raise|knee raise|sit-?up|hip|bike|cycling|ride|rowing/i),
    lower_back:
      standingLegs ||
      hinge ||
      impact ||
      works('Lower Back', 0.2) ||
      (overhead && !supported) ||
      (from('k_rows') && !supported) ||
      from('m_core') ||
      works('Obliques', 0.4) ||
      straps ||
      pushOrPull ||
      id === 'standing-calf-raise-machine' ||
      named(
        /landmine|glute kickback machine|carry|shrug|rowing|rotation|twist|chop|side bend|crunch|sit-?up|leg raise|plank|dragon|v-up|hollow|leg press|hack|superman|swing|push-?up|bridge|thrust|frog|bird|dead.?bug|parallel bars/i,
      ),
    shoulder:
      overhead ||
      barOnBack ||
      handsOnFloor ||
      from('f_bench', 'g_push', 'h_press', 'i_raise', 'l_pulls', 'n_power', 'k_rows') ||
      works('Front Delts', 0.25) ||
      works('Side Delts', 0.25) ||
      works('Rear Delts', 0.3) ||
      works('Chest', 0.4) ||
      works('Lats', 0.5) ||
      onStraps ||
      hanging ||
      pushOrPull ||
      id === 'standing-calf-raise-machine' ||
      named(
        /dip|pull-?up|chin-?up|pulldown|pullover|fly|raise.*arm|upright|carry|rowing|assault|jack|captain|dip bar|parallel.bar|l-sit/i,
      ),
    neck:
      overhead ||
      barOnBack ||
      works('Traps', 0.4) ||
      works('Neck', 0.1) ||
      named(
        /shrug|upright|behind the neck|crunch|sit-?up|dragon|v-up|hollow|bicycle|dead.?bug|hip thrust|glute bridge|superman|carry|deadlift|russian/i,
      ),
    wrist:
      handsOnFloor ||
      onStraps ||
      hanging ||
      pushOrPull ||
      named(/landmine|pull-?up/i) ||
      works('Forearms', 0.3) ||
      from('j_arms', 'n_power') ||
      (!supported && (from('f_bench', 'g_push', 'h_press') || named(/barbell|kettlebell|front squat|goblet/i))) ||
      named(/wrist|curl.*bar|dip|front squat|halo|rowing|smith.*press/i),
    elbow:
      from('j_arms', 'f_bench', 'g_push', 'h_press', 'l_pulls', 'n_power') ||
      works('Biceps', 0.3) ||
      works('Triceps', 0.3) ||
      named(/dip|pull-?up|chin-?up|push-?up|press-?up|chest press|elbow|skull|\brow|captain|parallel.bar|dip bar|plank/i),
    ankle:
      standingLegs ||
      impact ||
      works('Calves', 0.3) ||
      works('Tibialis', 0.1) ||
      named(/calf|elliptical|arc trainer|walk|carry|rowing|bike|cycling|ride|single.leg.*(deadlift|rdl)/i),
  };
  // Lying and seated leg curls and leg extensions do not load the ankle; a leg press does.
  if (named(/leg press|hack/i)) avoid.ankle = true;
  return BODY_PARTS.filter(part => avoid[part]);
}
